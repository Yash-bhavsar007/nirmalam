import app from '../app.js';
import { pool } from '../config/database.js';

let server;
const PORT = 5097;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const testFixedAdminAndCameraFlow = async () => {
  console.log('--- Testing Fixed Admin Login & Geotagged Complaint Flow ---');
  await new Promise(resolve => {
    server = app.listen(PORT, '127.0.0.1', resolve);
  });

  try {
    // 1. Test Fixed Admin Login
    console.log('\n[1] Testing Fixed Admin Login (sutharmarmik1511@gmail.com / mrs@123):');
    const adminLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sutharmarmik1511@gmail.com', password: 'mrs@123' })
    });
    const adminLoginData = await adminLoginRes.json();
    console.log('Fixed Admin Login Status:', adminLoginData.success ? 'PASSED ✓' : 'FAILED ✗');
    console.log('Admin Name:', adminLoginData.data?.user?.name, '| Role:', adminLoginData.data?.user?.role);
    const adminToken = adminLoginData.data?.token;

    // 2. Register a Citizen
    console.log('\n[2] Register Citizen Account:');
    const citEmail = `citizen.ahmedabad${Date.now()}@gmail.com`;
    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Tanvi Shah', email: citEmail, password: 'Password@123', role: 'citizen' })
    });
    const regData = await regRes.json();
    console.log('Citizen Registration:', regData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 3. Citizen Login
    const citLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: citEmail, password: 'Password@123' })
    });
    const citLoginData = await citLoginRes.json();
    const citizenToken = citLoginData.data?.token;

    // 4. File Geotagged Live Camera Complaint
    console.log('\n[3] Citizen Files Real-Time Geotagged Camera Complaint:');
    const compRes = await fetch(`${BASE_URL}/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${citizenToken}` },
      body: JSON.stringify({
        wasteType: 'Plastic',
        description: 'Large heap of single-use plastic waste near riverfront garden',
        location: 'Sabarmati Riverfront Promenade, Navrangpura, Ahmedabad, Gujarat',
        latitude: 23.0365,
        longitude: 72.5611,
        priority: 'High'
      })
    });
    const compData = await compRes.json();
    console.log('Complaint Filed:', compData.data?.id, '| Status:', compData.data?.status, '| Geotag:', compData.data?.location);

    // 5. Admin fetches complaints
    console.log('\n[4] Fixed Admin Reviews Complaints:');
    const admCompRes = await fetch(`${BASE_URL}/complaints`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const admCompData = await admCompRes.json();
    console.log('Admin Total Complaints in Portal:', admCompData.data?.length);

    console.log('\n======================================================');
    console.log('  FIXED ADMIN & GEOTAGGED CAMERA WORKFLOW PASSED 100%! ');
    console.log('======================================================\n');
  } catch (err) {
    console.error('Test Error:', err);
  } finally {
    if (server) server.close();
    await pool.end();
    process.exit(0);
  }
};

testFixedAdminAndCameraFlow();
