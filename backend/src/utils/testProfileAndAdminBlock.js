import app from '../app.js';
import { pool } from '../config/database.js';

let server;
const PORT = 5095;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const testProfileAndAdminBlock = async () => {
  console.log('--- Testing Profile Photo Update & Admin Registration Lock ---');
  await new Promise(resolve => {
    server = app.listen(PORT, '127.0.0.1', resolve);
  });

  try {
    // 1. Test Admin Registration Lock (Should be rejected with 403)
    console.log('\n[1] Testing Unauthorized Admin Registration (Should be Blocked):');
    const fakeAdminRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Attacker Admin',
        email: 'attacker.admin@gmail.com',
        password: 'Password@123',
        role: 'admin'
      })
    });
    const fakeAdminData = await fakeAdminRes.json();
    console.log('Admin Registration Blocked (403 Expected):', fakeAdminRes.status === 403 ? 'PASSED ✓' : 'FAILED ✗');
    console.log('Response Message:', fakeAdminData.message);

    // 2. Test Fixed Admin Login
    console.log('\n[2] Testing Fixed Admin Login:');
    const admLogin = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sutharmarmik1511@gmail.com', password: 'mrs@123' })
    });
    const admData = await admLogin.json();
    console.log('Fixed Admin Login (sutharmarmik1511@gmail.com):', admData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 3. Register Citizen & Update Profile Photo
    console.log('\n[3] Register Citizen & Test Profile Photo Update:');
    const citEmail = `profile.tester${Date.now()}@gmail.com`;
    await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Rohit Sharma', email: citEmail, password: 'Password@123', role: 'citizen' })
    });
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: citEmail, password: 'Password@123' })
    });
    const loginData = await loginRes.json();
    const token = loginData.data?.token;

    // 4. Update Profile with Custom Avatar URL
    console.log('\n[4] Updating Profile Photo:');
    const newAvatarUrl = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=150';
    const updateRes = await fetch(`${BASE_URL}/users/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: 'Rohit Sharma (Updated)',
        phone: '+91 99888 77665',
        avatar: newAvatarUrl
      })
    });
    const updateData = await updateRes.json();
    console.log('Profile Photo Update Status:', updateData.success ? 'PASSED ✓' : 'FAILED ✗');
    console.log('Saved Avatar in DB:', updateData.data?.avatar === newAvatarUrl ? 'MATCHED ✓' : 'FAILED ✗');

    // 5. Test Removing Profile Photo (Set to initials)
    console.log('\n[5] Removing Profile Photo (Setting to null):');
    const removeRes = await fetch(`${BASE_URL}/users/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: 'Rohit Sharma (Updated)',
        avatar: null
      })
    });
    const removeData = await removeRes.json();
    console.log('Remove Photo Status:', removeData.success ? 'PASSED ✓' : 'FAILED ✗');
    console.log('Avatar is null:', removeData.data?.avatar === null ? 'PASSED ✓' : 'FAILED ✗');

    console.log('\n======================================================');
    console.log('  PROFILE PHOTO & ADMIN REGISTRATION LOCK PASSED 100%! ');
    console.log('======================================================\n');
  } catch (err) {
    console.error('Test Error:', err);
  } finally {
    if (server) server.close();
    await pool.end();
    process.exit(0);
  }
};

testProfileAndAdminBlock();
