const BASE = 'http://localhost:4000/api';
const EMAIL = `smoke+${Date.now()}@example.com`;
const PASSWORD = 'correct-horse-battery';

const results = [];
let anyBodyHasPasswordHash = false;

async function send(name, expected, path, options) {
  const res = await fetch(`${BASE}${path}`, options);
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }

  if (text.includes('passwordHash')) {
    anyBodyHasPasswordHash = true;
  }

  const actualCode = body?.error?.code ?? (body?.success ? 'OK' : 'UNKNOWN');
  const pass = res.status === expected.status && actualCode === expected.code;

  results.push({
    request: name,
    expected: `${expected.status} ${expected.code}`,
    actual: `${res.status} ${actualCode}`,
    result: pass ? 'PASS' : 'FAIL',
  });

  return { status: res.status, body };
}

async function run() {
  await send('register', { status: 201, code: 'OK' }, '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Smoke Test', email: EMAIL, password: PASSWORD }),
  });

  await send('register (duplicate)', { status: 409, code: 'EMAIL_TAKEN' }, '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Smoke Test', email: EMAIL, password: PASSWORD }),
  });

  await send('register (short password)', { status: 400, code: 'VALIDATION_ERROR' }, '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Smoke Test', email: `another-${EMAIL}`, password: 'short' }),
  });

  const loginRes = await send('login', { status: 200, code: 'OK' }, '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const token = loginRes.body?.data?.token;

  const wrongPasswordRes = await send(
    'login (wrong password)',
    { status: 401, code: 'INVALID_CREDENTIALS' },
    '/auth/login',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: EMAIL, password: 'wrong-password' }),
    }
  );

  const unknownEmailRes = await send(
    'login (unknown email)',
    { status: 401, code: 'INVALID_CREDENTIALS' },
    '/auth/login',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `nobody-${EMAIL}`, password: 'wrong-password' }),
    }
  );

  const identicalBodies =
    JSON.stringify(wrongPasswordRes.body) === JSON.stringify(unknownEmailRes.body);
  results.push({
    request: 'wrong-password vs unknown-email bodies',
    expected: 'identical',
    actual: identicalBodies ? 'identical' : 'DIFFERENT',
    result: identicalBodies ? 'PASS' : 'FAIL',
  });

  await send('me (valid token)', { status: 200, code: 'OK' }, '/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });

  await send('me (no token)', { status: 401, code: 'UNAUTHENTICATED' }, '/auth/me', {});

  const tampered = token ? `${token}tampered` : 'not-a-real-token';
  await send('me (tampered token)', { status: 401, code: 'UNAUTHENTICATED' }, '/auth/me', {
    headers: { Authorization: `Bearer ${tampered}` },
  });

  results.push({
    request: 'no response leaks passwordHash',
    expected: 'never present',
    actual: anyBodyHasPasswordHash ? 'FOUND' : 'never present',
    result: anyBodyHasPasswordHash ? 'FAIL' : 'PASS',
  });

  console.table(results);

  const failed = results.filter((r) => r.result === 'FAIL');
  if (failed.length > 0) {
    console.error(`${failed.length} check(s) failed.`);
    process.exitCode = 1;
  } else {
    console.log('All checks passed.');
  }
}

run().catch((err) => {
  console.error('Smoke test crashed:', err);
  process.exitCode = 1;
});
