import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { hotspotService } from '../../services/hotspotService';
import { complaintService } from '../../services/complaintService';
import { getCurrentLocation } from '../../utils/geoUtils';
import MapComponent from '../../components/MapComponent';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import Loading from '../../components/Loading';
import {
  Flame,
  MapPin,
  Navigation,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Crosshair,
  Radio,
  Eye,
  AlertTriangle
} from 'lucide-react';

const WorkerHotspots = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [hotspots, setHotspots] = useState([]);
  const [workerTasks, setWorkerTasks] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Worker GPS location
  const [workerGps, setWorkerGps] = useState(null);
  const [gpsReady, setGpsReady] = useState(false);

  // Filters & Map Navigation
  const [filterType, setFilterType] = useState('All'); // 'All' | 'Urgent' | 'Moderate' | 'Clean'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedHotspot, setSelectedHotspot] = useState(null);
  const [mapCenter, setMapCenter] = useState([23.0384, 72.5120]);
  const [mapZoom, setMapZoom] = useState(13);

  // Modal
  const [inspectedHotspot, setInspectedHotspot] = useState(null);

  // 1. Fetch live worker coordinates
  const fetchGps = useCallback(async () => {
    try {
      const pos = await getCurrentLocation({ highAccuracyTimeout: 8000, standardTimeout: 10000, allowIPFallback: true });
      const gps = {
        latitude: pos.latitude,
        longitude: pos.longitude,
        accuracy: pos.accuracy
      };
      setWorkerGps(gps);
      setGpsReady(true);
      return gps;
    } catch {
      // Default to central depot
      const fallback = { latitude: 23.0384, longitude: 72.5120, accuracy: 50 };
      setWorkerGps(fallback);
      return fallback;
    }
  }, []);

  // 2. Fetch hotspots sorted by proximity to worker
  const loadHotspots = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);

    try {
      const gps = workerGps || await fetchGps();
      const [nearbyRes, tasks] = await Promise.all([
        hotspotService.getNearbyHotspots(gps?.latitude, gps?.longitude),
        complaintService.getComplaintsByWorker().catch(() => [])
      ]);

      const list = Array.isArray(nearbyRes?.hotspots)
        ? nearbyRes.hotspots
        : (Array.isArray(nearbyRes) ? nearbyRes : []);

      setHotspots(list);
      setMeta({
        status: nearbyRes?.status || 'success',
        message: nearbyRes?.message,
        retrievalTimestamp: nearbyRes?.retrievalTimestamp || new Date().toISOString(),
        liveRecordsEvaluated: nearbyRes?.liveRecordsEvaluated ?? 0,
        dataSource: nearbyRes?.dataSource || 'postgresql_live_complaints',
        executionTimeMs: nearbyRes?.executionTimeMs || 0,
        freshnessVerified: nearbyRes?.freshnessVerified ?? true
      });
      setWorkerTasks(Array.isArray(tasks) ? tasks : []);
    } catch {
      showToast('Could not load nearby waste zones', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [workerGps, fetchGps, showToast]);

  useEffect(() => {
    loadHotspots();
    const interval = setInterval(() => loadHotspots(true), 25000);
    return () => clearInterval(interval);
  }, [loadHotspots]);

  // Navigate to hotspot in Google Maps
  const handleNavigateToZone = (h) => {
    const lat = parseFloat(h.latitude);
    const lng = parseFloat(h.longitude);
    if (!isNaN(lat) && !isNaN(lng)) {
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank');
    } else {
      window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.zoneName || 'Ahmedabad')}`, '_blank');
    }
  };

  // Focus map on zone
  const handleFocusZone = (h) => {
    const lat = parseFloat(h.latitude);
    const lng = parseFloat(h.longitude);
    if (!isNaN(lat) && !isNaN(lng)) {
      setMapCenter([lat, lng]);
      setMapZoom(14);
      setSelectedHotspot(h);
      const mapElem = document.getElementById('worker-hotspots-map');
      if (mapElem) {
        mapElem.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const handleResetMap = () => {
    if (workerGps) {
      setMapCenter([workerGps.latitude, workerGps.longitude]);
      setMapZoom(13);
    }
    setSelectedHotspot(null);
  };

  // Metrics
  const totalHotspots = hotspots.length;
  const urgentCount = hotspots.filter(h => (h.riskLevel || '').toLowerCase() === 'high' || (h.riskScore || 0) >= 70).length;
  const totalPendingInCity = hotspots.reduce((acc, h) => acc + (h.pendingCount || 0), 0);

  // Filtered List
  const filteredList = hotspots.filter((h) => {
    const level = (h.riskLevel || h.risk_level || 'low').toLowerCase();
    const matchesFilter =
      filterType === 'All' ||
      (filterType === 'Urgent' && (level === 'high' || (h.riskScore || 0) >= 70)) ||
      (filterType === 'Moderate' && (level === 'medium' || ((h.riskScore || 0) >= 40 && (h.riskScore || 0) < 70))) ||
      (filterType === 'Clean' && level === 'low' && (h.riskScore || 0) < 40);

    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (h.zoneName && h.zoneName.toLowerCase().includes(q)) ||
      (h.dominantWasteType && h.dominantWasteType.toLowerCase().includes(q));

    return matchesFilter && matchesSearch;
  });

  if (loading) {
    return <Loading text="Finding nearby high waste areas..." />;
  }

  return (
    <div className="space-y-4 pb-12">
      
      {/* 1. TOP CLEAN HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 tracking-tight">High Waste Zones</h2>
          <p className="text-xs text-slate-500">Pick an area to view reports or get driving directions.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetMap}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Crosshair className="w-3.5 h-3.5 text-slate-500" />
            <span>My Location</span>
          </button>
          <button
            type="button"
            onClick={() => loadHotspots(false)}
            className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer shadow-2xs"
            title="Refresh zones"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#168A45]' : ''}`} />
          </button>
        </div>
      </div>

      {/* INSUFFICIENT LIVE DATA ALERT (IF NO LIVE RECORDS / HOTSPOTS) */}
      {hotspots.length === 0 && (
        <div className="bg-emerald-50/90 border border-emerald-200 rounded-xl p-6 text-center shadow-xs space-y-2">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto text-xl">
            ✨
          </div>
          <h3 className="font-extrabold text-slate-900 text-base">
            No Active High Waste Zones Near You
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            {meta?.message || 'There are no active waste cleanup zones reported near your location at this time.'}
          </p>
        </div>
      )}

      {/* 2. STATS ROW - SIMPLE & CLEAN */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Monitored Areas</p>
            <p className="text-xl font-extrabold text-slate-900 mt-0.5">{totalHotspots}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-rose-100 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5 text-rose-500" />
          </div>
          <div>
            <p className="text-xs font-medium text-rose-600">Urgent Cleanups</p>
            <p className="text-xl font-extrabold text-rose-600 mt-0.5">{urgentCount}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-amber-700">Pending Reports</p>
            <p className="text-xl font-extrabold text-amber-700 mt-0.5">{totalPendingInCity}</p>
          </div>
        </div>
      </div>

      {/* 3. TWO-COLUMN: NEARBY ZONES LIST & LIVE MAP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left Column: Zone Cards (6 Columns) */}
        <div className="lg:col-span-6 bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            
            {/* Header & Filter Controls */}
            <div className="space-y-3 pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 tracking-tight">Nearby Areas</h3>
                  <p className="text-xs text-slate-500">Pick an area to inspect or navigate</p>
                </div>
                <span className="text-xs font-bold text-[#168A45] bg-[#EAF7EE] px-3 py-1 rounded-full border border-emerald-200">
                  {filteredList.length} Zones
                </span>
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search zone name..."
                  className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#168A45]"
                />
              </div>

              {/* Filter Pills */}
              <div className="grid grid-cols-4 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                {[
                  { id: 'All', label: 'All' },
                  { id: 'Urgent', label: '🔴 Urgent' },
                  { id: 'Moderate', label: '🟡 Moderate' },
                  { id: 'Clean', label: '🟢 Clean' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterType(tab.id)}
                    className={`py-1.5 rounded-lg text-center transition-all cursor-pointer ${
                      filterType === tab.id
                        ? 'bg-white text-slate-900 shadow-xs font-extrabold'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* List of Zones */}
            <div className="space-y-3 mt-3 max-h-[560px] overflow-y-auto pr-1">
              {filteredList.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <Flame className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="font-bold text-slate-700">No Areas Found</p>
                  <p className="text-xs text-slate-400 mt-0.5">Try changing the filter above.</p>
                </div>
              ) : (
                filteredList.map((zone) => {
                  const isSelected = selectedHotspot?.id === zone.id;
                  const level = (zone.riskLevel || zone.risk_level || 'low').toLowerCase();
                  const pending = zone.pendingCount !== undefined ? zone.pendingCount : (zone.unresolved_last_7d || 0);

                  return (
                    <div
                      key={zone.id}
                      onClick={() => handleFocusZone(zone)}
                      className={`p-4 rounded-xl border transition-all cursor-pointer space-y-3 ${
                        isSelected
                          ? 'bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-400/40 shadow-xs'
                          : level === 'high'
                          ? 'bg-rose-50/20 border-rose-200/80 hover:border-rose-300'
                          : 'bg-white border-slate-200/80 hover:border-slate-300 shadow-2xs'
                      }`}
                    >
                      {/* Top Row: Zone & Distance */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base">
                              {level === 'high' ? '🔴' : level === 'medium' ? '🟡' : '🟢'}
                            </span>
                            <h4 className="font-extrabold text-sm text-slate-900">
                              {zone.zoneName}
                            </h4>
                          </div>
                          {zone.distanceKm != null && (
                            <p className="text-xs font-bold text-sky-700 pl-6 mt-0.5">
                              📍 {zone.distanceKm} km from your vehicle
                            </p>
                          )}
                        </div>

                        <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase shrink-0 ${
                          level === 'high' ? 'bg-rose-100 text-rose-800 border border-rose-200' :
                          level === 'medium' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                          'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}>
                          {level === 'high' ? 'Urgent Cleanup' : level === 'medium' ? 'Moderate' : 'Clean Area'}
                        </span>
                      </div>

                      {/* Clean Pending Complaints Row */}
                      <div className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-lg border border-slate-200/60 text-xs">
                        <span className="text-slate-600 font-medium">Pending Reports:</span>
                        <strong className={pending > 0 ? 'text-rose-600 font-bold' : 'text-slate-700'}>
                          {pending} {pending === 1 ? 'Complaint' : 'Complaints'}
                        </strong>
                      </div>

                      {/* Plain Tip */}
                      <p className="text-xs text-slate-600 bg-slate-50/50 p-2 rounded-lg">
                        💡 {zone.simpleAdvice || 'Routine collection scheduled for this area.'}
                      </p>

                      {/* Big, Touch-Friendly Action Buttons */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleNavigateToZone(zone);
                          }}
                          className="flex-1 bg-sky-600 hover:bg-sky-700 active:scale-98 text-white text-xs font-bold py-2.5 px-3 rounded-xl transition-all inline-flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          <Navigation className="w-4 h-4" />
                          Directions
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectedHotspot(zone);
                          }}
                          className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold py-2.5 px-3 rounded-xl transition-colors border border-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-4 h-4 text-slate-600" />
                          View Area Reports
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleFocusZone(zone);
                          }}
                          className="bg-[#168A45] hover:bg-[#127339] text-white text-xs font-bold py-2.5 px-3 rounded-xl transition-colors shadow-2xs cursor-pointer"
                          title="Show on map"
                        >
                          Map
                        </button>
                      </div>

                    </div>
                  );
                })
              )}
            </div>

          </div>
        </div>

        {/* Right Column: Proximity Map (6 Columns) */}
        <div id="worker-hotspots-map" className="lg:col-span-6 bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs flex flex-col space-y-3">
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-base text-slate-900 tracking-tight">Area Map</h3>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-slate-500 font-semibold">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Urgent</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Moderate</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Clean</span>
            </div>
          </div>

          <div className="flex-1 min-h-[500px] relative rounded-xl overflow-hidden border border-slate-200">
            <MapComponent
              hotspots={filteredList}
              workerLocation={workerGps}
              showHotspots={true}
              center={mapCenter}
              zoom={mapZoom}
              height="500px"
              actionRole="driver"
              onHotspotClick={(h) => {
                setSelectedHotspot(h);
                handleFocusZone(h);
              }}
            />
          </div>

        </div>

      </div>

      {/* 4. MODAL: ZONE REPORTS INSPECTION */}
      <Modal
        isOpen={!!inspectedHotspot}
        onClose={() => setInspectedHotspot(null)}
        title={`Reports in ${inspectedHotspot?.zoneName || 'Area'}`}
        maxWidth="max-w-xl"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
            <div>
              <p className="font-bold text-slate-900 text-sm">{inspectedHotspot?.zoneName}</p>
              <p className="text-slate-500 mt-0.5">
                {inspectedHotspot?.distanceKm != null ? `${inspectedHotspot.distanceKm} km away • ` : ''}
                {inspectedHotspot?.pendingCount || inspectedHotspot?.unresolved_last_7d || 0} Pending Reports
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleNavigateToZone(inspectedHotspot)}
              className="px-3.5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              Navigate
            </button>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {(!inspectedHotspot?.complaints || inspectedHotspot.complaints.length === 0) ? (
              <div className="text-center py-8 text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <CheckCircle2 className="w-6 h-6 mx-auto mb-1 text-emerald-600" />
                <p className="font-bold text-slate-700">No Pending Complaints Here</p>
                <p className="text-slate-400 text-xs">Area has no unresolved citizen complaints.</p>
              </div>
            ) : (
              inspectedHotspot.complaints.map((c) => (
                <div
                  key={c.id || c.dbId}
                  className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{c.id}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold text-[10px]">
                        {c.category}
                      </span>
                    </div>
                    <p className="text-slate-500 truncate flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>{c.address}</span>
                    </p>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
              ))
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setInspectedHotspot(null)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default WorkerHotspots;
