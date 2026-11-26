# ProjectFlow

A full-stack collaborative project and task management dashboard built with **Next.js (JSX)**, **Tailwind CSS**, **NextAuth**, and **MongoDB**. It provides responsive full-width layouts, phase-based task boards, role-aware task editing, subtask checklists, comment threads, member workload tracking, and an audit log.

## Features

* **Full-Width Responsive Layout**: Uses `app-full-shell`, `dashboard-page`, `fluid-grid-auto`, and `fluid-board-columns` so layouts scale smoothly across viewports with consistent spacing between cards and sections.
* **Project Board & Phase Columns**: Groups tasks across phases (such as *Phase 1: Planning*, *Phase 2: Execution*, and *Phase 3: Review*), with summary metrics (*Overdue*, *Due Soon (48h)*, *Unassigned*, *Completed*), search, priority/status filters, sorting, and compact/expanded card modes.
* **Task Creation & Role-Based Editing**: Supports creating tasks with title, phase, priority, assignee email, deadline, and notes. Owners, co-owners, and admins can edit task details (`title`, `notes`, `priority`, `assigneeEmail`, `deadline`), while all active members can update assignees and phases.
* **Subtasks & Comments**: Each task card includes an expandable details drawer with a subtask checklist (`completed/total` counter, add item, toggle completion) and a comment thread (`authorEmail`, message, add comment).
* **Member Workload Sync**: Refreshing member data after task creation, updates, or deletion keeps member counts and workload views aligned.
* **Audit Log**: Displays task activity (such as deleted tasks, reassignments, stage moves, and updates) with action badges, task/project titles, assignee details, actor info, timestamps, and quick filters.

## Project Structure

```text
app/
├── globals.css
├── api/
│   ├── projects/
│   │   └── [projectId]/
│   │       ├── route.js
│   │       └── tasks/
│   │           ├── route.js
│   │           └── [taskId]/
│   │               └── route.js
│   ├── members/
│   │   └── route.js
│   └── audit-log/
│       └── route.js
└── dashboard/
    ├── projects/
    │   ├── page.jsx
    │   └── [projectId]/
    │       └── page.jsx
    ├── members/
    │   └── page.jsx
    └── audit-log/
        └── page.jsx
components/
└── NotificationPanel.jsx
```

## API & Data Expectations

* **`GET /api/projects/[projectId]`**: Returns project metadata (`title` / `name`, `role`, `phases` / `columns`, and optional embedded `tasks`).
* **`GET` & `POST /api/projects/[projectId]/tasks`**: Lists and creates project tasks (`title`, `notes` / `description`, `status` / `stage` / `phase`, `priority`, `assigneeEmail` / `assignee`, `deadline`, `subtasks` / `checklist`, `comments`).
* **`PATCH` / `PUT` & `DELETE /api/projects/[projectId]/tasks/[taskId]`**: Updates or deletes a task. The board client attempts `PATCH` first and falls back to `PUT` if a route responds with `405`.
* **`GET /api/members`**: Returns team members and workload information.
* **`GET /api/audit-log`**: Returns audit entries (`action` / `type`, `taskTitle`, `projectTitle`, `assigneeEmail` / `assignedTo`, `actorEmail`, `createdAt`).

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Create a `.env.local` file with your MongoDB connection string and NextAuth configuration:

   ```env
   MONGODB_URI=your_mongodb_connection_string
   NEXTAUTH_URL=http://localhost:3000
   NEXTAUTH_SECRET=your_nextauth_secret
   ```

3. **Run the development server**

   ```bash
   npm run dev
   ```

4. **Open the app**

   Visit `http://localhost:3000/dashboard/projects` in your browser.
```