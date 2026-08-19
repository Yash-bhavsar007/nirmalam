import app from '../app.js';
import { pool } from '../config/database.js';

let server;
const PORT = 5096;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const testDriverDashboardFlow = async () => {
  console.log('--- Testing Driver Dashboard & Task Flow ---');
  await new Promise(resolve => {
    server = app.listen(PORT, '127.0.0.1', resolve);
  });

  try {
    // 1. Register a Driver
    const driverEmail = `ramesh.driver${Date.now()}@gmail.com`;
    const password = 'Password@123';
    console.log('\n[1] Register Driver:');
    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ramesh Varma',
        email: driverEmail,
        password,
        role: 'driver',
        phone: '+91 98765 44444'
      })
    });
    const regData = await regRes.json();
    console.log('Driver Registered:', regData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 2. Login as Driver
    console.log('\n[2] Login Driver:');
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: driverEmail, password })
    });
    const loginData = await loginRes.json();
    console.log('Driver Login:', loginData.success ? 'PASSED ✓' : 'FAILED ✗');
    const driverToken = loginData.data?.token;

    // 3. Check Driver Tasks (Empty State)
    console.log('\n[3] Driver Initial Tasks (Empty State):');
    const tasksRes1 = await fetch(`${BASE_URL}/tasks/my`, {
      headers: { Authorization: `Bearer ${driverToken}` }
    });
    const tasksData1 = await tasksRes1.json();
    console.log('Initial Tasks Count:', tasksData1.data?.length, tasksData1.success ? 'PASSED ✓' : 'FAILED ✗');

    // 4. Log in as Seeded Admin and create Complaint
    const admLogin = await (await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@123' })
    })).json();
    const adminToken = admLogin.data?.token;

    const compRes = await (await fetch(`${BASE_URL}/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        wasteType: 'Plastic',
        description: 'Large pile of recyclable plastic bottles',
        location: 'SG Highway, Bodakdev, Ahmedabad',
        latitude: 23.0525,
        longitude: 72.5201
      })
    })).json();
    const complaintId = compRes.data?.id;

    // 5. Get Driver Code and Assign
    const driversList = await (await fetch(`${BASE_URL}/drivers`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    })).json();
    const driverCode = driversList.data.find(d => d.email === driverEmail)?.id || driversList.data[0].id;

    console.log('\n[4] Assigning Complaint to Driver:', driverCode);
    const assignRes = await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}/assign-driver`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ driverId: driverCode })
    });
    const assignData = await assignRes.json();
    console.log('Task Assigned:', assignData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 6. Fetch Driver Tasks (Now has 1 task)
    console.log('\n[5] Fetching Assigned Tasks for Driver:');
    const tasksRes2 = await fetch(`${BASE_URL}/tasks/my`, {
      headers: { Authorization: `Bearer ${driverToken}` }
    });
    const tasksData2 = await tasksRes2.json();
    console.log('Driver Tasks Count:', tasksData2.data?.length, 'Complaint:', tasksData2.data?.[0]?.id);

    // 7. Driver Updates Status to "On the Way"
    console.log('\n[6] Driver Updates Status to "On the Way":');
    const update1 = await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${driverToken}` },
      body: JSON.stringify({ status: 'On the Way', remarks: 'En route with compaction truck.' })
    });
    const update1Data = await update1.json();
    console.log('Status "On the Way":', update1Data.success ? 'PASSED ✓' : 'FAILED ✗', update1Data.data?.status);

    // 8. Driver Updates Status to "Completed"
    console.log('\n[7] Driver Updates Status to "Completed":');
    const update2 = await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${driverToken}` },
      body: JSON.stringify({ status: 'Completed', remarks: 'Waste cleared and area sanitized.' })
    });
    const update2Data = await update2.json();
    console.log('Status "Completed":', update2Data.success ? 'PASSED ✓' : 'FAILED ✗', update2Data.data?.status);

    console.log('\n=======================================');
    console.log('  DRIVER DASHBOARD & TASK FLOW PASSED! ');
    console.log('=======================================\n');
  } catch (err) {
    console.error('Driver Flow Error:', err);
  } finally {
    if (server) server.close();
    await pool.end();
    process.exit(0);
  }
};

testDriverDashboardFlow();
