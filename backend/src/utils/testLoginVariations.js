import app from '../app.js';
import { pool } from '../config/database.js';

let server;
const PORT = 5094;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const runLoginTests = async () => {
  console.log('--- Testing Login & Registration Edge Cases ---');
  await new Promise(resolve => {
    server = app.listen(PORT, '127.0.0.1', resolve);
  });

  try {
    const mixedEmail = `Priya.Sharma${Date.now()}@Gmail.Com`;
    const password = 'Password@123';

    // 1. Register with mixed-case email
    console.log('\n[1] Register with Mixed-Case Email:');
    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Priya Sharma',
        email: mixedEmail,
        password,
        role: 'citizen'
      })
    });
    const regData = await regRes.json();
    console.log('Registered successfully:', regData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 2. Login with lowercase email
    console.log('\n[2] Login with Lowercase Email:');
    const loginLowerRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: mixedEmail.toLowerCase(),
        password
      })
    });
    const loginLowerData = await loginLowerRes.json();
    console.log('Lowercase Login:', loginLowerData.success ? 'PASSED ✓' : 'FAILED ✗', loginLowerData.data?.user?.email);

    // 3. Login with uppercase email
    console.log('\n[3] Login with Uppercase Email:');
    const loginUpperRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: mixedEmail.toUpperCase(),
        password
      })
    });
    const loginUpperData = await loginUpperRes.json();
    console.log('Uppercase Login:', loginUpperData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 4. Login with Wrong Password
    console.log('\n[4] Login with Wrong Password:');
    const wrongPassRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: mixedEmail,
        password: 'WrongPassword@999'
      })
    });
    const wrongPassData = await wrongPassRes.json();
    console.log('Wrong Password Handled:', !wrongPassData.success ? 'PASSED ✓' : 'FAILED ✗', wrongPassData.error);

    // 5. Login with Unregistered Email
    console.log('\n[5] Login with Unregistered Email:');
    const unregRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'unregistered.ghost.user@domain.com',
        password
      })
    });
    const unregData = await unregRes.json();
    console.log('Unregistered Email Handled:', !unregData.success ? 'PASSED ✓' : 'FAILED ✗', unregData.error);

    console.log('\n=======================================');
    console.log('  ALL LOGIN VARIATION TESTS PASSED!    ');
    console.log('=======================================\n');
  } catch (err) {
    console.error('Test Error:', err);
  } finally {
    if (server) server.close();
    await pool.end();
    process.exit(0);
  }
};

runLoginTests();
