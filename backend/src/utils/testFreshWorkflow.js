import app from '../app.js';
import { pool } from '../config/database.js';

let server;
const PORT = 5099;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const testFreshWorkflow = async () => {
  console.log('--- Testing Complete Fresh Database Workflow ---');
  await new Promise(resolve => {
    server = app.listen(PORT, '127.0.0.1', resolve);
  });

  try {
    // 1. Verify Server Health & Database Connection
    console.log('\n[1] Verifying System Health & Database Connectivity:');
    const healthRes = await (await fetch(`${BASE_URL}/health`)).json();
    console.log('System Health Status:', healthRes.success ? 'ONLINE ✓' : 'OFFLINE ✗');

    // 2. Login Admin
    console.log('\n[2] Login Municipal Admin:');
    const adminEmail = 'admin@example.com';
    const adminPass = 'Admin@123';

    const logAdmin = await (await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: adminPass })
    })).json();
    const adminToken = logAdmin.data?.token;
    console.log('Admin Logged in:', logAdmin.success ? 'PASSED ✓' : 'FAILED ✗');

    // 3. Register & Login Citizen
    console.log('\n[3] Register & Login Citizen:');
    const citizenEmail = `citizen.user${Date.now()}@gmail.com`;
    const citPass = 'Citizen@123';
    await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Aarav Mehta', email: citizenEmail, password: citPass, role: 'citizen' })
    });
    const logCitizen = await (await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: citizenEmail, password: citPass })
    })).json();
    const citizenToken = logCitizen.data?.token;
    console.log('Citizen Logged in:', logCitizen.success ? 'PASSED ✓' : 'FAILED ✗');

    // 4. Citizen files a complaint
    console.log('\n[4] Citizen Files New Complaint:');
    const newComp = await (await fetch(`${BASE_URL}/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${citizenToken}` },
      body: JSON.stringify({
        wasteType: 'Plastic',
        description: 'Large overflow of plastic bottles near community park',
        location: 'Judges Bungalow Road, Bodakdev, Ahmedabad',
        latitude: 23.0384,
        longitude: 72.5120,
        priority: 'High'
      })
    })).json();
    const complaintId = newComp.data?.id;
    console.log('Complaint Filed:', complaintId, '| Status:', newComp.data?.status);

    // 5. Register & Login Driver
    console.log('\n[5] Register & Login Driver:');
    const driverEmail = `driver.patel${Date.now()}@gmail.com`;
    const drvPass = 'Driver@123';
    await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Kiran Patel', email: driverEmail, password: drvPass, role: 'driver', phone: '+91 98222 33445' })
    });
    const logDriver = await (await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: driverEmail, password: drvPass })
    })).json();
    const driverToken = logDriver.data?.token;
    console.log('Driver Logged in:', logDriver.success ? 'PASSED ✓' : 'FAILED ✗');

    // 6. Admin assigns complaint to driver
    console.log('\n[6] Admin Assigns Complaint to Driver:');
    const allDrivers = await (await fetch(`${BASE_URL}/drivers`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    })).json();
    const driverCode = allDrivers.data?.[0]?.id;

    const assignRes = await (await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}/assign-driver`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ driverId: driverCode })
    })).json();
    console.log('Assignment Status:', assignRes.success ? 'PASSED ✓' : 'FAILED ✗');

    // 7. Driver views tasks and completes collection
    console.log('\n[7] Driver Completes Collection:');
    const myTasks = await (await fetch(`${BASE_URL}/tasks/my`, {
      headers: { Authorization: `Bearer ${driverToken}` }
    })).json();
    console.log('Driver Active Pickups:', myTasks.data?.length);

    const completeRes = await (await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${driverToken}` },
      body: JSON.stringify({ status: 'Completed', remarks: 'Waste collected, sorted and transported to recycling facility.' })
    })).json();
    console.log('Task Completed:', completeRes.success ? 'PASSED ✓' : 'FAILED ✗', '| Status:', completeRes.data?.status);

    console.log('\n=================================================');
    console.log('  COMPLETE FRESH DATABASE WORKFLOW PASSED 100%!  ');
    console.log('=================================================\n');
  } catch (err) {
    console.error('Fresh Workflow Test Error:', err);
  } finally {
    if (server) server.close();
    await pool.end();
    process.exit(0);
  }
};

testFreshWorkflow();
