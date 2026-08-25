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

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[Server] Express Backend running on http://0.0.0.0:${PORT}`);
      console.log(`[Server] Health Check available at http://0.0.0.0:${PORT}/api/health`);
      console.log(`[Server] Static uploads served from http://0.0.0.0:${PORT}/uploads`);
      console.log('====================================================');
    });
  } catch (error) {
    console.error('[Server Start Error]:', error.message);
    process.exit(1);
  }
};

startServer();
