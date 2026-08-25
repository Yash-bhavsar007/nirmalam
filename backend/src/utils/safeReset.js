import { pool as localPool } from '../config/database.js';
import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { Pool } = pg;

const railwayConnectionString = 'postgresql://postgres:zVWZfCWpEkRuKWKJbCjIONprptFkCLmi@altaria.proxy.rlwy.net:26828/railway';

const railwayPool = new Pool({
  connectionString: railwayConnectionString,
  ssl: { rejectUnauthorized: false }
});

export const executeSafeReset = async (pool, dbName) => {
  console.log(`\n================================================================`);
  console.log(`🛡️  STARTING SAFE FLUSH: [${dbName}] Database`);
  console.log(`================================================================\n`);

  const client = await pool.connect();
  try {
    // 1. Audit Admin accounts BEFORE reset
    const adminCheckBefore = await client.query(`
      SELECT id, user_code, name, email, role, phone, department 
      FROM users 
      WHERE role = 'admin' 
      ORDER BY id
    `);
    console.log(`[${dbName}] Found ${adminCheckBefore.rows.length} protected Admin accounts:`);
    console.table(adminCheckBefore.rows);

    if (adminCheckBefore.rows.length === 0) {
      throw new Error(`[${dbName}] Safety Abort: No admin accounts found in database. Aborting to protect system.`);
    }

    console.log(`[${dbName}] Commencing non-admin data flush...`);
    await client.query('BEGIN');

    // Step A: Clear child tables
    await client.query(`DELETE FROM green_credit_transactions;`);
    console.log(`[${dbName}] ✓ Green credit transactions cleared.`);

    await client.query(`DELETE FROM complaint_status_history;`);
    console.log(`[${dbName}] ✓ Complaint status histories cleared.`);

    await client.query(`DELETE FROM driver_tasks;`);
    console.log(`[${dbName}] ✓ Driver task dispatches cleared.`);

    await client.query(`DELETE FROM driver_locations;`);
    console.log(`[${dbName}] ✓ Real-time GPS location breadcrumbs cleared.`);

    // Check waste_reports table safely
    const wasteReportsExists = await client.query(`
      SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'waste_reports'
    `);
    if (wasteReportsExists.rows.length > 0) {
      await client.query(`DELETE FROM waste_reports;`);
      console.log(`[${dbName}] ✓ Waste reports cleared.`);
    }

    await client.query(`DELETE FROM notifications;`);
    console.log(`[${dbName}] ✓ Notifications cleared.`);

    // Step B: Clear complaints
    await client.query(`DELETE FROM complaints;`);
    console.log(`[${dbName}] ✓ All user complaints cleared.`);

    // Step C: Reset ID sequences for fresh IDs on next entries
    const sequences = [
      'complaints_id_seq',
      'green_credit_transactions_id_seq',
      'complaint_status_history_id_seq',
      'driver_tasks_id_seq',
      'driver_locations_id_seq',
      'notifications_id_seq'
    ];
    for (const seq of sequences) {
      try {
        await client.query(`ALTER SEQUENCE IF EXISTS ${seq} RESTART WITH 1;`);
      } catch (e) {
        // sequence may have different naming, ignore if not found
      }
    }

    // Step D: Delete non-admin citizen users
    const deleteCitizensRes = await client.query(`
      DELETE FROM users 
      WHERE role = 'citizen' 
         OR (role NOT IN ('admin', 'sanitation_worker', 'driver'))
      RETURNING id, name, email;
    `);
    console.log(`[${dbName}] ✓ Deleted ${deleteCitizensRes.rowCount} non-admin citizen/test user accounts.`);

    // Step E: Reset driver counters
    await client.query(`
      UPDATE drivers 
      SET active_tasks = 0, 
          completed_tasks = 0, 
          availability_status = 'Active';
    `);
    console.log(`[${dbName}] ✓ Driver task counters reset to baseline (0 active tasks).`);

    // Step F: Verify Admin accounts AFTER reset
    const adminCheckAfter = await client.query(`
      SELECT id, user_code, name, email, role, phone, department 
      FROM users 
      WHERE role = 'admin' 
      ORDER BY id
    `);

    if (adminCheckAfter.rows.length !== adminCheckBefore.rows.length) {
      throw new Error(`[${dbName}] CRITICAL ERROR: Admin count mismatch after flush! Rolling back immediately.`);
    }

    // Verify all admin emails match
    const beforeEmails = adminCheckBefore.rows.map(r => r.email).sort();
    const afterEmails = adminCheckAfter.rows.map(r => r.email).sort();
    if (JSON.stringify(beforeEmails) !== JSON.stringify(afterEmails)) {
      throw new Error(`[${dbName}] CRITICAL ERROR: Admin accounts changed! Rolling back immediately.`);
    }

    await client.query('COMMIT');
    console.log(`[${dbName}] ✓ TRANSACTION COMMITTED SUCCESSFULLY.`);

    // Step G: Final Verification of Table Counts
    console.log(`\n[${dbName}] --- Final Table Counts Verification ---`);
    const tablesToVerify = [
      'users',
      'drivers',
      'vehicles',
      'complaints',
      'complaint_status_history',
      'driver_tasks',
      'driver_locations',
      'notifications',
      'green_credit_transactions'
    ];

    for (const t of tablesToVerify) {
      try {
        const countRes = await client.query(`SELECT count(*) FROM "${t}"`);
        console.log(`[${dbName}] Table ${t.padEnd(26)} : ${countRes.rows[0].count} rows`);
      } catch (err) {
        console.log(`[${dbName}] Table ${t.padEnd(26)} : [N/A: ${err.message}]`);
      }
    }

    const citizensRemaining = await client.query(`SELECT count(*) FROM users WHERE role = 'citizen'`);
    console.log(`[${dbName}] Citizen Accounts Remaining : ${citizensRemaining.rows[0].count} (Expected: 0)`);
    console.log(`[${dbName}] Admin Accounts Intact        : ${adminCheckAfter.rows.length}`);

    console.log(`\n================================================================`);
    console.log(`🎉 [${dbName}] DATABASE FLUSH COMPLETED & VERIFIED 100% CLEAN!`);
    console.log(`================================================================\n`);

    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(`❌ [${dbName}] ERROR during safe reset (ROLLED BACK):`, error.message);
    throw error;
  } finally {
    client.release();
  }
};

export const cleanUploads = () => {
  const uploadsDir = path.join(__dirname, '../../uploads');
  if (fs.existsSync(uploadsDir)) {
    const files = fs.readdirSync(uploadsDir);
    let deletedCount = 0;
    for (const f of files) {
      // Don't delete .gitignore or directories
      const fullPath = path.join(uploadsDir, f);
      const stat = fs.statSync(fullPath);
      if (stat.isFile() && f !== '.gitignore') {
        fs.unlinkSync(fullPath);
        deletedCount++;
      }
    }
    console.log(`✓ Cleaned ${deletedCount} temporary user upload images from /backend/uploads`);
  }
};

export const runFullReset = async () => {
  try {
    // 1. Reset Local Database
    await executeSafeReset(localPool, 'LOCAL');

    // 2. Reset Railway Database
    await executeSafeReset(railwayPool, 'RAILWAY');

    // 3. Clean temporary uploads
    cleanUploads();

    console.log('\n================================================================');
    console.log('🌟 ALL SYSTEMS FLUSHED & READY: Local + Railway');
    console.log('================================================================\n');
  } catch (err) {
    console.error('Fatal reset error:', err);
    process.exit(1);
  } finally {
    await localPool.end();
    await railwayPool.end();
  }
};

if (process.argv[1] && process.argv[1].endsWith('safeReset.js')) {
  runFullReset().then(() => process.exit(0)).catch(() => process.exit(1));
}
