const db = require('../src/config/db');
const writeActivity = require('../src/events/activityLog');
const EVENTS = require('../src/events/eventTypes');
const { insertUser, findUserByEmail } = require('../src/services/auth.service');
const { ROLES, TICKET_STATUS: STATUS } = require('../src/utils/constants');

const accounts = [
  { name: 'Demo User 01', email: 'user.01@gmail.com', password: 'Demouser.01', role: ROLES.USER },
  { name: 'Demo User 02', email: 'user.02@gmail.com', password: 'Demouser.02', role: ROLES.USER },
  { name: 'Demo Admin 01', email: 'admin.01@gmail.com', password: 'Demoadmin.01', role: ROLES.ADMIN },
];

const tickets = [
  {
    id: '4311b394-dceb-4cea-8a13-343aa7810001',
    owner: 0,
    title: 'Cannot reset my password',
    description: 'The password reset link opens an expired-link page even when used immediately.',
    category: 'account',
    priority: 'high',
    status: STATUS.OPEN,
    daysAgo: 1,
    replies: [
      ['owner', 'I requested a new link and reproduced the same issue in a private window.'],
    ],
  },
  {
    id: '4311b394-dceb-4cea-8a13-343aa7810002',
    owner: 0,
    title: 'Charged twice for my subscription',
    description: 'My bank statement shows two charges for the same monthly subscription.',
    category: 'billing',
    priority: 'urgent',
    status: STATUS.IN_PROGRESS,
    daysAgo: 2,
    replies: [
      ['owner', 'Both payments show as completed on my statement.'],
      ['admin', 'I found both charges and am checking the refund with billing.'],
    ],
  },
  {
    id: '4311b394-dceb-4cea-8a13-343aa7810003',
    owner: 1,
    title: 'Dashboard loads slowly in the morning',
    description: 'The dashboard takes around ten seconds to load when I open it first thing.',
    category: 'technical',
    priority: 'medium',
    status: STATUS.RESOLVED,
    daysAgo: 3,
    replies: [
      ['admin', 'We updated the report query. Please try loading the dashboard again.'],
      ['owner', 'It now loads in about one second. Thanks for fixing it.'],
    ],
  },
  {
    id: '4311b394-dceb-4cea-8a13-343aa7810004',
    owner: 1,
    title: 'Add CSV export to saved reports',
    description: 'I would like to export saved reports to CSV for our monthly review.',
    category: 'feature_request',
    priority: 'low',
    status: STATUS.CLOSED,
    daysAgo: 5,
    replies: [
      ['admin', 'CSV export is available in the report menu. I sent the steps in this ticket.'],
    ],
  },
];

async function seedTicket(client, sample, owner, admin, now) {
  const { id, title, description, category, priority, status, daysAgo, replies } = sample;
  const hour = 60 * 60 * 1000;
  const start = now - daysAgo * 24 * hour;
  const atHour = (offset) => new Date(start + offset * hour);
  const createdAt = atHour(0);
  const hasStatusChange = status !== STATUS.OPEN;
  const updatedAt = atHour(replies.length + (hasStatusChange ? 2 : 1));
  const resolvedAt = status === STATUS.RESOLVED ? updatedAt : null;

  // Stable ticket IDs preserve edits on a rerun. The activity log preserves deletions.
  const { rowCount } = await client.query(
    `INSERT INTO tickets (
       id, title, description, category, priority, status, created_by, assigned_to,
       comment_count, resolved_at, created_at, updated_at
     )
     SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
     WHERE NOT EXISTS (
       SELECT 1 FROM activity_logs WHERE ticket_ref = $1 AND action = $13
     )
     ON CONFLICT (id) DO NOTHING`,
    [
      id, title, description, category, priority, status, owner.id,
      hasStatusChange ? admin.id : null, replies.length, resolvedAt, createdAt, updatedAt,
      EVENTS.TICKET_CREATED,
    ]
  );
  if (!rowCount) return;

  const ticket = { _id: id };
  await writeActivity(client, EVENTS.TICKET_CREATED, { ticket, actor: owner }, createdAt);
  if (hasStatusChange) {
    await writeActivity(client, EVENTS.TICKET_ASSIGNED, { ticket, actor: admin, assignee: admin }, atHour(1));
  }

  for (const [index, [author, body]] of replies.entries()) {
    const isAdminReply = author === 'admin';
    const actor = isAdminReply ? admin : owner;
    const recipient = isAdminReply ? owner : admin;
    const postedAt = atHour(index + 2);
    const { rows: [comment] } = await client.query(
      `INSERT INTO comments (ticket_id, author_id, body, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $4) RETURNING id AS "_id"`,
      [id, actor.id, body, postedAt]
    );
    await writeActivity(client, EVENTS.COMMENT_ADDED, { ticket, actor, comment }, postedAt);
    await client.query(
      `INSERT INTO notifications (recipient_id, ticket_id, type, message, created_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [recipient.id, id, EVENTS.COMMENT_ADDED, `${actor.name} commented on "${title}"`, postedAt]
    );
  }

  if (hasStatusChange) {
    await writeActivity(client, EVENTS.TICKET_STATUS_CHANGED, {
      ticket, actor: admin, from: STATUS.OPEN, to: status,
    }, updatedAt);
  }
  if (resolvedAt) {
    await writeActivity(client, EVENTS.TICKET_RESOLVED, { ticket, actor: admin }, resolvedAt);
  }
}

async function seed(client) {
  const actors = [];
  for (const account of accounts) {
    const user = await findUserByEmail(account.email, client) ||
      await insertUser(account, client) ||
      await findUserByEmail(account.email, client);
    if (user.role !== account.role) {
      throw new Error(`Cannot seed ${account.email}: the existing account has a different role`);
    }
    actors.push({ id: user._id, name: user.name });
  }

  const admin = actors[2];
  const now = Date.now();
  for (const ticket of tickets) {
    await seedTicket(client, ticket, actors[ticket.owner], admin, now);
  }
}

if (require.main === module) {
  (async () => {
    if (process.argv.length !== 2) throw new Error('Usage: npm run seed');
    db.connectDB();
    await db.transaction(seed);
    console.log('Demo accounts and tickets are ready');
  })().catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  }).finally(db.closeDB);
}

module.exports = { seed };
