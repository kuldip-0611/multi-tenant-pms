'use client';

import { useQuery } from '@tanstack/react-query';
import { Alert, Card, Col, Row, Spin, Statistic, Typography } from 'antd';
import { getApiErrorMessage } from '@/lib/api';
import { fetchDashboard } from '@/lib/workspace-api';

export default function DashboardPage() {
  const statsQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: fetchDashboard,
  });

  if (statsQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spin size="large" />
      </div>
    );
  }

  if (statsQuery.isError || !statsQuery.data) {
    return <Alert type="error" showIcon title={getApiErrorMessage(statsQuery.error)} />;
  }

  const stats = statsQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <Typography.Title level={3} className="!mb-1">
          Dashboard
        </Typography.Title>
        <Typography.Paragraph type="secondary" className="!mb-0">
          Live organization statistics from the database.
        </Typography.Paragraph>
      </div>
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}><Card><Statistic title="Total projects" value={stats.totalProjects} /></Card></Col>
        <Col xs={24} md={8}><Card><Statistic title="Total tasks" value={stats.totalTasks} /></Card></Col>
        <Col xs={24} md={8}><Card><Statistic title="Completion" value={stats.projectCompletionPercentage} suffix="%" /></Card></Col>
        <Col xs={24} md={6}><Card><Statistic title="Completed" value={stats.completedTasks} /></Card></Col>
        <Col xs={24} md={6}><Card><Statistic title="Pending" value={stats.pendingTasks} /></Card></Col>
        <Col xs={24} md={6}><Card><Statistic title="In progress" value={stats.inProgressTasks} /></Card></Col>
        <Col xs={24} md={6}><Card><Statistic title="Overdue" value={stats.overdueTasks} /></Card></Col>
      </Row>
      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card title="Priority distribution">
            {stats.priorityDistribution.length === 0 ? (
              <Typography.Text type="secondary">No tasks yet.</Typography.Text>
            ) : (
              stats.priorityDistribution.map((item) => (
                <div key={item.priority} className="flex justify-between py-1">
                  <span>{item.priority}</span>
                  <span>{item.count}</span>
                </div>
              ))
            )}
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title="Employee task distribution">
            {stats.employeeDistribution.length === 0 ? (
              <Typography.Text type="secondary">No assigned tasks yet.</Typography.Text>
            ) : (
              stats.employeeDistribution.map((item) => (
                <div key={item.employeeId} className="flex justify-between py-1">
                  <span>{item.name}</span>
                  <span>{item.count}</span>
                </div>
              ))
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
