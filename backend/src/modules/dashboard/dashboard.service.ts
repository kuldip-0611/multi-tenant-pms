import { Types } from 'mongoose';
import { Project } from '../../models/Project';
import { Task } from '../../models/Task';
import { User } from '../../models/User';
import { AuthUser } from '../../types/auth';

export const getDashboardStats = async (actor: AuthUser) => {
  const organizationId = new Types.ObjectId(actor.organizationId);
  const taskFilter: Record<string, unknown> = { organizationId };
  const projectFilter: Record<string, unknown> = {
    organizationId,
    deleting: false,
  };

  if (actor.role === 'employee') {
    taskFilter.assigneeId = new Types.ObjectId(actor.id);
    projectFilter.memberIds = actor.id;
  }

  const now = new Date();
  const [
    totalProjects,
    totalTasks,
    completedTasks,
    pendingTasks,
    inProgressTasks,
    overdueTasks,
    priorityRows,
    assigneeRows,
  ] = await Promise.all([
    Project.countDocuments(projectFilter),
    Task.countDocuments(taskFilter),
    Task.countDocuments({ ...taskFilter, status: 'Completed' }),
    Task.countDocuments({ ...taskFilter, status: 'To Do' }),
    Task.countDocuments({ ...taskFilter, status: 'In Progress' }),
    Task.countDocuments({ ...taskFilter, status: { $ne: 'Completed' }, dueDate: { $lt: now } }),
    Task.aggregate([
      { $match: taskFilter },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: taskFilter },
      { $group: { _id: '$assigneeId', count: { $sum: 1 } } },
    ]),
  ]);

  const assigneeIds = assigneeRows.map((row) => row._id);
  const users = await User.find({
    _id: { $in: assigneeIds },
    organizationId: actor.organizationId,
  }).select('name');
  const userNames = new Map(users.map((user) => [String(user._id), user.name]));

  return {
    totalProjects,
    totalTasks,
    completedTasks,
    pendingTasks,
    inProgressTasks,
    overdueTasks,
    projectCompletionPercentage: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100),
    priorityDistribution: priorityRows.map((row) => ({
      priority: row._id,
      count: row.count,
    })),
    employeeDistribution: assigneeRows.map((row) => ({
      employeeId: String(row._id),
      name: userNames.get(String(row._id)) ?? 'Unknown',
      count: row.count,
    })),
  };
};
