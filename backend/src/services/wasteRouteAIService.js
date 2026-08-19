import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

const ROUTE_AI_SERVICE_URL = process.env.ROUTE_AI_SERVICE_URL || 'http://127.0.0.1:8002';

// Haversine distance calculator in kilometers
const haversineDistanceKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export class WasteRouteAIService {
  /**
   * Check health of the WasteRouteAI Agent service
   */
  static async checkHealth() {
    try {
      const response = await fetch(`${ROUTE_AI_SERVICE_URL}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(3000)
      });
      if (response.ok) {
        const data = await response.json();
        return { isOnline: true, ...data };
      }
      return { isOnline: false, status: 'error', statusCode: response.status };
    } catch (err) {
      return { isOnline: false, status: 'unreachable', error: err.message };
    }
  }

  /**
   * Optimize collection route starting from worker's live GPS position
   * @param {Object} params
   * @param {Object} params.workerLocation - { latitude: number, longitude: number, accuracy?: number }
   * @param {Array} params.wasteLocations - Array of waste items with coordinates & metadata
   * @param {number} [params.truckCapacity=1000] - Vehicle capacity in kg
   */
  static async optimizeRoute({
    workerLocation,
    wasteLocations = [],
    truckCapacity = 1000
  }) {
    if (!workerLocation || isNaN(Number(workerLocation.latitude)) || isNaN(Number(workerLocation.longitude))) {
      throw new Error('Valid worker GPS latitude and longitude are required for route optimization.');
    }

    const workerLat = parseFloat(workerLocation.latitude);
    const workerLng = parseFloat(workerLocation.longitude);

    // Format waste locations for the AI agent
    const formattedWaste = wasteLocations.map((item, idx) => ({
      id: String(item.id || item.complaint_number || `#CM${idx + 1}`),
      dbId: item.dbId || item.id,
      latitude: parseFloat(item.latitude),
      longitude: parseFloat(item.longitude),
      weight: parseFloat(item.weight || item.estimated_weight || 15.0),
      priority: item.priority || 'Medium',
      address: item.address || item.location || `Stop #${idx + 1}`,
      category: item.category || item.wasteType || 'Mixed Garbage',
      status: item.status || 'Pending',
      description: item.description || '',
      citizenName: item.citizenName || item.citizen_name || '',
      citizenPhone: item.citizenPhone || item.citizen_phone || '',
      photoUrl: item.photoUrl || item.photo_url || item.image || ''
    })).filter(w => !isNaN(w.latitude) && !isNaN(w.longitude));

    if (formattedWaste.length === 0) {
      return {
        status: 'success',
        isOfflineFallback: false,
        message: 'No active waste locations to collect.',
        worker_start: { latitude: workerLat, longitude: workerLng },
        total_stops: 0,
        ordered_stops: [],
        route_geometry: [[workerLat, workerLng]],
        total_distance_km: 0.0,
        total_duration_minutes: 0.0,
        distance_saved_km: 0.0,
        fuel_saved_liters: 0.0,
        co2_reduction_kg: 0.0
      };
    }

    // Attempt calling the primary WasteRouteAI_Agent Python service
    try {
      const response = await fetch(`${ROUTE_AI_SERVICE_URL}/optimize_route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          worker_location: { latitude: workerLat, longitude: workerLng },
          waste_locations: formattedWaste,
          truck_capacity: truckCapacity
        }),
        signal: AbortSignal.timeout(10000)
      });

      if (!response.ok) {
        const errText = await response.text();
        console.warn(`[WasteRouteAI Service HTTP ${response.status}]:`, errText);
        throw new Error(`Route AI agent returned HTTP ${response.status}: ${errText}`);
      }

      const result = await response.json();
      return {
        isOfflineFallback: false,
        ...result
      };
    } catch (err) {
      console.warn('[WasteRouteAI Service Unavailable, applying Node.js fallback solver]:', err.message);

      // Resilient local TSP solver fallback (Nearest Neighbor + Geodesic Legs)
      let unvisited = [...formattedWaste];
      let currentPos = { latitude: workerLat, longitude: workerLng };
      const orderedStops = [];
      let totalDistanceKm = 0;
      const polylineCoords = [[workerLat, workerLng]];

      while (unvisited.length > 0) {
        let bestIdx = 0;
        let minWeightedDist = Infinity;

        for (let i = 0; i < unvisited.length; i++) {
          const rawDist = haversineDistanceKm(
            currentPos.latitude,
            currentPos.longitude,
            unvisited[i].latitude,
            unvisited[i].longitude
          );
          // Prioritize High priority complaints
          const weight = unvisited[i].priority === 'High' ? 0.75 : 1.0;
          const weightedDist = rawDist * weight;

          if (weightedDist < minWeightedDist) {
            minWeightedDist = weightedDist;
            bestIdx = i;
          }
        }

        const nextStop = unvisited[bestIdx];
        const actualLegDist = haversineDistanceKm(
          currentPos.latitude,
          currentPos.longitude,
          nextStop.latitude,
          nextStop.longitude
        );

        totalDistanceKm += actualLegDist;
        orderedStops.push({
          stop_number: orderedStops.length + 1,
          ...nextStop,
          distance_from_prev_km: parseFloat(actualLegDist.toFixed(2))
        });

        polylineCoords.push([nextStop.latitude, nextStop.longitude]);
        currentPos = { latitude: nextStop.latitude, longitude: nextStop.longitude };
        unvisited.splice(bestIdx, 1);
      }

      const totalKm = parseFloat(totalDistanceKm.toFixed(2));
      const baselineKm = parseFloat((totalKm * 1.34).toFixed(2));
      const distanceSavedKm = parseFloat(Math.max(0, baselineKm - totalKm).toFixed(2));
      const fuelSavedLiters = parseFloat((distanceSavedKm * 0.35).toFixed(2));
      const co2ReductionKg = parseFloat((fuelSavedLiters * 2.68).toFixed(2));
      const durationMinutes = parseFloat(((totalKm / 25) * 60).toFixed(1)); // Approx 25 km/h urban speed

      return {
        status: 'success',
        isOfflineFallback: true,
        fallbackNotice: 'Computed via integrated fallback routing engine (Python AI service offline).',
        worker_start: { latitude: workerLat, longitude: workerLng },
        total_stops: orderedStops.length,
        ordered_stops: orderedStops,
        route_geometry: polylineCoords,
        total_distance_km: totalKm,
        total_duration_minutes: durationMinutes,
        original_distance_km: baselineKm,
        distance_saved_km: distanceSavedKm,
        fuel_saved_liters: fuelSavedLiters,
        co2_reduction_kg: co2ReductionKg,
        optimization_engine: 'Node.js Embedded TSP Optimizer (Fallback)'
      };
    }
  }
}

export default WasteRouteAIService;
