const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { findUserById } = require('../services/auth.service');
const { idSchema } = require('./validate');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw ApiError.unauthorized();
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    throw ApiError.unauthorized(
      err.name === 'TokenExpiredError' ? 'Session expired, please log in again' : 'Invalid token'
    );
  }

  // Look the user up instead of trusting the role inside the token, so a
  // deleted account or a role change takes effect straight away.
  if (!idSchema.safeParse(decoded?.sub).success) {
    throw ApiError.unauthorized('Invalid token');
  }
  const user = await findUserById(decoded.sub);
  if (!user) {
    throw ApiError.unauthorized('Account no longer exists');
  }

  req.user = { id: user._id, name: user.name, email: user.email, role: user.role };
  next();
});

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(ApiError.forbidden());
  }
  next();
};

module.exports = { authenticate, authorize };
