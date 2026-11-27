// Express 4 doesn't catch rejected promises, so wrap async route handlers
// and forward any error to the error middleware.
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
