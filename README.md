# Multi-Tenant Project & Task Management System

Secure multi-tenant workspace with organization isolation, JWT authentication, refresh-token rotation, email verification, role-based access control, projects, tasks, realtime updates, reminders, and activity tracking.

## Stack

- Frontend: Next.js, TypeScript, TanStack Query, Tailwind CSS, Ant Design
- Backend: Node.js, Express, TypeScript, JWT, Socket.IO
- Database: MongoDB + Mongoose
- Cache / session acceleration: Redis

## Prerequisites

- Node.js 20+
- MongoDB on `mongodb://127.0.0.1:27017`
- Redis on `redis://127.0.0.1:6379`

## Setup

```bash
cd backend
cp .env.example .env
npm install

cd ../frontend
cp .env.example .env.local
npm install
```

Set `NEXT_PUBLIC_API_URL=http://localhost:4000` in `frontend/.env.local`.

## Run

```bash
# terminal 1
cd backend
npm run dev

# terminal 2
cd frontend
npm run dev
```

- App: http://localhost:3000
- API: http://localhost:4000

## Auth flow

1. Register an organization and admin account.
2. Open the verification email. In local development without SMTP, the API returns an Ethereal preview URL.
3. Verify the email. Unverified users cannot log in.
4. Sign in. The API returns a short-lived access token and sets an httpOnly refresh cookie.
5. The frontend keeps the access token in memory and silently refreshes it. Parallel expired-token requests share one refresh call.
6. Refresh tokens rotate on every use. Reuse of a rotated token after the grace window revokes the session family.

## Roles

| Role | Access |
|---|---|
| Admin | Manage organization users, roles, account status, projects, and tasks |
| Manager | Create and manage projects and tasks in the organization |
| Employee | View and update assigned tasks only |

Authorization is enforced on the backend. Frontend route guards only hide UI. Tenant isolation uses `organizationId` from the authenticated session, never from the client body.

## Features

- Organization registration, email verification, login, logout, and token refresh
- Admin user directory with role and status management
- Project create, update, search, and delete
- Task create, assign, filter, Kanban status updates, and optimistic concurrency via document version
- Dashboard metrics scoped to the current organization and role
- In-app notifications and activity log
- Socket.IO updates with tenant and role-aware rooms
- Due-soon and overdue task reminders
