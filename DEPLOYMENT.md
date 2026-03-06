# Backend deployment guide (fix 502 Bad Gateway)

When you see **502 Bad Gateway** after deploying (e.g. behind Cloudflare), the proxy cannot get a valid response from your Node server. Use this checklist.

## 1. Set environment variables on your host

| Variable       | Required | Notes |
|----------------|----------|--------|
| `PORT`         | **Yes**  | Your platform (Railway, Render, etc.) sets this. **Do not** override unless needed. The app listens on this port. |
| `NODE_ENV`     | Yes      | Set to `production` on deploy. |
| `MONGODB_URI`  | **Yes**  | Connection string for MongoDB. Must be reachable from the host (e.g. MongoDB Atlas with IP/allowlist). |
| `SECRET_KEY`   | Yes      | Long random string for JWT. |
| Others         | As needed | See `.env.example` for CORS, email, Razorpay, etc. |

## 2. Start command

Use:

```bash
npm start
```

which runs `node src/server.js`. Do **not** use `npm run dev` in production.

## 3. Binding (0.0.0.0)

The server **binds to `0.0.0.0`** when:

- `PORT` is set (typical on cloud platforms), or  
- `NODE_ENV=production`  

So the process accepts connections from the proxy. No code change needed if you set `PORT` and/or `NODE_ENV`.

## 4. Health / liveness

- **`GET /live`** – Returns 200 immediately, no DB. Use this for **liveness** or “is the process up?” checks (e.g. in Cloudflare or your host’s health check).
- **`GET /health`** – Returns 200 if DB is connected, 503 if not. Use for “is the app fully healthy?”.
- **`GET /`** – Status page (HTML in browser, JSON for API).

If your host or Cloudflare has a **health check URL**, set it to:

```text
https://your-backend-domain.com/live
```

so 502 is not caused by a slow or failing `/health` or `/`.

## 5. Cloudflare

- **Origin URL**: Must be your **backend** URL and port (e.g. `https://your-backend.onrender.com` or your server IP and port). Do not point Cloudflare to the frontend.
- **SSL**: Usually “Full” or “Full (strict)”.
- **Health check** (if available): Use `/live` as above.

## 6. Check logs after deploy

On your host (Railway, Render, etc.):

1. Confirm the process **started** (e.g. “Server listening on http://0.0.0.0:XXXX”).
2. If you see **“MongoDB connection failed”**, fix `MONGODB_URI` and network (Atlas allowlist, etc.). The server still runs and `/live` returns 200; `/health` and API will return 503 until DB is connected.
3. If you see **“Port X is already in use”**, do not set `PORT` to a port already used, or stop the other process.

## 7. Quick test

From your machine:

```bash
curl -s https://your-backend-domain.com/live
# Expect: {"status":"ok","message":"Server is running"}
```

Then open in a browser:

```text
https://your-backend-domain.com/
```

You should see the HTML status page. If `curl /live` fails or the page does not load, the process is not running or not reachable (wrong URL, firewall, or proxy config).
