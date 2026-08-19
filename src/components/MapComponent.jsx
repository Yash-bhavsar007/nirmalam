import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle, Polygon, GeoJSON, useMap, useMapEvents } from 'react-leaflet';
import { createStatusIcon, createWorkerLiveIcon, createHotspotIcon } from '../utils/mapUtils';
import StatusBadge from './StatusBadge';
import { MapPin, User, Navigation, Radio, Flame, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

// Helper component to auto-recenter map when center coordinates change
const MapRecenter = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    if (center && Array.isArray(center) && center.length === 2 && !isNaN(center[0]) && !isNaN(center[1])) {
      map.flyTo(center, zoom || map.getZoom(), { duration: 1.2 });
    }
  }, [center, zoom, map]);
  return null;
};

// Helper component to auto-fit bounds to all route points and worker location
const MapBoundsFitter = ({ complaints, workerLocation, routeCoordinates, enabled }) => {
  const map = useMap();
  useEffect(() => {
    if (!enabled) return;

    const points = [];

    // Add worker location if valid
    if (workerLocation) {
      const wLat = parseFloat(workerLocation.latitude || workerLocation.lat || (Array.isArray(workerLocation) ? workerLocation[0] : null));
      const wLng = parseFloat(workerLocation.longitude || workerLocation.lng || (Array.isArray(workerLocation) ? workerLocation[1] : null));
      if (!isNaN(wLat) && !isNaN(wLng)) {
        points.push([wLat, wLng]);
      }
    }

    // Add complaint points
    if (Array.isArray(complaints)) {
      complaints.forEach((c) => {
        const lat = parseFloat(c.latitude);
        const lng = parseFloat(c.longitude);
        if (!isNaN(lat) && !isNaN(lng)) {
          points.push([lat, lng]);
        }
      });
    }

    // Add route coordinate samples
    if (Array.isArray(routeCoordinates) && routeCoordinates.length > 0) {
      routeCoordinates.forEach((pt) => {
        if (Array.isArray(pt) && pt.length === 2 && !isNaN(pt[0]) && !isNaN(pt[1])) {
          points.push(pt);
        }
      });
    }

    if (points.length > 1) {
      map.fitBounds(points, { padding: [40, 40], maxZoom: 15 });
    }
  }, [complaints, workerLocation, routeCoordinates, enabled, map]);
  return null;
};

// Helper component to capture map click events for interactive location picking
const MapLocationPicker = ({ onLocationSelect, enabled }) => {
  useMapEvents({
    click(e) {
      if (enabled && onLocationSelect) {
        onLocationSelect({
          latitude: parseFloat(e.latlng.lat.toFixed(6)),
          longitude: parseFloat(e.latlng.lng.toFixed(6))
        });
      }
    }
  });
  return null;
};

const MapComponent = ({
  complaints = [],
  hotspots = [],
  hotspotsGeoJSON = null,
  showHotspots = false,
  allowHotspotToggle = false,
  center = null,
  zoom = 13,
  height = '450px',
  showRoute = false,
  routeCoordinates = [],
  routeStops = [],
  workerLocation = null,
  onMarkerClick,
  onHotspotClick,
  actionRole = 'admin',
  interactivePin = false,
  onLocationSelect,
  accuracy = null,
  autoFitBounds = false
}) => {
  const [enableHotspots, setEnableHotspots] = useState(showHotspots || hotspots.length > 0);

  // Sync state if prop changes externally
  useEffect(() => {
    if (showHotspots !== undefined) {
      setEnableHotspots(showHotspots);
    }
  }, [showHotspots]);

  // Determine valid initial center
  let validCenter = [23.239196, 72.639095]; // Default center

  if (center && Array.isArray(center) && center.length === 2 && !isNaN(center[0]) && !isNaN(center[1])) {
    validCenter = center;
  } else if (workerLocation) {
    const wLat = parseFloat(workerLocation.latitude || workerLocation.lat);
    const wLng = parseFloat(workerLocation.longitude || workerLocation.lng);
    if (!isNaN(wLat) && !isNaN(wLng)) {
      validCenter = [wLat, wLng];
    }
  } else if (complaints.length > 0 && !isNaN(parseFloat(complaints[0].latitude)) && !isNaN(parseFloat(complaints[0].longitude))) {
    validCenter = [parseFloat(complaints[0].latitude), parseFloat(complaints[0].longitude)];
  } else if (hotspots.length > 0 && !isNaN(parseFloat(hotspots[0].latitude)) && !isNaN(parseFloat(hotspots[0].longitude))) {
    validCenter = [parseFloat(hotspots[0].latitude), parseFloat(hotspots[0].longitude)];
  }

  // Parse worker location coordinates
  let workerCoords = null;
  if (workerLocation) {
    const lat = parseFloat(workerLocation.latitude || workerLocation.lat || (Array.isArray(workerLocation) ? workerLocation[0] : null));
    const lng = parseFloat(workerLocation.longitude || workerLocation.lng || (Array.isArray(workerLocation) ? workerLocation[1] : null));
    const acc = workerLocation.accuracy || accuracy;
    if (!isNaN(lat) && !isNaN(lng)) {
      workerCoords = { lat, lng, accuracy: acc };
    }
  }

  // Build stop sequence order map: complaint ID -> stop_number
  const stopOrderMap = {};
  if (Array.isArray(routeStops) && routeStops.length > 0) {
    routeStops.forEach((s) => {
      if (s.id) stopOrderMap[s.id] = s.stop_number;
      if (s.dbId) stopOrderMap[String(s.dbId)] = s.stop_number;
    });
  }

  const getGeoJsonStyle = (feature) => {
    const risk = (feature?.properties?.risk_level || 'low').toLowerCase();
    if (risk === 'high') {
      return { color: '#DC2626', fillColor: '#EF4444', fillOpacity: 0.35, weight: 2 };
    }
    if (risk === 'medium') {
      return { color: '#D97706', fillColor: '#F59E0B', fillOpacity: 0.28, weight: 1.5 };
    }
    return { color: '#059669', fillColor: '#10B981', fillOpacity: 0.20, weight: 1 };
  };

  return (
    <div
      style={{ height }}
      className={`w-full rounded-[10px] overflow-hidden border border-slate-200 shadow-soft relative ${
        interactivePin ? 'cursor-crosshair' : ''
      }`}
    >
      {/* Optional Hotspot Toggle Overlay Control */}
      {allowHotspotToggle && (
        <div className="absolute top-3 right-3 z-[1000] bg-white/95 backdrop-blur-xs rounded-lg shadow-md border border-slate-200 p-1 flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setEnableHotspots(!enableHotspots)}
            className={`px-2.5 py-1 rounded-md font-bold flex items-center gap-1 transition-all ${
              enableHotspots
                ? 'bg-rose-500 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 ${enableHotspots ? 'animate-pulse' : ''}`} />
            <span>Waste Hotspots</span>
          </button>
        </div>
      )}
      <MapContainer
        center={validCenter}
        zoom={zoom}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <MapRecenter center={validCenter} zoom={zoom} />
        <MapBoundsFitter
          complaints={complaints}
          workerLocation={workerLocation}
          routeCoordinates={routeCoordinates}
          enabled={autoFitBounds}
        />
        <MapLocationPicker onLocationSelect={onLocationSelect} enabled={interactivePin} />

        {/* Clean OpenStreetMap Carto tiles */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* 1. Worker Live GPS Accuracy Circle */}
        {workerCoords && workerCoords.accuracy && workerCoords.accuracy > 0 && (
          <Circle
            center={[workerCoords.lat, workerCoords.lng]}
            radius={Math.min(workerCoords.accuracy, 1000)}
            pathOptions={{
              color: '#10B981',
              fillColor: '#10B981',
              fillOpacity: 0.12,
              weight: 1.5,
              dashArray: '4, 4'
            }}
          />
        )}

        {/* 2. Worker Live GPS Starting Position Marker */}
        {workerCoords && (
          <Marker
            position={[workerCoords.lat, workerCoords.lng]}
            icon={createWorkerLiveIcon('Start (You)')}
            zIndexOffset={1000}
          >
            <Popup className="custom-popup">
              <div className="p-1 min-w-[200px] text-xs">
                <div className="flex items-center gap-1.5 font-bold text-emerald-800 border-b border-slate-100 pb-1.5 mb-1.5">
                  <Radio className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                  <span>Your Current Location</span>
                </div>
                <p className="text-slate-600 text-[11px] mb-1">
                  Active field position for waste collection.
                </p>
                <div className="bg-slate-50 p-1.5 rounded text-[10px] text-slate-500 font-mono space-y-0.5">
                  <p>Lat: {workerCoords.lat.toFixed(6)}</p>
                  <p>Lng: {workerCoords.lng.toFixed(6)}</p>
                  {workerCoords.accuracy && <p>Accuracy: ±{Math.round(workerCoords.accuracy)}m</p>}
                </div>
              </div>
            </Popup>
          </Marker>
        )}

        {/* 3. Turn-by-Turn Road Route Polyline */}
        {showRoute && routeCoordinates.length > 1 && (
          <Polyline
            positions={routeCoordinates}
            pathOptions={{
              color: '#0284C7',
              weight: 5,
              opacity: 0.85,
              lineCap: 'round',
              lineJoin: 'round'
            }}
          />
        )}

        {/* 4. Citizen Complaint / Assigned Waste Stop Markers */}
        {complaints.map((complaint, index) => {
          const lat = parseFloat(complaint.latitude);
          const lng = parseFloat(complaint.longitude);
          if (isNaN(lat) || isNaN(lng)) return null;

          const isDraggable = interactivePin || complaint.id === 'CURRENT_LOC';
          
          // Determine stop sequence number from AI route or index
          const stopNumber = stopOrderMap[complaint.id] || stopOrderMap[String(complaint.dbId || complaint.id)] || (showRoute ? index + 1 : null);

          return (
            <Marker
              key={complaint.id || index}
              position={[lat, lng]}
              draggable={isDraggable}
              icon={createStatusIcon(complaint.status, stopNumber)}
              eventHandlers={{
                click: () => onMarkerClick && onMarkerClick(complaint),
                dragend: (e) => {
                  const marker = e.target;
                  const position = marker.getLatLng();
                  if (onLocationSelect) {
                    onLocationSelect({
                      latitude: parseFloat(position.lat.toFixed(6)),
                      longitude: parseFloat(position.lng.toFixed(6))
                    });
                  }
                }
              }}
            >
              <Popup className="custom-popup">
                <div className="p-1 min-w-[210px] text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 mb-2">
                    <div className="flex items-center gap-1.5">
                      {stopNumber && (
                        <span className="bg-sky-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                          Stop #{stopNumber}
                        </span>
                      )}
                      <span className="font-bold text-slate-800 text-xs">{complaint.id}</span>
                    </div>
                    <StatusBadge status={complaint.status} />
                  </div>
                  
                  <p className="font-semibold text-slate-700 mb-1">{complaint.wasteType || complaint.category} Waste</p>
                  {complaint.description && (
                    <p className="text-slate-500 mb-2 line-clamp-2">{complaint.description}</p>
                  )}

                  <div className="space-y-1 text-slate-500 text-[11px] mb-2">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                      <span className="truncate">{complaint.location || complaint.address}</span>
                    </div>
                    {(complaint.assignedWorkerName || complaint.assignedDriverName) && (
                      <div className="flex items-center gap-1.5">
                        <User className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>Worker: {complaint.assignedWorkerName || complaint.assignedDriverName}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onMarkerClick && onMarkerClick(complaint)}
                      className="text-[#168A45] hover:underline font-semibold text-[11px] cursor-pointer"
                    >
                      Quick Inspect →
                    </button>
                    
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-600 hover:text-sky-800 text-[11px] font-semibold inline-flex items-center gap-0.5"
                    >
                      <Navigation className="w-3 h-3" />
                      Directions
                    </a>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* 5. ML Predicted Waste Hotspot Hexagon Polygons */}
        {enableHotspots && hotspotsGeoJSON && hotspotsGeoJSON.features && hotspotsGeoJSON.features.length > 0 && (
          <GeoJSON
            key={`geojson-${hotspotsGeoJSON.features.length}`}
            data={hotspotsGeoJSON}
            style={getGeoJsonStyle}
          />
        )}

        {/* 6. Real Hotspot Circular Zones & Visual Range */}
        {enableHotspots && Array.isArray(hotspots) && hotspots.map((hotspot, idx) => {
          const lat = parseFloat(hotspot.latitude);
          const lng = parseFloat(hotspot.longitude);
          if (isNaN(lat) || isNaN(lng)) return null;

          const level = (hotspot.riskLevel || hotspot.risk_level || 'low').toLowerCase();
          const color = level === 'high' ? '#EF4444' : level === 'medium' ? '#F59E0B' : '#10B981';
          const radius = hotspot.radiusMeters || 1200;

          return (
            <Circle
              key={`hotspot-circle-${hotspot.id || idx}`}
              center={[lat, lng]}
              radius={radius}
              pathOptions={{
                color: color,
                fillColor: color,
                fillOpacity: level === 'high' ? 0.18 : level === 'medium' ? 0.12 : 0.08,
                weight: 2,
                dashArray: level === 'high' ? '6, 6' : undefined
              }}
              eventHandlers={{
                click: () => onHotspotClick && onHotspotClick(hotspot)
              }}
            />
          );
        })}

        {/* 7. Real Hotspot Center Markers & Popups */}
        {enableHotspots && Array.isArray(hotspots) && hotspots.map((hotspot, idx) => {
          const lat = parseFloat(hotspot.latitude);
          const lng = parseFloat(hotspot.longitude);
          if (isNaN(lat) || isNaN(lng)) return null;

          const riskLevel = (hotspot.riskLevel || hotspot.risk_level || 'low').toLowerCase();
          const zoneTitle = hotspot.zoneName || `Hotspot Area ${idx + 1}`;
          const pending = hotspot.pendingCount !== undefined ? hotspot.pendingCount : (hotspot.unresolved_last_7d || 0);
          const tons = hotspot.estimatedWasteTons || hotspot.predictedSurgeTons || 1.5;
          const wasteType = hotspot.dominantWasteType || 'Mixed Garbage';

          return (
            <Marker
              key={hotspot.id || hotspot.hex_id || `hotspot-pin-${idx}`}
              position={[lat, lng]}
              icon={createHotspotIcon(riskLevel, '🔥')}
              zIndexOffset={500}
              eventHandlers={{
                click: () => onHotspotClick && onHotspotClick(hotspot)
              }}
            >
              <Popup className="custom-popup">
                <div className="p-1.5 min-w-[220px] text-xs space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span className="font-bold text-slate-900 flex items-center gap-1">
                      🔥 {zoneTitle}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      riskLevel === 'high' ? 'bg-rose-100 text-rose-800 border border-rose-200' :
                      riskLevel === 'medium' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                      'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    }`}>
                      {riskLevel === 'high' ? 'High Attention' : riskLevel === 'medium' ? 'Moderate' : 'Clean Area'}
                    </span>
                  </div>

                  <p className="text-slate-600 text-[11px] leading-relaxed">
                    {hotspot.simpleAdvice || hotspot.aiInsight || 'Waste accumulation zone monitored in real-time.'}
                  </p>

                  <div className="bg-slate-50 p-2 rounded-md space-y-1 text-[11px] text-slate-600 border border-slate-100">
                    <div className="flex justify-between">
                      <span>Pending Cleanups:</span>
                      <strong className={pending > 0 ? 'text-rose-600 font-bold' : 'text-emerald-700'}>{pending} Reports</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Estimated Waste:</span>
                      <strong className="text-slate-800">{tons} Tons</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Main Waste Type:</span>
                      <strong className="text-slate-800">{wasteType}</strong>
                    </div>
                  </div>

                  <div className="pt-1.5 flex items-center justify-between gap-2 border-t border-slate-100">
                    {onHotspotClick && (
                      <button
                        type="button"
                        onClick={() => onHotspotClick(hotspot)}
                        className="text-[#168A45] hover:underline font-bold text-[11px] cursor-pointer"
                      >
                        Inspect Area →
                      </button>
                    )}
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-600 hover:text-sky-800 font-bold text-[11px] inline-flex items-center gap-1"
                    >
                      <Navigation className="w-3 h-3" />
                      Directions
                    </a>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};

export default MapComponent;
