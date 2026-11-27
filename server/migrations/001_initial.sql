CREATE TYPE ticket_priority AS ENUM ('low', 'medium', 'high', 'urgent');

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(80) NOT NULL,
  email text NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE UNIQUE INDEX users_email_unique ON users (lower(email));

CREATE TABLE tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title varchar(150) NOT NULL CHECK (char_length(title) >= 5),
  description varchar(5000) NOT NULL CHECK (char_length(description) >= 10),
  category text NOT NULL DEFAULT 'other'
    CHECK (category IN ('technical', 'billing', 'account', 'feature_request', 'other')),
  priority ticket_priority NOT NULL DEFAULT 'medium',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  assigned_to uuid REFERENCES users (id) ON DELETE SET NULL,
  resolved_at timestamptz,
  comment_count integer NOT NULL DEFAULT 0 CHECK (comment_count >= 0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE INDEX tickets_owner_created_idx ON tickets (created_by, created_at DESC, id DESC);
CREATE INDEX tickets_status_priority_created_idx ON tickets (status, priority, created_at DESC);
CREATE INDEX tickets_priority_created_idx ON tickets (priority, created_at DESC);
CREATE INDEX tickets_assignee_idx ON tickets (assigned_to);
CREATE INDEX tickets_created_idx ON tickets (created_at DESC, id DESC);

CREATE TABLE comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
  author_id uuid REFERENCES users (id) ON DELETE SET NULL,
  body varchar(2000) NOT NULL CHECK (char_length(body) > 0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE INDEX comments_ticket_created_idx ON comments (ticket_id, created_at, id);

CREATE TABLE activity_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ticket_id uuid REFERENCES tickets (id) ON DELETE SET NULL,
  -- Keep the original ticket's identity after the foreign key is cleared.
  ticket_ref uuid NOT NULL,
  actor_id uuid REFERENCES users (id) ON DELETE SET NULL,
  action text NOT NULL,
  message text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (ticket_id IS NULL OR ticket_id = ticket_ref)
);

CREATE INDEX activity_ticket_created_idx ON activity_logs (ticket_ref, created_at, id);
CREATE INDEX activity_ticket_fk_idx ON activity_logs (ticket_id) WHERE ticket_id IS NOT NULL;
CREATE INDEX activity_created_idx ON activity_logs (created_at DESC, id DESC);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  ticket_id uuid NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
  type text NOT NULL,
  message text NOT NULL,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE INDEX notifications_recipient_created_idx ON notifications (recipient_id, created_at DESC, id DESC);
CREATE INDEX notifications_unread_idx ON notifications (recipient_id, created_at DESC, id DESC) WHERE NOT read;
CREATE INDEX notifications_ticket_idx ON notifications (ticket_id);
