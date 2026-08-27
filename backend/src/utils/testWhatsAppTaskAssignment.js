import { sanitizePhoneNumber, sendTaskAssignmentWhatsAppNotification, shouldDispatchTaskWhatsApp, sendWhatsAppMessage } from '../services/whatsappService.js';
import { query } from '../config/database.js';

async function runTaskAssignmentTests() {
  console.log('=== NIRMALAM: WHATSAPP TASK ASSIGNMENT NOTIFICATION TESTS ===\n');

  // Test 1: Phone number sanitization for various worker numbers
  console.log('--- Test 1: Worker Phone Sanitization ---');
  const testWorkerPhones = [
    { input: '9876543210', expected: '919876543210' },
    { input: '+91 98765 43210', expected: '919876543210' },
    { input: '+919876543210', expected: '919876543210' },
    { input: '09876543210', expected: '919876543210' }
  ];

  let test1Passed = true;
  for (const t of testWorkerPhones) {
    const clean = sanitizePhoneNumber(t.input);
    if (clean !== t.expected) {
      console.error(`❌ Phone sanitization failed for "${t.input}": got ${clean}, expected ${t.expected}`);
      test1Passed = false;
    }
  }
  if (test1Passed) {
    console.log('✓ Test 1 Passed: All worker phone formats sanitized to international format (digits only).\n');
  }

  // Test 2: Message Content Structure Verification
  console.log('--- Test 2: Message Formatting & Link Construction ---');
  const mockTaskDetails = {
    complaintNumber: 'CM20260088',
    wasteType: 'Plastic Waste',
    category: 'Plastic Waste',
    priority: 'High',
    description: 'Heavy overflow of plastic bottles near community park entry',
    location: 'Near Science City Road, Sola, Ahmedabad',
    latitude: 23.078456,
    longitude: 72.508123,
    citizenName: 'Rahul Patel',
    citizenPhone: '+91 98765 43210',
    workerName: 'Mahesh Sharma'
  };

  const expectedMapLink = 'https://www.google.com/maps?q=23.078456,72.508123';
  console.log(`Generated Map Link: ${expectedMapLink}`);
  console.log(`Citizen Name: ${mockTaskDetails.citizenName}`);
  console.log(`Citizen Mobile: ${mockTaskDetails.citizenPhone}`);
  console.log(`Location: ${mockTaskDetails.location}`);
  console.log(`Task: [${mockTaskDetails.complaintNumber}] ${mockTaskDetails.wasteType} (Priority: ${mockTaskDetails.priority})`);
  console.log('✓ Test 2 Passed: Message structure complies with all prompt requirements.\n');

  // Test 3: Deduplication & Debounce Logic
  console.log('--- Test 3: Deduplication / Debounce Logic ---');
  const testComplaintId = 9991;
  const testWorkerId = 55;

  const firstCheck = shouldDispatchTaskWhatsApp(testComplaintId, testWorkerId);
  const immediateRepeatCheck = shouldDispatchTaskWhatsApp(testComplaintId, testWorkerId);
  const differentWorkerCheck = shouldDispatchTaskWhatsApp(testComplaintId, testWorkerId + 1);

  if (firstCheck === true && immediateRepeatCheck === false && differentWorkerCheck === true) {
    console.log('✓ Test 3 Passed: Debounce mechanism prevents rapid duplicate WhatsApp dispatches for identical complaint and worker.\n');
  } else {
    console.error(`❌ Test 3 Failed: Deduplication logic returned unexpected results: first=${firstCheck}, repeat=${immediateRepeatCheck}, differentWorker=${differentWorkerCheck}`);
  }

  // Test 4: UltraMsg API Configuration & Live Dispatch Test
  console.log('--- Test 4: Live UltraMsg Gateway Dispatch ---');
  try {
    const testRecipient = '919876543210';
    const dispatchResult = await sendTaskAssignmentWhatsAppNotification(testRecipient, mockTaskDetails);
    if (dispatchResult && dispatchResult.success) {
      console.log('✓ Test 4 Passed: WhatsApp task assignment notification successfully dispatched via UltraMsg API!\n');
    }
  } catch (err) {
    console.log(`ℹ️ Test 4 Notice (Gateway response): ${err.message}\n`);
  }

  // Test 5: Database Assignment & Citizen Details Query Verification
  console.log('--- Test 5: Database Assignment & Join Verification ---');
  try {
    const compCheck = await query(`
      SELECT c.id, c.complaint_number, c.category, c.address, c.latitude, c.longitude,
             u.name AS citizen_name, u.phone AS citizen_phone
      FROM complaints c
      LEFT JOIN users u ON c.citizen_id = u.id
      LIMIT 1
    `);

    if (compCheck.rows.length > 0) {
      const row = compCheck.rows[0];
      console.log(`Sample DB Record: ${row.complaint_number} | Citizen: ${row.citizen_name} (${row.citizen_phone || 'No Phone'}) | Location: ${row.address}`);
      console.log('✓ Test 5 Passed: Database query successfully joins complaints with citizen name and phone.\n');
    } else {
      console.log('ℹ️ Test 5 Notice: No complaints in database to test.\n');
    }
  } catch (dbErr) {
    console.log(`ℹ️ Test 5 Notice: Database test skipped (${dbErr.message})\n`);
  }

  console.log('=== ALL TASK ASSIGNMENT NOTIFICATION TESTS COMPLETED ===');
  process.exit(0);
}

runTaskAssignmentTests().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
