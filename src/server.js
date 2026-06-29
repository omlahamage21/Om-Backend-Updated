const app = require('./app');
const config = require('./config');
const db = require('./db');

const port = config.port;
// Bind to 0.0.0.0 when PORT is set by platform (Railway, Render, etc.) or in production, so proxy can reach the app
const host = process.env.PORT ? '0.0.0.0' : (config.nodeEnv === 'production' ? '0.0.0.0' : 'localhost');

function logBanner() {
  const line = '═'.repeat(52);
  console.log('\n' + line);
  console.log('  GymPoint API');
  console.log('  Node.js + Express + MongoDB');
  console.log(line);
  console.log('  Environment  : ' + config.nodeEnv);
  console.log('  Port         : ' + port);
  console.log('  Listen       : ' + host + ' (0.0.0.0 = accept external connections)');
  console.log('  Database     : MongoDB (' + config.mongodbDbName + ')');
  console.log(line + '\n');
}

function logReady() {
  console.log('  ✓ Server listening on http://' + host + ':' + port);
  console.log('  ✓ Trust proxy enabled (Cloudflare/reverse proxy)');
  console.log('  ✓ Liveness: GET /live  |  Health: GET /health  |  API: GET /\n');
}

// Start HTTP server first so the process stays up (avoids 502 Bad Gateway behind Cloudflare).
// Database connects in background; if it fails, /health returns 503 and other routes return 503.
logBanner();
const server = app.listen(port, host, () => {
  logReady();
});

server.on('error', (err) => {
  console.error('  ✗ Server failed to start:', err.message);
  if (err.code === 'EADDRINUSE') {
    console.error('  Port ' + port + ' is already in use. Set PORT in env or stop the other process.');
  }
  process.exit(1);
});

db.connect()
  .then(async () => {
    console.log('  ✓ Database connected successfully');
    // Ensure indexes for OTP collection (TTL + lookup)
    try {
      const { ensureIndexes } = require('./models/EmailOtp');
      await ensureIndexes();
      console.log('  ✓ EmailOtp indexes ensured');
    } catch (err) {
      console.error('  ✗ Failed to ensure EmailOtp indexes:', err.message);
    }
  })
  .catch((err) => {
    console.error('  ✗ MongoDB connection failed:', err.message);
    console.error('  Check MONGODB_URI and network. API will return 503 until connected.');
  });
 