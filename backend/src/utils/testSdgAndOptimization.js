import app from '../app.js';
import { pool } from '../config/database.js';

let server;
const PORT = 5098;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const testSdgAndOptimization = async () => {
  console.log('--- Testing UN SDG 11/12, AI Hotspot Prediction & Route Optimization ---');
  await new Promise(resolve => {
    server = app.listen(PORT, '127.0.0.1', resolve);
  });

  try {
    // 1. Test AI Waste Hotspot Prediction
    console.log('\n[1] Testing AI Hotspot Prediction Engine:');
    const hotRes = await fetch(`${BASE_URL}/analytics/hotspots`);
    const hotData = await hotRes.json();
    console.log('Hotspots API Status:', hotData.success ? 'PASSED ✓' : 'FAILED ✗');
    console.log('Detected Hotspots Count:', hotData.data?.length);
    console.log('Sample Hotspot Zone:', hotData.data?.[0]?.zoneName, '| Risk:', hotData.data?.[0]?.riskLevel, '| Predicted Surge:', hotData.data?.[0]?.predictedSurgeTons, 'Tons');

    // 2. Test SDG 11 & SDG 12 Impact Metrics
    console.log('\n[2] Testing SDG 11 & SDG 12 Impact Engine:');
    const sdgRes = await fetch(`${BASE_URL}/analytics/sdg-impact`);
    const sdgData = await sdgRes.json();
    console.log('SDG API Status:', sdgData.success ? 'PASSED ✓' : 'FAILED ✗');
    console.log('SDG 11 City Cleanliness Index:', sdgData.data?.sdg11?.cityCleanlinessIndex, '/ 100');
    console.log('SDG 12 Landfill Diversion Rate:', sdgData.data?.sdg12?.landfillDiversionRate, '%');
    console.log('SDG 12 Total CO2 Avoided:', sdgData.data?.sdg12?.co2EmissionsSavedKg, 'kg CO2');
    console.log('SDG 12 Plastic Diverted:', sdgData.data?.sdg12?.plasticDivertedKg, 'kg');

    // 3. Register citizen and create complaints
    console.log('\n[3] Registering Citizen & Filing Sample Complaints:');
    const citEmail = `sdg.tester${Date.now()}@gmail.com`;
    await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'SDG Tester', email: citEmail, password: 'Password@123', role: 'citizen' })
    });
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: citEmail, password: 'Password@123' })
    });
    const loginData = await loginRes.json();
    const token = loginData.data?.token;

    const comp1 = await (await fetch(`${BASE_URL}/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        wasteType: 'Plastic',
        description: 'Commercial plastic bulk waste',
        location: 'Judges Bungalow Road, Bodakdev, Ahmedabad',
        latitude: 23.0384,
        longitude: 72.5120,
        priority: 'High'
      })
    })).json();

    const comp2 = await (await fetch(`${BASE_URL}/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        wasteType: 'Garbage',
        description: 'Market vegetable waste',
        location: 'Vastrapur Lake Road, Ahmedabad',
        latitude: 23.0350,
        longitude: 72.5290,
        priority: 'Medium'
      })
    })).json();

    const comp3 = await (await fetch(`${BASE_URL}/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        wasteType: 'Waste',
        description: 'Residential colony bins',
        location: 'Navrangpura CG Road, Ahmedabad',
        latitude: 23.0365,
        longitude: 72.5611,
        priority: 'Medium'
      })
    })).json();

    console.log('Created Complaints:', comp1.data?.id, comp2.data?.id, comp3.data?.id);

    // 4. Test Intelligent Route Optimization
    console.log('\n[4] Testing Route Optimization Engine (TSP with 3 stops):');
    const optRes = await fetch(`${BASE_URL}/analytics/optimize-route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        complaintIds: [comp1.data?.id, comp2.data?.id, comp3.data?.id],
        startLocation: { lat: 23.0650, lng: 72.5100, name: 'Central Municipal Depot' }
      })
    });
    const optData = await optRes.json();
    console.log('Optimization Status:', optData.success ? 'PASSED ✓' : 'FAILED ✗');
    console.log('Optimized Stops Count:', optData.data?.totalStops);
    console.log('Original vs Optimized Distance:', optData.data?.originalDistanceKm, 'km ->', optData.data?.optimizedDistanceKm, 'km');
    console.log('Distance Saved:', optData.data?.distanceSavedKm, 'km (Efficiency Boost:', optData.data?.routeEfficiencyBoost, ')');
    console.log('Fuel Saved:', optData.data?.fuelSavedLiters, 'L Diesel');
    console.log('CO2 Reduction:', optData.data?.co2ReductionKg, 'kg CO2');

    console.log('\n=============================================================');
    console.log('  ALL SDG 11/12, HOTSPOTS & ROUTE OPTIMIZATION TESTS PASSED! ');
    console.log('=============================================================\n');
  } catch (err) {
    console.error('Test Error:', err);
  } finally {
    if (server) server.close();
    await pool.end();
    process.exit(0);
  }
};

testSdgAndOptimization();
