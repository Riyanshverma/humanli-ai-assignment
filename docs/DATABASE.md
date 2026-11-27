# Database design

The API uses PostgreSQL 19 with `pg`. The schema is defined in [the first migration](../server/migrations/001_initial.sql). `npm run migrate` records applied versions in `schema_migrations`.

| Table | Main fields and relationships |
| --- | --- |
| `users` | UUID, name, email, bcrypt password hash, and role. A unique index on `lower(email)` enforces case-insensitive uniqueness. Roles are `user` and `admin`. |
| `tickets` | UUID, title, description, category, priority, status, owner, assignee, resolution time, and comment count. Both user relations use `ON DELETE SET NULL`. The API checks that an assignee is an admin. |
| `comments` | UUID, ticket, author, and body. Deleting a ticket removes its comments. The author reference is cleared when a user is deleted. |
| `activity_logs` | Sequence-backed ID, ticket and actor references, original ticket UUID, action, message, and JSONB metadata. The original UUID keeps the history attributable after a ticket is deleted and its foreign key is cleared. |
| `notifications` | UUID, recipient, ticket, event type, message, and read flag. Deleting the ticket or recipient removes associated notifications. |

Timestamps use `timestamptz`. The API exposes UUIDs as `_id` strings. Activity log IDs also appear as strings.

## Indexes and constraints

- `tickets_owner_created_idx` supports a user's ticket list sorted by creation time. Status, priority, assignee, and creation indexes support admin queue queries.
- `comments_ticket_created_idx` supports reading a ticket's comments in order.
- Activity indexes support the ticket timeline and the global admin timeline. The API orders by creation time and then activity ID.
- Notification indexes support the recipient's newest items, unread count, and cleanup on ticket deletion.
- Constraints enforce valid categories, statuses, roles, and comment counts. The priority enum orders `low`, `medium`, `high`, and `urgent` for sorting.

## Transactions

The service locks the ticket row during edits, status changes, deletion, and comment creation. The ticket change and activity insert commit together. Comment creation also updates the ticket's comment count in that transaction. Notifications run after commit through the event bus. Ticket search uses parameterized `ILIKE` with escaped wildcards, and the stats endpoint uses SQL aggregation.
