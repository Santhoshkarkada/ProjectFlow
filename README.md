# ProjectFlow

**Bring order to the beautiful chaos.**

ProjectFlow is a full-stack project management, task tracking, and team collaboration platform built with **Next.js (App Router)**, **MongoDB (Mongoose)**, and **NextAuth.js**. Styled with a modern **Emerald & Amber** theme with full light and dark mode support, it replaces scattered spreadsheets and noisy group chats with structured workflows, OTP-verified authentication, `@mention` collaboration, audit trails, and data exports.

---

## Table of Contents

- [About the Project](#about-the-project)
- [Features & How to Use Them](#features--how-to-use-them)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [How to Get Required Credentials](#how-to-get-required-credentials)
  - [1. MongoDB Connection String (`MONGODB_URI`)](#1-mongodb-connection-string-mongodb_uri)
  - [2. Google App Password for Email (`SMTP_PASS` / `EMAIL_PASS`)](#2-google-app-password-for-email-smtp_pass--email_pass)
  - [3. NextAuth Secret (`NEXTAUTH_SECRET`)](#3-nextauth-secret-nextauth_secret)
- [Installation & Running Locally](#installation--running-locally)
- [Production Build](#production-build)

---

## About the Project

ProjectFlow gives teams a single workspace to plan projects, assign ownership, monitor workload, and stay aligned through automated email and in-app activity alerts. Every action—from account registration to task updates and `@mentions`—is backed by secure authentication, database persistence, and clear audit logging.

---

## Features & How to Use Them

### 1. OTP-Based Registration & Password Recovery
- **Routes:** `/auth/register`, `/auth/login`, `/auth/forgot-password`
- **How it works:**
  - New users create an account and receive a **6-digit One-Time Password (OTP)** via email to verify their inbox before activating their account.
  - Registered users sign in securely via **NextAuth.js** credentials authentication.
  - Users who forget their password can request an email OTP to reset their credentials safely.

### 2. Project Workspaces & Team Invitations
- **Route:** `/dashboard`
- **How it works:**
  - Create new projects with titles, descriptions, timelines, and status tracking.
  - Invite teammates by email to collaborate inside shared project boards.

### 3. Task Management & Personal Focus
- **Routes:** `/dashboard`, `/dashboard/projects/[id]`
- **How it works:**
  - Create tasks with priorities, due dates, descriptions, and assigned owners.
  - Move tasks across workflow stages (`To Do`, `In Progress`, `Review`, `Done`).
  - View assigned tasks and upcoming deadlines across projects from your dashboard focus view.

### 4. Team Bandwidth & Workload View
- **Route:** `/dashboard/members`
- **How it works:**
  - Inspect how tasks are distributed across project members so you can balance workloads and prevent bottlenecks before deadlines slip.

### 5. Task Comments & `@Mentions`
- **How it works:**
  - Open any task to post comments and discuss progress with your team.
  - Type `@username` or `@email` in a comment to mention a project teammate. Mentioned handles are highlighted in the comment thread and trigger targeted notifications and email alerts to the tagged member.

### 6. Audit Trails & Automated Email Alerts
- **How it works:**
  - Every key mutation—task creation, status changes, reassignments, and comments—is recorded in an activity audit log.
  - Automated Nodemailer HTML emails keep teammates notified of OTP codes, task assignments, updates, and `@mentions`.

### 7. CSV & Calendar (`.ics`) Exports
- **How it works:**
  - **CSV Export:** Download project tasks as a `.csv` spreadsheet for reporting or offline review.
  - **ICS Export:** Download task deadlines as an `.ics` calendar file compatible with Google Calendar, Apple Calendar, and Microsoft Outlook.

### 8. User Settings & Notification Preferences
- **Route:** `/dashboard/settings`
- **How it works:**
  - Update your display name and toggle which email/activity notifications you want to receive, persisted via `/api/settings`.

---

## Tech Stack

- **Framework:** Next.js (App Router) & React
- **Styling:** Tailwind CSS (Emerald & Amber design system with dark mode)
- **Database:** MongoDB & Mongoose
- **Authentication:** NextAuth.js & `bcryptjs`
- **Email Service:** Nodemailer (Gmail SMTP)

---

## Prerequisites

Before setting up ProjectFlow, make sure you have:

1. **Node.js** (`v18.18.0` or newer) and **npm** installed
2. **Git** installed
3. A **MongoDB** database (local MongoDB or a free **MongoDB Atlas** cloud cluster)
4. A **Gmail account** with **2-Step Verification** enabled (to generate a Google App Password)

---

## How to Get Required Credentials

### 1. MongoDB Connection String (`MONGODB_URI`)
1. Sign in to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) (or use your local MongoDB server).
2. Create a free cluster and create a **Database User** with a username and password.
3. Under **Network Access**, allow your IP address (or `0.0.0.0/0` for development).
4. Click **Connect → Drivers**, copy the connection string, and replace `<password>` with your database user's password:
   ```text
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/projectflow?retryWrites=true&w=majority
   ```

### 2. Google App Password for Email (`SMTP_PASS` / `EMAIL_PASS`)
Gmail blocks regular account passwords for third-party SMTP apps, so you must generate an **App Password**:
1. Open your [Google Account Security Settings](https://myaccount.google.com/security).
2. Under **How you sign in to Google**, ensure **2-Step Verification** is turned **ON**.
3. In the top search bar of your Google Account, search for **App passwords** and open it.
4. Type `ProjectFlow` as the app name and click **Create**.
5. Copy the **16-character password** generated by Google (remove the spaces when pasting it into `.env.local`).

### 3. NextAuth Secret (`NEXTAUTH_SECRET`)
Generate a random 32-byte secret string in your terminal:
```bash
openssl rand -base64 32
```

---

## Installation & Running Locally

### Step 1: Clone the Repository
```bash
git clone https://github.com/your-username/projectflow.git
cd projectflow
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Create and Fill `.env.local`
Create a `.env.local` file in the root directory of the project and paste the following variables with your actual credentials:

```env
# MongoDB Connection
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/projectflow?retryWrites=true&w=majority

# NextAuth Configuration
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your_generated_random_secret_key

# Gmail SMTP Configuration (Use your 16-character Google App Password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your16charapppassword
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your16charapppassword
EMAIL_FROM="ProjectFlow <your-email@gmail.com>"

# Application Base URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

> **Note:** Including both `SMTP_USER`/`SMTP_PASS` and `EMAIL_USER`/`EMAIL_PASS` ensures compatibility across all mail helper routes in the project.

### Step 4: Start the Development Server
```bash
npm run dev
```

Open **`http://localhost:3000`** in your browser. Click **Start for Free** to register an account, verify your email with the OTP code, and start creating projects.

---

## Production Build

To test or run a production build locally:

```bash
npm run build
npm run start
```