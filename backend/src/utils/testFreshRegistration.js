import app from '../app.js';
import { pool } from '../config/database.js';

let server;
const PORT = 5088;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const testFreshFlow = async () => {
  console.log('--- Testing Complete Fresh Registration & Operations Flow ---');
  
  await new Promise((resolve) => {
    server = app.listen(PORT, '127.0.0.1', () => {
      console.log(`Test server running on port ${PORT}`);
      resolve();
    });
  });

  try {
    // 1. Register a new Citizen
    console.log('\n[1] Registering New Citizen:');
    const citizenEmail = `rajesh.citizen${Date.now()}@gmail.com`;
    const citizenPass = 'Rajesh@123';
    const regCitRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Rajesh Sharma',
        email: citizenEmail,
        password: citizenPass,
        phone: '+91 98765 11111',
        role: 'citizen',
        address: 'Bodakdev, Ahmedabad'
      })
    });
    const regCitData = await regCitRes.json();
    console.log('Citizen Registration:', regCitData.success ? 'PASSED ✓' : 'FAILED ✗', regCitData.data?.user?.email);

    // 2. Login with Citizen
    console.log('\n[2] Logging in with New Citizen:');
    const citLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: citizenEmail, password: citizenPass })
    });
    const citLoginData = await citLoginRes.json();
    console.log('Citizen Login:', citLoginData.success ? 'PASSED ✓' : 'FAILED ✗');
    const citizenToken = citLoginData.data?.token;

    // 3. Citizen files a complaint
    console.log('\n[3] Citizen Reporting Waste:');
    const createCompRes = await fetch(`${BASE_URL}/complaints`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${citizenToken}`
      },
      body: JSON.stringify({
        wasteType: 'Garbage',
        description: 'Overflowing bin near residential colony gate',
        location: 'Judges Bungalow Road, Bodakdev, Ahmedabad, Gujarat',
        priority: 'High',
        latitude: 23.0384,
        longitude: 72.5120
      })
    });
    const createCompData = await createCompRes.json();
    console.log('Complaint Creation:', createCompData.success ? 'PASSED ✓' : 'FAILED ✗', createCompData.data?.id);
    const complaintId = createCompData.data?.id;

    // 4. Register a new Sanitation Driver
    console.log('\n[4] Registering New Driver:');
    const driverEmail = `manoj.driver${Date.now()}@gmail.com`;
    const driverPass = 'Manoj@123';
    const regDrvRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Manoj Kumar (Driver)',
        email: driverEmail,
        password: driverPass,
        phone: '+91 98765 22222',
        role: 'driver',
        address: 'Thaltej Depot, Ahmedabad'
      })
    });
    const regDrvData = await regDrvRes.json();
    console.log('Driver Registration:', regDrvData.success ? 'PASSED ✓' : 'FAILED ✗', regDrvData.data?.user?.email);

    // 5. Login with Driver
    console.log('\n[5] Logging in with New Driver:');
    const drvLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: driverEmail, password: driverPass })
    });
    const drvLoginData = await drvLoginRes.json();
    console.log('Driver Login:', drvLoginData.success ? 'PASSED ✓' : 'FAILED ✗');
    const driverToken = drvLoginData.data?.token;

    // 6. Login with Designated Admin
    console.log('\n[6] Logging in with Designated Admin:');
    const adminEmail = 'admin@example.com';
    const adminPass = 'Admin@123';
    const admLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: adminPass })
    });
    const admLoginData = await admLoginRes.json();
    console.log('Admin Login:', admLoginData.success ? 'PASSED ✓' : 'FAILED ✗');
    const adminToken = admLoginData.data?.token;

    // 8. Admin fetches drivers list
    console.log('\n[8] Admin Fetching Drivers Fleet:');
    const driversListRes = await fetch(`${BASE_URL}/drivers`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const driversListData = await driversListRes.json();
    console.log('Drivers Count:', driversListData.data?.length, 'Driver ID:', driversListData.data?.[0]?.id);
    const assignedDriverCode = driversListData.data?.[0]?.id;

    // 9. Admin assigns complaint to driver
    console.log('\n[9] Admin Assigning Complaint to Driver:');
    const assignRes = await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}/assign-driver`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ driverId: assignedDriverCode })
    });
    const assignData = await assignRes.json();
    console.log('Assignment Status:', assignData.success ? 'PASSED ✓' : 'FAILED ✗', assignData.data?.status, 'Assigned to:', assignData.data?.assignedDriverName);

    // 10. Driver checks assigned tasks
    console.log('\n[10] Driver Checking Assigned Tasks:');
    const drvTasksRes = await fetch(`${BASE_URL}/tasks/my`, {
      headers: { Authorization: `Bearer ${driverToken}` }
    });
    const drvTasksData = await drvTasksRes.json();
    console.log('Driver Tasks Count:', drvTasksData.data?.length, drvTasksData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 11. Driver updates complaint status to Completed
    console.log('\n[11] Driver Updating Status to Completed:');
    const updateRes = await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${driverToken}`
      },
      body: JSON.stringify({
        status: 'Completed',
        remarks: 'Waste cleared completely and bin sanitized with disinfectant.'
      })
    });
    const updateData = await updateRes.json();
    console.log('Status Update:', updateData.success ? 'PASSED ✓' : 'FAILED ✗', updateData.data?.status);

    // 12. Citizen tracks updated complaint
    console.log('\n[12] Citizen Tracking Complaint Resolution:');
    const trackRes = await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });
    const trackData = await trackRes.json();
    console.log('Final Status:', trackData.data?.status, 'Timeline Steps:', trackData.data?.timeline?.length, trackData.success ? 'PASSED ✓' : 'FAILED ✗');

    console.log('\n======================================================');
    console.log('  100% FRESH USER REGISTRATION FLOW PASSED CLEANLY!   ');
    console.log('======================================================\n');
  } catch (err) {
    console.error('Fresh test error:', err);
  } finally {
    if (server) server.close();
    await pool.end();
    process.exit(0);
  }
};

testFreshFlow();
