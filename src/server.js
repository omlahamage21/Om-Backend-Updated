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
  console.log('  ✓ Database connected successfully');
  console.log('  ✓ Security: Helmet, rate-limit, mongo-sanitize enabled');
  console.log('  ✓ Validation: Joi schemas active');
  console.log('  ✓ Server listening on http://' + host + ':' + port);
  console.log('  ✓ Health check: GET /health');
  console.log('  ✓ API info: GET /\n');
}

db.connect()
  .then(() => {
    logBanner();
    app.listen(port, host, () => {
      logReady();
    });
  })
  .catch((err) => {
    console.error('\n  ✗ Failed to connect to MongoDB:', err.message);
    console.error('  Check MONGODB_URI and network.\n');
    process.exit(1);
  });
