import { useState, useEffect, useRef } from 'react';
import { reverseGeocode } from '../utils/geoUtils';

/**
 * React Hook for Continuous Live Location Tracking
 * Bypasses cache entirely and forces constant GPS active state.
 */
const useLiveLocation = (enabled = false) => {
  const [locationState, setLocationState] = useState({
    latitude: null,
    longitude: null,
    accuracy: null,
    address: '',
    locating: false,
    error: null,
    isActive: false
  });

  const watcherRef = useRef(null);
  const isEnabledRef = useRef(enabled);
  isEnabledRef.current = enabled;

  useEffect(() => {
    if (!enabled) {
      if (watcherRef.current !== null) {
        navigator.geolocation.clearWatch(watcherRef.current);
        watcherRef.current = null;
      }
      setLocationState(prev => ({ ...prev, isActive: false, locating: false }));
      return;
    }

    if (!('geolocation' in navigator)) {
      setLocationState(prev => ({ ...prev, error: 'Geolocation not supported', locating: false }));
      return;
    }

    setLocationState(prev => ({ ...prev, locating: true, isActive: true, error: null }));

    watcherRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        if (!isEnabledRef.current) return;
        
        const lat = parseFloat(pos.coords.latitude.toFixed(6));
        const lng = parseFloat(pos.coords.longitude.toFixed(6));
        const acc = Math.round(pos.coords.accuracy || 10);

        // Perform reverse geocode without blocking state update
        const addressName = await reverseGeocode(lat, lng) || `${lat}, ${lng}`;

        setLocationState({
          latitude: lat,
          longitude: lng,
          accuracy: acc,
          address: addressName,
          locating: false,
          isActive: true,
          error: null
        });
      },
      (err) => {
        if (!isEnabledRef.current) return;
        console.warn('[LiveTracking Error]:', err.message);
        setLocationState(prev => ({
          ...prev,
          error: err.message,
          locating: false
        }));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0 // Absolute zero cache
      }
    );

    return () => {
      if (watcherRef.current !== null) {
        navigator.geolocation.clearWatch(watcherRef.current);
        watcherRef.current = null;
      }
    };
  }, [enabled]);

  return locationState;
};

export default useLiveLocation;
