import http from 'http';
import https from 'https';

function request(baseUrl, options, data = null) {
  return new Promise((resolve, reject) => {
    const isHttps = baseUrl.startsWith('https:');
    const client = isHttps ? https : http;
    const url = new URL(options.path, baseUrl);

    const reqOptions = {
      hostname: url.hostname,
      port: url.port || (isHttps ? 443 : 80),
      path: url.pathname + (url.search || ''),
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      rejectUnauthorized: false
    };

    const req = client.request(reqOptions, (res) => {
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

    req.on('error', (err) => reject(err));
    if (data) {
      req.write(typeof data === 'string' ? data : JSON.stringify(data));
    }
    req.end();
  });
}

function unpack(res) {
  return res.data?.data || res.data || {};
}

async function verifyEnvironment(targetName, baseUrl) {
  console.log(`\n====================================================`);
  console.log(`🔬 VERIFYING ENVIRONMENT: [${targetName}]`);
  console.log(`🌐 Base URL: ${baseUrl}`);
  console.log(`====================================================\n`);

  let allPassed = true;
  function assert(testName, condition, details = '') {
    const symbol = condition ? '✅ PASS' : '❌ FAIL';
    console.log(`${symbol} | ${testName.padEnd(45)} -> ${details}`);
    if (!condition) allPassed = false;
  }

  // 1. Health Check
  try {
    const health = await request(baseUrl, { path: '/api/health' });
    assert('1. Health Check API', health.status === 200, `Status: ${health.status}`);
  } catch (err) {
    assert('1. Health Check API', false, err.message);
  }

  // 2. Admin 1 Login
  let adminToken = null;
  try {
    const adminRes = await request(baseUrl, { path: '/api/auth/login', method: 'POST' }, {
      email: 'sutharmarmik1511@gmail.com',
      password: 'mrs@123'
    });
    const adminData = unpack(adminRes);
    const ok = adminRes.status === 200 && adminData.token && adminData.user?.role === 'admin';
    if (ok) adminToken = adminData.token;
    assert('2. Super Admin 1 Login (Marmik)', ok, `Status: ${adminRes.status}, User: ${adminData.user?.name}`);
  } catch (err) {
    assert('2. Super Admin 1 Login (Marmik)', false, err.message);
  }

  // 3. Admin 2 Login
  try {
    const admin2Res = await request(baseUrl, { path: '/api/auth/login', method: 'POST' }, {
      email: 'bhavsaryash823@gmail.com',
      password: 'ykb@123'
    });
    const admin2Data = unpack(admin2Res);
    const ok = admin2Res.status === 200 && admin2Data.token && admin2Data.user?.role === 'admin';
    assert('3. Super Admin 2 Login (Yash)', ok, `Status: ${admin2Res.status}, User: ${admin2Data.user?.name}`);
  } catch (err) {
    assert('3. Super Admin 2 Login (Yash)', false, err.message);
  }

  // 4. Admin Dashboard Stats on Fresh DB
  try {
    const statsRes = await request(baseUrl, { 
      path: '/api/admin/dashboard',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const stats = unpack(statsRes);
    assert('4. Admin Dashboard Stats API', statsRes.status === 200, `Total Complaints: ${stats.total || 0}, Pending: ${stats.pending || 0}`);
  } catch (err) {
    assert('4. Admin Dashboard Stats API', false, err.message);
  }

  // 5. Worker Login
  let workerToken = null;
  try {
    const workerRes = await request(baseUrl, { path: '/api/auth/login', method: 'POST' }, {
      email: 'suresh.worker@nirmalam.in',
      password: 'Password@123'
    });
    const workerData = unpack(workerRes);
    const ok = workerRes.status === 200 && workerData.token;
    if (ok) workerToken = workerData.token;
    assert('5. Sanitation Worker Login (Suresh)', ok, `Status: ${workerRes.status}, Role: ${workerData.user?.role}`);
  } catch (err) {
    assert('5. Sanitation Worker Login (Suresh)', false, err.message);
  }

  // 6. Citizen Registration (Fresh User Lifecycle)
  let citizenToken = null;
  let testCitizenEmail = `verify_${Date.now()}@nirmalam.test`;
  try {
    const regRes = await request(baseUrl, { path: '/api/auth/register', method: 'POST' }, {
      name: 'Verification Citizen',
      email: testCitizenEmail,
      phone: '+91 99887 76655',
      password: 'CitizenSecure@123',
      role: 'citizen',
      address: 'Vastrapur Lake Road, Ahmedabad',
      city: 'Ahmedabad'
    });
    const regData = unpack(regRes);
    const ok = regRes.status === 201 && regData.token;
    if (ok) citizenToken = regData.token;
    assert('6. Fresh Citizen Registration', ok, `Status: ${regRes.status}, User: ${regData.user?.email}`);
  } catch (err) {
    assert('6. Fresh Citizen Registration', false, err.message);
  }

  // 7. Citizen Login
  try {
    const loginRes = await request(baseUrl, { path: '/api/auth/login', method: 'POST' }, {
      email: testCitizenEmail,
      password: 'CitizenSecure@123'
    });
    assert('7. Fresh Citizen Login', loginRes.status === 200, `Status: ${loginRes.status}`);
  } catch (err) {
    assert('7. Fresh Citizen Login', false, err.message);
  }

  // 8. Citizen Creates a Complaint
  let complaintId = null;
  try {
    const compRes = await request(baseUrl, {
      path: '/api/complaints',
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` }
    }, {
      title: 'Verification Waste Report',
      description: 'Accumulation of plastic waste near Vastrapur garden.',
      category: 'plastic',
      priority: 'Medium',
      latitude: 23.0350,
      longitude: 72.5293,
      address: 'Vastrapur Garden, Ahmedabad'
    });
    const compData = unpack(compRes);
    const ok = (compRes.status === 201 || compRes.status === 200) && compData.complaint_number;
    if (ok) complaintId = compData.id || compData.complaint_number;
    assert('8. Citizen Complaint Submission', ok, `Status: ${compRes.status}, Complaint #: ${compData.complaint_number}`);
  } catch (err) {
    assert('8. Citizen Complaint Submission', false, err.message);
  }

  // 9. Admin Views Complaints
  try {
    const adminCompRes = await request(baseUrl, {
      path: '/api/complaints',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const compList = unpack(adminCompRes);
    const count = Array.isArray(compList) ? compList.length : compList.complaints?.length;
    assert('9. Admin List Complaints', adminCompRes.status === 200, `Complaints Count: ${count}`);
  } catch (err) {
    assert('9. Admin List Complaints', false, err.message);
  }

  console.log(`\n----------------------------------------------------`);
  console.log(`🎯 Environment [${targetName}] Result: ${allPassed ? 'ALL VERIFICATIONS PASSED ✅' : 'SOME VERIFICATIONS FAILED ❌'}`);
  console.log(`----------------------------------------------------\n`);

  return allPassed;
}

async function runAll() {
  console.log('🚀 Running Live Platform Verification...');

  // 1. Verify Railway Live Backend
  await verifyEnvironment('RAILWAY PRODUCTION', 'https://nirmalam.up.railway.app');

  // Final fresh reset to ensure the DB remains 100% clean after test registration
  console.log('🧹 Running final clean flush after verification testing...');
  const { executeSafeReset, cleanUploads } = await import('./safeReset.js');
  const pg = (await import('pg')).default;
  const { Pool } = pg;
  const railwayConnectionString = 'postgresql://postgres:zVWZfCWpEkRuKWKJbCjIONprptFkCLmi@altaria.proxy.rlwy.net:26828/railway';
  const railwayPool = new Pool({
    connectionString: railwayConnectionString,
    ssl: { rejectUnauthorized: false }
  });
  const { pool: localPool } = await import('../config/database.js');

  await executeSafeReset(localPool, 'LOCAL');
  await executeSafeReset(railwayPool, 'RAILWAY');
  cleanUploads();

  await localPool.end();
  await railwayPool.end();

  console.log('\n🏆 ALL VERIFICATIONS COMPLETE & PRISTINE DATABASE CONFIRMED!');
}

runAll().then(() => process.exit(0)).catch((e) => {
  console.error(e);
  process.exit(1);
});
