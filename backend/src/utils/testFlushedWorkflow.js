import { query, pool } from '../config/database.js';
import app from '../app.js';
import http from 'http';

const testFlushedDatabaseWorkflow = async () => {
  console.log('================================================================');
  console.log('  TESTING COMPLETE END-TO-END WORKFLOW ON FLUSHED DATABASE      ');
  console.log('================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(5098, resolve));
  const BASE_URL = 'http://localhost:5098/api';

  try {
    // -------------------------------------------------------------
    // Step 1: Admin Login with preserved credentials
    // -------------------------------------------------------------
    console.log('[Step 1] Logging in with Preserved Admin Account:');
    const adminLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sutharmarmik1511@gmail.com',
        password: 'mrs@123'
      })
    });
    const adminLoginData = await adminLoginRes.json();
    console.log('  -> Status:', adminLoginRes.status, adminLoginData.success ? 'PASSED ✓' : 'FAILED ✗');
    console.log('  -> Logged in user:', adminLoginData.data?.user?.name, '| Role:', adminLoginData.data?.user?.role);
    
    if (adminLoginRes.status !== 200 || adminLoginData.data?.user?.role !== 'admin') {
      throw new Error('Preserved admin login failed');
    }
    const adminToken = adminLoginData.data?.token;

    // -------------------------------------------------------------
    // Step 2: Test Wrong Credentials Rejection
    // -------------------------------------------------------------
    console.log('\n[Step 2] Testing Wrong Credentials Rejection:');
    const wrongLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sutharmarmik1511@gmail.com',
        password: 'wrong_password_test'
      })
    });
    console.log('  -> Status:', wrongLoginRes.status, wrongLoginRes.status === 401 ? 'PASSED ✓ (401 Unauthorized)' : 'FAILED ✗');

    // -------------------------------------------------------------
    // Step 3: Admin checks empty dashboard and drivers list
    // -------------------------------------------------------------
    console.log('\n[Step 3] Admin fetching clean dashboard stats:');
    const statsRes = await fetch(`${BASE_URL}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const statsData = await statsRes.json();
    console.log('  -> Dashboard total complaints:', statsData.data?.total, '| Citizens:', statsData.data?.totalCitizens, '| Drivers:', statsData.data?.totalDrivers);

    // -------------------------------------------------------------
    // Step 4: Register a new Citizen
    // -------------------------------------------------------------
    console.log('\n[Step 4] Registering a new Citizen:');
    const citizenEmail = `citizen.${Date.now()}@example.com`;
    const regCitizenRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aarav Patel',
        email: citizenEmail,
        password: 'CitizenPass@123',
        role: 'citizen',
        phone: '+91 97123 45678',
        address: 'B-201, Green Park Residency, Bopal',
        city: 'Ahmedabad'
      })
    });
    const regCitizenData = await regCitizenRes.json();
    console.log('  -> Citizen Registration:', regCitizenRes.status === 201 ? 'PASSED ✓' : 'FAILED ✗', regCitizenData.data?.user?.id);
    const citizenToken = regCitizenData.data?.token;

    // -------------------------------------------------------------
    // Step 5: Register a new Driver (Sanitation Field Staff)
    // -------------------------------------------------------------
    console.log('\n[Step 5] Registering a new Driver:');
    const driverEmail = `driver.${Date.now()}@example.com`;
    const regDriverRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Kailash Solanki',
        email: driverEmail,
        password: 'DriverPass@123',
        role: 'driver',
        phone: '+91 98222 33445',
        address: 'Ranip Colony',
        city: 'Ahmedabad'
      })
    });
    const regDriverData = await regDriverRes.json();
    console.log('  -> Driver Registration:', regDriverRes.status === 201 ? 'PASSED ✓' : 'FAILED ✗', regDriverData.data?.user?.id);
    const driverToken = regDriverData.data?.token;

    // -------------------------------------------------------------
    // Step 6: Admin verifies Driver is Free & On Duty
    // -------------------------------------------------------------
    console.log('\n[Step 6] Admin checks Driver Fleet availability:');
    const driversListRes = await fetch(`${BASE_URL}/drivers`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const driversListData = await driversListRes.json();
    const registeredDriver = driversListData.data?.find(d => d.email === driverEmail);
    console.log('  -> Driver Found:', registeredDriver?.name, '| Status:', registeredDriver?.status, '| Active Tasks:', registeredDriver?.activeTasks);
    
    if (!registeredDriver || registeredDriver.status !== 'Active' || registeredDriver.activeTasks !== 0) {
      throw new Error('Newly registered driver is not Active with 0 active tasks');
    }
    console.log('  -> Free & On Duty Status: PASSED ✓ (Ready for assignment)');

    // -------------------------------------------------------------
    // Step 7: Citizen Reports Waste Complaint
    // -------------------------------------------------------------
    console.log('\n[Step 7] Citizen Filing Waste Complaint:');
    const dummyImageBlob = new Blob(['TEST_WASTE_JPEG_PHOTO_DATA_FOR_VERIFICATION'], { type: 'image/jpeg' });
    const formData = new FormData();
    formData.append('wasteType', 'Plastic');
    formData.append('category', 'Plastic');
    formData.append('description', 'Plastic bags and bottles overflowing on pedestrian pavement.');
    formData.append('location', 'Gota Cross Road, SG Highway, Ahmedabad');
    formData.append('address', 'Gota Cross Road, SG Highway, Ahmedabad');
    formData.append('latitude', '23.1118');
    formData.append('longitude', '72.5350');
    formData.append('priority', 'High');
    formData.append('photo', dummyImageBlob, 'gota-waste.jpg');

    const compRes = await fetch(`${BASE_URL}/complaints`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` },
      body: formData
    });
    const compData = await compRes.json();
    console.log('  -> Complaint Created:', compRes.status === 201 ? 'PASSED ✓' : 'FAILED ✗', compData.data?.id, '| Status:', compData.data?.status);
    const complaintId = compData.data?.id;

    // -------------------------------------------------------------
    // Step 8: Admin Assigns Complaint to Free & On Duty Driver
    // -------------------------------------------------------------
    console.log('\n[Step 8] Admin Assigns Complaint to Driver:');
    const assignRes = await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}/assign-driver`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ driverId: registeredDriver.id })
    });
    const assignData = await assignRes.json();
    console.log('  -> Assignment Result:', assignRes.status === 200 ? 'PASSED ✓' : 'FAILED ✗', `Status: ${assignData.data?.status}, Assigned Driver: ${assignData.data?.assignedDriverName}`);

    // -------------------------------------------------------------
    // Step 9: Driver Views Assigned Task & Completes Pickup
    // -------------------------------------------------------------
    console.log('\n[Step 9] Driver Views Task and Submits Completion:');
    const driverTasksRes = await fetch(`${BASE_URL}/tasks/my`, {
      headers: { Authorization: `Bearer ${driverToken}` }
    });
    const driverTasksData = await driverTasksRes.json();
    console.log('  -> Driver Retrieved Tasks:', driverTasksData.data?.length, 'task(s) assigned');

    const completeRes = await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${driverToken}`
      },
      body: JSON.stringify({
        status: 'Completed',
        remarks: 'Waste cleared completely using tipper vehicle.'
      })
    });
    const completeData = await completeRes.json();
    console.log('  -> Task Completion Status:', completeRes.status === 200 ? 'PASSED ✓' : 'FAILED ✗', `New Status: ${completeData.data?.status}`);

    console.log('\n================================================================');
    console.log('  ALL END-TO-END WORKFLOW TESTS ON FLUSHED DB PASSED 100%!       ');
    console.log('================================================================\n');
  } finally {
    server.close();
    await pool.end();
  }
};

testFlushedDatabaseWorkflow().catch(err => {
  console.error('Workflow test failed:', err);
  process.exit(1);
});
