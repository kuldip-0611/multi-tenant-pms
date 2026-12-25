'use client';

import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { Card, Select, Tag, Typography } from 'antd';
import { Task, TaskStatus } from '@/lib/workspace-api';

const COLUMNS: TaskStatus[] = ['To Do', 'In Progress', 'In Review', 'Completed'];

const TaskCard = ({
  task,
  onStatusChange,
}: {
  task: Task;
  onStatusChange: (task: Task, status: TaskStatus) => Promise<void>;
}) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { task },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        opacity: isDragging ? 0.6 : 1,
      }}
    >
      <Card size="small" className="mb-3 cursor-grab">
        <Typography.Text strong>{task.title}</Typography.Text>
        <div className="mt-2 flex items-center gap-2">
          <Tag>{task.priority}</Tag>
          {task.overdue ? <Tag color="red">Overdue</Tag> : null}
        </div>
        <Select
          size="small"
          className="mt-2 w-full"
          value={task.status}
          options={COLUMNS.map((status) => ({ value: status, label: status }))}
          onClick={(event) => event.stopPropagation()}
          onChange={(status) => {
            void onStatusChange(task, status);
          }}
        />
      </Card>
    </div>
  );
};

const Column = ({
  status,
  tasks,
  onStatusChange,
}: {
  status: TaskStatus;
  tasks: Task[];
  onStatusChange: (task: Task, status: TaskStatus) => Promise<void>;
}) => {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <div
      ref={setNodeRef}
      className={`min-h-80 rounded-lg border p-3 ${isOver ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-slate-50'}`}
    >
      <Typography.Text strong>{status}</Typography.Text>
      <div className="mt-3">
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} onStatusChange={onStatusChange} />
        ))}
      </div>
    </div>
  );
};

export const KanbanBoard = ({
  tasks,
  onStatusChange,
}: {
  tasks: Task[];
  onStatusChange: (task: Task, status: TaskStatus) => Promise<void>;
}) => {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const handleDragEnd = async (event: DragEndEvent) => {
    const task = event.active.data.current?.task as Task | undefined;
    const nextStatus = event.over?.id as TaskStatus | undefined;
    if (!task || !nextStatus || task.status === nextStatus) {
      return;
    }
    await onStatusChange(task, nextStatus);
  };

  return (
    <DndContext sensors={sensors} onDragEnd={(event) => void handleDragEnd(event)}>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((status) => (
          <Column
            key={status}
            status={status}
            tasks={tasks.filter((task) => task.status === status)}
            onStatusChange={onStatusChange}
          />
        ))}
      </div>
    </DndContext>
  );
};
