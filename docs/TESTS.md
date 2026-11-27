# Backend tests

Vitest and Supertest run 48 integration tests against Express and a real PostgreSQL instance. Supertest loads the Express app directly. The suite exercises the HTTP API, database constraints and migrations, and application event handlers.

## Run with Docker

From the repository root, start the stack following the [README](../README.md#run-locally-with-docker). Compose supplies an internal `TEST_DATABASE_URL` to the server container. The test database uses temporary storage.

```sh
docker compose up -d --wait postgres-test
docker compose exec server npm test
docker compose exec server npm test -- tests/events.test.js
```

The second command runs the whole suite. The last runs just the event tests. Use another path from the table below to run a different file.

## Run the tests from your host

This keeps PostgreSQL in Docker and runs Vitest in your terminal. Start at the repository root.

```sh
docker compose up -d --wait postgres-test
cd server
npm ci
export TEST_DATABASE_URL='postgresql://helpdesk_test:helpdesk_test@127.0.0.1:5434/helpdesk_test'
npm test
npm test -- tests/events.test.js
```

Use the published test database port if you set `HELPDESK_TEST_DB_PORT`. A separate PostgreSQL test instance also works if its database user can create schemas. Set `TEST_DATABASE_URL` explicitly to that instance. The test setup reads this variable from the process environment and requires it to be set. `DATABASE_URL` stays reserved for the app database.

Run `npm run test:watch` from `server/` to rerun affected tests as files change.

## What each suite covers

| File | Tests | Coverage |
| --- | ---: | --- |
| [auth.test.js](../server/tests/auth.test.js) | 8 | Registration, login, current user lookup, input validation, duplicate emails, invalid credentials, and registration always assigning the user role |
| [tickets.test.js](../server/tests/tickets.test.js) | 18 | Create, read, update, and delete, owner and admin access, status and priority management, assignment restrictions, ticket queries, and stats |
| [comments.test.js](../server/tests/comments.test.js) | 4 | Comments by owners and admins, attribution, and access restrictions |
| [events.test.js](../server/tests/events.test.js) | 5 | Ticket history, notification recipients, resolution, read state, and listener failure isolation |
| [postgres.test.js](../server/tests/postgres.test.js) | 13 | Case-insensitive email uniqueness, seed repeatability, malformed and unknown IDs, cascade and retained history, stats, priority sorting, literal search, text validation, pagination, reopening, live role changes, transaction rollback, and database readiness |

## How test data is isolated

Each test file creates a unique `helpdesk_test_…` schema, points the app’s database connection at it, and applies the real migrations. After each test, the setup waits for pending event handlers and truncates that schema’s application tables. When the file finishes, the setup drops its schema and closes its PostgreSQL connections. Running the test suite requires neither demo data nor a running API or frontend. [Test setup](../server/tests/setup.js)

The event failure test deliberately throws from a subscriber. Its logged error is expected, and the test verifies that the ticket request succeeds and the activity record is saved. [Event tests](../server/tests/events.test.js)
