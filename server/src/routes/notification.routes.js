const express = require('express');
const controller = require('../controllers/notification.controller');
const { authenticate } = require('../middleware/auth');
const { validateId } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.list);
router.patch('/read-all', controller.markAllRead);
router.patch('/:id/read', validateId('id'), controller.markRead);

module.exports = router;
