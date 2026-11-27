# Helpdesk

A support ticket system built with React, Express, and PostgreSQL. Users create and track their tickets. Admins manage the queue, assign work, and respond.

**Live demo** · _Add the Vercel URL after deployment._

[API reference](docs/API.md) · [Postman collection](docs/helpdesk.postman_collection.json) · [Database design](docs/DATABASE.md) · [Deployment guide](docs/DEPLOYMENT.md)

## Features

- Register and log in with a bearer JWT. Public registration creates a regular user.
- Create and track tickets with a title, description, category, and priority. Owners can edit or delete their own tickets while open.
- Manage all tickets as an admin. Filter by status, priority, category, or assignee, and update status, priority, and assignment.
- Comment on tickets, review the activity timeline, and receive in-app notifications.
- Search, sort, paginate, and view ticket statistics.

## Screenshots

| Admin dashboard | Ticket list |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Ticket list](docs/screenshots/ticket-list.png) |

| User ticket detail | Admin ticket detail |
| --- | --- |
| ![User ticket](docs/screenshots/user-ticket.png) | ![Admin ticket](docs/screenshots/ticket-detail.png) |

## Stack

Node.js 26 LTS, Express 4, PostgreSQL 19, and the `pg` driver. The frontend uses React 19, React Router, Axios, and Vite. Zod validates inputs. bcrypt hashes passwords. Vitest and Supertest run the 48 API tests against PostgreSQL.

## Run locally

Install Node.js 26.13.1 or a later 26.x patch. Use a local PostgreSQL database or create a Neon project and copy its direct connection URL from **Connect** with connection pooling disabled. See the [deployment guide](docs/DEPLOYMENT.md).

From the repository root, install dependencies and create the backend env file if it is missing:

```sh
(cd server && npm ci)
(cd client && npm ci)
test -f server/.env || cp server/.env.example server/.env
head -c 32 /dev/urandom | xxd -p -c 32
```

Set these values in `server/.env`. Use the generated random value for `JWT_SECRET`.

```dotenv
PORT=3000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
DATABASE_URL=<direct-PostgreSQL-URL>
JWT_SECRET=<generated-random-value>
```

Set up the schema and demo accounts once for this database:

```sh
(cd server && npm run migrate && npm run seed)
```

Migrations record applied versions in `schema_migrations`. Rerunning the command skips those versions and applies any new migration files. The seed creates two users, an admin, four sample tickets, and their comments, activity, and notifications. Rerunning it preserves the existing demo records.

| Role | Demo email | Demo password |
| --- | --- | --- |
| User | `user.01@gmail.com` | `Demouser.01` |
| User | `user.02@gmail.com` | `Demouser.02` |
| Admin | `admin.01@gmail.com` | `Demoadmin.01` |

Anyone with the demo admin credentials can manage all tickets. Use the seeded accounts with sample data only.

Start the apps in separate terminals:

```sh
cd server
npm run dev
```

```sh
cd client
npm run dev
```

Copy `client/.env.example` to `client/.env` and open <http://localhost:5173>. With `VITE_API_URL=http://localhost:3000/api/v1`, the browser calls Express directly. If the variable is blank in local development, Vite proxies `/api/v1` to Express on port 3000. Set the Vercel variable to the public Render URL ending in `/api/v1`.

Check the API at <http://localhost:3000/api/v1/health>. Sign in with the demo accounts above to explore their sample tickets.

## Tests

Use a separate PostgreSQL test database or a disposable Neon branch with a **direct** URL. The suite creates a unique schema per test file and drops those schemas after the run. Provide `TEST_DATABASE_URL` in `server/.env` or in your shell when running tests.

```sh
(cd server && npm test)
(cd client && npm run build && npm run lint)
```

## How the backend works

- **Routes, middleware, controllers, and services.** Routes select the middleware and controller. Middleware authenticates, authorizes, and validates input. Controllers format HTTP responses. Services apply business rules and run parameterized SQL.
- **Auth and access.** Every protected request verifies the JWT and loads the current user and role from PostgreSQL. Owner-only ticket reads return `404` for other users. Admin management uses a separate endpoint.
- **Data integrity.** Ticket changes and activity rows commit in one transaction. Comment creation commits with the counter update and activity row. Ticket deletion cascades to comments and notifications while retaining the activity history.
- **Notifications.** The event bus publishes after commit. Handlers create in-app notifications, and the client checks for them every 30 seconds. A listener failure leaves the saved ticket, comment, and activity available.
- **PostgreSQL.** Foreign keys enforce relationships, an ordered enum sorts priorities, and SQL aggregates power the dashboard. Public record identifiers appear as `_id` in API responses.

See the [deployment guide](docs/DEPLOYMENT.md) for Render and Vercel settings.
