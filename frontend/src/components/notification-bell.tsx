'use client';

import { BellOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Dropdown, Empty, Typography } from 'antd';
import { fetchNotifications, markNotificationRead } from '@/lib/workspace-api';

export const NotificationBell = () => {
  const queryClient = useQueryClient();
  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
  });

  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const items = notificationsQuery.data ?? [];
  const unread = items.filter((item) => !item.readAt).length;

  return (
    <Dropdown
      trigger={['click']}
      popupRender={() => (
        <div className="w-80 rounded-lg bg-white p-3 shadow-lg">
          <Typography.Text strong>Notifications</Typography.Text>
          {items.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No notifications" />
          ) : (
            <div className="mt-2 max-h-80 overflow-y-auto">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="flex w-full cursor-pointer items-start justify-between gap-3 border-0 border-b border-slate-100 bg-transparent px-0 py-2 text-left last:border-b-0"
                  onClick={() => {
                    if (!item.readAt) {
                      readMutation.mutate(item.id);
                    }
                  }}
                >
                  <span>
                    <Typography.Text strong>{item.title}</Typography.Text>
                    <div className="text-xs text-slate-500">{item.body}</div>
                  </span>
                  {!item.readAt ? <Badge status="processing" /> : null}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    >
      <Badge count={unread}>
        <Button icon={<BellOutlined />} />
      </Badge>
    </Dropdown>
  );
};
