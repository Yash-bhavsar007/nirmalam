import { query, pool } from '../config/database.js';
import { hashPassword } from './hash.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const cleanDatabase = async (closePool = true) => {
  console.log('================================================================');
  console.log('  FLUSHING DATABASE: Keeping Only Admins (Marmik & Yash)        ');
  console.log('================================================================\n');

  try {
    // 1. Execute schema.sql to ensure all tables, columns, indexes, and constraints exist fresh
    const schemaPath = path.join(__dirname, '../config/schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await pool.query(schemaSql);
    console.log('✓ Full database schema and constraints synchronized.');

    // 2. Truncate all data tables with CASCADE
    await query(`
      TRUNCATE TABLE complaint_status_history, driver_tasks, waste_reports, notifications, complaints, vehicles, drivers, users RESTART IDENTITY CASCADE;
    `);
    console.log('✓ All complaints, tasks, notifications, and dummy users completely flushed.');

    // 3. Hash passwords for both Admins
    const marmikPassHash = await hashPassword('mrs@123');
    const yashPassHash = await hashPassword('Yash#383245');

    // 4. Insert Admin Marmik Suthar
    await query(`
      INSERT INTO users (user_code, name, email, phone, password, role, address, city, department, profile_image)
      VALUES 
        ('ADM-001', 'Marmik Suthar', 'sutharmarmik1511@gmail.com', '+91 98000 15110', $1, 'admin', 'Danapith Municipal HQ, Ahmedabad', 'Ahmedabad', 'Solid Waste Management Dept.', NULL)
      ON CONFLICT (email) DO UPDATE SET
        name = EXCLUDED.name,
        phone = EXCLUDED.phone,
        password = EXCLUDED.password,
        role = 'admin',
        address = EXCLUDED.address,
        city = EXCLUDED.city,
        department = EXCLUDED.department,
        profile_image = NULL;
    `, [marmikPassHash]);
    console.log('✓ Admin Marmik preserved: sutharmarmik1511@gmail.com');

    // 5. Insert Admin Yash Bhavsar
    await query(`
      INSERT INTO users (user_code, name, email, phone, password, role, address, city, department, profile_image)
      VALUES 
        ('ADM-002', 'Yash Bhavsar', 'bhavsaryash823@gmail.com', '+91 98000 15111', $1, 'admin', 'Danapith Municipal HQ, Ahmedabad', 'Ahmedabad', 'Solid Waste Management Dept.', NULL)
      ON CONFLICT (email) DO UPDATE SET
        name = EXCLUDED.name,
        phone = EXCLUDED.phone,
        password = EXCLUDED.password,
        role = 'admin',
        address = EXCLUDED.address,
        city = EXCLUDED.city,
        department = EXCLUDED.department,
        profile_image = NULL;
    `, [yashPassHash]);
    console.log('✓ Admin Yash added: bhavsaryash823@gmail.com');

    // 6. Insert Base Municipal Sanitation Vehicles
    await query(`
      INSERT INTO vehicles (vehicle_code, vehicle_number, type, capacity, fuel_type, status, last_service)
      VALUES 
        ('VEH-001', 'GJ-01-AB-1234', 'Compactor Truck (Heavy)', '8.5 Tonnes', 'CNG', 'Available', '15 Feb 2026'),
        ('VEH-002', 'GJ-01-CD-5678', 'Dumper Tipper (Medium)', '5.0 Tonnes', 'Diesel', 'Available', '12 Feb 2026'),
        ('VEH-003', 'GJ-01-EF-9012', 'Mini Waste Truck (Light)', '2.5 Tonnes', 'Electric', 'Available', '10 Feb 2026'),
        ('VEH-004', 'GJ-01-GH-3456', 'Mechanical Sweeper', '3.0 Tonnes', 'Electric', 'Available', '08 Feb 2026')
      ON CONFLICT (vehicle_number) DO NOTHING;
    `);
    console.log('✓ Municipal sanitation vehicles initialized.');

    console.log('\n================================================================');
    console.log('  DATABASE FLUSH COMPLETED SUCCESSFULLY!                        ');
    console.log('  Accounts available:                                           ');
    console.log('  1. Marmik Suthar (Admin): sutharmarmik1511@gmail.com          ');
    console.log('  2. Yash Bhavsar (Admin):  bhavsaryash823@gmail.com           ');
    console.log('================================================================\n');
  } catch (err) {
    console.error('Error resetting database:', err);
    throw err;
  } finally {
    if (closePool) {
      await pool.end();
    }
  }
};

if (process.argv[1] && process.argv[1].endsWith('cleanDb.js')) {
  cleanDatabase(true)
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

export default cleanDatabase;
