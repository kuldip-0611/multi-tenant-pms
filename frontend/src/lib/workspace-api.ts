import { api } from './api';

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Critical';
export type TaskStatus = 'To Do' | 'In Progress' | 'In Review' | 'Completed';

export type Project = {
  id: string;
  name: string;
  description: string;
  startDate: string;
  deadline: string;
  memberIds: string[];
  version: number;
  completionPercentage: number;
  totalTasks: number;
  completedTasks: number;
};

export type Task = {
  id: string;
  projectId: string;
  title: string;
  description: string;
  assigneeId: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  version: number;
  overdue: boolean;
  createdAt: string;
};

export type Paginated<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type DashboardStats = {
  totalProjects: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  projectCompletionPercentage: number;
  priorityDistribution: { priority: string; count: number }[];
  employeeDistribution: { employeeId: string; name: string; count: number }[];
};

export type AppNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export type ActivityItem = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  previousValue: Record<string, unknown> | null;
  updatedValue: Record<string, unknown> | null;
  createdAt: string;
};

export const fetchDirectory = async () => {
  const response = await api.get<{
    success: true;
    data: { id: string; name: string; email: string; role: string }[];
  }>('/directory');
  return response.data.data;
};

export const fetchDashboard = async () => {
  const response = await api.get<{ success: true; data: DashboardStats }>('/dashboard/stats');
  return response.data.data;
};

export const fetchProjects = async (params: { page?: number; search?: string }) => {
  const response = await api.get<{ success: true; data: Paginated<Project> }>('/projects', { params });
  return response.data.data;
};

export const fetchProject = async (id: string) => {
  const response = await api.get<{ success: true; data: Project }>(`/projects/${id}`);
  return response.data.data;
};

export const fetchProjectBoard = async (id: string) => {
  const response = await api.get<{ success: true; data: Task[] }>(`/projects/${id}/board`);
  return response.data.data;
};

export const createProject = async (payload: {
  name: string;
  description?: string;
  startDate: string;
  deadline: string;
  memberIds: string[];
}) => {
  const response = await api.post<{ success: true; data: Project }>('/projects', payload);
  return response.data.data;
};

export const assignProjectMembers = async (id: string, version: number, memberIds: string[]) => {
  const response = await api.post<{ success: true; data: Project }>(`/projects/${id}/members`, {
    version,
    memberIds,
  });
  return response.data.data;
};

export const deleteProject = async (id: string, version: number) => {
  await api.delete(`/projects/${id}`, { data: { version } });
};

export const fetchTasks = async (params: Record<string, string | number | boolean | undefined>) => {
  const response = await api.get<{ success: true; data: Paginated<Task> }>('/tasks', { params });
  return response.data.data;
};

export const createTask = async (payload: {
  title: string;
  description?: string;
  projectId: string;
  assigneeId: string;
  priority: TaskPriority;
  dueDate: string;
}) => {
  const response = await api.post<{ success: true; data: Task }>('/tasks', payload);
  return response.data.data;
};

export const updateTaskStatus = async (id: string, version: number, status: TaskStatus) => {
  const response = await api.patch<{ success: true; data: Task }>(`/tasks/${id}/status`, {
    version,
    status,
  });
  return response.data.data;
};

export const assignTask = async (id: string, version: number, assigneeId: string) => {
  const response = await api.patch<{ success: true; data: Task }>(`/tasks/${id}/assign`, {
    version,
    assigneeId,
  });
  return response.data.data;
};

export const deleteTask = async (id: string, version: number) => {
  await api.delete(`/tasks/${id}`, { data: { version } });
};

export const fetchNotifications = async () => {
  const response = await api.get<{ success: true; data: AppNotification[] }>('/notifications');
  return response.data.data;
};

export const markNotificationRead = async (id: string) => {
  const response = await api.patch<{ success: true; data: AppNotification }>(`/notifications/${id}/read`);
  return response.data.data;
};

export const fetchActivity = async (page = 1) => {
  const response = await api.get<{ success: true; data: Paginated<ActivityItem> }>('/activity', {
    params: { page, limit: 20 },
  });
  return response.data.data;
};
