import { query } from '../config/database.js';
import { assignDriver } from '../controllers/complaintController.js';

async function testE2E() {
  console.log('=== NIRMALAM: END-TO-END TASK ASSIGNMENT & WHATSAPP TEST ===\n');

  try {
    // 1. Fetch an existing complaint or ensure one exists
    const compRes = await query(`
      SELECT c.*, u.name AS citizen_name, u.phone AS citizen_phone
      FROM complaints c
      LEFT JOIN users u ON c.citizen_id = u.id
      ORDER BY c.id ASC
      LIMIT 1
    `);

    if (compRes.rows.length === 0) {
      console.log('No complaints found in database to test.');
      process.exit(0);
    }
    const complaint = compRes.rows[0];

    // 2. Fetch a driver
    const driverRes = await query(`
      SELECT d.*, u.name AS driver_name, u.phone AS driver_phone
      FROM drivers d
      LEFT JOIN users u ON d.user_id = u.id
      WHERE u.phone IS NOT NULL AND u.phone != ''
      LIMIT 1
    `);

    if (driverRes.rows.length === 0) {
      console.log('No drivers with phone found to test.');
      process.exit(0);
    }
    const driver = driverRes.rows[0];

    console.log(`Testing assignment for Complaint: ${complaint.complaint_number}`);
    console.log(`Assigning to Driver: ${driver.driver_name} (Code: ${driver.driver_code}, Phone: ${driver.driver_phone})`);
    console.log(`Citizen: ${complaint.citizen_name} (Phone: ${complaint.citizen_phone || 'N/A'})`);
    console.log(`Location: ${complaint.address}`);

    // Mock Express req, res, next
    const req = {
      params: { id: complaint.complaint_number },
      body: { workerId: driver.driver_code },
      user: { id: 1, role: 'admin', name: 'Super Admin' }
    };

    let responseData = null;
    let statusCode = 200;

    const res = {
      status: (code) => {
        statusCode = code;
        return res;
      },
      json: (data) => {
        responseData = data;
        return res;
      }
    };

    const next = (err) => {
      if (err) console.error('Next error:', err);
    };

    await assignDriver(req, res, next);

    console.log(`\nAssignment Response Status: ${statusCode}`);
    if (responseData && responseData.success) {
      console.log('✓ Task successfully assigned in database!');
      console.log(`Assigned Worker: ${responseData.data?.assignedWorkerName || responseData.data?.assignedDriverName}`);
      console.log(`Updated Status: ${responseData.data?.status}`);
    } else {
      console.log('Response:', responseData);
    }

    console.log('\n=== E2E ASSIGNMENT VERIFICATION COMPLETE ===');
    process.exit(0);
  } catch (err) {
    console.error('E2E Test Failure:', err);
    process.exit(1);
  }
}

testE2E();
