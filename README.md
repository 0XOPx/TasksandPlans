# TasksandPlans

A personal task and planning dashboard built with Express.js, Supabase and Vercel.

## Features

- Email and password accounts
- No email verification when Supabase email confirmation is disabled
- Private tasks and plans
- Task priorities, due dates and completion
- Plan timelines and statuses
- Dashboard statistics
- Search and filtering
- Responsive dark interface

## Requirements

- Node.js 20 or newer
- A Supabase project
- A Vercel account

## 1. Set up Supabase

1. Create a Supabase project.
2. Open the SQL Editor.
3. Run the contents of `supabase/schema.sql`.
4. Open Authentication settings and disable email confirmation.
5. In the Data API settings, make sure the public schema and the tasks and plans tables are exposed. The SQL grants authenticated users access to the tables while Row Level Security restricts their rows.
6. Copy the Project URL and the publishable key. The legacy anon key is also supported.

Disabling email confirmation allows accounts to sign in immediately after signup. Use a strong password and keep your Supabase project protected.

## 2. Configure environment variables

Create a `.env` file:

```env
SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

Never put a Supabase secret or service-role key in the browser or in these variables.

## 3. Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## 4. Deploy to Vercel

1. Import the GitHub repository into Vercel.
2. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` to the project environment variables.
3. Deploy.

The included `vercel.json` routes requests through the Express application.

## API

All data endpoints require an authenticated Supabase access token in the Authorization header.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /api/config | Public Supabase browser configuration |
| GET | /api/tasks | List tasks |
| POST | /api/tasks | Create a task |
| PATCH | /api/tasks/:id | Update a task |
| DELETE | /api/tasks/:id | Delete a task |
| GET | /api/plans | List plans |
| POST | /api/plans | Create a plan |
| PATCH | /api/plans/:id | Update a plan |
| DELETE | /api/plans/:id | Delete a plan |

Row Level Security ensures users can only access their own tasks and plans.
