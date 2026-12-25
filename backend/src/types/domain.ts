export const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ['To Do', 'In Progress', 'In Review', 'Completed'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const ACTIVITY_ACTIONS = [
  'PROJECT_CREATED',
  'PROJECT_UPDATED',
  'PROJECT_DELETED',
  'TASK_CREATED',
  'TASK_UPDATED',
  'TASK_ASSIGNED',
  'TASK_STATUS_CHANGED',
  'TASK_DELETED',
  'USER_ROLE_CHANGED',
] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];
