# Database design

The API uses PostgreSQL 19 through `pg`. [001_initial.sql](../server/migrations/001_initial.sql) defines the application tables, constraints, and indexes. The [migration runner](../server/scripts/migrate.js) records applied versions separately.

## Relationships

```mermaid
erDiagram
    USERS |o..o{ TICKETS : "raises via created_by"
    USERS |o..o{ TICKETS : "handles via assigned_to"
    USERS |o..o{ COMMENTS : "authors"
    USERS |o..o{ ACTIVITY_LOGS : "performs"
    USERS ||..o{ NOTIFICATIONS : "receives"
    TICKETS ||..o{ COMMENTS : "has"
    TICKETS |o..o{ ACTIVITY_LOGS : "links to"
    TICKETS ||..o{ NOTIFICATIONS : "generates"

    USERS {
        uuid id PK
        text email
        text role
        text password_hash
    }

    TICKETS {
        uuid id PK
        uuid created_by FK
        uuid assigned_to FK
        text status
        ticket_priority priority
        integer comment_count
    }

    COMMENTS {
        uuid id PK
        uuid ticket_id FK
        uuid author_id FK
        varchar body
    }

    ACTIVITY_LOGS {
        bigint id PK
        uuid ticket_id FK
        uuid ticket_ref
        uuid actor_id FK
        text action
        jsonb meta
    }

    NOTIFICATIONS {
        uuid id PK
        uuid recipient_id FK
        uuid ticket_id FK
        text type
        boolean read
    }

    SCHEMA_MIGRATIONS {
        text version PK
        timestamptz applied_at
    }
```

## Tables and constraints

| Table | Fields and behavior |
| --- | --- |
| `users` | UUID, name, email, bcrypt password hash, role, creation time, and update time. A unique index on `lower(email)` prevents case-only duplicates. Roles are `user` and `admin`. |
| `tickets` | UUID, title, description, category, priority, status, owner, optional assignee, comment count, resolution time, creation time, and update time. Defaults are `other`, `medium`, `open`, and zero comments. The API restricts assignment to admins. |
| `comments` | UUID, required ticket, nullable author, body up to 2,000 characters, creation time, and update time. |
| `activity_logs` | Identity-backed bigint, nullable ticket and actor relations, original ticket UUID, action, message, JSONB metadata, and creation time. `ticket_ref` stays available when the ticket is deleted. When the ticket FK is present, it must match `ticket_ref`. |
| `notifications` | UUID, required recipient and ticket, event type, message, read flag defaulting to false, and creation time. |
| `schema_migrations` | Applied version and timestamp. The runner uses this table to skip migrations that already ran. |

Timestamps use `timestamptz`. Public record IDs appear in the API as `_id` strings. The UUID columns use `gen_random_uuid()` by default. Priority is an ordered enum with `low`, `medium`, `high`, and `urgent`. Check constraints enforce permitted roles, ticket categories and statuses, text lengths, and a nonnegative comment count.

## Foreign keys and transactions

- Deleting a user clears their ticket owner, ticket assignee, comment author, and activity actor references. Their notifications are deleted.
- Deleting a ticket cascades to its comments and notifications. The activity logs retain the original ticket UUID and clear the live ticket reference.
- Ticket changes and their activity entries commit together. Comment creation also updates the ticket's comment count in that transaction. Notifications are delivered after commit.

## Indexes

- Ticket indexes cover owner and creation order, status and priority, priority on its own, assignee, and the global creation order.
- The comment index orders replies by ticket, creation time, and ID. Activity indexes support the per-ticket and global timelines and the live ticket relation.
- Notification indexes support newest-first lists for a recipient, unread lookups through a partial index, and deletion by ticket.
