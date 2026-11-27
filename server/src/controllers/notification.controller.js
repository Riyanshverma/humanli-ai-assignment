const notificationService = require('../services/notification.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const data = await notificationService.listNotifications(req.user, {
    unreadOnly: req.query.unread === 'true',
  });
  res.json({ success: true, data: data.items, unread: data.unread });
});

const markRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markRead(req.params.id, req.user);
  res.json({ success: true, data: notification });
});

const markAllRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllRead(req.user);
  res.json({ success: true, data });
});

module.exports = { list, markRead, markAllRead };
