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
  Eye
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
      if (list.length > 0) {
        const firstLat = parseFloat(list[0].latitude);
        const firstLng = parseFloat(list[0].longitude);
        if (!isNaN(firstLat) && !isNaN(firstLng)) {
          setMapCenter([firstLat, firstLng]);
        }
      } else if (gps && !isNaN(gps.latitude) && !isNaN(gps.longitude)) {
        setMapCenter([gps.latitude, gps.longitude]);
      }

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
  const moderateCount = hotspots.filter(h => (h.riskLevel || '').toLowerCase() === 'medium' || ((h.riskScore || 0) >= 40 && (h.riskScore || 0) < 70)).length;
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
    return <Loading text={t('common.loading', 'Finding nearby high waste areas...')} />;
  }

  return (
    <div className="space-y-5 pb-12 overflow-x-hidden">
      
      {/* 1. TOP CLEAN HEADER */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight font-heading">
            {t('hotspots.title', 'High Waste Zones')}
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">Pick an area to view field reports or get turn-by-turn driving directions.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetMap}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Crosshair className="w-3.5 h-3.5 text-slate-500" />
            <span>My GPS Location</span>
          </button>
          <button
            type="button"
            onClick={() => loadHotspots(false)}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer shadow-2xs"
            title={t('common.refresh', 'Refresh zones')}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#168A45]' : ''}`} />
          </button>
        </div>
      </div>

      {/* INSUFFICIENT LIVE DATA ALERT */}
      {hotspots.length === 0 && (
        <div className="bg-emerald-50/90 border border-emerald-200 rounded-3xl p-6 text-center shadow-xs space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto text-xl shadow-2xs">
            ✨
          </div>
          <h3 className="font-extrabold text-slate-900 text-base font-heading">
            {t('hotspots.noHotspots', 'No Active High Waste Zones Near You')}
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto font-medium">
            {meta?.message || 'There are no active waste cleanup zones reported near your location at this time.'}
          </p>
        </div>
      )}

      {/* 2. STATS ROW */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <div className="bg-white rounded-2xl p-3 sm:p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row items-center sm:items-center gap-2 sm:gap-3.5 text-center sm:text-left min-w-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-slate-100 text-slate-700 border border-slate-200/70 flex items-center justify-center shrink-0 shadow-2xs">
            <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate" title="Monitored Areas">Monitored Areas</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 font-heading">{totalHotspots}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-3 sm:p-5 border border-rose-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row items-center sm:items-center gap-2 sm:gap-3.5 text-center sm:text-left min-w-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-rose-50 text-rose-600 border border-rose-200/70 flex items-center justify-center shrink-0 shadow-2xs">
            <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-rose-500" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] sm:text-[11px] font-bold text-rose-700 uppercase tracking-wider truncate" title={t('priority.High', 'Urgent Cleanups')}>{t('priority.High', 'Urgent Cleanups')}</p>
            <p className="text-xl sm:text-2xl font-bold text-rose-600 mt-0.5 font-heading">{urgentCount}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-3 sm:p-5 border border-amber-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row items-center sm:items-center gap-2 sm:gap-3.5 text-center sm:text-left min-w-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-amber-50 text-amber-700 border border-amber-200/70 flex items-center justify-center shrink-0 shadow-2xs">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] sm:text-[11px] font-bold text-amber-700 uppercase tracking-wider truncate" title="Moderate Waste">Moderate Waste</p>
            <p className="text-xl sm:text-2xl font-bold text-amber-600 mt-0.5 font-heading">{moderateCount}</p>
          </div>
        </div>
      </div>

      {/* 3. TWO-COLUMN: NEARBY ZONES LIST & LIVE MAP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left Column: Zone Cards (6 Columns) */}
        <div className="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col justify-between space-y-4">
          <div>
            
            {/* Header & Filter Controls */}
            <div className="space-y-3 pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 tracking-tight font-heading">Nearby Areas</h3>
                  <p className="text-xs text-slate-500 font-medium">Pick an area to inspect or navigate</p>
                </div>
                <span className="text-xs font-bold text-[#168A45] bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 shadow-2xs">
                  {filteredList.length} {t('hotspots.title', 'Zones')}
                </span>
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('common.search', 'Search zone name...')}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 shadow-2xs font-medium"
                />
              </div>

              {/* Filter Pills */}
              <div className="grid grid-cols-4 gap-1.5 bg-slate-100/80 p-1 rounded-xl text-xs font-bold">
                {[
                  { id: 'All', label: t('common.all', 'All') },
                  { id: 'Urgent', label: '🔴 Urgent' },
                  { id: 'Moderate', label: '🟡 Moderate' },
                  { id: 'Clean', label: '🟢 Clean' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterType(tab.id)}
                    className={`py-1.5 rounded-lg text-center transition-all cursor-pointer text-xs ${
                      filterType === tab.id
                        ? 'bg-white text-slate-900 shadow-2xs font-bold'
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
                <div className="text-center py-12 text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200 font-medium">
                  <Flame className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="font-bold text-slate-700">{t('common.noData', 'No Areas Found')}</p>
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
                      className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-3 ${
                        isSelected
                          ? 'bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-400/40 shadow-2xs'
                          : level === 'high'
                          ? 'bg-rose-50/20 border-rose-200/80 hover:border-rose-300 shadow-2xs'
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
                            <h4 className="font-bold text-sm text-slate-900 font-heading">
                              {zone.zoneName}
                            </h4>
                          </div>
                          {zone.distanceKm != null && (
                            <p className="text-xs font-bold text-sky-700 pl-6 mt-0.5 font-mono">
                              📍 {zone.distanceKm} km from your vehicle
                            </p>
                          )}
                        </div>

                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase shrink-0 ${
                          level === 'high' ? 'bg-rose-100 text-rose-800 border border-rose-200' :
                          level === 'medium' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                          'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}>
                          {level === 'high' ? 'Urgent Cleanup' : level === 'medium' ? 'Moderate' : 'Clean Area'}
                        </span>
                      </div>

                      {/* Clean Pending Complaints Row */}
                      <div className="flex items-center justify-between bg-slate-50/80 px-3.5 py-2 rounded-xl border border-slate-200/60 text-xs">
                        <span className="text-slate-600 font-medium">Pending Reports:</span>
                        <strong className={pending > 0 ? 'text-rose-600 font-bold' : 'text-slate-700 font-bold'}>
                          {pending} {pending === 1 ? 'Complaint' : 'Complaints'}
                        </strong>
                      </div>

                      {/* Plain Tip */}
                      <p className="text-xs text-slate-600 bg-slate-50/60 p-2.5 rounded-xl font-medium border border-slate-100">
                        💡 {zone.simpleAdvice || 'Routine collection scheduled for this area.'}
                      </p>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleNavigateToZone(zone);
                          }}
                          className="flex-1 bg-sky-600 hover:bg-sky-700 active:scale-[0.99] text-white text-xs font-bold py-2.5 px-3 rounded-xl transition-all inline-flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          <Navigation className="w-4 h-4" />
                          <span>Directions</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectedHotspot(zone);
                          }}
                          className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold py-2.5 px-3 rounded-xl transition-colors border border-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                        >
                          <Eye className="w-4 h-4 text-slate-600" />
                          <span>View Area Reports</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleFocusZone(zone);
                          }}
                          className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-2.5 px-3.5 rounded-xl transition-colors shadow-2xs cursor-pointer"
                          title="Show on map"
                        >
                          <span>Map</span>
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
        <div id="worker-hotspots-map" className="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col space-y-3">
          
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-base text-slate-900 tracking-tight font-heading">{t('hotspots.mapView', 'Waste Hotspot Area Map')}</h3>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-slate-500 font-bold">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Urgent</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Moderate</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Clean</span>
            </div>
          </div>

          <div className="flex-1 min-h-[500px] relative rounded-2xl overflow-hidden border border-slate-200">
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
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
            <div>
              <p className="font-bold text-slate-900 text-sm font-heading">{inspectedHotspot?.zoneName}</p>
              <p className="text-slate-500 mt-0.5 font-medium">
                {inspectedHotspot?.distanceKm != null ? `${inspectedHotspot.distanceKm} km away • ` : ''}
                {inspectedHotspot?.pendingCount || inspectedHotspot?.unresolved_last_7d || 0} Pending Reports
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleNavigateToZone(inspectedHotspot)}
              className="px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Directions</span>
            </button>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {(!inspectedHotspot?.complaints || inspectedHotspot.complaints.length === 0) ? (
              <div className="text-center py-8 text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200 font-medium">
                <CheckCircle2 className="w-6 h-6 mx-auto mb-1 text-emerald-600" />
                <p className="font-bold text-slate-700">No Pending Complaints Here</p>
                <p className="text-slate-400 text-xs">Area has no unresolved citizen complaints.</p>
              </div>
            ) : (
              inspectedHotspot.complaints.map((c) => (
                <div
                  key={c.id || c.dbId}
                  className="p-3.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors shadow-2xs font-medium"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900 text-xs">{c.id}</span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold text-[10px]">
                        {t(`wasteTypes.${c.category}`, c.category)}
                      </span>
                    </div>
                    <p className="text-slate-500 truncate flex items-center gap-1 text-[11px]">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>{c.address}</span>
                    </p>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
              ))
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3.5 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setInspectedHotspot(null)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
            >
              {t('common.close', 'Close')}
            </button>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default WorkerHotspots;
