import cron from 'node-cron';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';
import { ReminderLog } from '../models/ReminderLog';
import { Task } from '../models/Task';
import { User } from '../models/User';
import { acquireJobLock, releaseJobLock } from '../utils/locks';
import { createNotification } from '../modules/notifications/notification.service';

const isDuplicateKey = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && (error as { code: number }).code === 11000;

const windowKeyFor = (cooldownHours: number): string => {
  const windowMs = cooldownHours * 60 * 60 * 1000;
  return String(Math.floor(Date.now() / windowMs));
};

const claimReminder = async (input: {
  organizationId: string;
  taskId: string;
  recipientId: string;
  reminderType: 'due_soon' | 'overdue';
  windowKey: string;
  jobRunId: string;
}): Promise<boolean> => {
  try {
    await ReminderLog.create(input);
    return true;
  } catch (error) {
    if (isDuplicateKey(error)) {
      return false;
    }
    throw error;
  }
};

export const runReminderJob = async (): Promise<void> => {
  const owner = await acquireJobLock('reminders', 60_000);
  if (!owner) {
    return;
  }

  const jobRunId = uuidv4();
  const windowKey = windowKeyFor(env.reminderCooldownHours);
  const now = new Date();
  const dueSoonLimit = new Date(now.getTime() + env.dueSoonHours * 60 * 60 * 1000);

  try {
    const tasks = await Task.find({
      status: { $ne: 'Completed' },
      dueDate: { $lte: dueSoonLimit },
    }).limit(500);

    for (const task of tasks) {
      const reminderType = task.dueDate.getTime() < now.getTime() ? 'overdue' : 'due_soon';
      const claimed = await claimReminder({
        organizationId: String(task.organizationId),
        taskId: String(task._id),
        recipientId: String(task.assigneeId),
        reminderType,
        windowKey,
        jobRunId,
      });

      if (claimed) {
        await createNotification({
          organizationId: String(task.organizationId),
          userId: String(task.assigneeId),
          type: reminderType === 'overdue' ? 'TASK_OVERDUE' : 'TASK_DUE_SOON',
          title: reminderType === 'overdue' ? 'Task overdue' : 'Task due soon',
          body: task.title,
          entityId: String(task._id),
        });
      }

      if (reminderType === 'overdue') {
        const managers = await User.find({
          organizationId: task.organizationId,
          role: 'manager',
          status: 'active',
        }).select('_id');
        const recipients =
          managers.length > 0
            ? managers
            : await User.find({
                organizationId: task.organizationId,
                role: 'admin',
                status: 'active',
              }).select('_id');

        for (const manager of recipients) {
          const managerClaimed = await claimReminder({
            organizationId: String(task.organizationId),
            taskId: String(task._id),
            recipientId: String(manager._id),
            reminderType: 'overdue',
            windowKey,
            jobRunId,
          });

          if (managerClaimed) {
            await createNotification({
              organizationId: String(task.organizationId),
              userId: String(manager._id),
              type: 'TASK_OVERDUE_MANAGER',
              title: 'Overdue task in your organization',
              body: task.title,
              entityId: String(task._id),
            });
          }
        }
      }
    }
  } finally {
    await releaseJobLock('reminders', owner);
  }
};

export const startReminderScheduler = (): void => {
  if (!cron.validate(env.reminderCron)) {
    throw new Error('Invalid REMINDER_CRON expression');
  }

  cron.schedule(env.reminderCron, () => {
    void runReminderJob();
  });

  void runReminderJob();
};
