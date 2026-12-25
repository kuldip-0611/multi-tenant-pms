'use client';

import { useQuery } from '@tanstack/react-query';
import { Alert, Input, Select, Table, Tag, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api';
import { fetchProjects, fetchTasks, Task } from '@/lib/workspace-api';

export default function TasksPage() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [priority, setPriority] = useState<string | undefined>();
  const [projectId, setProjectId] = useState<string | undefined>();
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const tasksQuery = useQuery({
    queryKey: ['tasks', search, status, priority, projectId, page],
    queryFn: () =>
      fetchTasks({
        search: search || undefined,
        status,
        priority,
        projectId,
        page,
        limit: 10,
        sortBy: 'dueDate',
        sortOrder: 'asc',
      }),
  });
  const projectsQuery = useQuery({
    queryKey: ['projects', 'filter'],
    queryFn: () => fetchProjects({ page: 1 }),
  });

  return (
    <div className="space-y-4">
      <Typography.Title level={3} className="!mb-1">Tasks</Typography.Title>
      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Search by title"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          className="max-w-xs"
        />
        <Select allowClear placeholder="Status" className="min-w-36" onChange={setStatus} options={['To Do', 'In Progress', 'In Review', 'Completed'].map((value) => ({ value, label: value }))} />
        <Select allowClear placeholder="Priority" className="min-w-36" onChange={setPriority} options={['Low', 'Medium', 'High', 'Critical'].map((value) => ({ value, label: value }))} />
        <Select
          allowClear
          placeholder="Project"
          className="min-w-44"
          onChange={setProjectId}
          options={(projectsQuery.data?.items ?? []).map((project) => ({ value: project.id, label: project.name }))}
        />
      </div>
      {tasksQuery.isError ? <Alert type="error" showIcon title={getApiErrorMessage(tasksQuery.error)} /> : null}
      <Table<Task>
        rowKey="id"
        loading={tasksQuery.isLoading}
        dataSource={tasksQuery.data?.items ?? []}
        pagination={{
          current: page,
          pageSize: 10,
          total: tasksQuery.data?.total ?? 0,
          onChange: setPage,
        }}
        columns={[
          { title: 'Title', dataIndex: 'title' },
          { title: 'Status', dataIndex: 'status' },
          { title: 'Priority', dataIndex: 'priority' },
          {
            title: 'Due',
            dataIndex: 'dueDate',
            render: (value: string, record) => (
              <span>
                {new Date(value).toLocaleDateString()} {record.overdue ? <Tag color="red">Overdue</Tag> : null}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}
