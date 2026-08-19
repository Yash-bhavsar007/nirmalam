import { query, pool } from '../config/database.js';
import { hashPassword } from './hash.js';

export const flushDatabasePreservingAdmin = async () => {
  console.log('================================================================');
  console.log('  FLUSHING ALL DATABASE DATA (PRESERVING DESIGNATED ADMIN)       ');
  console.log('================================================================\n');

  try {
    // 1. Truncate all dependent and main tables cleanly
    console.log('[1/4] Truncating tables...');
    await query(`
      TRUNCATE TABLE 
        complaint_status_history, 
        driver_tasks, 
        waste_reports, 
        notifications, 
        complaints, 
        vehicles, 
        drivers, 
        users 
      RESTART IDENTITY CASCADE;
    `);
    console.log('  ✓ All tables truncated cleanly.');

    // 2. Hash password for admin: mrs@123
    console.log('[2/4] Generating secure hash for admin mrs@123...');
    const adminHashedPass = await hashPassword('mrs@123');

    // 3. Insert designated single Admin account
    console.log('[3/4] Inserting designated admin user (sutharmarmik1511@gmail.com)...');
    const adminUser = [
      'ADM-001',
      'Marmik Suthar',
      'sutharmarmik1511@gmail.com',
      '+91 98000 15110',
      adminHashedPass,
      'admin',
      'Municipal Corporation HQ, Danapith',
      'Ahmedabad',
      'Solid Waste Management Dept.',
      null
    ];

    const insertRes = await query(`
      INSERT INTO users (user_code, name, email, phone, password, role, address, city, department, profile_image)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING id, user_code, name, email, role, department, created_at
    `, adminUser);

    const insertedAdmin = insertRes.rows[0];
    console.log('  ✓ Admin account created successfully:', {
      id: insertedAdmin.id,
      user_code: insertedAdmin.user_code,
      name: insertedAdmin.name,
      email: insertedAdmin.email,
      role: insertedAdmin.role,
      department: insertedAdmin.department
    });

    // 4. Verify table counts
    console.log('\n[4/4] Verifying flushed database state:');
    const [uCount, cCount, dCount, vCount] = await Promise.all([
      query('SELECT COUNT(*) FROM users'),
      query('SELECT COUNT(*) FROM complaints'),
      query('SELECT COUNT(*) FROM drivers'),
      query('SELECT COUNT(*) FROM vehicles')
    ]);

    console.log(`  -> Users count: ${uCount.rows[0].count} (Expected: 1 - Marmik Suthar)`);
    console.log(`  -> Complaints count: ${cCount.rows[0].count} (Expected: 0)`);
    console.log(`  -> Drivers count: ${dCount.rows[0].count} (Expected: 0)`);
    console.log(`  -> Vehicles count: ${vCount.rows[0].count} (Expected: 0)`);

    console.log('\n================================================================');
    console.log('  DATABASE FLUSH COMPLETED SUCCESSFULLY!                         ');
    console.log('  Single Administrator Ready: sutharmarmik1511@gmail.com        ');
    console.log('================================================================\n');
  } catch (error) {
    console.error('[Flush Error]:', error);
    throw error;
  }
};

// Standalone execution: node src/utils/flushDatabase.js
if (process.argv[1] && process.argv[1].endsWith('flushDatabase.js')) {
  flushDatabasePreservingAdmin()
    .then(() => pool.end())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

export default flushDatabasePreservingAdmin;
