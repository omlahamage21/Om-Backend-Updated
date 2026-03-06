require('dotenv').config();

module.exports = {
  port: parseInt(process.env.PORT || '8000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  secretKey: process.env.SECRET_KEY || 'change_me',
  accessTokenExpireMinutes: parseInt(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || '60', 10),
  corsOrigins: process.env.BACKEND_CORS_ORIGINS
    ? process.env.BACKEND_CORS_ORIGINS.split(',').map((s) => s.trim())
    : ['http://localhost:5173'],
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017',
  mongodbDbName: process.env.MONGODB_DB_NAME || 'gympoint',
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
};
