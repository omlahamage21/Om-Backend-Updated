const config = require('../config');

function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Internal server error';

  if (config.nodeEnv === 'production') {
    console.error(statusCode, message);
  } else {
    console.error(err);
  }

  res.status(statusCode).json({
    detail: message,
    ...(config.nodeEnv !== 'production' && err.stack && { stack: err.stack }),
  });
}

module.exports = errorHandler;
