require('dotenv').config();

function trim(s) {
  return typeof s === 'string' ? s.trim() : '';
}

module.exports = {
  port: parseInt(process.env.PORT || '8000', 10),
  nodeEnv: trim(process.env.NODE_ENV) || 'development',
  secretKey: trim(process.env.SECRET_KEY) || 'change_me',
  accessTokenExpireMinutes: parseInt(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || '60', 10),
  corsOrigins: process.env.BACKEND_CORS_ORIGINS
    ? process.env.BACKEND_CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
    : ['http://localhost:5173'],
  mongodbUri: trim(process.env.MONGODB_URI) || 'mongodb://localhost:27017',
  mongodbDbName: trim(process.env.MONGODB_DB_NAME) || 'gympoint',
  /** Per IP per window (see app.js). SPAs + auth polling burn through low limits; dev default is lenient. */
  rateLimitMax: parseInt(
    process.env.RATE_LIMIT_MAX ||
      (trim(process.env.NODE_ENV) === 'production' ? '300' : '5000'),
    10,
  ),
  smtpHost: trim(process.env.SMTP_HOST) || 'smtp.gmail.com',
  smtpPort: parseInt(process.env.SMTP_PORT || '587', 10),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: trim(process.env.SMTP_USER) || '',
  smtpPass: (trim(process.env.SMTP_PASS) || '').replace(/\s+/g, ''),
  emailFrom: trim(process.env.EMAIL_FROM) || '',
  supportEmailTo: trim(process.env.SUPPORT_EMAIL_TO) || trim(process.env.SMTP_USER) || trim(process.env.EMAIL_FROM) || '',
  appBaseUrl: (trim(process.env.APP_BASE_URL) || 'http://localhost:5173').replace(/\/$/, ''),
  googleClientId: trim(process.env.GOOGLE_CLIENT_ID) || '',
  googleClientSecret: trim(process.env.GOOGLE_CLIENT_SECRET) || '',
  backendPublicUrl: (trim(process.env.BACKEND_PUBLIC_URL) || 'http://localhost:8000').replace(/\/$/, ''),
  razorpayKeyId: trim(process.env.RAZORPAY_KEY_ID) || '',
  razorpayKeySecret: trim(process.env.RAZORPAY_KEY_SECRET) || '',
  cloudinaryCloudName: trim(process.env.CLOUDINARY_CLOUD_NAME) || '',
  cloudinaryApiKey: trim(process.env.CLOUDINARY_API_KEY) || '',
  cloudinaryApiSecret: trim(process.env.CLOUDINARY_API_SECRET) || '',
  cloudinaryFolder: trim(process.env.CLOUDINARY_FOLDER) || 'gympoint/profiles',
};
