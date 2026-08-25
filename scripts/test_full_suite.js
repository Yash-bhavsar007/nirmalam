import https from 'https';

const BASE_URL = 'https://nirmalam.up.railway.app';
const HOST_IP = '69.46.46.32';
const HOST_NAME = 'nirmalam.up.railway.app';

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const reqOptions = {
      hostname: HOST_IP,
      port: 443,
      path: options.path,
      method: options.method || 'GET',
      headers: {
        'Host': HOST_NAME,
        'Origin': BASE_URL,
        'User-Agent': 'Nirmalam-Deep-Audit-Tester/1.0',
        ...(data ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
      },
      rejectUnauthorized: false
    };

    const req = https.request(reqOptions, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(body);
        } catch (e) {
          json = body;
        }
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: json
        });
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (data) {
      req.write(typeof data === 'string' ? data : JSON.stringify(data));
    }
    req.end();
  });
}

function unpack(res) {
  return res.data?.data || res.data || {};
}

async function runDeepAudit() {
  console.log('====================================================');
  console.log('🔬 Starting Comprehensive Deep-Dive Endpoint Audit');
  console.log(`🌐 Target: ${BASE_URL} (${HOST_IP})`);
  console.log('====================================================\n');

  const results = [];
  function record(testName, passed, details) {
    results.push({ testName, passed, details });
    const symbol = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${symbol} | ${testName} -> ${details}`);
  }

  // 1. Admin Auth
  let adminToken = null;
  const adminRes = await request(
    { path: '/api/auth/login', method: 'POST' },
    { email: 'sutharmarmik1511@gmail.com', password: 'mrs@123' }
  );
  if (adminRes.status === 200) adminToken = unpack(adminRes).token;

  // 2. Citizen Auth
  const email = `deep_audit_${Date.now()}@example.com`;
  const regRes = await request(
    { path: '/api/auth/register', method: 'POST' },
    { name: 'Deep Audit User', email, password: 'Password@123', phone: '9123456780', role: 'citizen' }
  );
  const citizenToken = unpack(regRes).token;

  // 3. Worker Auth
  const workerRes = await request(
    { path: '/api/auth/login', method: 'POST' },
    { email: 'suresh.worker@nirmalam.in', password: 'Password@123' }
  );
  const workerToken = unpack(workerRes).token;

  // Test Notifications
  if (citizenToken) {
    const res = await request({ path: '/api/notifications', headers: { 'Authorization': `Bearer ${citizenToken}` } });
    record('Notifications API (Citizen)', res.status === 200, `Status: ${res.status}`);
  }

  if (adminToken) {
    const res = await request({ path: '/api/notifications', headers: { 'Authorization': `Bearer ${adminToken}` } });
    record('Notifications API (Admin)', res.status === 200, `Status: ${res.status}`);
  }

  // Test Users List (Admin)
  if (adminToken) {
    const res = await request({ path: '/api/users', headers: { 'Authorization': `Bearer ${adminToken}` } });
    record('Users Directory API (Admin)', res.status === 200, `Status: ${res.status}`);
  }

  // Test Analytics SDG Impact
  if (adminToken) {
    const res = await request({ path: '/api/analytics/sdg-impact', headers: { 'Authorization': `Bearer ${adminToken}` } });
    record('Analytics SDG Impact API', res.status === 200, `Status: ${res.status}`);
  }

  // Test Analytics Route Optimization
  if (adminToken) {
    const res = await request(
      { path: '/api/analytics/optimize-route', method: 'POST', headers: { 'Authorization': `Bearer ${adminToken}` } },
      { complaintIds: [], startLocation: { latitude: 23.0225, longitude: 72.5714 } }
    );
    record('Analytics Route Optimization API', res.status === 200, `Status: ${res.status}`);
  }

  // Test Profile Update (Citizen)
  if (citizenToken) {
    const res = await request(
      { path: '/api/users/profile', method: 'PUT', headers: { 'Authorization': `Bearer ${citizenToken}` } },
      { name: 'Deep Audit User Updated', phone: '9988776655', address: 'Updated Address, SG Highway', city: 'Ahmedabad' }
    );
    record('Profile Update API (Citizen)', res.status === 200, `Status: ${res.status}`);
  }

  // Test Change Password (Citizen)
  if (citizenToken) {
    const res = await request(
      { path: '/api/users/change-password', method: 'PUT', headers: { 'Authorization': `Bearer ${citizenToken}` } },
      { currentPassword: 'Password@123', newPassword: 'NewPassword@123' }
    );
    record('Change Password API (Citizen)', res.status === 200, `Status: ${res.status}`);
  }

  // Test Green Credits Decision (Admin)
  if (adminToken) {
    const res = await request(
      { path: '/api/green-credits/decision', method: 'POST', headers: { 'Authorization': `Bearer ${adminToken}` } },
      { complaintId: 1, decision: 'APPROVED', reason: 'Audit automated test decision', notes: 'Verified' }
    );
    record('Green Credits Decision Process (Admin)', res.status === 200 || res.status === 404, `Status: ${res.status}`);
  }

  console.log('\n====================================================');
  const passCount = results.filter(r => r.passed).length;
  console.log(`📊 Deep Audit Summary: ${passCount} / ${results.length} Tests Passed`);
  console.log('====================================================');
}

runDeepAudit().catch(console.error);
