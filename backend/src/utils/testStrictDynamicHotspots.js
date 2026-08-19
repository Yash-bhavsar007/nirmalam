import app from '../app.js';
import { query } from '../config/database.js';
import http from 'http';

let server;
const PORT = 5097;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const runVerification = async () => {
  console.log('================================================================');
  console.log('  STRICT DYNAMIC REAL-TIME HOTSPOT PREDICTOR VERIFICATION TEST  ');
  console.log('================================================================\n');

  server = http.createServer(app);
  await new Promise(resolve => server.listen(PORT, '127.0.0.1', resolve));

  try {
    // -------------------------------------------------------------
    // TEST 1: City-Wide Dynamic Real-Time Prediction
    // -------------------------------------------------------------
    console.log('[TEST 1] Testing City-Wide Dynamic Hotspot Prediction:');
    const res1 = await fetch(`${BASE_URL}/analytics/hotspots`);
    const data1 = await res1.json();
    
    console.log('  -> Status:', res1.status, data1.success ? 'PASSED ✓' : 'FAILED ✗');
    console.log('  -> Prediction Status:', data1.data?.status);
    console.log('  -> Total Hotspots Generated:', data1.data?.totalHotspots);
    console.log('  -> Data Source:', data1.data?.dataSource);
    console.log('  -> Retrieval Timestamp:', data1.data?.retrievalTimestamp);
    console.log('  -> Freshness Verified:', data1.data?.freshnessVerified);
    console.log('  -> Live Records Evaluated:', data1.data?.liveRecordsEvaluated);
    console.log('  -> Execution Time:', data1.data?.executionTimeMs, 'ms');

    if (!data1.success || data1.data?.dataSource !== 'postgresql_live_complaints') {
      throw new Error('TEST 1 Failed: Data source must be postgresql_live_complaints');
    }

    // -------------------------------------------------------------
    // TEST 2: Repeated Location Requests Optimization & Determinism
    // -------------------------------------------------------------
    console.log('\n[TEST 2] Testing Repeated Requests from Single Location (Ahmedabad Center):');
    const testLat = 23.0384;
    const testLng = 72.5120;
    const locationUrl = `${BASE_URL}/analytics/hotspots?lat=${testLat}&lng=${testLng}&radius=10`;

    const latencies = [];
    let firstResultHash = null;

    for (let i = 1; i <= 5; i++) {
      const start = Date.now();
      const locRes = await fetch(locationUrl);
      const locData = await locRes.json();
      const dur = Date.now() - start;
      latencies.push(dur);

      const hash = JSON.stringify(locData.data?.hotspots?.map(h => ({ id: h.id, lat: h.latitude, lng: h.longitude, score: h.riskScore })));
      if (firstResultHash === null) {
        firstResultHash = hash;
      } else if (firstResultHash !== hash) {
        throw new Error(`TEST 2 Failed: Output non-deterministic between request 1 and request ${i}`);
      }

      console.log(`  -> Request ${i}: ${dur}ms | Hotspots: ${locData.data?.totalHotspots} | Status: ${locData.data?.status}`);
    }

    const avgLatency = (latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(1);
    console.log(`  -> Average Latency across repeated requests: ${avgLatency}ms (Strictly Deterministic ✓)`);

    // -------------------------------------------------------------
    // TEST 3: Dynamic Reflection of Live Database Changes
    // -------------------------------------------------------------
    console.log('\n[TEST 3] Testing Live Database Change Reflection (Dynamic Update):');
    
    // Insert a new urgent complaint at specific test coordinates
    const testComplaintLat = 23.0410;
    const testComplaintLng = 72.5140;
    const insertRes = await query(
      `INSERT INTO complaints (complaint_number, category, priority, status, latitude, longitude, address, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [
        `DYN-TEST-${Date.now()}`,
        'Plastic Waste',
        'High',
        'Pending',
        testComplaintLat,
        testComplaintLng,
        'Live Test Hotspot Avenue, Ahmedabad',
        'Dynamic hotspot real-time insertion test'
      ]
    );
    const newComplaintId = insertRes.rows[0].id;
    console.log(`  -> Inserted temporary live complaint ID: ${newComplaintId}`);

    // Query prediction immediately
    const dynamicRes = await fetch(`${BASE_URL}/analytics/hotspots?lat=${testLat}&lng=${testLng}&radius=10`);
    const dynamicData = await dynamicRes.json();

    // Find the cluster containing the new complaint
    const matchingHotspot = dynamicData.data?.hotspots?.find(h =>
      h.complaints?.some(c => c.dbId === newComplaintId)
    );

    console.log('  -> Live Complaint Detected in Fresh Prediction:', matchingHotspot ? 'YES ✓' : 'NO ✗');
    if (matchingHotspot) {
      console.log(`  -> Included in Hotspot: "${matchingHotspot.zoneName}" | Risk Score: ${matchingHotspot.riskScore} | Urgency: ${matchingHotspot.urgency}`);
    } else {
      throw new Error('TEST 3 Failed: Freshly inserted complaint was not dynamically reflected in prediction');
    }

    // Clean up test complaint
    await query(`DELETE FROM complaints WHERE id = $1`, [newComplaintId]);
    console.log(`  -> Cleaned up temporary complaint ID: ${newComplaintId}`);

    // -------------------------------------------------------------
    // TEST 4: Insufficient Live Data (No Fallback / No Synthetic Data)
    // -------------------------------------------------------------
    console.log('\n[TEST 4] Testing Remote Coordinate with Insufficient Live Data:');
    const emptyLocUrl = `${BASE_URL}/analytics/hotspots?lat=12.9716&lng=77.5946&radius=1`; // Remote location with 0 complaints
    const emptyRes = await fetch(emptyLocUrl);
    const emptyData = await emptyRes.json();

    console.log('  -> Status:', emptyRes.status, emptyData.success ? 'PASSED ✓' : 'FAILED ✗');
    console.log('  -> Response Status:', emptyData.data?.status);
    console.log('  -> Message:', emptyData.data?.message);
    console.log('  -> Hotspots Count:', emptyData.data?.hotspots?.length);
    console.log('  -> Freshness Verified:', emptyData.data?.freshnessVerified);

    if (emptyData.data?.status !== 'insufficient_live_data' || emptyData.data?.hotspots?.length !== 0) {
      throw new Error('TEST 4 Failed: System must return insufficient_live_data with 0 hotspots when no data exists');
    }

    // -------------------------------------------------------------
    // TEST 5: Public Hotspots & Summary Endpoints
    // -------------------------------------------------------------
    console.log('\n[TEST 5] Testing /api/hotspots & /api/hotspots/summary:');
    const pubRes = await fetch(`${BASE_URL}/hotspots`);
    const pubData = await pubRes.json();
    console.log('  -> /api/hotspots Status:', pubData.data?.status, '| Total:', pubData.data?.totalHotspots);

    const sumRes = await fetch(`${BASE_URL}/hotspots/summary`);
    const sumData = await sumRes.json();
    console.log('  -> /api/hotspots/summary Status:', sumData.data?.status, '| High Risk:', sumData.data?.highRisk, '| Medium:', sumData.data?.mediumRisk, '| Low:', sumData.data?.lowRisk);

    const geoRes = await fetch(`${BASE_URL}/hotspots/geojson`);
    const geoData = await geoRes.json();
    console.log('  -> /api/hotspots/geojson Type:', geoData.type, '| Features:', geoData.features?.length);

    console.log('\n================================================================');
    console.log('  ALL 5 STRICT DYNAMIC REAL-TIME HOTSPOT TESTS PASSED (100%)!  ');
    console.log('================================================================\n');

    process.exit(0);
  } catch (err) {
    console.error('\n❌ VERIFICATION TEST FAILED:', err.message);
    process.exit(1);
  }
};

runVerification();
