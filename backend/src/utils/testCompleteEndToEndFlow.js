import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { query } from '../config/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

const API_URL = 'http://localhost:5000/api';

async function runEndToEndVerification() {
  console.log('================================================================');
  console.log('  STARTING COMPREHENSIVE END-TO-END AUTOMATED VERIFICATION TEST ');
  console.log('================================================================');

  let passed = 0;
  let failed = 0;

  function assert(condition, name) {
    if (condition) {
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${name}`);
      failed++;
    }
  }

  try {
    // 1. Health check
    const healthRes = await fetch(`${API_URL}/health`);
    const healthData = await healthRes.json();
    assert(healthRes.status === 200 && (healthData.status === 'online' || healthData.status === 'ok'), '1. Server Health Check API responds OK');

    // 2. Admin Login
    const adminLoginRes = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sutharmarmik1511@gmail.com',
        password: 'mrs@123'
      })
    });
    const adminLoginData = await adminLoginRes.json();
    assert(adminLoginRes.status === 200 && adminLoginData.data.token, '2. Admin Login succeeds and returns JWT');
    const adminToken = adminLoginData.data.token;

    // 3. Register Citizen
    const citizenEmail = `citizen_test_${Date.now()}@example.com`;
    const citizenRegisterRes = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Priya Patel',
        email: citizenEmail,
        password: 'password123',
        role: 'citizen',
        phone: '+91 98765 43210',
        address: 'Near Sola Bridge, SG Highway, Ahmedabad'
      })
    });
    const citizenRegData = await citizenRegisterRes.json();
    assert(citizenRegisterRes.status === 201 && citizenRegData.data.token, '3. Citizen registration succeeds');
    const citizenToken = citizenRegData.data.token;

    // 4. Register Driver
    const driverEmail = `driver_test_${Date.now()}@example.com`;
    const driverRegisterRes = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ramesh Solanki',
        email: driverEmail,
        password: 'password123',
        role: 'driver',
        phone: '+91 98250 12345',
        address: 'Gota Municipal Quarters, Ahmedabad'
      })
    });
    const driverRegData = await driverRegisterRes.json();
    assert(driverRegisterRes.status === 201 && driverRegData.data.token, '4. Driver registration succeeds');
    const driverToken = driverRegData.data.token;

    // 5. Check Driver record in DB
    const driverUserId = driverRegData.data.user.dbId || driverRegData.data.user.id;
    const driverDbRes = await query(`
      SELECT * FROM drivers 
      WHERE user_id = $1 OR driver_code ILIKE $2
    `, [driverUserId, `%${driverRegData.data.user.id}%`]);
    assert(driverDbRes.rows.length === 1, '5. Driver profile auto-created in drivers table');
    const driverCode = driverDbRes.rows[0].driver_code;
    const driverDbId = driverDbRes.rows[0].id;

    // 6. Driver Geolocation Beacon Update via PUT /api/drivers/my/location
    const beaconRes = await fetch(`${API_URL}/drivers/my/location`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${driverToken}`
      },
      body: JSON.stringify({
        latitude: 23.078900,
        longitude: 72.508500,
        accuracy: 12.5
      })
    });
    const beaconData = await beaconRes.json();
    assert(beaconRes.status === 200 && beaconData.data.locationFreshness === 'live', '6. Driver real-time GPS beacon update succeeds');

    // 7. Verify driver_locations history breadcrumb in DB
    const locationDb = await query(`
      SELECT * FROM driver_locations WHERE driver_id = $1 ORDER BY created_at DESC LIMIT 1
    `, [driverDbId]);
    assert(locationDb.rows.length === 1 && parseFloat(locationDb.rows[0].latitude) === 23.0789, '7. driver_locations history breadcrumb recorded in PostgreSQL');

    // 8. Admin queries drivers and verifies live location freshness
    const allDriversRes = await fetch(`${API_URL}/drivers`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const allDriversData = await allDriversRes.json();
    const updatedDriver = allDriversData.data.find(d => d.id === driverCode);
    assert(updatedDriver && updatedDriver.locationFreshness === 'live', '8. Admin receives live driver GPS status and coordinates');

    // 9. Citizen creates complaint with multipart image upload
    const dummyBlob = new Blob(['FAKE_JPEG_IMAGE_CONTENT_FOR_SMART_WASTE_TEST'], { type: 'image/jpeg' });
    const formData = new FormData();
    formData.append('wasteType', 'Plastic');
    formData.append('description', 'Large plastic waste dump near roadside circle.');
    formData.append('location', 'Science City Road, Sola, Ahmedabad');
    formData.append('latitude', '23.078412');
    formData.append('longitude', '72.508134');
    formData.append('priority', 'High');
    formData.append('photo', dummyBlob, 'test-waste-dump.jpg');

    const createRes = await fetch(`${API_URL}/complaints`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` },
      body: formData
    });
    const createData = await createRes.json();
    assert(createRes.status === 201 && createData.data.id, '9. Citizen files complaint with multipart image upload');
    const complaintId = createData.data.id;
    const complaintDbId = createData.data.dbId;
    const complaintPhotoUrl = createData.data.photoUrl;

    assert(complaintPhotoUrl && complaintPhotoUrl.startsWith('/uploads/'), '10. Complaint photo stored in /uploads/ with relative path');

    // 10. Verify PostgreSQL row
    const dbComp = await query(`SELECT * FROM complaints WHERE id = $1`, [complaintDbId]);
    assert(dbComp.rows.length === 1 && dbComp.rows[0].image && dbComp.rows[0].image.startsWith('/uploads/'), '11. PostgreSQL complaints table stores exact image path');
    assert(parseFloat(dbComp.rows[0].latitude) === 23.078412 && parseFloat(dbComp.rows[0].longitude) === 72.508134, '12. PostgreSQL complaints table stores exact calibrated GPS coordinates');

    // 11. Fetch Complaint by ID using both formatted (#CM...) and raw (CM...) IDs
    const fetchWithHash = await fetch(`${API_URL}/complaints/${encodeURIComponent(complaintId)}`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });
    const fetchHashData = await fetchWithHash.json();
    assert(fetchWithHash.status === 200 && fetchHashData.data.id === complaintId, '13. GET /complaints/:id resolves formatted #CM... ID without error');

    const cleanId = complaintId.replace('#', '');
    const fetchWithoutHash = await fetch(`${API_URL}/complaints/${cleanId}`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });
    const fetchNoHashData = await fetchWithoutHash.json();
    assert(fetchWithoutHash.status === 200 && fetchNoHashData.data.id === complaintId, '14. GET /complaints/:id resolves unhashed CM... ID without error');

    // 12. Admin Assigns Driver to Complaint
    const assignRes = await fetch(`${API_URL}/complaints/${encodeURIComponent(cleanId)}/assign-driver`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ driverId: driverCode })
    });
    const assignData = await assignRes.json();
    assert(assignRes.status === 200 && assignData.data.status === 'In Progress', '15. Admin assigns driver successfully, status updates to In Progress');

    // 13. Verify Driver Task created in driver_tasks table
    const taskDb = await query(`SELECT * FROM driver_tasks WHERE complaint_id = $1`, [complaintDbId]);
    assert(taskDb.rows.length === 1 && taskDb.rows[0].task_status === 'Assigned', '16. driver_tasks table record created atomically');

    // 14. Driver logs in and retrieves assigned tasks
    const driverTasksRes = await fetch(`${API_URL}/tasks/my`, {
      headers: { Authorization: `Bearer ${driverToken}` }
    });
    const driverTasksData = await driverTasksRes.json();
    assert(driverTasksRes.status === 200 && driverTasksData.data.length >= 1, '17. Driver GET /tasks/my returns assigned task immediately');
    assert(driverTasksData.data[0].id === complaintId, '18. Driver task matches complaint ID');

    // 15. Driver updates task status with proof photo
    const proofFormData = new FormData();
    proofFormData.append('status', 'Completed');
    proofFormData.append('remarks', 'Area thoroughly cleared and disinfected by vehicle compactor.');
    proofFormData.append('proof', dummyBlob, 'clearance-proof.jpg');

    const updateStatusRes = await fetch(`${API_URL}/tasks/${encodeURIComponent(complaintId)}/status`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${driverToken}` },
      body: proofFormData
    });
    const updateStatusData = await updateStatusRes.json();
    assert(updateStatusRes.status === 200 && updateStatusData.data.status === 'Completed', '19. Driver marks task Completed with proof photo');

    // 16. Citizen tracks complaint and sees Completed status
    const trackedComp = await fetch(`${API_URL}/complaints/${encodeURIComponent(complaintId)}`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });
    const trackedData = await trackedComp.json();
    assert(trackedData.data.status === 'Completed', '20. Citizen tracks complaint and verifies status is Completed');

    // 17. Security & Role Authorization Tests
    console.log('\n  --- Testing Role Authorization & 403 Access Denials ---');

    // 17a. Citizen attempts to access Admin dashboard -> 403
    const adminFailRes = await fetch(`${API_URL}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });
    assert(adminFailRes.status === 403, '21. Citizen accessing Admin route is blocked with 403 Forbidden');

    // 17b. Driver attempts to delete complaint -> 403
    const driverDeleteFailRes = await fetch(`${API_URL}/complaints/${encodeURIComponent(complaintId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${driverToken}` }
    });
    assert(driverDeleteFailRes.status === 403, '22. Driver deleting complaint is blocked with 403 Forbidden');

    // 17c. Unauthenticated request -> 401
    const unauthRes = await fetch(`${API_URL}/admin/dashboard`);
    assert(unauthRes.status === 401, '23. Unauthenticated request blocked with 401 Unauthorized');

    console.log('\n================================================================');
    console.log(`  VERIFICATION RESULTS: ${passed} PASSED / ${failed} FAILED (${Math.round((passed / (passed + failed)) * 100)}%)`);
    console.log('================================================================');

    if (failed === 0) {
      process.exit(0);
    } else {
      process.exit(1);
    }
  } catch (error) {
    console.error('Fatal test execution error:', error.message);
    process.exit(1);
  }
}

runEndToEndVerification();
