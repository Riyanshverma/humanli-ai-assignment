/**
 * A small in-process event bus.
 *
 * Services publish events after the database commits. A failing listener
 * cannot undo the write or its activity log.
 *
 * I didn't use Node's EventEmitter directly because its listeners are
 * synchronous and an async listener that throws ends up as an unhandled
 * rejection. Keeping track of pending work also gives the tests a way to
 * wait for side effects (see `idle()`).
 */
class EventBus {
  constructor() {
    this.listeners = new Map();
    this.pending = new Set();
  }

  subscribe(eventName, handler) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, []);
    }
    this.listeners.get(eventName).push(handler);
  }

  publish(eventName, payload) {
    const handlers = this.listeners.get(eventName) || [];
    const event = { name: eventName, payload, occurredAt: new Date() };

    handlers.forEach((handler) => {
      const job = Promise.resolve()
        .then(() => handler(event))
        .catch((err) => {
          console.error(`[events] "${eventName}" handler ${handler.name || '(anonymous)'} failed:`, err.message);
        })
        .finally(() => this.pending.delete(job));

      this.pending.add(job);
    });
  }

  // resolves once every listener that is currently running has finished
  async idle() {
    while (this.pending.size > 0) {
      await Promise.all([...this.pending]);
    }
  }

  clear() {
    this.listeners.clear();
  }
}

module.exports = new EventBus();
