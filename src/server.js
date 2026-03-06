const app = require('./app');
const config = require('./config');
const db = require('./db');

const port = config.port;
const host = config.nodeEnv === 'production' ? '0.0.0.0' : 'localhost';

function logBanner() {
  const line = '═'.repeat(52);
  console.log('\n' + line);
  console.log('  GymPoint API');
  console.log('  Node.js + Express + MongoDB');
  console.log(line);
  console.log('  Environment  : ' + config.nodeEnv);
  console.log('  Port         : ' + port);
  console.log('  Database     : MongoDB (' + config.mongodbDbName + ')');
  console.log(line + '\n');
}

function logReady() {
  console.log('  ✓ Server listening on http://' + host + ':' + port);
  console.log('  ✓ Trust proxy enabled (Cloudflare/reverse proxy)');
  console.log('  ✓ Health: GET /health  |  API info: GET /\n');
}

// Start HTTP server first so the process stays up (avoids 502 Bad Gateway behind Cloudflare).
// Database connects in background; if it fails, /health returns 503 and other routes return 503.
logBanner();
app.listen(port, host, () => {
  logReady();
});

db.connect()
  .then(() => {
    console.log('  ✓ Database connected successfully');
  })
  .catch((err) => {
    console.error('  ✗ MongoDB connection failed:', err.message);
    console.error('  Check MONGODB_URI and network. API will return 503 until connected.');
  });
 