'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, DatePicker, Form, Input, Modal, Select, Spin, Typography, message } from 'antd';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import { KanbanBoard } from '@/components/kanban-board';
import { getApiErrorMessage } from '@/lib/api';
import {
  assignProjectMembers,
  createTask,
  fetchDirectory,
  fetchProject,
  fetchProjectBoard,
  TaskStatus,
  updateTaskStatus,
} from '@/lib/workspace-api';

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const { hasRole } = useAuth();
  const queryClient = useQueryClient();
  const [taskOpen, setTaskOpen] = useState(false);
  const [memberOpen, setMemberOpen] = useState(false);
  const [taskForm] = Form.useForm();
  const [memberForm] = Form.useForm();

  const projectQuery = useQuery({
    queryKey: ['project', params.id],
    queryFn: () => fetchProject(params.id),
  });
  const boardQuery = useQuery({
    queryKey: ['board', params.id],
    queryFn: () => fetchProjectBoard(params.id),
  });
  const directoryQuery = useQuery({
    queryKey: ['directory'],
    queryFn: fetchDirectory,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, version, status }: { id: string; version: number; status: TaskStatus }) =>
      updateTaskStatus(id, version, status),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['board', params.id] });
      await queryClient.invalidateQueries({ queryKey: ['project', params.id] });
    },
  });

  if (projectQuery.isLoading || boardQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spin size="large" />
      </div>
    );
  }

  if (projectQuery.isError || !projectQuery.data) {
    return <Alert type="error" showIcon title={getApiErrorMessage(projectQuery.error)} />;
  }

  const project = projectQuery.data;
  const members = (directoryQuery.data ?? []).filter((user) => project.memberIds.includes(user.id));

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Typography.Title level={3} className="!mb-1">{project.name}</Typography.Title>
          <Typography.Paragraph type="secondary" className="!mb-0">
            {project.completionPercentage}% complete · {project.completedTasks}/{project.totalTasks} tasks
          </Typography.Paragraph>
        </div>
        {hasRole('admin', 'manager') ? (
          <div className="flex gap-2">
            <Button onClick={() => setMemberOpen(true)}>Add members</Button>
            <Button type="primary" onClick={() => setTaskOpen(true)}>New task</Button>
          </div>
        ) : null}
      </div>
      {boardQuery.isError ? <Alert type="error" showIcon title={getApiErrorMessage(boardQuery.error)} /> : null}
      <KanbanBoard
        tasks={boardQuery.data ?? []}
        onStatusChange={async (task, status) => {
          try {
            await statusMutation.mutateAsync({ id: task.id, version: task.version, status });
          } catch (error) {
            message.error(getApiErrorMessage(error, 'Could not update task status'));
            await queryClient.invalidateQueries({ queryKey: ['board', params.id] });
          }
        }}
      />
      <Modal title="Create task" open={taskOpen} onCancel={() => setTaskOpen(false)} onOk={() => taskForm.submit()}>
        <Form
          form={taskForm}
          layout="vertical"
          onFinish={async (values) => {
            try {
              await createTask({
                title: values.title,
                description: values.description,
                projectId: project.id,
                assigneeId: values.assigneeId,
                priority: values.priority,
                dueDate: values.dueDate.toISOString(),
              });
              setTaskOpen(false);
              taskForm.resetFields();
              await queryClient.invalidateQueries({ queryKey: ['board', params.id] });
            } catch (error) {
              message.error(getApiErrorMessage(error, 'Unable to create task'));
            }
          }}
        >
          <Form.Item name="title" label="Title" rules={[{ required: true, min: 2 }]}><Input /></Form.Item>
          <Form.Item name="description" label="Description"><Input.TextArea rows={3} /></Form.Item>
          <Form.Item name="assigneeId" label="Assignee" rules={[{ required: true }]}>
            <Select options={members.map((user) => ({ value: user.id, label: user.name }))} />
          </Form.Item>
          <Form.Item name="priority" label="Priority" rules={[{ required: true }]} initialValue="Medium">
            <Select options={['Low', 'Medium', 'High', 'Critical'].map((value) => ({ value, label: value }))} />
          </Form.Item>
          <Form.Item name="dueDate" label="Due date" rules={[{ required: true }]}>
            <DatePicker className="w-full" />
          </Form.Item>
        </Form>
      </Modal>
      <Modal title="Add members" open={memberOpen} onCancel={() => setMemberOpen(false)} onOk={() => memberForm.submit()}>
        <Form
          form={memberForm}
          layout="vertical"
          onFinish={async (values) => {
            try {
              await assignProjectMembers(project.id, project.version, values.memberIds);
              setMemberOpen(false);
              await queryClient.invalidateQueries({ queryKey: ['project', params.id] });
            } catch (error) {
              message.error(getApiErrorMessage(error, 'Unable to add members'));
            }
          }}
        >
          <Form.Item name="memberIds" label="Members" rules={[{ required: true }]}>
            <Select
              mode="multiple"
              options={(directoryQuery.data ?? []).map((user) => ({ value: user.id, label: user.name }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
