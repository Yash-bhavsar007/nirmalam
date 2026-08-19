import { initializeDatabase, pool } from '../config/database.js';

const run = async () => {
  try {
    await initializeDatabase();
    console.log('Database initialization completed successfully.');
    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('Database initialization failed:', err);
    await pool.end();
    process.exit(1);
  }
};

run();
