import React from 'react';
import { MapPin, Navigation, Crosshair } from 'lucide-react';
import MapComponent from './MapComponent';
import { reverseGeocode } from '../utils/geoUtils';
import { useLanguage } from '../context/LanguageContext';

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
  const { t } = useLanguage();

  const hasCoords =
    latitude !== null &&
    latitude !== undefined &&
    !isNaN(parseFloat(latitude)) &&
    longitude !== null &&
    longitude !== undefined &&
    !isNaN(parseFloat(longitude));

  const latNum = hasCoords ? parseFloat(latitude) : null;
  const lngNum = hasCoords ? parseFloat(longitude) : null;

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
    <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header with Auto-Detection Status */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-100 text-[#168A45] flex items-center justify-center shrink-0 shadow-2xs">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-800">Auto-Detected GPS Location</h4>
            <p className="text-[10px] text-slate-500 font-medium">Live coordinates synced from your device</p>
          </div>
        </div>

        {hasCoords ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-100/80 border border-emerald-200/80 px-3 py-1 rounded-full shrink-0 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
            {locating ? 'Scanning GPS...' : `GPS Active ${accuracy ? `(±${accuracy}m)` : ''}`}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-800 bg-amber-100/80 border border-amber-200/80 px-3 py-1 rounded-full shrink-0">
            {locating ? 'Acquiring GPS...' : 'Detecting GPS...'}
          </span>
        )}
      </div>

      {/* Auto-Populated Address / Landmark Field */}
      <div>
        <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
          Detected Address / Landmark:
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={location || ''}
              onChange={(e) => onLocationTextChange && onLocationTextChange(e.target.value)}
              placeholder={locating ? 'Auto-detecting your address...' : t('citizen.locationPlaceholder', 'Auto-detected location address')}
              required
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 bg-white font-medium shadow-2xs transition-all"
            />
            <Navigation className="w-3.5 h-3.5 text-[#168A45] absolute left-3 top-3 pointer-events-none" />
          </div>
          <button
            type="button"
            onClick={async () => {
              if (!location) return;
              const { searchAddress } = await import('../utils/geoUtils');
              const results = await searchAddress(location);
              if (results && results.length > 0 && onLocationChange) {
                onLocationChange({
                  latitude: results[0].latitude.toString(),
                  longitude: results[0].longitude.toString(),
                  location: results[0].displayName,
                  accuracy: 10
                });
              }
            }}
            className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl transition-colors border border-emerald-200/80 shrink-0 cursor-pointer shadow-2xs"
          >
            {t('common.search', 'Search')}
          </button>
        </div>
      </div>

      {/* Live Map Preview & Draggable Incident Pin */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-[11px] font-bold text-slate-600">
            Live GPS Pin & Accuracy Map:
          </label>
          <span className="text-[10px] text-slate-500 font-mono font-medium">
            {hasCoords
              ? `${latNum.toFixed(5)}, ${lngNum.toFixed(5)}`
              : 'Acquiring coordinates...'}
          </span>
        </div>
        <div className="rounded-2xl overflow-hidden border border-slate-200/80 h-[200px] relative bg-slate-100 flex items-center justify-center shadow-2xs">
          {hasCoords ? (
            <>
              <MapComponent
                complaints={previewComplaint}
                center={[latNum, lngNum]}
                zoom={16}
                height="200px"
                showRoute={false}
                actionRole="citizen"
                interactivePin={true}
                onLocationSelect={handleMapPinSelect}
                accuracy={accuracy}
              />
              <div className="absolute bottom-2 left-2 right-2 bg-slate-900/90 backdrop-blur-xs text-white text-[10px] px-3 py-1.5 rounded-xl pointer-events-none z-400 flex items-center justify-between shadow-md">
                <span className="flex items-center gap-1.5 font-medium">
                  <span>📍</span>
                  <span>Auto-locked GPS pin • Tap map or drag pin to adjust</span>
                </span>
                <span className="text-emerald-400 font-bold hidden sm:inline">LIVE GPS</span>
              </div>
            </>
          ) : (
            <div className="text-center space-y-2 p-4">
              <div className="w-10 h-10 bg-slate-200 text-slate-400 rounded-full flex items-center justify-center mx-auto">
                <Crosshair className={`w-5 h-5 ${locating ? 'animate-spin text-emerald-500' : ''}`} />
              </div>
              <p className="text-xs text-slate-500 font-medium">
                {locating ? 'Ping sent. Waiting for satellite lock...' : 'Awaiting live GPS coordinates to render map.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Instant Re-Scan / Refresh Location Button */}
      <button
        type="button"
        onClick={onDetectLocation}
        disabled={locating}
        className="w-full bg-white hover:bg-emerald-50/80 text-slate-700 hover:text-emerald-800 text-xs font-bold py-2.5 px-4 rounded-xl border border-slate-200 hover:border-emerald-300 flex items-center justify-center gap-2 transition-all shadow-2xs cursor-pointer"
      >
        <Crosshair className={`w-4 h-4 text-[#168A45] ${locating ? 'animate-spin' : ''}`} />
        <span>{locating ? 'Scanning High-Precision GPS...' : 'Re-Detect Current GPS Location'}</span>
      </button>
    </div>
  );
};

export default LocationPreviewCard;
