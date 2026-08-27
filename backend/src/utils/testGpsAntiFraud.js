import {
  calculateHaversineDistanceMeters,
  evaluateProofGeofence,
  GEOFENCE_CONFIG
} from './geoDistance.js';
import { query } from '../config/database.js';

async function runGpsAntiFraudTests() {
  console.log('====================================================');
  console.log('🧪 Starting GPS Anti-Fraud & Geofence Verification Tests');
  console.log('====================================================\n');

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition, testName, details = '') {
    totalTests++;
    if (condition) {
      console.log(`✅ [PASS] ${testName}`);
      passedTests++;
    } else {
      console.error(`❌ [FAIL] ${testName} - ${details}`);
    }
  }

  // Reference Point: Sector 11 Gandhinagar, Gujarat (23.223000, 72.649000)
  const citizenLat = 23.223000;
  const citizenLng = 72.649000;

  // ---------------------------------------------------------------
  // Test 1: Haversine Exact Calculation & Identical Coordinates
  // ---------------------------------------------------------------
  const distZero = calculateHaversineDistanceMeters(citizenLat, citizenLng, citizenLat, citizenLng);
  assert(distZero === 0, 'Haversine identical point yields 0 meters', `Got ${distZero}`);

  // Test 2: Known Distance (~22.2 meters offset: lat +0.0002 deg)
  const workerCloseLat = 23.223180; // ~20.0m north
  const workerCloseLng = 72.649000;
  const distClose = calculateHaversineDistanceMeters(citizenLat, citizenLng, workerCloseLat, workerCloseLng);
  assert(distClose >= 18 && distClose <= 22, `Haversine close distance (~20m) measured: ${distClose}m`);

  // Test 3: Geofence Tier 1 (Auto Pass: <= 30m)
  const evalAutoPass = evaluateProofGeofence({
    citizenLat,
    citizenLng,
    workerLat: workerCloseLat,
    workerLng: workerCloseLng,
    workerAccuracy: 8
  });
  assert(
    evalAutoPass.tier === 'AUTO_PASS' && evalAutoPass.isPassed === true && evalAutoPass.needsAdminReview === false,
    'Geofence Auto-Pass (0-30m) validated successfully',
    JSON.stringify(evalAutoPass)
  );

  // Test 4: Geofence Tier 2 (Borderline: 30m - 75m, e.g. ~48m away)
  const workerBorderlineLat = 23.223430; // ~47.8m north
  const workerBorderlineLng = 72.649000;
  const distBorderline = calculateHaversineDistanceMeters(citizenLat, citizenLng, workerBorderlineLat, workerBorderlineLng);
  const evalBorderline = evaluateProofGeofence({
    citizenLat,
    citizenLng,
    workerLat: workerBorderlineLat,
    workerLng: workerBorderlineLng,
    workerAccuracy: 12
  });
  assert(
    evalBorderline.tier === 'BORDERLINE' && evalBorderline.needsAdminReview === true && evalBorderline.isPassed === false,
    `Geofence Borderline (30-75m) triggers Admin Review (Distance: ${distBorderline}m)`,
    JSON.stringify(evalBorderline)
  );

  // Test 5: Geofence Tier 3 (Out of Bounds: > 75m, e.g. ~130m away)
  const workerFarLat = 23.224170; // ~130m north
  const workerFarLng = 72.649000;
  const distFar = calculateHaversineDistanceMeters(citizenLat, citizenLng, workerFarLat, workerFarLng);
  const evalFar = evaluateProofGeofence({
    citizenLat,
    citizenLng,
    workerLat: workerFarLat,
    workerLng: workerFarLng,
    workerAccuracy: 10
  });
  assert(
    evalFar.tier === 'OUT_OF_BOUNDS' && evalFar.isPassed === false && evalFar.needsAdminReview === false,
    `Geofence Out of Bounds (>75m) automatically rejects (Distance: ${distFar}m)`,
    JSON.stringify(evalFar)
  );

  // Test 6: Low GPS Accuracy Check (> 100m accuracy radius)
  const evalPoorAccuracy = evaluateProofGeofence({
    citizenLat,
    citizenLng,
    workerLat: workerCloseLat, // Even though 20m close, accuracy is ±150m
    workerLng: workerCloseLng,
    workerAccuracy: 150
  });
  assert(
    evalPoorAccuracy.tier === 'BORDERLINE' && evalPoorAccuracy.needsAdminReview === true && evalPoorAccuracy.isPoorAccuracy === true,
    'Poor GPS Accuracy (>100m) safely escalates to Admin Review',
    JSON.stringify(evalPoorAccuracy)
  );

  // Test 7: Missing or zero coordinates handling
  const evalInvalidCoords = evaluateProofGeofence({
    citizenLat,
    citizenLng,
    workerLat: 0,
    workerLng: 0,
    workerAccuracy: 10
  });
  assert(
    evalInvalidCoords.tier === 'INVALID_GPS' && evalInvalidCoords.isPassed === false,
    'Invalid or 0,0 worker coordinates rejected cleanly'
  );

  // ---------------------------------------------------------------
  // Database Flow Simulation: Seed a complaint and test lifecycle
  // ---------------------------------------------------------------
  console.log('\n--- Testing Database Lifecycle with Anti-Fraud Metadata ---');

  try {
    // 1. Fetch an existing complaint or create a mock complaint
    const testComplaintNum = `TEST_GPS_${Date.now()}`;
    const insertRes = await query(`
      INSERT INTO complaints (
        complaint_number, category, title, description, address, latitude, longitude, status, priority, created_at
      ) VALUES (
        $1, 'Garbage Dump', 'Anti-Fraud Test Complaint', 'Testing geofence verification', 'Sector 11, Gandhinagar', $2, $3, 'In Progress', 'High', NOW()
      ) RETURNING id, complaint_number, latitude, longitude
    `, [testComplaintNum, citizenLat, citizenLng]);

    const createdComplaint = insertRes.rows[0];
    assert(createdComplaint && createdComplaint.id, `Created test complaint ${testComplaintNum}`);

    // 2. Simulate Borderline Proof Submission (48m away)
    const borderlineMlData = {
      proof_verification: {
        status: 'UNDER_REVIEW',
        geofence_tier: 'BORDERLINE',
        needs_admin_review: true,
        distance_meters: distBorderline,
        worker_latitude: workerBorderlineLat,
        worker_longitude: workerBorderlineLng,
        worker_accuracy: 12,
        citizen_latitude: citizenLat,
        citizen_longitude: citizenLng,
        proof_captured_at: new Date().toISOString(),
        proof_submitted_at: new Date().toISOString(),
        submitted_by: 'Test Worker',
        is_live_capture: true,
        review_reason: evalBorderline.reason
      }
    };

    await query(`
      UPDATE complaints 
      SET remarks = 'Proof submitted - Awaiting Admin Review',
          proof_image = '/uploads/test-proof.jpg',
          ml_data = $1
      WHERE id = $2
    `, [JSON.stringify(borderlineMlData), createdComplaint.id]);

    // Verify DB stored verification metadata
    const verifyRes1 = await query('SELECT status, proof_image, ml_data FROM complaints WHERE id = $1', [createdComplaint.id]);
    const storedMl1 = typeof verifyRes1.rows[0].ml_data === 'string' ? JSON.parse(verifyRes1.rows[0].ml_data) : verifyRes1.rows[0].ml_data;
    assert(
      storedMl1.proof_verification?.needs_admin_review === true && storedMl1.proof_verification?.status === 'UNDER_REVIEW',
      'Database accurately stores borderline review metadata and keeps complaint open'
    );

    // 3. Simulate Admin Review Approval
    borderlineMlData.proof_verification.status = 'ADMIN_APPROVED';
    borderlineMlData.proof_verification.needs_admin_review = false;
    borderlineMlData.proof_verification.reviewed_by = 'Admin Officer';
    borderlineMlData.proof_verification.reviewed_at = new Date().toISOString();

    await query(`
      UPDATE complaints 
      SET status = 'Completed', 
          resolved_at = NOW(),
          ml_data = $1
      WHERE id = $2
    `, [JSON.stringify(borderlineMlData), createdComplaint.id]);

    const verifyRes2 = await query('SELECT status, ml_data FROM complaints WHERE id = $1', [createdComplaint.id]);
    const storedMl2 = typeof verifyRes2.rows[0].ml_data === 'string' ? JSON.parse(verifyRes2.rows[0].ml_data) : verifyRes2.rows[0].ml_data;
    assert(
      verifyRes2.rows[0].status === 'Completed' && storedMl2.proof_verification?.status === 'ADMIN_APPROVED',
      'Admin approval transitions status to Completed with audit trail'
    );

    // Clean up test complaint
    await query('DELETE FROM complaints WHERE id = $1', [createdComplaint.id]);
    console.log('✓ Cleaned up temporary test complaint');
  } catch (err) {
    console.error('Database simulation error:', err.message);
  }

  console.log(`\n====================================================`);
  console.log(`🏁 GPS Anti-Fraud Test Results: ${passedTests}/${totalTests} Passed`);
  console.log(`====================================================\n`);

  process.exit(passedTests === totalTests ? 0 : 1);
}

runGpsAntiFraudTests();
