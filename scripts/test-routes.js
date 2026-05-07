/**
 * Test all API routes. Run with: node scripts/test-routes.js
 * Requires the server to be running on port 8000 (npm run dev in another terminal).
 */
const BASE = 'http://localhost:8000';

async function request(method, path, body = null, token = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  if (token) opts.headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, opts);
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = text;
  }
  return { status: res.status, data };
}

async function run() {
  const results = [];
  let token = null;

  console.log('\n--- GymPoint API route tests ---\n');

  try {
    // 1. GET /
    const r1 = await request('GET', '/');
    const ok1 = r1.status === 200 && r1.data && r1.data.status === 'running';
    results.push({ name: 'GET /', status: r1.status, ok: ok1, detail: r1.data?.database ?? r1.data?.detail });
    console.log(ok1 ? '✓ GET /' : '✗ GET /', r1.status, ok1 ? '' : r1.data);

    // 2. GET /health
    const r2 = await request('GET', '/health');
    const ok2 = r2.status === 200 && r2.data?.status === 'ok';
    results.push({ name: 'GET /health', status: r2.status, ok: ok2, detail: r2.data?.database ?? r2.data?.detail });
    console.log(ok2 ? '✓ GET /health' : '✗ GET /health', r2.status, r2.data?.database ?? '');

    // 2b. GET /plans/public (marketing pricing; no auth)
    const r2b = await request('GET', '/plans/public');
    const ok2b = r2b.status === 200 && Array.isArray(r2b.data);
    results.push({ name: 'GET /plans/public', status: r2b.status, ok: ok2b, detail: ok2b ? `count: ${r2b.data.length}` : '' });
    console.log(ok2b ? '✓ GET /plans/public' : '✗ GET /plans/public', r2b.status, ok2b ? `(${r2b.data.length} plans)` : r2b.data);

    // 3. POST /login (seed user)
    const r3 = await request('POST', '/login', { email: 'admin@gympoint.com', password: 'GymPoint@123' });
    const ok3 = r3.status === 200 && r3.data?.token && r3.data?.user;
    if (ok3) token = r3.data.token;
    results.push({ name: 'POST /login', status: r3.status, ok: ok3, detail: ok3 ? `user: ${r3.data.user?.name}` : r3.data?.detail });
    console.log(ok3 ? '✓ POST /login' : '✗ POST /login', r3.status, ok3 ? `user: ${r3.data.user?.name}` : r3.data?.detail || r3.data);

    // 4. POST /login (invalid credentials; body valid so we get 401 not 400)
    const r4 = await request('POST', '/login', { email: 'wrong@x.com', password: 'wrongpass' });
    const ok4 = r4.status === 401;
    results.push({ name: 'POST /login (invalid → 401)', status: r4.status, ok: ok4 });
    console.log(ok4 ? '✓ POST /login invalid → 401' : '✗ POST /login invalid', r4.status);

    // 5. GET /profile (no token → 401)
    const r5a = await request('GET', '/profile');
    const ok5a = r5a.status === 401;
    results.push({ name: 'GET /profile (no token → 401)', status: r5a.status, ok: ok5a });
    console.log(ok5a ? '✓ GET /profile no token → 401' : '✗ GET /profile no token', r5a.status);

    // 6. GET /profile (with token)
    if (token) {
      const r6 = await request('GET', '/profile', null, token);
      const ok6 = r6.status === 200 && r6.data?.email;
      results.push({ name: 'GET /profile (with token)', status: r6.status, ok: ok6 });
      console.log(ok6 ? '✓ GET /profile' : '✗ GET /profile', r6.status, ok6 ? r6.data?.name : r6.data?.detail);
    }

    // 7. GET /gym/dashboard (with token)
    if (token) {
      const r7 = await request('GET', '/gym/dashboard', null, token);
      const ok7 = r7.status === 200 && typeof r7.data?.total_members === 'number';
      results.push({ name: 'GET /gym/dashboard', status: r7.status, ok: ok7 });
      console.log(ok7 ? '✓ GET /gym/dashboard' : '✗ GET /gym/dashboard', r7.status, ok7 ? '' : r7.data?.detail);
    }

    // 8. POST /register (new user)
    const unique = `test-${Date.now()}@example.com`;
    const r8 = await request('POST', '/register', {
      name: 'Test User',
      email: unique,
      password: 'TestPass123',
      role: 'member',
    });
    const ok8 =
      r8.status === 201 &&
      ((r8.data?.requires_verification === true && r8.data?.email) || r8.data?.id);
    results.push({ name: 'POST /register', status: r8.status, ok: ok8, detail: ok8 ? '' : r8.data?.detail });
    console.log(ok8 ? '✓ POST /register' : '✗ POST /register', r8.status, ok8 ? '' : r8.data?.detail || r8.data);
  } catch (err) {
    console.error('Request failed:', err.message);
    results.push({ name: 'Request error', ok: false, detail: err.message });
  }

  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok).length;
  console.log('\n--- Result ---');
  console.log(`Passed: ${passed}, Failed: ${failed}, Total: ${results.length}\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run();
