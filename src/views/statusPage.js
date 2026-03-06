/**
 * Professional HTML status page for backend root (GET /).
 * Shown when client accepts text/html (e.g. browser). Avoids "Bad Gateway" by always responding.
 */
function getStatusPage(data) {
  const {
    name = 'GymPoint API',
    description = 'Node.js + Express backend',
    version = '1.0.0',
    status = 'running',
    environment = 'development',
    database = 'disconnected',
    email_configured = false,
    razorpay_configured = false,
    timestamp = new Date().toISOString(),
    uptime_seconds = 0,
  } = data;

  const statusColor = status === 'running' ? '#22c55e' : '#ef4444';
  const dbColor = database === 'connected' ? '#22c55e' : '#f59e0b';
  const uptimeStr = uptime_seconds >= 60
    ? `${Math.floor(uptime_seconds / 60)}m ${uptime_seconds % 60}s`
    : `${uptime_seconds}s`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${name} – Status</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #e2e8f0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
      line-height: 1.6;
    }
    .card {
      background: rgba(30, 41, 59, 0.8);
      border: 1px solid rgba(71, 85, 105, 0.5);
      border-radius: 1rem;
      max-width: 520px;
      width: 100%;
      overflow: hidden;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
    }
    .header {
      padding: 1.75rem 1.5rem;
      border-bottom: 1px solid rgba(71, 85, 105, 0.5);
      text-align: center;
    }
    .logo {
      font-size: 1.75rem;
      font-weight: 700;
      color: #fff;
      margin-bottom: 0.25rem;
    }
    .tagline { font-size: 0.875rem; color: #94a3b8; }
    .badge {
      display: inline-block;
      margin-top: 0.75rem;
      padding: 0.35rem 0.75rem;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      background: ${statusColor}22;
      color: ${statusColor};
      border: 1px solid ${statusColor}44;
    }
    .body { padding: 1.5rem; }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.65rem 0;
      border-bottom: 1px solid rgba(71, 85, 105, 0.3);
      font-size: 0.9rem;
    }
    .row:last-child { border-bottom: none; }
    .label { color: #94a3b8; }
    .value { font-weight: 500; }
    .ok { color: #22c55e; }
    .warn { color: #f59e0b; }
    .foot {
      padding: 1rem 1.5rem;
      background: rgba(15, 23, 42, 0.5);
      font-size: 0.8rem;
      color: #64748b;
      text-align: center;
    }
    .foot a { color: #38bdf8; text-decoration: none; }
    .foot a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="logo">${name}</div>
      <div class="tagline">${description}</div>
      <span class="badge">Server ${status}</span>
    </div>
    <div class="body">
      <div class="row">
        <span class="label">Status</span>
        <span class="value ok">● Running</span>
      </div>
      <div class="row">
        <span class="label">Database</span>
        <span class="value ${database === 'connected' ? 'ok' : 'warn'}">${database === 'connected' ? '● Connected' : '○ Disconnected'}</span>
      </div>
      <div class="row">
        <span class="label">Email (SMTP)</span>
        <span class="value ${email_configured ? 'ok' : 'warn'}">${email_configured ? '● Configured' : '○ Not configured'}</span>
      </div>
      <div class="row">
        <span class="label">Razorpay</span>
        <span class="value ${razorpay_configured ? 'ok' : 'warn'}">${razorpay_configured ? '● Configured' : '○ Not configured'}</span>
      </div>
      <div class="row">
        <span class="label">Environment</span>
        <span class="value">${environment}</span>
      </div>
      <div class="row">
        <span class="label">Version</span>
        <span class="value">${version}</span>
      </div>
      <div class="row">
        <span class="label">Uptime</span>
        <span class="value">${uptimeStr}</span>
      </div>
      <div class="row">
        <span class="label">Time (UTC)</span>
        <span class="value">${timestamp}</span>
      </div>
    </div>
    <div class="foot">
      <a href="/live">GET /live</a> (liveness) &middot; <a href="/health">GET /health</a> &middot; <a href="/">JSON</a>
    </div>
  </div>
</body>
</html>`;
}

module.exports = { getStatusPage };
