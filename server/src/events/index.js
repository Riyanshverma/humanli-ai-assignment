const db = require('../config/db');
const eventBus = require('./eventBus');
const EVENTS = require('./eventTypes');
const writeActivity = require('./activityLog');
const registerNotifications = require('./handlers/notification.handler');

let registered = false;

function registerEventHandlers() {
  if (registered) return;
  registerNotifications(eventBus);
  registered = true;
}

async function withTicketEvents(work) {
  const events = [];
  const result = await db.transaction((client) => work(client, async (name, payload) => {
    await writeActivity(client, name, payload);
    events.push([name, payload]);
  }));

  for (const [name, payload] of events) {
    eventBus.publish(name, payload);
  }
  return result;
}

module.exports = { eventBus, EVENTS, registerEventHandlers, withTicketEvents };
