import https from 'https';
import fs from 'fs';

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
        'User-Agent': 'Nirmalam-Audit-Tester/1.0',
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

async function runAudit() {
  console.log('====================================================');
  console.log('🚀 Starting Full End-to-End Audit on Live Platform');
  console.log(`🌐 URL: ${BASE_URL} (Resolved to ${HOST_IP})`);
  console.log('====================================================\n');

  const results = [];
  function record(testName, passed, details) {
    results.push({ testName, passed, details });
    const symbol = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${symbol} | ${testName} -> ${details}`);
  }

  // 1. Health Check
  try {
    const res = await request({ path: '/api/health' });
    const payload = unpack(res);
    record('1. Health Check API', res.status === 200, `Status: ${res.status}, Service: ${res.data?.service || payload.service}`);
  } catch (err) {
    record('1. Health Check API', false, err.message);
  }

  // 2. Admin 1 Login
  let adminToken = null;
  try {
    const res = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'sutharmarmik1511@gmail.com', password: 'mrs@123' }
    );
    const payload = unpack(res);
    const ok = res.status === 200 && payload.token && payload.user?.role === 'admin';
    if (ok) adminToken = payload.token;
    record('2. Super Admin 1 Login', ok, `Status: ${res.status}, Role: ${payload.user?.role}, Name: ${payload.user?.name}`);
  } catch (err) {
    record('2. Super Admin 1 Login', false, err.message);
  }

  // 3. Admin 2 Login
  try {
    const res = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'bhavsaryash823@gmail.com', password: 'ykb@123' }
    );
    const payload = unpack(res);
    const ok = res.status === 200 && payload.token && payload.user?.role === 'admin';
    record('3. Super Admin 2 Login', ok, `Status: ${res.status}, Role: ${payload.user?.role}, Name: ${payload.user?.name}`);
  } catch (err) {
    record('3. Super Admin 2 Login', false, err.message);
  }

  // 4. Token Verification (Admin)
  if (adminToken) {
    try {
      const res = await request({
        path: '/api/auth/me',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const payload = unpack(res);
      const user = payload.user || payload;
      const ok = res.status === 200 && user?.role === 'admin';
      record('4. Token Verification (GET /api/auth/me)', ok, `Status: ${res.status}, Email: ${user?.email}`);
    } catch (err) {
      record('4. Token Verification (GET /api/auth/me)', false, err.message);
    }
  }

  // 5. Citizen Registration
  const testCitizenEmail = `audit_citizen_${Date.now()}@example.com`;
  const testCitizenPassword = 'Password@123';
  let citizenToken = null;
  let citizenId = null;

  try {
    const res = await request(
      { path: '/api/auth/register', method: 'POST' },
      {
        name: 'Audit Test Citizen',
        email: testCitizenEmail,
        password: testCitizenPassword,
        phone: '9876543210',
        role: 'citizen'
      }
    );
    const payload = unpack(res);
    const ok = (res.status === 200 || res.status === 201) && payload.token;
    if (ok) {
      citizenToken = payload.token;
      citizenId = payload.user?.id;
    }
    record('5. Citizen Registration', ok, `Status: ${res.status}, Token received: ${!!payload.token}, User: ${payload.user?.email}`);
  } catch (err) {
    record('5. Citizen Registration', false, err.message);
  }

  // 6. Citizen Login
  try {
    const res = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: testCitizenEmail, password: testCitizenPassword }
    );
    const payload = unpack(res);
    const ok = res.status === 200 && payload.token && payload.user?.role === 'citizen';
    if (ok) citizenToken = payload.token;
    record('6. Citizen Login', ok, `Status: ${res.status}, Role: ${payload.user?.role}`);
  } catch (err) {
    record('6. Citizen Login', false, err.message);
  }

  // 7. Green Credits Initial Balance
  if (citizenToken) {
    try {
      const res = await request({
        path: '/api/green-credits/my',
        headers: { 'Authorization': `Bearer ${citizenToken}` }
      });
      const payload = unpack(res);
      const ok = res.status === 200 && typeof payload.balance !== 'undefined';
      record('7. Citizen Green Credit Balance', ok, `Status: ${res.status}, Balance: ${payload.balance}`);
    } catch (err) {
      record('7. Citizen Green Credit Balance', false, err.message);
    }
  }

  // 8. Create Complaint as Citizen (with real waste photo)
  let createdComplaintId = null;
  let sampleBase64Jpg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

  const realPhotoPath = 'backend/uploads/garbage10-1787556371367-599979241.jpg';
  if (fs.existsSync(realPhotoPath)) {
    sampleBase64Jpg = 'data:image/jpeg;base64,' + fs.readFileSync(realPhotoPath).toString('base64');
  }

  if (citizenToken) {
    try {
      const res = await request(
        {
          path: '/api/complaints',
          method: 'POST',
          headers: { 'Authorization': `Bearer ${citizenToken}` }
        },
        {
          wasteType: 'plastic',
          description: 'Live Audit Garbage Dump Complaint near SG Highway, Ahmedabad',
          location: 'SG Highway, Bodakdev, Ahmedabad',
          latitude: 23.0412,
          longitude: 72.5089,
          photoUrl: sampleBase64Jpg
        }
      );
      const payload = unpack(res);
      const complaint = payload.complaint || payload;
      const ok = (res.status === 200 || res.status === 201) && (complaint?.id || payload?.id);
      createdComplaintId = complaint?.id || payload?.id;
      record('8. Create Complaint as Citizen', ok, `Status: ${res.status}, Complaint ID: ${createdComplaintId}, Category: ${complaint?.category || complaint?.waste_type}`);
    } catch (err) {
      record('8. Create Complaint as Citizen', false, err.message);
    }
  }

  // 9. Citizen Get My Complaints
  if (citizenToken) {
    try {
      const res = await request({
        path: '/api/complaints/my',
        headers: { 'Authorization': `Bearer ${citizenToken}` }
      });
      const payload = unpack(res);
      const list = payload.complaints || payload;
      const ok = res.status === 200 && Array.isArray(list);
      record('9. Citizen List Complaints (/api/complaints/my)', ok, `Status: ${res.status}, Complaints Count: ${Array.isArray(list) ? list.length : 0}`);
    } catch (err) {
      record('9. Citizen List Complaints (/api/complaints/my)', false, err.message);
    }
  }

  // 10. Admin Dashboard Metrics
  if (adminToken) {
    try {
      const res = await request({
        path: '/api/admin/dashboard',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const payload = unpack(res);
      const ok = res.status === 200;
      record('10. Admin Dashboard Stats (/api/admin/dashboard)', ok, `Status: ${res.status}, Total Complaints: ${payload.totalComplaints ?? payload.stats?.totalComplaints}`);
    } catch (err) {
      record('10. Admin Dashboard Stats (/api/admin/dashboard)', false, err.message);
    }
  }

  // 11. Admin List All Complaints
  if (adminToken) {
    try {
      const res = await request({
        path: '/api/complaints',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const payload = unpack(res);
      const list = payload.complaints || (Array.isArray(payload) ? payload : []);
      const ok = res.status === 200 && Array.isArray(list);
      record('11. Admin List All Complaints (/api/complaints)', ok, `Status: ${res.status}, Total Found: ${list.length}`);
    } catch (err) {
      record('11. Admin List All Complaints (/api/complaints)', false, err.message);
    }
  }

  // 12. Admin List Sanitation Workers / Drivers
  let sampleWorkerId = null;
  if (adminToken) {
    try {
      const res = await request({
        path: '/api/sanitation-workers',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const payload = unpack(res);
      const list = payload.workers || payload.drivers || (Array.isArray(payload) ? payload : []);
      const ok = res.status === 200 && Array.isArray(list);
      if (ok && list.length > 0) {
        sampleWorkerId = list[0].id;
      }
      record('12. Admin List Workers (/api/sanitation-workers)', ok, `Status: ${res.status}, Count: ${list.length}, Sample Worker ID: ${sampleWorkerId}`);
    } catch (err) {
      record('12. Admin List Workers (/api/sanitation-workers)', false, err.message);
    }
  }

  // 13. Admin Assign Worker to Complaint
  if (adminToken && createdComplaintId && sampleWorkerId) {
    try {
      const res = await request(
        {
          path: `/api/complaints/${encodeURIComponent(createdComplaintId)}/assign-worker`,
          method: 'PUT',
          headers: { 'Authorization': `Bearer ${adminToken}` }
        },
        {
          driverId: sampleWorkerId,
          workerId: sampleWorkerId,
          notes: 'Assigned via automated audit'
        }
      );
      const ok = res.status === 200 || res.status === 201;
      record('13. Assign Worker to Complaint', ok, `Status: ${res.status}`);
    } catch (err) {
      record('13. Assign Worker to Complaint', false, err.message);
    }
  }

  // 14. Hotspots Analytics
  if (adminToken) {
    try {
      const res = await request({
        path: '/api/analytics/hotspots',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const payload = unpack(res);
      const ok = res.status === 200;
      record('14. Hotspots Analytics (/api/analytics/hotspots)', ok, `Status: ${res.status}`);
    } catch (err) {
      record('14. Hotspots Analytics (/api/analytics/hotspots)', false, err.message);
    }
  }

  // 15. Security RBAC check: Citizen blocked from Admin routes
  if (citizenToken) {
    try {
      const res = await request({
        path: '/api/admin/dashboard',
        headers: { 'Authorization': `Bearer ${citizenToken}` }
      });
      const ok = res.status === 403;
      record('15. Security RBAC (Citizen blocked from /api/admin/* with 403)', ok, `Status: ${res.status} (Expected 403)`);
    } catch (err) {
      record('15. Security RBAC', false, err.message);
    }
  }

  // 17. Worker Login & Task Lifecycle
  let workerToken = null;
  try {
    const res = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'suresh.worker@nirmalam.in', password: 'Password@123' }
    );
    const payload = unpack(res);
    const ok = res.status === 200 && payload.token;
    if (ok) workerToken = payload.token;
    record('17. Worker Login (suresh.worker@nirmalam.in)', ok, `Status: ${res.status}, Role: ${payload.user?.role}`);
  } catch (err) {
    record('17. Worker Login', false, err.message);
  }

  // 18. Worker Get My Tasks
  if (workerToken) {
    try {
      const res = await request({
        path: '/api/tasks/my',
        headers: { 'Authorization': `Bearer ${workerToken}` }
      });
      const payload = unpack(res);
      const tasks = payload.tasks || (Array.isArray(payload) ? payload : []);
      const ok = res.status === 200 && Array.isArray(tasks);
      record('18. Worker Tasks List (/api/tasks/my)', ok, `Status: ${res.status}, Active Tasks: ${tasks.length}`);
    } catch (err) {
      record('18. Worker Tasks List', false, err.message);
    }
  }

  // 19. Complete Task with Proof
  if (workerToken && createdComplaintId) {
    try {
      const res = await request(
        {
          path: `/api/complaints/${encodeURIComponent(createdComplaintId)}/status`,
          method: 'PUT',
          headers: { 'Authorization': `Bearer ${workerToken}` }
        },
        {
          status: 'Completed',
          remarks: 'Waste collected and area sanitized thoroughly',
          proofUrl: sampleBase64Jpg
        }
      );
      const ok = res.status === 200;
      record('19. Worker Task Status -> Completed', ok, `Status: ${res.status}`);
    } catch (err) {
      record('19. Worker Task Status -> Completed', false, err.message);
    }
  }

  // 20. Verify Timeline History
  if (createdComplaintId) {
    try {
      const res = await request({
        path: `/api/complaints/${encodeURIComponent(createdComplaintId)}/history`,
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const payload = unpack(res);
      const history = payload.history || (Array.isArray(payload) ? payload : []);
      const ok = res.status === 200 && Array.isArray(history) && history.length >= 2;
      record('20. Complaint Status Timeline History', ok, `Status: ${res.status}, Events: ${history.length}`);
    } catch (err) {
      record('20. Complaint Status Timeline History', false, err.message);
    }
  }

  console.log('\n====================================================');
  const passCount = results.filter(r => r.passed).length;
  console.log(`📊 Audit Summary: ${passCount} / ${results.length} Tests Passed`);
  console.log('====================================================');
}

runAudit().catch(console.error);
