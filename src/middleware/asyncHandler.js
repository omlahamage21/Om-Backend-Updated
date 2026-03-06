/**
 * Wraps async route handlers so rejected promises are passed to next(err).
 * Express 4 does not catch async errors by default.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
