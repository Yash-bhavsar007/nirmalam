import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rootDir = path.resolve(__dirname, '..');
const srcDist = path.join(rootDir, 'dist');
const backendDist = path.join(rootDir, 'backend', 'dist');
const backendPublic = path.join(rootDir, 'backend', 'public');

function copyRecursiveSync(src, dest) {
  if (!fs.existsSync(src)) return;
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyRecursiveSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function cleanStaleHashedAssets(dir) {
  const assetsDir = path.join(dir, 'assets');
  if (fs.existsSync(assetsDir)) {
    try {
      fs.rmSync(assetsDir, { recursive: true, force: true });
    } catch {}
  }
}

console.log('[SyncDist] Syncing fresh frontend build across all deployment target directories...');

if (fs.existsSync(srcDist)) {
  // Clean old hashed assets in backend/dist and backend/public
  cleanStaleHashedAssets(backendDist);
  cleanStaleHashedAssets(backendPublic);

  // Copy fresh dist to backend/dist
  copyRecursiveSync(srcDist, backendDist);
  console.log(`✓ Copied dist -> ${backendDist}`);

  // Copy fresh dist to backend/public
  copyRecursiveSync(srcDist, backendPublic);
  console.log(`✓ Copied dist -> ${backendPublic}`);

  console.log('[SyncDist] All deployment directories successfully synchronized with fresh build!');
} else {
  console.warn('[SyncDist] Warning: root dist directory does not exist. Run vite build first.');
}
