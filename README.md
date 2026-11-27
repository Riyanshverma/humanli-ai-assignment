# Helpdesk

A support ticket system where users report issues and admins manage, assign, and resolve them.

[API reference](docs/API.md) · [Database design](docs/DATABASE.md) · [Testing guide](docs/TESTS.md) · [Live demo](https://humanli-ai-assignment.vercel.app)

## Features

- Register and log in with JWT authentication. Public registration creates a regular user.
- Create and track your own tickets, edit or delete them while open, and comment on tickets that are not closed.
- Manage tickets across users as an admin. Change their status, priority, or assignee, and reply from the ticket detail page.
- Search, sort, filter, and paginate tickets. The dashboard shows ticket totals, recent updates, and admin activity.
- Follow changes in the activity timeline and receive in-app notifications for relevant updates.

## Screenshots

| Admin dashboard | Admin ticket queue |
| --- | --- |
| ![Admin dashboard with ticket counts, priority breakdown, and recent activity](docs/screenshots/dashboard.png) | ![Admin ticket queue with search, sorting, and status, priority, category, and assignee filters](docs/screenshots/ticket-list.png) |

| Admin ticket management | User ticket and discussion |
| --- | --- |
| ![Admin ticket details with status, priority, and assignee dropdowns](docs/screenshots/ticket-detail.png) | ![Open ticket in the user view with edit and delete controls, comments, and activity](docs/screenshots/user-ticket.png) |

| Create a ticket | In-app notifications |
| --- | --- |
| ![New ticket form with title, description, category, and priority](docs/screenshots/new-ticket.png) | ![Notification panel with ticket updates and unread messages](docs/screenshots/notifications.png) |

| Log in | Register |
| --- | --- |
| ![Login form and demo credentials](docs/screenshots/login.png) | ![Registration form and demo credentials](docs/screenshots/register.png) |

## Project structure

```text
server/
  src/
    routes/        HTTP endpoints
    middleware/   Authentication, authorization, validation, and error handling
    controllers/  HTTP requests and responses
    services/     Business rules and SQL queries
    events/       Activity logging and notification delivery
  migrations/     Versioned PostgreSQL schema
  scripts/        Migration and demo seed commands
  tests/          API and PostgreSQL integration tests

client/
  src/
    pages/        Auth, dashboard, and ticket screens
    components/   Shared controls and notification panel
    context/      Auth session
    api/          HTTP client and endpoint calls

docs/             API reference, database design, and screenshots
compose.yaml      Local services and separate app and test databases
```

The API uses Node.js 26, Express 4, PostgreSQL 19, and `pg`. The frontend uses React 19, Vite, and React Router. Vitest and Supertest run the integration tests.

## Event handling

Ticket and comment services use `withTicketEvents` to write each change and its activity log entries in the same PostgreSQL transaction. For example, adding a comment inserts the comment, updates the ticket’s comment count, and records `comment.added`. If any write fails, PostgreSQL rolls back the whole change.

After PostgreSQL commits, the wrapper publishes the events to an in-process event bus. At startup, the API registers subscribers that write in-app notifications for the relevant accounts. The React notification bell polls the API every 30 seconds. The bus runs subscribers asynchronously and logs their failures, so the API can return while notifications are still being written. An API restart can lose notifications still awaiting delivery. The committed activity history stays in PostgreSQL. [Transaction and event bus](server/src/events/index.js) · [Notification handler](server/src/events/handlers/notification.handler.js)

| Event | What records it | Who gets a notification |
| --- | --- | --- |
| `ticket.created` | A ticket is submitted | Admins |
| `ticket.updated` | An owner edits an open ticket or an admin changes its priority | Ticket owner when an admin makes the change |
| `ticket.status_changed` | An admin changes the status | Ticket owner, except when moving to resolved |
| `ticket.resolved` | The status changes to resolved | Ticket owner |
| `ticket.assigned` | An admin assigns, reassigns, or unassigns a ticket | New assignee when set |
| `comment.added` | A user or admin posts a comment | The assignee or all admins if unassigned when the owner comments. The owner when an admin replies |
| `ticket.deleted` | A ticket is deleted | None. The ticket’s notifications are removed and activity history is retained |

Notifications exclude the person who performed the action. Resolving a ticket records two activity entries, one for the status change and one for the resolution, and sends one notification for the resolution. A management request that also changes priority or assignment can send separate notifications for those changes.

## Run locally with Docker

1. Start Docker Desktop or Docker Engine with Compose v2.
2. From the repository root, build and start the services:

   ```sh
   docker compose up --build -d --wait
   docker compose ps
   ```

   Compose sets the container environment, so it works on a fresh clone without creating any env files. The API waits for PostgreSQL and runs `npm run migrate` before serving traffic. To apply a new migration to the running stack, use `docker compose exec server npm run migrate`.

3. Load sample accounts, tickets, comments, activity, and notifications:

   ```sh
   docker compose exec server npm run seed
   ```

   The seed can be rerun without duplicating the sample tickets.

4. Open <http://localhost:5173> and sign in with a demo account. Verify the API at <http://localhost:3000/api/v1/health>.

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| User 1 | `user.01@gmail.com` | `Demouser.01` |
| User 2 | `user.02@gmail.com` | `Demouser.02` |
| Admin | `admin.01@gmail.com` | `Demoadmin.01` |

The demo admin credentials grant access to all tickets. Use them with sample data only.

### When a port is busy

The defaults are `5173` for the frontend, `3000` for the API, `5433` for app PostgreSQL, and `5434` for test PostgreSQL. Stop the process occupying the port or add the relevant override to a repository-root `.env` so Compose reuses it on each run. For example:

```dotenv
HELPDESK_WEB_PORT=5174
HELPDESK_API_PORT=3001
HELPDESK_DB_PORT=5435
HELPDESK_TEST_DB_PORT=5436
```

Run `docker compose up -d --wait` again and use the new frontend and API ports in your browser. Compose updates the frontend API URL and Express CORS settings automatically. For database commands run from your host, update the port in the corresponding URL from `server/.env.example`.

Use `docker compose logs server postgres` to troubleshoot startup. Use `docker compose down` to stop the stack and keep the main database volume. The test database uses temporary storage.

## Run the tests

With the Docker stack running, run the backend integration tests from the repository root.

```sh
docker compose exec server npm test
docker compose exec server npm test -- tests/events.test.js
```

See the [testing guide](docs/TESTS.md) for suite coverage, database isolation, and running Vitest from your host.
