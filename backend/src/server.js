import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import app from './app.js';
import { initializeDatabase } from './config/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const PORT = parseInt(process.env.PORT || '5000', 10);

const startServer = async () => {
  try {
    console.log('====================================================');
    console.log('  Smart Waste Management System - Backend Server  ');
    console.log('====================================================');
    
    // Auto initialize PostgreSQL database connection & tables
    await initializeDatabase();

    app.listen(PORT, () => {
      console.log(`[Server] Express Backend running on http://localhost:${PORT}`);
      console.log(`[Server] Health Check available at http://localhost:${PORT}/api/health`);
      console.log(`[Server] Static uploads served from http://localhost:${PORT}/uploads`);
      console.log('====================================================');
    });
  } catch (error) {
    console.error('[Server Start Error]:', error.message);
    process.exit(1);
  }
};

startServer();
