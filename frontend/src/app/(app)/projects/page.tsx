'use client';

import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, DatePicker, Form, Input, Modal, Select, Table, Typography } from 'antd';
import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import { getApiErrorMessage } from '@/lib/api';
import { createProject, fetchDirectory, fetchProjects, Project } from '@/lib/workspace-api';

export default function ProjectsPage() {
  const { hasRole } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [form] = Form.useForm();

  const projectsQuery = useQuery({
    queryKey: ['projects', search],
    queryFn: () => fetchProjects({ page: 1, search: search || undefined }),
  });
  const directoryQuery = useQuery({
    queryKey: ['directory'],
    queryFn: fetchDirectory,
    enabled: hasRole('admin', 'manager'),
  });

  const createMutation = useMutation({
    mutationFn: createProject,
    onSuccess: async () => {
      setOpen(false);
      form.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err) => setError(getApiErrorMessage(err, 'Unable to create project')),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Typography.Title level={3} className="!mb-1">Projects</Typography.Title>
          <Typography.Paragraph type="secondary" className="!mb-0">
            Progress is calculated from completed tasks.
          </Typography.Paragraph>
        </div>
        {hasRole('admin', 'manager') ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            New project
          </Button>
        ) : null}
      </div>
      <Input.Search
        placeholder="Search projects"
        allowClear
        onSearch={setSearch}
        className="max-w-sm"
      />
      {error ? <Alert type="error" showIcon title={error} /> : null}
      {projectsQuery.isError ? <Alert type="error" showIcon title={getApiErrorMessage(projectsQuery.error)} /> : null}
      <Table<Project>
        rowKey="id"
        loading={projectsQuery.isLoading}
        dataSource={projectsQuery.data?.items ?? []}
        pagination={false}
        columns={[
          {
            title: 'Name',
            dataIndex: 'name',
            render: (name: string, record) => <Link href={`/projects/${record.id}`}>{name}</Link>,
          },
          { title: 'Deadline', dataIndex: 'deadline', render: (value: string) => new Date(value).toLocaleDateString() },
          { title: 'Tasks', dataIndex: 'totalTasks' },
          { title: 'Progress', dataIndex: 'completionPercentage', render: (value: number) => `${value}%` },
        ]}
      />
      <Modal
        title="Create project"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => {
            setError(null);
            createMutation.mutate({
              name: values.name,
              description: values.description,
              startDate: values.dates[0].toISOString(),
              deadline: values.dates[1].toISOString(),
              memberIds: values.memberIds ?? [],
            });
          }}
        >
          <Form.Item name="name" label="Name" rules={[{ required: true, min: 2 }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="dates" label="Start and deadline" rules={[{ required: true }]}>
            <DatePicker.RangePicker className="w-full" />
          </Form.Item>
          <Form.Item name="memberIds" label="Members">
            <Select
              mode="multiple"
              options={(directoryQuery.data ?? []).map((user) => ({
                value: user.id,
                label: `${user.name} (${user.role})`,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
