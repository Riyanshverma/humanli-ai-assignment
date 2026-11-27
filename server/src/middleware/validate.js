const { z } = require('zod');
const ApiError = require('../utils/ApiError');

const idSchema = z.uuid('Invalid id');

// Validates and replaces the input with the parsed result, stripping unknown keys.
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);

  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(ApiError.badRequest('Validation failed', details));
  }

  req[source] = result.data;
  next();
};

const validateId = (param = 'id') => (req, res, next) => {
  if (!idSchema.safeParse(req.params[param]).success) {
    return next(ApiError.badRequest(`Invalid ${param}`));
  }
  next();
};

module.exports = { validate, validateId, idSchema };
