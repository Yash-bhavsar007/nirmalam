/**
 * Comprehensive Geolocation & Geocoding Suite for Smart Waste Management System
 * Supports High-Accuracy GPS, WiFi/Cell Triangulation, IP-Based Regional Fallbacks,
 * and Multi-Provider Reverse/Forward Geocoding (OpenStreetMap Nominatim + BigDataCloud).
 */

/**
 * Fetch approximate user location from IP-based geolocation services
 * Used when browser GPS permissions are blocked, unavailable, or timing out.
 */
export const getIPLocationFallback = async (timeoutMs = 4000) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  // Provider 1: ipwho.is (fast, CORS-friendly, free, reliable)
  try {
    const res = await fetch('https://ipwho.is/', {
      signal: controller.signal,
      headers: { 'Accept': 'application/json' }
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.success !== false && data.latitude && data.longitude) {
        clearTimeout(timeoutId);
        const city = data.city || '';
        const region = data.region || data.region_code || '';
        const country = data.country || '';
        const placeName = [city, region, country].filter(Boolean).join(', ');
        return {
          latitude: parseFloat(parseFloat(data.latitude).toFixed(6)),
          longitude: parseFloat(parseFloat(data.longitude).toFixed(6)),
          accuracy: 5000, // IP accuracy in meters
          address: placeName || 'Detected Region',
          city: data.city || '',
          state: data.region || '',
          source: 'ip_lookup'
        };
      }
    }
  } catch (err) {
    console.warn('[GeoUtils] Primary IP lookup skipped:', err.message);
  }

  // Provider 2: ipapi.co (backup)
  try {
    const res2 = await fetch('https://ipapi.co/json/', {
      signal: controller.signal,
      headers: { 'Accept': 'application/json' }
    });
    if (res2.ok) {
      const data2 = await res2.json();
      if (data2 && data2.latitude && data2.longitude && !data2.error) {
        clearTimeout(timeoutId);
        const place = [data2.city, data2.region, data2.country_name].filter(Boolean).join(', ');
        return {
          latitude: parseFloat(parseFloat(data2.latitude).toFixed(6)),
          longitude: parseFloat(parseFloat(data2.longitude).toFixed(6)),
          accuracy: 8000,
          address: place || 'Detected Region',
          city: data2.city || '',
          state: data2.region || '',
          source: 'ip_lookup_backup'
        };
      }
    }
  } catch (err2) {
    console.warn('[GeoUtils] Secondary IP lookup skipped:', err2.message);
  } finally {
    clearTimeout(timeoutId);
  }

  return null;
};

/**
 * Get device GPS / Browser position with multi-stage accuracy resolution
 * 1. High-accuracy hardware GPS (Mobile / GPS sensor)
 * 2. Standard accuracy (WiFi BSSID / Cell network)
 * 3. IP-based location fallback if permissions fail or device has no GPS
 */
export const getCurrentLocation = async (options = {}) => {
  const {
    highAccuracyTimeout = 10000,
    standardTimeout = 12000,
    maximumAge = 0, // Force real-time ping, bypass cache
    allowIPFallback = false // Purge static/predefined IP fallbacks by default
  } = options;

  // Step 1: Try browser geolocation if available
  if ('geolocation' in navigator) {
    // Stage 1A: High Accuracy
    try {
      return await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            resolve({
              latitude: parseFloat(pos.coords.latitude.toFixed(6)),
              longitude: parseFloat(pos.coords.longitude.toFixed(6)),
              accuracy: Math.round(pos.coords.accuracy || 10),
              source: 'gps_high_accuracy'
            });
          },
          (err) => reject(err),
          { enableHighAccuracy: true, timeout: highAccuracyTimeout, maximumAge }
        );
      });
    } catch (highErr) {
      // If user explicitly denied permission and IP fallback is enabled, try IP
      if (highErr.code === 1) { // PERMISSION_DENIED
        console.warn('[GeoUtils] Geolocation permission denied by user.');
        if (allowIPFallback) {
          const ipLoc = await getIPLocationFallback();
          if (ipLoc) return ipLoc;
        }
        const err = new Error('Location permission denied. Please allow location access or search your area.');
        err.code = 'PERMISSION_DENIED';
        throw err;
      }

      console.warn('[GeoUtils] High-accuracy GPS timed out, trying standard accuracy...', highErr.message);

      // Stage 1B: Standard Accuracy (WiFi/Cell triangulation)
      try {
        return await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              resolve({
                latitude: parseFloat(pos.coords.latitude.toFixed(6)),
                longitude: parseFloat(pos.coords.longitude.toFixed(6)),
                accuracy: Math.round(pos.coords.accuracy || 30),
                source: 'standard_accuracy'
              });
            },
            (err) => reject(err),
            { enableHighAccuracy: false, timeout: standardTimeout, maximumAge: 0 }
          );
        });
      } catch (standardErr) {
        console.warn('[GeoUtils] Standard accuracy failed, trying IP fallback...', standardErr.message);
      }
    }
  }

  // Step 2: Fallback to IP-based approximate location
  if (allowIPFallback) {
    const ipResult = await getIPLocationFallback();
    if (ipResult) {
      return ipResult;
    }
  }

  const finalErr = new Error('Could not automatically determine location. Please search your address or tap on the map.');
  finalErr.code = 'POSITION_UNAVAILABLE';
  throw finalErr;
};

/**
 * Format address object from Nominatim into a concise, human-readable string
 */
export const formatNominatimAddress = (addressObj, displayName = '') => {
  if (!addressObj && displayName) {
    return displayName.split(',').slice(0, 4).join(',').trim();
  }
  if (!addressObj) return '';

  const road =
    addressObj.road ||
    addressObj.pedestrian ||
    addressObj.street ||
    addressObj.path ||
    addressObj.cycleway ||
    addressObj.footway ||
    '';

  const locality =
    addressObj.suburb ||
    addressObj.neighbourhood ||
    addressObj.residential ||
    addressObj.quarter ||
    addressObj.village ||
    addressObj.hamlet ||
    '';

  const city =
    addressObj.city ||
    addressObj.town ||
    addressObj.municipality ||
    addressObj.city_district ||
    addressObj.district ||
    addressObj.county ||
    addressObj.state_district ||
    '';

  const state = addressObj.state || addressObj.province || addressObj.region || '';
  const postcode = addressObj.postcode ? `(${addressObj.postcode})` : '';
  const country = addressObj.country || '';

  // Build clean address parts
  const parts = [];
  if (road) parts.push(road);
  if (locality && locality !== road && locality !== city) parts.push(locality);
  if (city) parts.push(city);
  if (postcode) parts.push(postcode);
  if (state && state !== city) parts.push(state);
  if (country && parts.length < 2) parts.push(country);

  if (parts.length > 0) {
    return parts.join(', ');
  }

  if (displayName) {
    return displayName.split(',').slice(0, 4).join(',').trim();
  }

  return '';
};

/**
 * Multi-Provider Reverse Geocode latitude & longitude to address string
 */
export const reverseGeocode = async (lat, lng) => {
  if (lat === null || lat === undefined || lng === null || lng === undefined) {
    return '';
  }

  const numLat = parseFloat(lat);
  const numLng = parseFloat(lng);
  if (isNaN(numLat) || isNaN(numLng)) return '';

  const coordsFallback = `${numLat.toFixed(5)}, ${numLng.toFixed(5)}`;

  // Provider 1: OpenStreetMap Nominatim
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${numLat}&lon=${numLng}&zoom=18&addressdetails=1`,
      {
        signal: controller.signal,
        headers: { 'Accept-Language': 'en' }
      }
    );
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const formatted = formatNominatimAddress(data.address, data.display_name);
      if (formatted) return formatted;
      if (data.display_name) return data.display_name.split(',').slice(0, 4).join(',').trim();
    }
  } catch (err) {
    console.warn('[GeoUtils] Nominatim reverse geocode error:', err.message);
  }

  // Provider 2: BigDataCloud Client Reverse Geocode (Fast backup, no key needed)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res2 = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${numLat}&longitude=${numLng}&localityLanguage=en`,
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (res2.ok) {
      const bdcData = await res2.json();
      const bdcParts = [];
      if (bdcData.locality) bdcParts.push(bdcData.locality);
      if (bdcData.city && bdcData.city !== bdcData.locality) bdcParts.push(bdcData.city);
      if (bdcData.principalSubdivision) bdcParts.push(bdcData.principalSubdivision);
      if (bdcData.countryName && bdcParts.length < 2) bdcParts.push(bdcData.countryName);

      if (bdcParts.length > 0) {
        return bdcParts.join(', ');
      }
    }
  } catch (bdcErr) {
    console.warn('[GeoUtils] BigDataCloud backup reverse geocode error:', bdcErr.message);
  }

  return coordsFallback;
};

/**
 * Search an address/landmark via OpenStreetMap Nominatim forward geocoding
 */
export const searchAddress = async (query) => {
  if (!query || !query.trim()) return [];

  try {
    const cleanQuery = encodeURIComponent(query.trim());
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${cleanQuery}&limit=6&addressdetails=1`,
      {
        signal: controller.signal,
        headers: { 'Accept-Language': 'en' }
      }
    );
    clearTimeout(timer);

    if (res.ok) {
      const results = await res.json();
      return (results || []).map((item) => ({
        displayName: formatNominatimAddress(item.address, item.display_name) || item.display_name,
        fullAddress: item.display_name,
        latitude: parseFloat(parseFloat(item.lat).toFixed(6)),
        longitude: parseFloat(parseFloat(item.lon).toFixed(6)),
        type: item.type || item.class
      }));
    }
  } catch (err) {
    console.warn('[GeoUtils] Address search error:', err.message);
  }

  return [];
};
