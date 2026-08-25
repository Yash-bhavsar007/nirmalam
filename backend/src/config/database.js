import pg from "pg";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "../../.env") });

const { Pool } = pg;

/*
 * Database configuration
 *
 * Local development:
 *   Uses DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
 *
 * Railway:
 *   Uses DATABASE_URL provided by Railway PostgreSQL
 */
const isInternal = process.env.DATABASE_URL && process.env.DATABASE_URL.includes('railway.internal');

const dbConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: isInternal
        ? false
        : {
            rejectUnauthorized: false,
          },
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    }
  : {
      host: process.env.DB_HOST || "localhost",
      port: parseInt(process.env.DB_PORT || "5432", 10),
      user: process.env.DB_USER || "postgres",
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME || "smart_waste_db",
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    };

export const pool = new Pool(dbConfig);

pool.on("error", (err) => {
  console.error("[PostgreSQL Pool Error]:", err.message);
});

// Helper for executing queries
export const query = async (text, params) => {
  const start = Date.now();

  try {
    const res = await pool.query(text, params);

    const duration = Date.now() - start;

    if (process.env.NODE_ENV === "development" && duration > 100) {
      console.log(
        `[SQL Executed] (${duration}ms):`,
        text.replace(/\s+/g, " ").trim(),
      );
    }

    return res;
  } catch (error) {
    console.error(
      "[SQL Error]:",
      error.message,
      "\nQuery:",
      text,
      "\nParams:",
      params,
    );

    throw error;
  }
};

// Initialize database schema and migrations
export const initializeDatabase = async () => {
  /*
   * Railway already provides the target PostgreSQL database.
   *
   * For local development, the target database is expected
   * to already exist.
   */
  if (process.env.DATABASE_URL) {
    console.log("[DB Setup] Using Railway PostgreSQL database.");
  } else {
    console.log(
      `[DB Setup] Using local PostgreSQL database '${dbConfig.database}'.`,
    );
  }

  // Check whether the users table exists
  try {
    const tableCheck = await pool.query(`
      SELECT 1
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name = 'users'
    `);

    /*
     * If the schema doesn't exist, initialize it.
     */
    if (tableCheck.rowCount === 0) {
      console.log(
        "[DB Setup] Schema not detected. Initializing clean database with protected Admin...",
      );

      const { cleanDatabase } = await import("../utils/cleanDb.js");

      await cleanDatabase(false);

      console.log("[DB Setup] Fresh database initialized successfully!");
    } else {
      console.log(
        "[DB Setup] PostgreSQL database connection verified and schema is ready.",
      );

      /*
       * Auto-migrate ML and Green Credit metadata.
       */
      await pool
        .query(
          `
          ALTER TABLE users
            ADD COLUMN IF NOT EXISTS green_credits INT DEFAULT 0 NOT NULL,
            ADD COLUMN IF NOT EXISTS is_phone_verified BOOLEAN DEFAULT FALSE;

          CREATE TABLE IF NOT EXISTS phone_otps (
            id SERIAL PRIMARY KEY,
            phone VARCHAR(25) NOT NULL,
            otp_hash VARCHAR(255) NOT NULL,
            purpose VARCHAR(50) NOT NULL,
            attempts INTEGER DEFAULT 0,
            max_attempts INTEGER DEFAULT 3,
            is_used BOOLEAN DEFAULT FALSE,
            expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
          );

          CREATE INDEX IF NOT EXISTS idx_phone_otps_active
            ON phone_otps(phone, purpose, is_used, expires_at);

          ALTER TABLE complaints
            ADD COLUMN IF NOT EXISTS ml_data JSONB,
            ADD COLUMN IF NOT EXISTS ai_recommendation VARCHAR(50) DEFAULT 'ACCEPT_FOR_REVIEW',
            ADD COLUMN IF NOT EXISTS ai_category VARCHAR(100),
            ADD COLUMN IF NOT EXISTS ai_confidence NUMERIC(5, 2),
            ADD COLUMN IF NOT EXISTS ai_risk_score NUMERIC(5, 2) DEFAULT 0.0,
            ADD COLUMN IF NOT EXISTS ai_risk_level VARCHAR(50) DEFAULT 'low',
            ADD COLUMN IF NOT EXISTS ai_is_duplicate BOOLEAN DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS ai_is_spoof BOOLEAN DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS credit_decision VARCHAR(50) DEFAULT NULL,
            ADD COLUMN IF NOT EXISTS credit_decision_reason TEXT DEFAULT NULL,
            ADD COLUMN IF NOT EXISTS credit_decision_by INT REFERENCES users(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS credit_decision_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
            ADD COLUMN IF NOT EXISTS credit_transaction_id INT;

          CREATE TABLE IF NOT EXISTS green_credit_transactions (
            id SERIAL PRIMARY KEY,
            transaction_code VARCHAR(50) UNIQUE NOT NULL,
            citizen_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            complaint_id INT REFERENCES complaints(id) ON DELETE SET NULL,
            transaction_type VARCHAR(50) NOT NULL
              CHECK (
                transaction_type IN (
                  'EARNED',
                  'PENALTY',
                  'REVERSAL'
                )
              ),
            amount INT NOT NULL,
            previous_balance INT NOT NULL,
            new_balance INT NOT NULL,
            reason TEXT NOT NULL,
            admin_id INT REFERENCES users(id) ON DELETE SET NULL,
            reference_transaction_id INT
              REFERENCES green_credit_transactions(id)
              ON DELETE SET NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
          );

          CREATE INDEX IF NOT EXISTS idx_complaints_credit_decision
            ON complaints(credit_decision);

          CREATE INDEX IF NOT EXISTS idx_gc_transactions_citizen_id
            ON green_credit_transactions(citizen_id);

          CREATE INDEX IF NOT EXISTS idx_gc_transactions_complaint_id
            ON green_credit_transactions(complaint_id);

          CREATE INDEX IF NOT EXISTS idx_gc_transactions_created_at
            ON green_credit_transactions(created_at);
        `,
        )
        .catch((e) => console.warn("[DB Migration Warning]:", e.message));

        // Auto synchronize both requested admins and workers on every server start
        try {
          const { hashPassword } = await import('../utils/hash.js');
          const marmikPassHash = await hashPassword('mrs@123');
          const yashPassHash = await hashPassword('ykb@123');
          const workerPassHash = await hashPassword('Password@123');
          const driverPassHash = await hashPassword('Driver@123');

          await pool.query(`
            INSERT INTO users (user_code, name, email, phone, password, role, address, city, department)
            VALUES ('ADM-001', 'Marmik Suthar', 'sutharmarmik1511@gmail.com', '+91 98000 15110', $1, 'admin', 'Danapith Municipal HQ, Ahmedabad', 'Ahmedabad', 'Solid Waste Management Dept.')
            ON CONFLICT (email) DO UPDATE SET password = EXCLUDED.password, role = 'admin', name = EXCLUDED.name;
          `, [marmikPassHash]);

          await pool.query(`
            INSERT INTO users (user_code, name, email, phone, password, role, address, city, department)
            VALUES ('ADM-002', 'Yash Bhavsar', 'bhavsaryash823@gmail.com', '+91 98000 15111', $1, 'admin', 'Danapith Municipal HQ, Ahmedabad', 'Ahmedabad', 'Solid Waste Management Dept.')
            ON CONFLICT (email) DO UPDATE SET password = EXCLUDED.password, role = 'admin', name = EXCLUDED.name;
          `, [yashPassHash]);

          await pool.query(`
            INSERT INTO users (user_code, name, email, phone, password, role, address, city, department)
            VALUES ('WRK-901', 'Mahesh Sharma', 'driver@example.com', '+91 94231 77889', $1, 'sanitation_worker', 'Sector 4, GIDC Colony', 'Ahmedabad', 'Solid Waste Management Dept.')
            ON CONFLICT (email) DO UPDATE SET password = EXCLUDED.password, role = 'sanitation_worker', name = EXCLUDED.name;
          `, [driverPassHash]);

          await pool.query(`
            INSERT INTO users (user_code, name, email, phone, password, role, address, city, department)
            VALUES ('WRK-902', 'Suresh Patel', 'suresh.worker@nirmalam.in', '+91 97120 12345', $1, 'sanitation_worker', 'Worker Staff Colony, Danapith', 'Ahmedabad', 'Solid Waste Management Dept.')
            ON CONFLICT (email) DO UPDATE SET password = EXCLUDED.password, role = 'sanitation_worker', name = EXCLUDED.name;
          `, [workerPassHash]);

          // Ensure drivers table entries exist
          const workerUser1 = await pool.query("SELECT id FROM users WHERE email = 'driver@example.com'");
          if (workerUser1.rows.length > 0) {
            await pool.query(`
              INSERT INTO drivers (driver_code, user_id, zone, vehicle_number, vehicle_type, availability_status, rating, completed_tasks, active_tasks, latitude, longitude)
              VALUES ('WRK-001', $1, 'West Municipal Zone (Bodakdev/Vastrapur)', 'GJ-01-WM-9842', 'Compactor Truck', 'Active', 5.0, 12, 1, 23.0412, 72.5089)
              ON CONFLICT (user_id) DO NOTHING;
            `, [workerUser1.rows[0].id]);
          }

          const workerUser2 = await pool.query("SELECT id FROM users WHERE email = 'suresh.worker@nirmalam.in'");
          if (workerUser2.rows.length > 0) {
            await pool.query(`
              INSERT INTO drivers (driver_code, user_id, zone, vehicle_number, vehicle_type, availability_status, rating, completed_tasks, active_tasks, latitude, longitude)
              VALUES ('WRK-002', $1, 'Central Municipal Zone (Danapith/Navrangpura)', 'GJ-01-WM-4412', 'Tipper Dumper', 'Active', 4.9, 18, 0, 23.0225, 72.5714)
              ON CONFLICT (user_id) DO NOTHING;
            `, [workerUser2.rows[0].id]);
          }

          console.log('[DB Setup] ✓ Core Admins and Sanitation Workers Synchronized.');
        } catch (adminSyncErr) {
          console.warn('[Admin Sync Notice]:', adminSyncErr.message);
        }
      }
    } catch (err) {
    console.error("[DB Setup Error]:", err.message);
    throw err;
  }
};

export default {
  pool,
  query,
  initializeDatabase,
};
