import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';

const PORT = 4100;
const BASE = `http://127.0.0.1:${PORT}/api/v1`;
const checks = [];

function check(name, ok, detail = '') {
  checks.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) process.exitCode = 1;
}

async function waitForHealth(child) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`API exited early with code ${child.exitCode}`);
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) return await res.json();
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('API did not become healthy within 20s');
}

async function post(path, body, token) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

const child = spawn('node', ['dist/main.js'], {
  cwd: 'apps/api',
  env: { ...process.env, NODE_ENV: 'development', API_HOST: '127.0.0.1', API_PORT: String(PORT) },
  stdio: 'ignore',
});

try {
  const health = await waitForHealth(child);
  check('health reports sandbox/not_configured', health.status === 'sandbox' && health.database === 'not_configured', JSON.stringify(health));

  const login = await post('/auth/login', { email: 'admin@example.com', password: process.env.SEED_ADMIN_PASSWORD ?? 'Admin123!' });
  check('admin login', login.status === 201 && Boolean(login.data.accessToken), `status=${login.status}`);

  const otpReq = await post('/auth/otp/request', { mobile: '+639175550142' });
  check('OTP request returns sandbox code', otpReq.status === 201 && /^\d{6}$/.test(otpReq.data.sandboxCode ?? ''), `status=${otpReq.status}`);

  const otpVerify = await post('/auth/otp/verify', { mobile: '+639175550142', code: otpReq.data.sandboxCode });
  check('OTP verify issues borrower token', otpVerify.status === 201 && Boolean(otpVerify.data.accessToken), `status=${otpVerify.status}`);

  const quote = await post('/pricing/quote', {
    entityId: 'ent_sec_sample',
    productId: 'prod_salary_sec',
    amountPeso: 20000,
    months: 6,
  }, otpVerify.data.accessToken);
  check(
    'pricing quote ₱20,000×6mo totals ₱21,600.00',
    quote.status === 201 && quote.data.totalPayablePeso === '21600.00',
    `status=${quote.status} total=${quote.data.totalPayablePeso}`,
  );

  // Signature-verified provider webhook (demo secret from apps/api/.env).
  const webhookSecret = process.env.PAYMONGO_WEBHOOK_SECRET ?? 'whsec_demo_test_only';
  const payload = JSON.stringify({
    data: {
      id: 'evt_smoke_1',
      type: 'checkout_session.payment.paid',
      data: { id: 'cs_smoke', attributes: { livemode: false, reference_number: 'pay_missing_smoke' } },
    },
  });
  const t = Math.floor(Date.now() / 1000);
  const sig = createHmac('sha256', webhookSecret).update(`${t}.${payload}`).digest('hex');
  const webhookRes = await fetch(`${BASE}/payments/webhooks/paymongo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'paymongo-signature': `t=${t},te=${sig},li=` },
    body: payload,
  });
  check(
    'signed checkout webhook with unmatched ref rejected',
    webhookRes.status === 401,
    `status=${webhookRes.status}`,
  );

  const tamperedRes = await fetch(`${BASE}/payments/webhooks/paymongo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'paymongo-signature': `t=${t},te=${sig},li=` },
    body: `${payload} `,
  });
  check('tampered webhook rejected', tamperedRes.status === 401, `status=${tamperedRes.status}`);
} catch (err) {
  check('smoke run completed', false, err instanceof Error ? err.message : String(err));
} finally {
  child.kill('SIGTERM');
  await new Promise((resolve) => {
    const timer = setTimeout(() => { child.kill('SIGKILL'); resolve(); }, 5000);
    child.once('exit', () => { clearTimeout(timer); resolve(); });
  });
}

console.log(JSON.stringify({ smoke: process.exitCode ? 'failed' : 'passed', checks: checks.length, failed: checks.filter((c) => !c.ok).length }));
