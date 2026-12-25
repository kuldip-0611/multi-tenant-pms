import { Types } from 'mongoose';
import { Project, ProjectDocument } from '../../models/Project';
import { Task } from '../../models/Task';
import { User } from '../../models/User';
import { publishToRoom } from '../../realtime/bus';
import { AuthUser } from '../../types/auth';
import { AppError } from '../../utils/errors';
import { recordActivity } from '../activity/activity.service';
import { AssignMembersInput, CreateProjectInput, UpdateProjectInput } from './project.validation';

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const publicProject = async (project: ProjectDocument) => {
  const [totalTasks, completedTasks] = await Promise.all([
    Task.countDocuments({ organizationId: project.organizationId, projectId: project._id }),
    Task.countDocuments({
      organizationId: project.organizationId,
      projectId: project._id,
      status: 'Completed',
    }),
  ]);

  return {
    id: String(project._id),
    organizationId: String(project.organizationId),
    name: project.name,
    description: project.description,
    startDate: project.startDate,
    deadline: project.deadline,
    memberIds: project.memberIds.map(String),
    createdBy: String(project.createdBy),
    version: project.version,
    completionPercentage: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100),
    totalTasks,
    completedTasks,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
};

const findOrgProject = async (projectId: string, organizationId: string): Promise<ProjectDocument> => {
  if (!Types.ObjectId.isValid(projectId)) {
    throw new AppError(404, 'NOT_FOUND', 'Project not found');
  }

  const project = await Project.findOne({ _id: projectId, organizationId, deleting: false });
  if (!project) {
    throw new AppError(404, 'NOT_FOUND', 'Project not found');
  }

  return project;
};

const assertMembersBelongToOrg = async (organizationId: string, memberIds: string[]): Promise<void> => {
  if (memberIds.length === 0) {
    return;
  }

  const uniqueIds = [...new Set(memberIds)];
  const count = await User.countDocuments({
    _id: { $in: uniqueIds },
    organizationId,
    status: 'active',
  });

  if (count !== uniqueIds.length) {
    throw new AppError(400, 'INVALID_MEMBERS', 'All project members must be active users in this organization');
  }
};

export const listProjects = async (
  actor: AuthUser,
  query: { search?: string; page: number; limit: number },
) => {
  const filter: Record<string, unknown> = {
    organizationId: actor.organizationId,
    deleting: false,
  };

  if (actor.role === 'employee') {
    filter.memberIds = actor.id;
  }

  if (query.search) {
    filter.name = { $regex: escapeRegex(query.search), $options: 'i' };
  }

  const [projects, total] = await Promise.all([
    Project.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Project.countDocuments(filter),
  ]);

  const items = await Promise.all(projects.map(publicProject));
  return {
    items,
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.ceil(total / query.limit) || 1,
  };
};

export const getProject = async (actor: AuthUser, projectId: string) => {
  const project = await findOrgProject(projectId, actor.organizationId);
  if (actor.role === 'employee' && !project.memberIds.map(String).includes(actor.id)) {
    throw new AppError(404, 'NOT_FOUND', 'Project not found');
  }
  return publicProject(project);
};

export const createProject = async (actor: AuthUser, input: CreateProjectInput) => {
  if (input.deadline < input.startDate) {
    throw new AppError(400, 'INVALID_DATES', 'Deadline must be on or after the start date');
  }

  await assertMembersBelongToOrg(actor.organizationId, input.memberIds);

  const project = await Project.create({
    organizationId: actor.organizationId,
    name: input.name,
    description: input.description,
    startDate: input.startDate,
    deadline: input.deadline,
    memberIds: [...new Set(input.memberIds)],
    createdBy: actor.id,
    version: 1,
  });

  const payload = await publicProject(project);
  await recordActivity({
    actor,
    action: 'PROJECT_CREATED',
    entityType: 'project',
    entityId: String(project._id),
    updatedValue: { name: project.name, deadline: project.deadline },
  });
  publishToRoom(`org:${actor.organizationId}:staff`, 'project:created', payload);
  return payload;
};

export const updateProject = async (actor: AuthUser, projectId: string, input: UpdateProjectInput) => {
  const current = await findOrgProject(projectId, actor.organizationId);
  const nextStart = input.startDate ?? current.startDate;
  const nextDeadline = input.deadline ?? current.deadline;
  if (nextDeadline < nextStart) {
    throw new AppError(400, 'INVALID_DATES', 'Deadline must be on or after the start date');
  }

  const updated = await Project.findOneAndUpdate(
    {
      _id: current._id,
      organizationId: actor.organizationId,
      version: input.version,
      deleting: false,
    },
    {
      $set: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.startDate ? { startDate: input.startDate } : {}),
        ...(input.deadline ? { deadline: input.deadline } : {}),
      },
      $inc: { version: 1 },
    },
    { returnDocument: 'after' },
  );

  if (!updated) {
    throw new AppError(409, 'VERSION_CONFLICT', 'Project was updated by someone else. Reload and try again.');
  }

  const payload = await publicProject(updated);
  await recordActivity({
    actor,
    action: 'PROJECT_UPDATED',
    entityType: 'project',
    entityId: String(updated._id),
    previousValue: { name: current.name, deadline: current.deadline, version: current.version },
    updatedValue: { name: updated.name, deadline: updated.deadline, version: updated.version },
  });
  publishToRoom(`org:${actor.organizationId}:staff`, 'project:updated', payload);
  return payload;
};

export const assignProjectMembers = async (
  actor: AuthUser,
  projectId: string,
  input: AssignMembersInput,
) => {
  await findOrgProject(projectId, actor.organizationId);
  await assertMembersBelongToOrg(actor.organizationId, input.memberIds);

  const updated = await Project.findOneAndUpdate(
    {
      _id: projectId,
      organizationId: actor.organizationId,
      version: input.version,
      deleting: false,
    },
    {
      $addToSet: { memberIds: { $each: input.memberIds.map((id) => new Types.ObjectId(id)) } },
      $inc: { version: 1 },
    },
    { returnDocument: 'after' },
  );

  if (!updated) {
    throw new AppError(409, 'VERSION_CONFLICT', 'Project was updated by someone else. Reload and try again.');
  }

  const payload = await publicProject(updated);
  publishToRoom(`org:${actor.organizationId}:staff`, 'project:updated', payload);
  return payload;
};

export const deleteProject = async (actor: AuthUser, projectId: string, version: number) => {
  const locked = await Project.findOneAndUpdate(
    {
      _id: projectId,
      organizationId: actor.organizationId,
      version,
      deleting: false,
    },
    { $set: { deleting: true }, $inc: { version: 1 } },
    { returnDocument: 'after' },
  );

  if (!locked) {
    const exists = await Project.exists({ _id: projectId, organizationId: actor.organizationId });
    throw new AppError(
      exists ? 409 : 404,
      exists ? 'VERSION_CONFLICT' : 'NOT_FOUND',
      exists ? 'Project was updated by someone else. Reload and try again.' : 'Project not found',
    );
  }

  await Task.deleteMany({ organizationId: actor.organizationId, projectId: locked._id });
  await Project.deleteOne({ _id: locked._id, organizationId: actor.organizationId });

  await recordActivity({
    actor,
    action: 'PROJECT_DELETED',
    entityType: 'project',
    entityId: String(locked._id),
    previousValue: { name: locked.name },
  });
  publishToRoom(`org:${actor.organizationId}:staff`, 'project:deleted', { id: String(locked._id) });
};
