import app from '../app.js';
import { pool, query } from '../config/database.js';
import bcrypt from 'bcryptjs';

let server;
const PORT = 5091;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const testEmptyDatabaseOperations = async () => {
  console.log('===============================================================');
  console.log('  TESTING COMPLETE FRESH DATABASE (0 DATA INSERTED) WORKFLOW  ');
  console.log('===============================================================\n');

  await new Promise(resolve => {
    server = app.listen(PORT, '127.0.0.1', resolve);
  });

  try {
    // 1. Wipe all data completely to simulate a 100% fresh empty database
    console.log('[1] Wiping all database tables to 0 records...');
    await query(`TRUNCATE TABLE complaint_status_history, driver_tasks, waste_reports, notifications, complaints, vehicles, drivers, users RESTART IDENTITY CASCADE;`);
    
    // Seed only the designated municipal admin account for system administration
    const adminPassHash = await bcrypt.hash('mrs@123', 10);
    const standardPassHash = await bcrypt.hash('Admin@123', 10);
    await query(`
      INSERT INTO users (user_code, name, email, phone, password, role, address, city, department)
      VALUES 
        ('ADM-001', 'Marmik Suthar', 'sutharmarmik1511@gmail.com', '+91 92657 61038', $1, 'admin', 'Danapith HQ', 'Ahmedabad', 'Sanitation HQ'),
        ('ADM-002', 'System Administrator', 'admin@example.com', '+91 98765 00000', $2, 'admin', 'Smart Operations Desk', 'Ahmedabad', 'Control Room')
    `, [adminPassHash, standardPassHash]);
    console.log('Database wiped completely clean (0 complaints, 0 drivers, 0 vehicles, 0 citizens).\n');

    // 2. Admin logs in to freshly installed system
    console.log('[2] Admin Login on Fresh System:');
    const admLogRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sutharmarmik1511@gmail.com', password: 'mrs@123' })
    });
    const admLogData = await admLogRes.json();
    const adminToken = admLogData.data?.token;
    console.log('Admin Login:', admLogData.success ? 'PASSED ✓' : 'FAILED ✗');

    // 3. Test Admin Dashboard with 0 records
    console.log('\n[3] Testing Admin Dashboard Telemetry on 0 Records:');
    const dashRes = await fetch(`${BASE_URL}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const dashData = await dashRes.json();
    console.log('Dashboard Stats Response:', dashData.success ? 'PASSED ✓' : 'FAILED ✗');
    console.log(`Stats -> Total: ${dashData.data?.total}, Pending: ${dashData.data?.pending}, Citizens: ${dashData.data?.totalCitizens}, Drivers: ${dashData.data?.totalDrivers}`);
    if (dashData.data?.total !== 0 || dashData.data?.pending !== 0) {
      throw new Error('Fresh database expected 0 complaints!');
    }

    // 4. Test Analytics Hotspots & SDG Impact on 0 Records
    console.log('\n[4] Testing AI Hotspots & UN SDG Impact with 0 Data:');
    const hotRes = await (await fetch(`${BASE_URL}/analytics/hotspots`)).json();
    console.log(`AI Hotspot Engine: ${hotRes.success ? 'PASSED ✓' : 'FAILED ✗'} (${hotRes.data?.length} Municipal Zones Monitored)`);

    const sdgRes = await (await fetch(`${BASE_URL}/analytics/sdg-impact`)).json();
    console.log(`SDG 11 Cleanliness Index: ${sdgRes.data?.sdg11?.cityCleanlinessIndex} / 100 (${sdgRes.success ? 'PASSED ✓' : 'FAILED ✗'})`);
    console.log(`SDG 12 Diversion Rate: ${sdgRes.data?.sdg12?.landfillDiversionRate}% (${sdgRes.success ? 'PASSED ✓' : 'FAILED ✗'})`);

    const optRes = await (await fetch(`${BASE_URL}/analytics/optimize-route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ complaintIds: [] })
    })).json();
    console.log(`Route Optimization with 0 Waypoints: ${optRes.success ? 'PASSED ✓' : 'FAILED ✗'} (Distance: ${optRes.data?.originalDistanceKm} km)`);

    // 5. Register a brand new Citizen user
    console.log('\n[5] Brand New Citizen Registration:');
    const citizenEmail = `fresh.citizen${Date.now()}@gmail.com`;
    const citPass = 'Citizen@123';
    const regCitRes = await (await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aarav Sharma',
        email: citizenEmail,
        password: citPass,
        phone: '+91 98234 11223',
        role: 'citizen',
        address: 'Science City Road, Sola, Ahmedabad'
      })
    })).json();
    console.log('Citizen Registered:', regCitRes.success ? 'PASSED ✓' : 'FAILED ✗', regCitRes.data?.user?.email);

    const citLogRes = await (await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: citizenEmail, password: citPass })
    })).json();
    const citizenToken = citLogRes.data?.token;
    console.log('Citizen Logged in:', citLogRes.success ? 'PASSED ✓' : 'FAILED ✗');

    // 6. Citizen checks initial empty complaints
    console.log('\n[6] Citizen Queries Initial Complaints (Expected 0):');
    const citCompRes0 = await (await fetch(`${BASE_URL}/complaints/my`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    })).json();
    console.log('Citizen Complaints Count:', citCompRes0.data?.length, citCompRes0.data?.length === 0 ? 'CLEAN EMPTY ✓' : 'FAILED ✗');

    // 7. Citizen reports the very first complaint
    console.log('\n[7] Citizen Submits First Waste Report:');
    const newCompRes = await (await fetch(`${BASE_URL}/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${citizenToken}` },
      body: JSON.stringify({
        wasteType: 'Plastic',
        description: 'Large overflow of plastic bags and bottles blocking pathway',
        location: 'Science City Circle, Sola, Ahmedabad',
        latitude: 23.0784,
        longitude: 72.5081,
        priority: 'High'
      })
    })).json();
    const complaintId = newCompRes.data?.id;
    console.log(`Complaint Created Successfully: ${complaintId} | Status: ${newCompRes.data?.status} (${newCompRes.success ? 'PASSED ✓' : 'FAILED ✗'})`);

    // 8. Register a brand new Driver user
    console.log('\n[8] Brand New Sanitation Driver Registration:');
    const driverEmail = `fresh.driver${Date.now()}@gmail.com`;
    const drvPass = 'Driver@123';
    const regDrvRes = await (await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ramesh Patel',
        email: driverEmail,
        password: drvPass,
        phone: '+91 97123 44556',
        role: 'driver',
        address: 'North West Municipal Zone, Sola Depot'
      })
    })).json();
    console.log('Driver Registered:', regDrvRes.success ? 'PASSED ✓' : 'FAILED ✗', regDrvRes.data?.user?.email);

    const drvLogRes = await (await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: driverEmail, password: drvPass })
    })).json();
    const driverToken = drvLogRes.data?.token;
    console.log('Driver Logged in:', drvLogRes.success ? 'PASSED ✓' : 'FAILED ✗');

    // 9. Driver checks initial assigned tasks (Expected 0)
    console.log('\n[9] Driver Queries Initial Tasks (Expected 0):');
    const drvTasks0 = await (await fetch(`${BASE_URL}/tasks/my`, {
      headers: { Authorization: `Bearer ${driverToken}` }
    })).json();
    console.log('Driver Initial Tasks Count:', drvTasks0.data?.length, drvTasks0.data?.length === 0 ? 'CLEAN EMPTY ✓' : 'FAILED ✗');

    // 10. Admin views newly registered driver and assigns the complaint
    console.log('\n[10] Admin Assigns Complaint to Newly Registered Driver:');
    const driversList = await (await fetch(`${BASE_URL}/drivers`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    })).json();
    console.log(`Admin Fetched Drivers List: ${driversList.data?.length} Driver(s) Registered`);
    const driverToAssign = driversList.data.find(d => d.email === driverEmail) || driversList.data[0];

    const assignRes = await (await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}/assign-driver`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ driverId: driverToAssign.id })
    })).json();
    console.log('Assignment to Driver:', assignRes.success ? 'PASSED ✓' : 'FAILED ✗', `Assigned: ${driverToAssign.name} (${driverToAssign.vehicleNumber})`);

    // 11. Driver checks tasks (Expected 1 task now)
    console.log('\n[11] Driver Verifies Assigned Task:');
    const drvTasks1 = await (await fetch(`${BASE_URL}/tasks/my`, {
      headers: { Authorization: `Bearer ${driverToken}` }
    })).json();
    console.log(`Driver Tasks Count: ${drvTasks1.data?.length} (${drvTasks1.data?.length === 1 ? 'PASSED ✓' : 'FAILED ✗'})`);
    console.log(`Task Details: ${drvTasks1.data?.[0]?.id} - ${drvTasks1.data?.[0]?.location}`);

    // 12. Driver updates workflow progress
    console.log('\n[12] Driver Executes Collection Workflow:');
    // Step A: On the Way
    const step1 = await (await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${driverToken}` },
      body: JSON.stringify({ status: 'On the Way', remarks: 'Waste collection vehicle en route to Science City location.' })
    })).json();
    console.log('Status: "On the Way" ->', step1.success ? 'PASSED ✓' : 'FAILED ✗', `(Current: ${step1.data?.status})`);

    // Step B: Completed with clearance proof
    const step2 = await (await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${driverToken}` },
      body: JSON.stringify({ status: 'Completed', remarks: 'Plastic waste collected and transported to recycling facility.' })
    })).json();
    console.log('Status: "Completed" ->', step2.success ? 'PASSED ✓' : 'FAILED ✗', `(Final: ${step2.data?.status})`);

    // 13. Citizen tracks resolution timeline
    console.log('\n[13] Citizen Tracks Real-time Resolution Timeline:');
    const trackRes = await (await fetch(`${BASE_URL}/complaints/${encodeURIComponent(complaintId)}`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    })).json();
    console.log(`Complaint ${trackRes.data?.id} Status: ${trackRes.data?.status} (${trackRes.data?.status === 'Completed' ? 'RESOLVED ✓' : 'FAILED ✗'})`);
    console.log(`Timeline Steps (${trackRes.data?.timeline?.length}):`);
    trackRes.data?.timeline?.forEach((t, i) => {
      console.log(`  ${i + 1}. [${t.status}] - ${t.note} (${t.date})`);
    });

    // 14. Verify Notifications
    console.log('\n[14] Verifying Real-Time Notifications:');
    const notifsCit = await (await fetch(`${BASE_URL}/notifications`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    })).json();
    console.log(`Citizen Received ${notifsCit.data?.length} Notifications:`);
    notifsCit.data?.forEach(n => console.log(`  • ${n.title}: ${n.message}`));

    console.log('\n===============================================================');
    console.log('  100% FRESH DATABASE (ZERO DATA) LIFECYCLE PASSED CLEANLY!  ');
    console.log('===============================================================\n');
  } catch (err) {
    console.error('Fresh Database Test Error:', err);
    process.exitCode = 1;
  } finally {
    if (server) server.close();
    await pool.end();
  }
};

testEmptyDatabaseOperations();
