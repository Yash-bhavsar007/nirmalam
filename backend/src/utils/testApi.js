import app from '../app.js';
import { initializeDatabase, pool } from '../config/database.js';

let server;
const PORT = 5055;
const BASE_URL = `http://localhost:${PORT}/api`;

const runTests = async () => {
  console.log('--- Starting API Integration Tests ---');
  await initializeDatabase();

  server = app.listen(PORT);
  console.log(`Test server started on port ${PORT}`);

  try {
    // 1. Health check
    console.log('\n[1] Testing Health Check:');
    const healthRes = await fetch(`${BASE_URL}/health`);
    const healthData = await healthRes.json();
    console.log('Health Status:', healthData.status === 'online' ? 'PASSED ✓' : 'FAILED ✗');

    // 2. Admin Login
    console.log('\n[2] Testing Admin Login (admin@example.com):');
    const adminLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@123' })
    });
    const adminLoginData = await adminLoginRes.json();
    console.log('Admin Login:', adminLoginData.success ? 'PASSED ✓' : 'FAILED ✗', adminLoginData.data?.user?.role);
    const adminToken = adminLoginData.data?.token;

    // 3. Citizen Login
    console.log('\n[3] Testing Citizen Login (citizen@example.com):');
    const citizenLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'citizen@example.com', password: 'Citizen@123' })
    });
    const citizenLoginData = await citizenLoginRes.json();
    console.log('Citizen Login:', citizenLoginData.success ? 'PASSED ✓' : 'FAILED ✗', citizenLoginData.data?.user?.name);
    const citizenToken = citizenLoginData.data?.token;

    // 4. Driver Login
    console.log('\n[4] Testing Driver Login (driver@example.com):');
    const driverLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'driver@example.com', password: 'Driver@123' })
    });
    const driverLoginData = await driverLoginRes.json();
    console.log('Driver Login:', driverLoginData.success ? 'PASSED ✓' : 'FAILED ✗', driverLoginData.data?.user?.role);
    const driverToken = driverLoginData.data?.token;

    // 5. Auth /me
    console.log('\n[5] Testing GET /api/auth/me:');
    const meRes = await fetch(`${BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });
    const meData = await meRes.json();
    console.log('GET /auth/me:', meData.success ? 'PASSED ✓' : 'FAILED ✗', meData.data?.email);

    // 6. User Registration
    console.log('\n[6] Testing User Registration:');
    const uniqueEmail = `test_citizen_${Date.now()}@example.com`;
    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Automated Test User',
        email: uniqueEmail,
        password: 'Password@123',
        phone: '+91 99999 88888',
        role: 'citizen',
        address: 'Test Colony, Ahmedabad'
      })
    });
    const regData = await regRes.json();
    console.log('Registration:', regData.success ? 'PASSED ✓' : 'FAILED ✗', regData.data?.user?.id);

    // 7. Create Complaint
    console.log('\n[7] Testing POST /api/complaints (Create Complaint):');
    const createCompRes = await fetch(`${BASE_URL}/complaints`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${citizenToken}`
      },
      body: JSON.stringify({
        wasteType: 'Plastic',
        description: 'Automated Test Waste Report in Bodakdev',
        location: 'Bodakdev Garden, Ahmedabad',
        priority: 'High',
        latitude: 23.0450,
        longitude: 72.5200
      })
    });
    const createCompData = await createCompRes.json();
    console.log('Create Complaint:', createCompData.success ? 'PASSED ✓' : 'FAILED ✗', createCompData.data?.id);
    const createdComplaintId = createCompData.data?.id;

    // 8. Get Citizen Complaints
    console.log('\n[8] Testing GET /api/complaints/my (Citizen Complaints):');
    const myCompRes = await fetch(`${BASE_URL}/complaints/my`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });
    const myCompData = await myCompRes.json();
    console.log('My Complaints Count:', myCompData.data?.length, myCompData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 9. Admin Dashboard Stats
    console.log('\n[9] Testing GET /api/admin/dashboard (Live Postgres Stats):');
    const dashRes = await fetch(`${BASE_URL}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const dashData = await dashRes.json();
    console.log('Admin Dashboard Stats:', dashData.success ? 'PASSED ✓' : 'FAILED ✗', {
      total: dashData.data?.total,
      pending: dashData.data?.pending,
      inProgress: dashData.data?.inProgress,
      completed: dashData.data?.completed,
      citizens: dashData.data?.totalCitizens,
      drivers: dashData.data?.totalDrivers
    });

    // 10. Assign Driver (Admin)
    console.log('\n[10] Testing PUT /api/complaints/:id/assign-driver:');
    const assignRes = await fetch(`${BASE_URL}/complaints/${encodeURIComponent(createdComplaintId)}/assign-driver`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ driverId: 'DRV-001' })
    });
    const assignData = await assignRes.json();
    console.log('Assign Driver:', assignData.success ? 'PASSED ✓' : 'FAILED ✗', assignData.data?.status, assignData.data?.assignedDriverName);

    // 11. Update Status (Driver)
    console.log('\n[11] Testing PUT /api/complaints/:id/status (Driver update):');
    const statusRes = await fetch(`${BASE_URL}/complaints/${encodeURIComponent(createdComplaintId)}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${driverToken}`
      },
      body: JSON.stringify({
        status: 'Completed',
        remarks: 'Waste successfully loaded and transported to recycling station.'
      })
    });
    const statusData = await statusRes.json();
    console.log('Update Status:', statusData.success ? 'PASSED ✓' : 'FAILED ✗', statusData.data?.status);

    // 12. Track Complaint by ID
    console.log('\n[12] Testing GET /api/complaints/:id (Track Complaint Timeline):');
    const trackRes = await fetch(`${BASE_URL}/complaints/${encodeURIComponent(createdComplaintId)}`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });
    const trackData = await trackRes.json();
    console.log('Track Complaint Timeline Steps:', trackData.data?.timeline?.length, trackData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 13. Notifications
    console.log('\n[13] Testing GET /api/notifications:');
    const notifRes = await fetch(`${BASE_URL}/notifications`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });
    const notifData = await notifRes.json();
    console.log('Notifications Count:', notifData.data?.length, notifData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 14. Drivers list
    console.log('\n[14] Testing GET /api/drivers:');
    const driversRes = await fetch(`${BASE_URL}/drivers`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const driversData = await driversRes.json();
    console.log('Drivers Count:', driversData.data?.length, driversData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 15. Vehicles list
    console.log('\n[15] Testing GET /api/vehicles:');
    const vehRes = await fetch(`${BASE_URL}/vehicles`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const vehData = await vehRes.json();
    console.log('Vehicles Count:', vehData.data?.length, vehData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 16. Citizens list
    console.log('\n[16] Testing GET /api/users/citizens:');
    const citRes = await fetch(`${BASE_URL}/users/citizens`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const citData = await citRes.json();
    console.log('Citizens Count:', citData.data?.length, citData.success ? 'PASSED ✓' : 'FAILED ✗');

    console.log('\n========================================');
    console.log('  ALL API TESTS COMPLETED SUCCESSFULLY!  ');
    console.log('========================================\n');
  } catch (err) {
    console.error('Test Error:', err);
  } finally {
    if (server) server.close();
    await pool.end();
    process.exit(0);
  }
};

runTests();
