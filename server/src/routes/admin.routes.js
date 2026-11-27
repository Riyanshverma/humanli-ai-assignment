const express = require('express');
const controller = require('../controllers/admin.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/users', controller.listUsers);
router.get('/activity', controller.recentActivity);

module.exports = router;
