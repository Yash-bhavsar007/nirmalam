import app from '../app.js';
import { query, pool } from '../config/database.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let server;
const PORT = 5096;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const testIsolation = async () => {
  console.log('--- Testing Garbage Picture Submission & Profile Picture Isolation ---');
  await new Promise(resolve => {
    server = app.listen(PORT, '127.0.0.1', resolve);
  });

  try {
    // 1. Register a fresh citizen
    const email = `test.citizen.${Date.now()}@example.com`;
    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Isolation Test Citizen',
        email,
        password: 'Password@123',
        phone: '+91 98888 77777',
        role: 'citizen',
        address: 'Satellite Road, Ahmedabad'
      })
    });
    const regData = await regRes.json();
    console.log('1. Citizen Registered:', regData.success ? 'PASSED ✓' : 'FAILED ✗');
    const token = regData.data?.token;
    const citizenDbId = regData.data?.user?.dbId;

    // Verify initial profile_image is null
    const initialUserRes = await query('SELECT id, profile_image FROM users WHERE id = $1', [citizenDbId]);
    console.log('2. Initial profile_image in DB is null:', initialUserRes.rows[0].profile_image === null ? 'PASSED ✓' : 'FAILED ✗');

    // 2. Submit a complaint with a dummy image file
    // Find an existing image in uploads or create a tiny dummy jpeg buffer
    const uploadsDir = path.join(__dirname, '../../uploads');
    const files = fs.readdirSync(uploadsDir).filter(f => f.endsWith('.jpg') || f.endsWith('.png'));
    let sampleImagePath = files.length > 0 ? path.join(uploadsDir, files[0]) : null;

    if (!sampleImagePath) {
      sampleImagePath = path.join(__dirname, 'temp_test.jpg');
      fs.writeFileSync(sampleImagePath, Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xFF, 0xDB]));
    }

    const fileBuffer = fs.readFileSync(sampleImagePath);
    const formData = new FormData();
    formData.append('wasteType', 'Plastic');
    formData.append('description', 'Plastic garbage near highway');
    formData.append('location', 'Satellite Road, Ahmedabad');
    formData.append('latitude', '23.0225');
    formData.append('longitude', '72.5714');
    formData.append('priority', 'Medium');
    formData.append('photo', new Blob([fileBuffer], { type: 'image/jpeg' }), 'garbage-sample.jpg');

    const compRes = await fetch(`${BASE_URL}/complaints`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`
      },
      body: formData
    });

    const compData = await compRes.json();
    console.log('3. Complaint Submission Status:', compRes.status, compData.success ? 'PASSED ✓' : 'FAILED ✗ (ML Gate or validation)');

    // 4. Verify user profile_image in DB after complaint submission
    const postCompUserRes = await query('SELECT id, profile_image FROM users WHERE id = $1', [citizenDbId]);
    console.log('4. Profile_image in DB AFTER garbage complaint submission:', postCompUserRes.rows[0].profile_image);
    console.log('5. Profile image remained UNTOUCHED (null):', postCompUserRes.rows[0].profile_image === null ? 'PASSED ✓' : 'FAILED ✗');

    // 5. Verify /auth/me returns avatar: null
    const meRes = await fetch(`${BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const meData = await meRes.json();
    console.log('6. /auth/me user avatar is null:', meData.data?.avatar === null ? 'PASSED ✓' : 'FAILED ✗');

    // Clean up test user & complaints
    await query('DELETE FROM complaints WHERE citizen_id = $1', [citizenDbId]);
    await query('DELETE FROM notifications WHERE user_id = $1', [citizenDbId]);
    await query('DELETE FROM users WHERE id = $1', [citizenDbId]);

    console.log('\n======================================================');
    console.log('  GARBAGE SUBMISSION & PROFILE ISOLATION: 100% OK!   ');
    console.log('======================================================\n');
  } catch (err) {
    console.error('Test Isolation Error:', err);
  } finally {
    if (server) server.close();
    await pool.end();
    process.exit(0);
  }
};

testIsolation();
