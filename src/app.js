const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const config = require('./config');
const errorHandler = require('./middleware/errorHandler');
const db = require('./db');
const { isEmailConfigured } = require('./services/emailService');
let isRazorpayConfigured = () => false;
try {
  isRazorpayConfigured = require('./controllers/razorpayController').isRazorpayConfigured;
} catch (_) {
  // Razorpay controller may fail to load in some environments
}
const { getStatusPage } = require('./views/statusPage');
const pkg = require('../package.json');

const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const gymRoutes = require('./routes/gym');
const userRoutes = require('./routes/users');
const memberRoutes = require('./routes/members');
const trainerRoutes = require('./routes/trainers');
const membershipRoutes = require('./routes/memberships');
const paymentRoutes = require('./routes/payments');
const inquiryRoutes = require('./routes/inquiries');
const plansRoutes = require('./routes/plans');
const ticketsRoutes = require('./routes/tickets');
const aiRoutes = require('./routes/ai');
const razorpayRoutes = require('./routes/razorpay');
const apiRazorpayAliases = require('./routes/apiRazorpayAliases');
const testimonialsRoutes = require('./routes/testimonials');
const auditRoutes = require('./routes/audit');
const operationsRoutes = require('./routes/operations');
const gymOpsRoutes = require('./routes/gymOps');
const websiteRoutes = require('./routes/website');
const approvalsRoutes = require('./routes/approvals');
const salesRoutes = require('./routes/sales');
const couponsRoutes = require('./routes/coupons');
const platformInvoiceRoutes = require('./routes/platformInvoice');

const app = express();

// Required when behind Cloudflare or other reverse proxy (fixes 502 / connection issues)
app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));
app.use(cors({ origin: config.corsOrigins, credentials: true }));
// Increase body limit to support base64 image uploads (profile avatar).
// Frontend also enforces a max file size, but base64 expands payload size.
app.use(express.json({ limit: '12mb' }));

app.use(mongoSanitize());

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.rateLimitMax,
  message: { detail: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.nodeEnv === 'development' && process.env.RATE_LIMIT_DISABLED === 'true',
});
app.use(limiter);

// Liveness: no DB, no deps. Use for load balancer / proxy health checks (avoids 502).
app.get('/live', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'Server is running' });
});

app.get('/', async (req, res) => {
  const dbConnected = await db.isConnected();
  const acceptsHtml = req.get('Accept') && req.get('Accept').includes('text/html');

  if (acceptsHtml) {
    const html = getStatusPage({
      name: pkg.name,
      description: pkg.description,
      version: pkg.version,
      status: 'running',
      environment: config.nodeEnv,
      database: dbConnected ? 'connected' : 'disconnected',
      email_configured: isEmailConfigured(),
      razorpay_configured: isRazorpayConfigured(),
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.floor(process.uptime()),
    });
    res.type('html').send(html);
    return;
  }

  res.json({
    name: pkg.name,
    description: pkg.description,
    version: pkg.version,
    status: 'running',
    environment: config.nodeEnv,
    database: dbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
    endpoints: {
      live: 'GET /live (liveness, no DB)',
      health: 'GET /health',
      login: 'POST /login',
      register: 'POST /register',
      auth: 'GET /auth/google, GET /auth/google/callback, PATCH /auth/onboarding',
      profile: 'GET /profile, PATCH /profile, POST /profile/change-password',
      gym: 'POST /gym/create, GET /gym/list, PUT /gym/:id, GET /gym/dashboard',
      users: 'GET /users/list, PUT /users/:id',
      plans: 'GET /plans/public, GET/POST/PUT/DELETE /plans',
      tickets: 'POST /tickets, POST /tickets/contact, GET /tickets, GET/PATCH /tickets/:id',
      razorpay:
        'POST /razorpay/create-order, POST /razorpay/verify, GET /razorpay/payments (aliases: POST /api/create-order, POST /api/verify-payment)',
      members: '/members/*',
      memberships: '/membership/*',
      payments: '/payment/*',
      inquiries: '/inquiry/*',
      ai: '/ai/*',
    },
  });
});

app.get('/health', async (req, res) => {
  const dbConnected = await db.isConnected();
  const status = dbConnected ? 'ok' : 'degraded';
  const code = dbConnected ? 200 : 503;
  const acceptsHtml = req.get('Accept') && req.get('Accept').includes('text/html');

  if (acceptsHtml) {
    const html = getStatusPage({
      name: 'GymPoint API – Health',
      description: 'Service health check',
      version: pkg.version,
      status: dbConnected ? 'running' : 'degraded',
      environment: config.nodeEnv,
      database: dbConnected ? 'connected' : 'disconnected',
      email_configured: isEmailConfigured(),
      razorpay_configured: isRazorpayConfigured(),
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.floor(process.uptime()),
    });
    res.status(code).type('html').send(html);
    return;
  }

  res.status(code).json({
    status,
    database: dbConnected ? 'connected' : 'disconnected',
    email_configured: isEmailConfigured(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/', authRoutes);
app.use('/', profileRoutes);
app.use('/gym', gymRoutes);
app.use('/users', userRoutes);
app.use('/members', memberRoutes);
app.use('/trainers', trainerRoutes);
app.use('/membership', membershipRoutes);
app.use('/payment', paymentRoutes);
app.use('/inquiry', inquiryRoutes);
app.use('/plans', plansRoutes);
app.use('/tickets', ticketsRoutes);
app.use('/audit', auditRoutes);
app.use('/ops', operationsRoutes);
app.use('/gym-ops', gymOpsRoutes);
app.use('/website', websiteRoutes);
app.use('/approvals', approvalsRoutes);
app.use('/sales', salesRoutes);
app.use('/coupons', couponsRoutes);
app.use('/platform', platformInvoiceRoutes);
app.use('/ai', aiRoutes);
app.use('/razorpay', razorpayRoutes);
app.use('/api', apiRazorpayAliases);
app.use('/testimonials', testimonialsRoutes);

// 404 handler for undefined routes
app.use((req, res) => {
  console.error(`[404] User attempted to access non-existent route: ${req.method} ${req.path}`);
  res.status(404).json({
    detail: `Route not found: ${req.method} ${req.path}`,
    path: req.path,
    method: req.method,
  });
});

app.use(errorHandler);

module.exports = app;
