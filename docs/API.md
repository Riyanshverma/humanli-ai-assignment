# API Reference

Base URL: `http://localhost:3000/api/v1` (or your deployed URL + `/api/v1`).

All endpoints except register, login and health need a JWT in the header:

```
Authorization: Bearer <token>
```

A Postman collection with every request is in [`helpdesk.postman_collection.json`](./helpdesk.postman_collection.json).
Import it, set the local `adminEmail` and `adminPassword` collection variables using the seeded admin credentials in the [README](../README.md#run-locally), then run **Register user** and **Login admin** to save the tokens.

## Response format

Successful responses:

```json
{ "success": true, "data": { ... } }
```

The ticket list endpoint includes `pagination`:

```json
{
  "success": true,
  "data": [ ... ],
  "pagination": { "page": 1, "limit": 10, "total": 23, "totalPages": 3 }
}
```

Errors:

```json
{
  "success": false,
  "message": "Validation failed",
  "details": [{ "field": "title", "message": "Title must be at least 5 characters" }]
}
```

| Status | When |
| ------ | ---- |
| 400 | Validation error, malformed id, invalid JSON |
| 401 | Missing / invalid / expired token, wrong login |
| 403 | Logged in but the role is not allowed (e.g. user calling an admin route) |
| 404 | Not found, **or** a user asking for a ticket that isn't theirs |
| 409 | Duplicate email, or an action not allowed in the ticket's current state |
| 429 | Too many login/register attempts |
| 500 | Unexpected server error |
| 503 | The health endpoint could not reach the database |

## Auth

### POST /auth/register

```json
{ "name": "Rahul Verma", "email": "rahul@example.com", "password": "Rahul1234" }
```

Password needs 8–72 characters with at least one letter and one number.
Always creates a `user`. Any `role` field in the body is ignored.

Returns `201` with `{ user, token }`.

### POST /auth/login

```json
{ "email": "rahul@example.com", "password": "Rahul1234" }
```

Returns `{ user, token }`. The token expires after `JWT_EXPIRES_IN` (1 day by default).

### GET /auth/me

Returns the logged in user.

## Tickets

Ticket IDs are UUIDs and appear as `_id` strings. Ticket fields:

| Field | Type | Notes |
| ----- | ---- | ----- |
| title | string | 5-150 chars, required |
| description | string | 10-5000 chars, required |
| category | enum | `technical`, `billing`, `account`, `feature_request`, `other` (default) |
| priority | enum | `low`, `medium` (default), `high`, `urgent` |
| status | enum | `open` (default), `in_progress`, `resolved`, `closed` - admins only |
| assignedTo | user object or null | Admin assigned to the ticket. To change it on the manage endpoint, send the admin UUID or `null`. |
| createdBy | user object or null | Set from the authenticated account when created. |
| resolvedAt | date | set automatically when status becomes `resolved` |
| commentCount | number | maintained by the server |

### POST /tickets

Any logged in user.

```json
{
  "title": "Unable to download invoice",
  "description": "Clicking the download button on the billing page does nothing.",
  "category": "billing",
  "priority": "high"
}
```

Returns `201` with the ticket. Fires `ticket.created`.

### GET /tickets

Users get their own tickets, admins get everyone's.

| Query param | Example | Notes |
| ----------- | ------- | ----- |
| page | `1` | default 1 |
| limit | `10` | default 10, max 100 |
| status | `open` | |
| priority | `high` | |
| category | `billing` | |
| search | `invoice` | case-insensitive match on title and description |
| sort | `-priority` | `createdAt`, `updatedAt`, `priority`, `title`. Prefix `-` for descending. Default `-createdAt` |
| assignedTo | `me`, `none` or a user id | admin only |
| createdBy | user id | admin only |

Example: `GET /tickets?status=open&priority=urgent&sort=-createdAt&page=2`

### GET /tickets/stats

Counts for the dashboard. Users get stats for their own tickets, admins for all tickets.

```json
{
  "total": 12,
  "byStatus": { "open": 5, "in_progress": 3, "resolved": 3, "closed": 1 },
  "byPriority": { "low": 2, "medium": 6, "high": 3, "urgent": 1 },
  "byCategory": { "technical": 6, "billing": 4, "other": 2 },
  "unassigned": 4,
  "avgResolutionHours": 6.5
}
```

### GET /tickets/:id

Owner or admin. Others get `404`.

### PATCH /tickets/:id

Owner only, and only while the ticket is still `open`. Accepts any of
`title`, `description`, `category`, `priority`. Fires `ticket.updated` with the changed fields.

Returns `409` once an admin has moved the ticket out of `open`. The idea is that support
shouldn't have the problem description change while they are working on it; the user can add a
comment instead.

### PATCH /tickets/:id/manage

Admin only.

```json
{ "status": "resolved", "priority": "high", "assignedTo": "7015d01b-b4ae-4181-86cc-96654890e3fa" }
```

All fields optional, at least one required. `assignedTo` must be an admin's id, or `null` to unassign.

Events fired depending on what changed:

- status changed -> `ticket.status_changed` (+ `ticket.resolved` if the new status is `resolved`)
- assignee changed -> `ticket.assigned`
- priority changed -> `ticket.updated`

### DELETE /tickets/:id

- Owner: only while `open`.
- Admin: any ticket.

Deletes the ticket's comments and notifications too. The activity log entries are kept,
plus a `ticket.deleted` entry. Returns `204`.

## Comments

### GET /tickets/:id/comments

Owner or admin. Oldest first, with `author: { name, role }`.

### POST /tickets/:id/comments

```json
{ "body": "Any update on this?" }
```

Owner or any admin. Owners can't comment once the ticket is `closed` (`409`); admins can.
Fires `comment.added`.

## Activity log

### GET /tickets/:id/activity

Owner or admin. Every event for the ticket in order:

```json
[
  { "action": "ticket.created", "message": "Rahul Verma created the ticket", "actor": { "name": "Rahul Verma", "role": "user" }, "createdAt": "..." },
  { "action": "ticket.status_changed", "message": "Admin changed status from open to in progress", "meta": { "from": "open", "to": "in_progress" }, "createdAt": "..." }
]
```

### GET /admin/activity?limit=20

Admin only. Latest activity across all tickets.

## Notifications

### GET /notifications

The current user's latest 20 notifications plus the unread count. Add `?unread=true` for unread only.

```json
{ "success": true, "data": [ { "_id": "...", "type": "ticket.resolved", "message": "Your ticket \"...\" has been resolved", "read": false, "ticket": { "_id": "...", "title": "...", "status": "resolved" } } ], "unread": 1 }
```

### PATCH /notifications/:id/read

Marks one as read. You can only mark your own (`404` otherwise).

### PATCH /notifications/read-all

Marks all unread notifications for the current user as read and returns `{ "success": true, "data": { "updated": 3 } }`.

## Admin

### GET /admin/users?role=admin

Lists users (optionally filtered by role). Used for the assignee dropdown.

## Health

### GET /health

Public readiness check. Returns HTTP `200` with `{ "status": "ok", "uptime": 123.4 }` when the database responds. Returns HTTP `503` with `status: "error"` when the database probe fails.
