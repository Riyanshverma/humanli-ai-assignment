const express = require('express');
const db = require('../config/db');

const router = express.Router();

router.get('/health', async (req, res) => {
  try {
    await db.query({ text: 'SELECT 1', query_timeout: 2000 });
    res.json({ status: 'ok', uptime: process.uptime() });
  } catch {
    res.status(503).json({ status: 'error', uptime: process.uptime() });
  }
});

router.use('/auth', require('./auth.routes'));
router.use('/tickets', require('./ticket.routes'));
router.use('/notifications', require('./notification.routes'));
router.use('/admin', require('./admin.routes'));

module.exports = router;
