const db = require('../../config/db');
const { insertNotifications } = require('../../services/notification.service');
const EVENTS = require('../eventTypes');
const { ROLES, TICKET_STATUS } = require('../../utils/constants');

const sameId = (a, b) => String(a) === String(b);

async function notify(recipients, { ticket, type, message, actor }) {
  const unique = [...new Set(recipients.filter(Boolean).map(String))].filter(
    // nobody needs a notification about their own action
    (id) => !sameId(id, actor.id)
  );
  if (unique.length === 0) return;

  await insertNotifications(unique, ticket._id, type, message);
}

async function adminIds() {
  const { rows } = await db.query('SELECT id FROM users WHERE role = $1', [ROLES.ADMIN]);
  return rows.map((admin) => admin.id);
}

module.exports = function registerNotifications(bus) {
  bus.subscribe(EVENTS.TICKET_CREATED, async function notifyAdminsOfNewTicket({ payload }) {
    const { ticket, actor } = payload;
    await notify(await adminIds(), {
      ticket,
      actor,
      type: EVENTS.TICKET_CREATED,
      message: `New ${ticket.priority} priority ticket from ${actor.name}: "${ticket.title}"`,
    });
  });

  bus.subscribe(EVENTS.TICKET_UPDATED, async function notifyOwnerOfUpdate({ payload }) {
    const { ticket, actor, changes } = payload;
    // only interesting for the owner when someone else (an admin) made the change
    if (actor.role !== ROLES.ADMIN) return;
    await notify([ticket.createdBy], {
      ticket,
      actor,
      type: EVENTS.TICKET_UPDATED,
      message: `${actor.name} updated ${Object.keys(changes).join(', ')} on "${ticket.title}"`,
    });
  });

  bus.subscribe(EVENTS.TICKET_STATUS_CHANGED, async function notifyOwnerOfStatus({ payload }) {
    const { ticket, actor, to } = payload;
    // the resolved event sends its own, friendlier message
    if (to === TICKET_STATUS.RESOLVED) return;
    await notify([ticket.createdBy], {
      ticket,
      actor,
      type: EVENTS.TICKET_STATUS_CHANGED,
      message: `"${ticket.title}" is now ${to.replace('_', ' ')}`,
    });
  });

  bus.subscribe(EVENTS.TICKET_RESOLVED, async function notifyOwnerOfResolution({ payload }) {
    const { ticket, actor } = payload;
    await notify([ticket.createdBy], {
      ticket,
      actor,
      type: EVENTS.TICKET_RESOLVED,
      message: `Your ticket "${ticket.title}" has been resolved`,
    });
  });

  bus.subscribe(EVENTS.TICKET_ASSIGNED, async function notifyAssignee({ payload }) {
    const { ticket, actor, assignee } = payload;
    if (!assignee) return;
    await notify([assignee.id], {
      ticket,
      actor,
      type: EVENTS.TICKET_ASSIGNED,
      message: `${actor.name} assigned "${ticket.title}" to you`,
    });
  });

  bus.subscribe(EVENTS.COMMENT_ADDED, async function notifyOtherSide({ payload }) {
    const { ticket, actor } = payload;

    let recipients;
    if (sameId(actor.id, ticket.createdBy)) {
      // owner replied - tell whoever is handling it, or every admin if nobody is yet
      recipients = ticket.assignedTo ? [ticket.assignedTo] : await adminIds();
    } else {
      recipients = [ticket.createdBy];
    }

    await notify(recipients, {
      ticket,
      actor,
      type: EVENTS.COMMENT_ADDED,
      message: `${actor.name} commented on "${ticket.title}"`,
    });
  });
};
