import React, { useState } from 'react';
import { MapPin, Navigation, Crosshair, Loader2, Check, RefreshCw } from 'lucide-react';
import MapComponent from './MapComponent';
import { reverseGeocode } from '../utils/geoUtils';

const LocationPreviewCard = ({
  location,
  latitude,
  longitude,
  onDetectLocation,
  onLocationChange,
  onLocationTextChange,
  locating = false,
  autoDetected = false,
  accuracy
}) => {
  const hasCoords =
    latitude !== null &&
    latitude !== undefined &&
    !isNaN(parseFloat(latitude)) &&
    longitude !== null &&
    longitude !== undefined &&
    !isNaN(parseFloat(longitude));

  const latNum = hasCoords ? parseFloat(latitude) : 23.0650;
  const lngNum = hasCoords ? parseFloat(longitude) : 72.5100;

  // Show the complaint pin for current auto-detected / picked location
  const previewComplaint = hasCoords
    ? [
        {
          id: 'CURRENT_LOC',
          latitude: latNum,
          longitude: lngNum,
          location: location || 'Auto-Detected Incident Location',
          wasteType: 'Incident Location',
          status: 'Pending',
          priority: 'High'
        }
      ]
    : [];

  const handleMapPinSelect = async ({ latitude: newLat, longitude: newLng }) => {
    if (!onLocationChange) return;

    // Multi-provider reverse geocoding on map click or drag
    const placeName = await reverseGeocode(newLat, newLng);

    onLocationChange({
      latitude: newLat.toString(),
      longitude: newLng.toString(),
      location: placeName || `${newLat.toFixed(5)}, ${newLng.toFixed(5)}`,
      accuracy: 5
    });
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-[12px] p-4 space-y-3">
      {/* Header with Auto-Detection Status */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-emerald-100 text-[#168A45] flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-800">Auto-Detected GPS Location</h4>
            <p className="text-[10px] text-slate-500">Live coordinates synced from your device</p>
          </div>
        </div>

        {hasCoords ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
            {locating ? 'Scanning GPS...' : `GPS Active ${accuracy ? `(±${accuracy}m)` : ''}`}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full shrink-0">
            {locating ? 'Acquiring GPS...' : 'Detecting GPS...'}
          </span>
        )}
      </div>

      {/* Auto-Populated Address / Landmark Field */}
      <div>
        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
          Detected Address / Landmark:
        </label>
        <div className="relative">
          <input
            type="text"
            value={location || ''}
            onChange={(e) => onLocationTextChange && onLocationTextChange(e.target.value)}
            placeholder={locating ? 'Auto-detecting your address...' : 'Auto-detected location address'}
            required
            className="w-full pl-8 pr-3 py-2 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800 bg-white font-medium shadow-2xs"
          />
          <Navigation className="w-3.5 h-3.5 text-[#168A45] absolute left-2.5 top-2.5 pointer-events-none" />
        </div>
      </div>

      {/* Live Map Preview & Draggable Incident Pin */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[11px] font-semibold text-slate-600">
            Live GPS Pin & Accuracy Map:
          </label>
          <span className="text-[10px] text-slate-500 font-mono">
            {hasCoords
              ? `${latNum.toFixed(5)}, ${lngNum.toFixed(5)}`
              : 'Acquiring coordinates...'}
          </span>
        </div>
        <div className="rounded-[8px] overflow-hidden border border-slate-200 h-[190px] relative">
          <MapComponent
            complaints={previewComplaint}
            center={[latNum, lngNum]}
            zoom={hasCoords ? 16 : 13}
            height="190px"
            showRoute={false}
            actionRole="citizen"
            interactivePin={true}
            onLocationSelect={handleMapPinSelect}
            accuracy={hasCoords ? accuracy : null}
          />
          <div className="absolute bottom-1.5 left-2 right-2 bg-slate-900/90 backdrop-blur-xs text-white text-[10px] px-2.5 py-1 rounded-[6px] pointer-events-none z-400 flex items-center justify-between">
            <span className="flex items-center gap-1">
              <span>📍</span>
              <span>{hasCoords ? 'Auto-locked GPS pin • Tap map or drag pin to adjust' : 'Scanning your current GPS location...'}</span>
            </span>
            {hasCoords && <span className="text-emerald-400 font-bold hidden sm:inline">LIVE GPS</span>}
          </div>
        </div>
      </div>

      {/* Instant Re-Scan / Refresh Location Button */}
      <button
        type="button"
        onClick={onDetectLocation}
        disabled={locating}
        className="w-full bg-white hover:bg-emerald-50/80 text-slate-700 hover:text-emerald-800 text-xs font-semibold py-2.5 px-3 rounded-[8px] border border-slate-200 hover:border-emerald-300 flex items-center justify-center gap-2 transition-all shadow-2xs cursor-pointer"
      >
        <Crosshair className={`w-4 h-4 text-[#168A45] ${locating ? 'animate-spin' : ''}`} />
        <span>{locating ? 'Scanning High-Precision GPS...' : 'Re-Detect Current GPS Location'}</span>
      </button>
    </div>
  );
};

export default LocationPreviewCard;
