# API reference

Base URL for local development is `http://localhost:3000/api/v1`. Use the same `/api/v1` path on the deployed API origin.

Send `Content-Type: application/json` for requests with a JSON body. Protected routes require `Authorization: Bearer <token>`. Ticket, comment, notification, and user IDs are UUID strings returned as `_id`. Activity IDs are sequence-backed strings.

Most successful requests return `{ "success": true, "data": ... }`. The ticket list adds `pagination`, and the notification list adds `unread`. Ticket deletion returns `204` with no body. Health has its own response format.

## Endpoint overview

| Method | Path | Access | Success |
| --- | --- | --- | --- |
| GET | `/health` | Public | `200` and database readiness |
| POST | `/auth/register` | Public | `201` with user and token |
| POST | `/auth/login` | Public | `200` with user and token |
| GET | `/auth/me` | Signed in | `200` with current account |
| GET | `/tickets` | Own tickets or admin | `200` with list and pagination |
| POST | `/tickets` | Signed in | `201` with the new ticket |
| GET | `/tickets/stats` | Own stats or admin | `200` with statistics |
| GET | `/tickets/:id` | Owner or admin | `200` with ticket |
| PATCH | `/tickets/:id` | Owner of open ticket | `200` with edited ticket |
| PATCH | `/tickets/:id/manage` | Admin | `200` with updated ticket |
| DELETE | `/tickets/:id` | Owner of open ticket or admin | `204` |
| GET | `/tickets/:id/comments` | Owner or admin | `200` with comments |
| POST | `/tickets/:id/comments` | Owner unless closed, or admin | `201` with comment |
| GET | `/tickets/:id/activity` | Owner or admin | `200` with timeline |
| GET | `/notifications` | Signed in, own notifications | `200` with list and unread count |
| PATCH | `/notifications/:id/read` | Notification recipient | `200` with marked notification |
| PATCH | `/notifications/read-all` | Signed in, own notifications | `200` with updated count |
| GET | `/admin/users` | Admin | `200` with users |
| GET | `/admin/activity` | Admin | `200` with recent activity |

## Authentication

Register with `name` (2–80 characters), `email`, and `password` (8–72 characters with at least one letter and one digit). The server assigns role `user`. Emails are case-insensitive and unique. Log in with `email` and `password`. Both endpoints return `data.user` and `data.token`. The default token lifetime is one day.

Example using a seeded account:

```sh
curl -sS http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"user.01@gmail.com","password":"Demouser.01"}'
```

`GET /auth/me` returns the current account for the supplied token. Protected routes check the current database role.

## Tickets

### Create, edit, and manage

Example body for `POST /tickets`:

```json
{
  "title": "Unable to download invoice",
  "description": "The invoice download button does not respond.",
  "category": "billing",
  "priority": "high"
}
```

- `title` is 5–150 characters and `description` is 10–5,000 characters. Both are required on creation.
- `category` is `technical`, `billing`, `account`, `feature_request`, or `other` (default).
- `priority` is `low`, `medium` (default), `high`, or `urgent`.
- The API sets the owner, starts the ticket at `open`, and tracks `commentCount`. Ticket responses include the owner and assignee as user summaries when those relations exist.

An owner can send any of the four create fields in `PATCH /tickets/:id` while the ticket is open. Send at least one of those fields.

Admins use `PATCH /tickets/:id/manage` with at least one of `status`, `priority`, or `assignedTo`. Status is `open`, `in_progress`, `resolved`, or `closed`. Set `assignedTo` to an admin UUID or `null` to unassign. Resolving sets `resolvedAt`. Reopening clears it.

Deleting a ticket removes its comments and notifications. Its activity remains available in the admin feed.

### List and statistics

| Ticket list query | Behavior |
| --- | --- |
| `page` | Integer from 1, default 1 |
| `limit` | Integer from 1 to 100, default 10 |
| `status`, `priority`, `category` | Filter by the values above |
| `search` | Case-insensitive literal match in title or description, up to 100 characters |
| `sort` | `createdAt`, `updatedAt`, `priority`, or `title`. Prefix with `-` for descending. Default is `-createdAt`. |
| `assignedTo` | Admin filter for an admin UUID, `me`, or `none` |
| `createdBy` | Admin filter for a creator's UUID |

The list response contains `pagination.page`, `pagination.limit`, `pagination.total`, and `pagination.totalPages`. The stats endpoint returns `total`, `byStatus`, `byPriority`, `byCategory`, `unassigned` for open or in-progress unassigned tickets, and `avgResolutionHours` (`null` when no ticket has a resolution timestamp).

## Comments and activity

Send `{ "body": "Any update on this?" }` to create a comment. The trimmed body must contain 1–2,000 characters. Owners can reply to their own tickets unless closed. Admins can reply on any ticket. Comments are listed oldest first and include an author summary when available.

The per-ticket activity endpoint returns events oldest first. Actions include `ticket.created`, `ticket.updated`, `ticket.assigned`, `ticket.status_changed`, `ticket.resolved`, `ticket.deleted`, and `comment.added`. Each entry contains the actor when available, action, message, metadata, and timestamp. The admin feed orders recent activity newest first and includes a ticket summary when the ticket still exists.

## Notifications

`GET /notifications` returns the latest 20 matching items and an `unread` count for all unread notifications belonging to the caller. Set `?unread=true` to return only unread items. List entries include a ticket summary.

`PATCH /notifications/:id/read` marks one owned notification as read and returns it with its ticket UUID. `PATCH /notifications/read-all` returns `{ "success": true, "data": { "updated": 3 } }`, where `updated` is the number of rows changed.

## Admin and health

`GET /admin/users` returns users sorted by name. Use `?role=admin` or `?role=user` to filter. `GET /admin/activity` defaults to 20 rows and caps `limit` at 100.

`GET /health` returns `{ "status": "ok", "uptime": 123.4 }` when the database responds. A failed database probe returns `503` with `status: "error"`.

## Errors

Errors usually contain `success: false` and `message`. Validation errors can include `details` with field names and messages.

| Status | When |
| --- | --- |
| `400` | Invalid JSON, invalid UUID, invalid fields or filters, or assignee is not an admin |
| `401` | Missing, invalid, or expired token, or incorrect credentials |
| `403` | Role or ownership does not allow the action |
| `404` | Resource does not exist, or the caller is a regular user accessing someone else’s ticket or another recipient’s notification |
| `409` | Duplicate email, or the ticket status prevents the requested change |
| `429` | Registration or login rate limit exceeded |
| `500` | Unexpected server error |
| `503` | Database health check failed |
