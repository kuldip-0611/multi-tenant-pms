'use client';

import {
  AuditOutlined,
  DashboardOutlined,
  LogoutOutlined,
  ProjectOutlined,
  ScheduleOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { Button, Layout, Menu, Tag, Typography } from 'antd';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useMemo } from 'react';
import { useAuth } from './auth-provider';
import { NotificationBell } from './notification-bell';

const { Header, Sider, Content } = Layout;

export const AppShell = ({ children }: { children: ReactNode }) => {
  const { user, organization, logout, hasRole } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const items = useMemo(() => {
    const menu = [
      { key: '/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
      { key: '/projects', icon: <ProjectOutlined />, label: 'Projects' },
      { key: '/tasks', icon: <ScheduleOutlined />, label: 'Tasks' },
    ];

    if (hasRole('admin', 'manager')) {
      menu.push({ key: '/activity', icon: <AuditOutlined />, label: 'Activity' });
    }

    if (hasRole('admin')) {
      menu.push({
        key: '/users',
        icon: <TeamOutlined />,
        label: 'Users',
      });
    }

    return menu;
  }, [hasRole]);

  return (
    <Layout className="min-h-screen">
      <Sider breakpoint="lg" collapsedWidth={0} className="!bg-slate-900">
        <div className="px-4 py-5 text-white">
          <Typography.Text className="!text-white !font-semibold">Multi-Tenant PMS</Typography.Text>
          <div className="mt-1 text-xs text-slate-300">{organization?.name}</div>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[pathname]}
          items={items}
          onClick={({ key }) => router.push(key)}
        />
      </Sider>
      <Layout>
        <Header className="flex items-center justify-between !bg-white px-6 shadow-sm">
          <div>
            <Typography.Text strong>{user?.name}</Typography.Text>
            <div className="text-xs text-slate-500">{user?.email}</div>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <Tag color="blue">{user?.role}</Tag>
            <Button icon={<LogoutOutlined />} onClick={() => void logout()}>
              Logout
            </Button>
          </div>
        </Header>
        <Content className="p-6">{children}</Content>
      </Layout>
    </Layout>
  );
};
