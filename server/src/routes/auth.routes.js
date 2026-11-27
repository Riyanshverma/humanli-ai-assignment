const express = require('express');
const rateLimit = require('express-rate-limit');
const controller = require('../controllers/auth.controller');
const schemas = require('../validators/auth.validators');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const env = require('../config/env');

const router = express.Router();

// slow down password guessing; not applied in tests so they can log in freely
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: { success: false, message: 'Too many attempts, please try again in a few minutes' },
});

router.post('/register', authLimiter, validate(schemas.register), controller.register);
router.post('/login', authLimiter, validate(schemas.login), controller.login);
router.get('/me', authenticate, controller.me);

module.exports = router;
