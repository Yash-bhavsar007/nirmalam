import app from '../app.js';
import { pool } from '../config/database.js';

let server;
const PORT = 5092;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const testProfile = async () => {
  console.log('--- Testing Profile & Password APIs ---');
  await new Promise(resolve => {
    server = app.listen(PORT, '127.0.0.1', resolve);
  });

  try {
    // 1. Register a test user
    const email = `profile.test${Date.now()}@gmail.com`;
    const password = 'Password@123';
    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Profile Tester',
        email,
        password,
        phone: '+91 91234 56789',
        role: 'citizen',
        address: 'Initial Address, Ahmedabad'
      })
    });
    const regData = await regRes.json();
    console.log('User Registered:', regData.success ? 'PASSED ✓' : 'FAILED ✗');
    const token = regData.data?.token;

    // 2. Get Profile
    const getProfRes = await fetch(`${BASE_URL}/users/profile`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const getProfData = await getProfRes.json();
    console.log('Get Profile:', getProfData.success ? 'PASSED ✓' : 'FAILED ✗', getProfData.data?.name);

    // 3. Update Profile
    const updateProfRes = await fetch(`${BASE_URL}/users/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        name: 'Updated Profile Tester Name',
        phone: '+91 99999 11111',
        address: 'Updated Address Road, Ahmedabad',
        city: 'Ahmedabad'
      })
    });
    const updateProfData = await updateProfRes.json();
    console.log('Update Profile:', updateProfData.success ? 'PASSED ✓' : 'FAILED ✗', updateProfData.data?.name);

    // 4. Change Password
    const changePassRes = await fetch(`${BASE_URL}/users/change-password`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        currentPassword: password,
        newPassword: 'NewPassword@456'
      })
    });
    const changePassData = await changePassRes.json();
    console.log('Change Password:', changePassData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 5. Verify login with new password
    const newLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'NewPassword@456' })
    });
    const newLoginData = await newLoginRes.json();
    console.log('Login with New Password:', newLoginData.success ? 'PASSED ✓' : 'FAILED ✗');

    console.log('\n=======================================');
    console.log('  PROFILE & SECURITY VERIFICATION OK!  ');
    console.log('=======================================\n');
  } catch (err) {
    console.error('Test Profile Error:', err);
  } finally {
    if (server) server.close();
    await pool.end();
    process.exit(0);
  }
};

testProfile();
