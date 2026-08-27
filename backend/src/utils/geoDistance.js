import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../../.env') });

// Configurable Geofence Thresholds (in meters)
export const GEOFENCE_CONFIG = {
  // 0 - 30m: Automatically verified
  AUTO_PASS_MAX_METERS: parseFloat(process.env.GEOFENCE_AUTO_PASS_METERS) || 30.0,
  // 30 - 75m: Borderline -> Requires Admin Verification
  ADMIN_REVIEW_MAX_METERS: parseFloat(process.env.GEOFENCE_ADMIN_REVIEW_METERS) || 75.0,
  // GPS accuracy threshold: If device accuracy radius is > 100m, flag for manual review
  MAX_ACCURACY_THRESHOLD_METERS: parseFloat(process.env.GEOFENCE_MAX_ACCURACY_METERS) || 100.0
};

/**
 * Calculates the exact geodesic distance between two latitude/longitude points in meters
 * using the Haversine formula.
 *
 * @param {number} lat1 - Point 1 Latitude
 * @param {number} lon1 - Point 1 Longitude
 * @param {number} lat2 - Point 2 Latitude
 * @param {number} lon2 - Point 2 Longitude
 * @returns {number} Distance in meters rounded to 2 decimal places
 */
export const calculateHaversineDistanceMeters = (lat1, lon1, lat2, lon2) => {
  const numLat1 = parseFloat(lat1);
  const numLon1 = parseFloat(lon1);
  const numLat2 = parseFloat(lat2);
  const numLon2 = parseFloat(lon2);

  if (isNaN(numLat1) || isNaN(numLon1) || isNaN(numLat2) || isNaN(numLon2)) {
    return null;
  }

  const R = 6371000; // Mean Earth radius in meters
  const toRad = (angle) => (angle * Math.PI) / 180;

  const dLat = toRad(numLat2 - numLat1);
  const dLon = toRad(numLon2 - numLon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(numLat1)) *
      Math.cos(toRad(numLat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return Math.round(distance * 100) / 100;
};

/**
 * Evaluates live worker cleaning proof GPS coordinates against the citizen's reported incident spot
 *
 * @param {Object} params
 * @param {number} params.citizenLat - Citizen reported latitude
 * @param {number} params.citizenLng - Citizen reported longitude
 * @param {number} params.workerLat - Worker capture latitude
 * @param {number} params.workerLng - Worker capture longitude
 * @param {number} [params.workerAccuracy=15] - Device-reported GPS accuracy radius in meters
 * @returns {Object} Geofence evaluation result
 */
export const evaluateProofGeofence = ({
  citizenLat,
  citizenLng,
  workerLat,
  workerLng,
  workerAccuracy = 15
}) => {
  const cLat = parseFloat(citizenLat);
  const cLng = parseFloat(citizenLng);
  const wLat = parseFloat(workerLat);
  const wLng = parseFloat(workerLng);
  const acc = parseFloat(workerAccuracy) || 15.0;

  // Case 1: Missing or invalid coordinates
  if (isNaN(wLat) || isNaN(wLng) || wLat === 0 || wLng === 0) {
    return {
      distanceMeters: null,
      tier: 'INVALID_GPS',
      isPoorAccuracy: false,
      isPassed: false,
      needsAdminReview: false,
      reason: 'Valid live GPS coordinates are mandatory when submitting cleaning proof.'
    };
  }

  if (isNaN(cLat) || isNaN(cLng) || cLat === 0 || cLng === 0) {
    // If citizen original coordinates were never recorded, escalate to Admin Review
    return {
      distanceMeters: null,
      tier: 'BORDERLINE',
      isPoorAccuracy: false,
      isPassed: false,
      needsAdminReview: true,
      reason: 'Citizen complaint coordinates were not calibrated at time of filing. Manual Admin Review required.'
    };
  }

  const distanceMeters = calculateHaversineDistanceMeters(cLat, cLng, wLat, wLng);
  const isPoorAccuracy = acc > GEOFENCE_CONFIG.MAX_ACCURACY_THRESHOLD_METERS;

  // Case 2: Out of bounds (> 75 meters)
  if (distanceMeters > GEOFENCE_CONFIG.ADMIN_REVIEW_MAX_METERS) {
    return {
      distanceMeters,
      tier: 'OUT_OF_BOUNDS',
      isPoorAccuracy,
      isPassed: false,
      needsAdminReview: false,
      reason: `Location Verification Failed: Live cleaning proof was captured ${Math.round(distanceMeters)}m away from the reported incident spot (Allowed limit: ${GEOFENCE_CONFIG.ADMIN_REVIEW_MAX_METERS}m). Please move to the actual complaint location and recapture live proof.`
    };
  }

  // Case 3: Borderline (30m - 75m) OR poor GPS accuracy (> 100m)
  if (distanceMeters > GEOFENCE_CONFIG.AUTO_PASS_MAX_METERS || isPoorAccuracy) {
    let reason = `Borderline location: Photo captured ${Math.round(distanceMeters)}m from the reported complaint site (Auto-pass threshold is ${GEOFENCE_CONFIG.AUTO_PASS_MAX_METERS}m). Submitted for Municipal Admin verification.`;
    if (isPoorAccuracy) {
      reason = `GPS Accuracy Alert: Device reported low accuracy (±${Math.round(acc)}m radius, threshold ±${GEOFENCE_CONFIG.MAX_ACCURACY_THRESHOLD_METERS}m) at ${Math.round(distanceMeters)}m distance. Submitted for Municipal Admin verification.`;
    }

    return {
      distanceMeters,
      tier: 'BORDERLINE',
      isPoorAccuracy,
      isPassed: false,
      needsAdminReview: true,
      reason
    };
  }

  // Case 4: Automatic Pass (0 - 30 meters with acceptable accuracy)
  return {
    distanceMeters,
    tier: 'AUTO_PASS',
    isPoorAccuracy: false,
    isPassed: true,
    needsAdminReview: false,
    reason: `GPS verified: Photo captured within ${Math.round(distanceMeters)}m of the reported waste location (Accuracy ±${Math.round(acc)}m).`
  };
};

export default {
  GEOFENCE_CONFIG,
  calculateHaversineDistanceMeters,
  evaluateProofGeofence
};
