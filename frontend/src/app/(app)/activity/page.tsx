'use client';

import { useQuery } from '@tanstack/react-query';
import { Alert, Table, Typography } from 'antd';
import { ProtectedRoute } from '@/components/protected-route';
import { getApiErrorMessage } from '@/lib/api';
import { ActivityItem, fetchActivity } from '@/lib/workspace-api';

export default function ActivityPage() {
  const activityQuery = useQuery({
    queryKey: ['activity'],
    queryFn: () => fetchActivity(1),
  });

  return (
    <ProtectedRoute roles={['admin', 'manager']}>
      <div className="space-y-4">
        <Typography.Title level={3}>Activity log</Typography.Title>
        {activityQuery.isError ? <Alert type="error" showIcon title={getApiErrorMessage(activityQuery.error)} /> : null}
        <Table<ActivityItem>
          rowKey="id"
          loading={activityQuery.isLoading}
          dataSource={activityQuery.data?.items ?? []}
          pagination={false}
          columns={[
            { title: 'Action', dataIndex: 'action' },
            { title: 'Entity', dataIndex: 'entityType' },
            { title: 'When', dataIndex: 'createdAt', render: (value: string) => new Date(value).toLocaleString() },
          ]}
        />
      </div>
    </ProtectedRoute>
  );
}
