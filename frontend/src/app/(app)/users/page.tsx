'use client';

import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Form, Input, Modal, Select, Space, Table, Tag, Typography } from 'antd';
import { useState } from 'react';
import { ProtectedRoute } from '@/components/protected-route';
import { getApiErrorMessage } from '@/lib/api';
import {
  createUser,
  fetchUsers,
  ManagedUser,
  updateUserRole,
  updateUserStatus,
} from '@/lib/auth-api';
import { UserRole, UserStatus } from '@/lib/types';

export default function UsersPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: fetchUsers,
  });

  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: async (result) => {
      setPreviewUrl(result.previewUrl ?? null);
      setOpen(false);
      form.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => setError(getApiErrorMessage(err, 'Unable to create user')),
  });

  const roleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: UserRole }) => updateUserRole(userId, role),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => setError(getApiErrorMessage(err, 'Unable to update role')),
  });

  const statusMutation = useMutation({
    mutationFn: ({ userId, status }: { userId: string; status: UserStatus }) =>
      updateUserStatus(userId, status),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => setError(getApiErrorMessage(err, 'Unable to update status')),
  });

  return (
    <ProtectedRoute roles={['admin']}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <Typography.Title level={3} className="!mb-1">
              Users
            </Typography.Title>
            <Typography.Paragraph type="secondary" className="!mb-0">
              Admin-only user, role, and account management.
            </Typography.Paragraph>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Add user
          </Button>
        </div>

        {error ? <Alert type="error" title={error} showIcon /> : null}
        {previewUrl ? (
          <Alert
            type="success"
            showIcon
            title="Verification email sent"
            description={
              <a href={previewUrl} target="_blank" rel="noreferrer">
                Open verification email
              </a>
            }
          />
        ) : null}
        {usersQuery.isError ? (
          <Alert type="error" title={getApiErrorMessage(usersQuery.error)} showIcon />
        ) : null}

        <Table<ManagedUser>
          rowKey="id"
          loading={usersQuery.isLoading}
          dataSource={usersQuery.data ?? []}
          pagination={false}
          columns={[
            { title: 'Name', dataIndex: 'name' },
            { title: 'Email', dataIndex: 'email' },
            {
              title: 'Role',
              dataIndex: 'role',
              render: (role: UserRole, record) => (
                <Select
                  value={role}
                  className="min-w-32"
                  options={[
                    { value: 'admin', label: 'Admin' },
                    { value: 'manager', label: 'Manager' },
                    { value: 'employee', label: 'Employee' },
                  ]}
                  onChange={(nextRole) => roleMutation.mutate({ userId: record.id, role: nextRole })}
                />
              ),
            },
            {
              title: 'Status',
              dataIndex: 'status',
              render: (status: UserStatus) => (
                <Tag color={status === 'active' ? 'green' : 'red'}>{status}</Tag>
              ),
            },
            {
              title: 'Verified',
              dataIndex: 'isVerified',
              render: (isVerified: boolean) => (
                <Tag color={isVerified ? 'green' : 'gold'}>{isVerified ? 'Yes' : 'No'}</Tag>
              ),
            },
            {
              title: 'Actions',
              render: (_, record) => (
                <Space>
                  <Button
                    size="small"
                    onClick={() =>
                      statusMutation.mutate({
                        userId: record.id,
                        status: record.status === 'active' ? 'inactive' : 'active',
                      })
                    }
                  >
                    {record.status === 'active' ? 'Deactivate' : 'Activate'}
                  </Button>
                </Space>
              ),
            },
          ]}
        />

        <Modal
          title="Add organization user"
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
              createMutation.mutate(values);
            }}
          >
            <Form.Item name="name" label="Name" rules={[{ required: true, min: 2 }]}>
              <Input />
            </Form.Item>
            <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
              <Input />
            </Form.Item>
            <Form.Item name="password" label="Temporary password" rules={[{ required: true, min: 8 }]}>
              <Input.Password />
            </Form.Item>
            <Form.Item name="role" label="Role" rules={[{ required: true }]} initialValue="employee">
              <Select
                options={[
                  { value: 'admin', label: 'Admin' },
                  { value: 'manager', label: 'Manager' },
                  { value: 'employee', label: 'Employee' },
                ]}
              />
            </Form.Item>
          </Form>
        </Modal>
      </div>
    </ProtectedRoute>
  );
}
