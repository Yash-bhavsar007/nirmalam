import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

const { Pool } = pg;

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || "Yash#383245",
  database: process.env.DB_NAME || 'smart_waste_db',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
};

export const pool = new Pool(dbConfig);

pool.on('error', (err) => {
  console.error('[PostgreSQL Pool Error]:', err.message);
});

// Helper for executing queries with auto-release
export const query = async (text, params) => {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    if (process.env.NODE_ENV === 'development' && duration > 100) {
      console.log(`[SQL Executed] (${duration}ms):`, text.replace(/\s+/g, ' ').trim());
    }
    return res;
  } catch (error) {
    console.error('[SQL Error]:', error.message, '\nQuery:', text, '\nParams:', params);
    throw error;
  }
};

// Auto ensure database and schema initialization
export const initializeDatabase = async () => {
  // 1. Ensure target DB exists by connecting to postgres DB first
  const adminPool = new Pool({
    ...dbConfig,
    database: 'postgres'
  });

  try {
    const checkDb = await adminPool.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`,
      [dbConfig.database]
    );

    if (checkDb.rowCount === 0) {
      console.log(`[DB Setup] Database '${dbConfig.database}' does not exist. Creating now...`);
      await adminPool.query(`CREATE DATABASE "${dbConfig.database}"`);
      console.log(`[DB Setup] Database '${dbConfig.database}' created successfully.`);
    }
  } catch (err) {
    console.warn(`[DB Setup Warning] Admin DB check: ${err.message}`);
  } finally {
    await adminPool.end().catch(() => { });
  }

  // 2. Check if users table exists in smart_waste_db
  try {
    const tableCheck = await pool.query(`
      SELECT 1 FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_name = 'users'
    `);

    if (tableCheck.rowCount === 0) {
      console.log('[DB Setup] Schema not detected. Initializing clean database with protected Admin...');
      const { cleanDatabase } = await import('../utils/cleanDb.js');
      await cleanDatabase(false);
      console.log('[DB Setup] Fresh database initialized successfully!');
    } else {
      console.log('[DB Setup] PostgreSQL database connection verified and schema is ready.');
      // Auto-migrate ML metadata columns if not present
      await pool.query(`
        ALTER TABLE complaints 
          ADD COLUMN IF NOT EXISTS ml_data JSONB,
          ADD COLUMN IF NOT EXISTS ai_recommendation VARCHAR(50) DEFAULT 'ACCEPT_FOR_REVIEW',
          ADD COLUMN IF NOT EXISTS ai_category VARCHAR(100),
          ADD COLUMN IF NOT EXISTS ai_confidence NUMERIC(5, 2),
          ADD COLUMN IF NOT EXISTS ai_risk_score NUMERIC(5, 2) DEFAULT 0.0,
          ADD COLUMN IF NOT EXISTS ai_risk_level VARCHAR(50) DEFAULT 'low',
          ADD COLUMN IF NOT EXISTS ai_is_duplicate BOOLEAN DEFAULT FALSE,
          ADD COLUMN IF NOT EXISTS ai_is_spoof BOOLEAN DEFAULT FALSE;
      `).catch(e => console.warn('[DB Migration Warning]:', e.message));
    }
  } catch (err) {
    console.error('[DB Setup Error]:', err.message);
    throw err;
  }
};

export default {
  pool,
  query,
  initializeDatabase
};
