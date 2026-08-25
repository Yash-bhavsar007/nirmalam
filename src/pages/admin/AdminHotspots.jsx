import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { hotspotService } from '../../services/hotspotService';
import { complaintService } from '../../services/complaintService';
import { driverService } from '../../services/driverService';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import MapComponent from '../../components/MapComponent';
import StatusBadge from '../../components/StatusBadge';
import ComplaintDetailsModal from '../../components/ComplaintDetailsModal';
import Modal from '../../components/Modal';
import Loading from '../../components/Loading';
import {
  Flame,
  MapPin,
  CheckCircle2,
  Search,
  Crosshair,
  UserCheck,
  Eye,
  RefreshCw
} from 'lucide-react';

const AdminHotspots = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [hotspots, setHotspots] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters & Map Navigation
  const [filterRisk, setFilterRisk] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [mapCenter, setMapCenter] = useState([23.0384, 72.5120]);
  const [mapZoom, setMapZoom] = useState(12);
  const [selectedHotspot, setSelectedHotspot] = useState(null);

  // Modals
  const [zoneModalHotspot, setZoneModalHotspot] = useState(null);
  const [inspectModalComplaint, setInspectModalComplaint] = useState(null);

  const loadData = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);

    try {
      const [hotspotRes, compData] = await Promise.all([
        hotspotService.getHotspots(),
        complaintService.getAllComplaints().catch(() => [])
      ]);

      const list = Array.isArray(hotspotRes?.hotspots) ? hotspotRes.hotspots : [];
      setHotspots(list);
      if (list.length > 0) {
        const firstLat = parseFloat(list[0].latitude);
        const firstLng = parseFloat(list[0].longitude);
        if (!isNaN(firstLat) && !isNaN(firstLng)) {
          setMapCenter([firstLat, firstLng]);
        }
      }
      setMeta({
        status: hotspotRes?.status || 'success',
        message: hotspotRes?.message,
        retrievalTimestamp: hotspotRes?.retrievalTimestamp || new Date().toISOString(),
        liveRecordsEvaluated: hotspotRes?.liveRecordsEvaluated ?? (Array.isArray(compData) ? compData.length : 0),
        dataSource: hotspotRes?.dataSource || 'postgresql_live_complaints',
        executionTimeMs: hotspotRes?.executionTimeMs || 0,
        freshnessVerified: hotspotRes?.freshnessVerified ?? true
      });
      setComplaints(Array.isArray(compData) ? compData : []);
    } catch {
      showToast('Could not load hotspot data', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
    const interval = setInterval(() => loadData(true), 20000);
    return () => clearInterval(interval);
  }, [loadData]);

  // Focus map on a hotspot
  const handleFocusHotspot = (h) => {
    const lat = parseFloat(h.latitude);
    const lng = parseFloat(h.longitude);
    if (!isNaN(lat) && !isNaN(lng)) {
      setMapCenter([lat, lng]);
      setMapZoom(14);
      setSelectedHotspot(h);
      const mapElem = document.getElementById('admin-hotspots-map-container');
      if (mapElem) {
        mapElem.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const handleResetMap = () => {
    setMapCenter([23.0384, 72.5120]);
    setMapZoom(12);
    setSelectedHotspot(null);
  };

  // Metrics summary
  const totalZones = hotspots.length;
  const highRiskCount = hotspots.filter(h => (h.riskLevel || '').toLowerCase() === 'high' || (h.riskScore || 0) >= 70).length;
  const mediumRiskCount = hotspots.filter(h => (h.riskLevel || '').toLowerCase() === 'medium' || ((h.riskScore || 0) >= 40 && (h.riskScore || 0) < 70)).length;
  const lowRiskCount = Math.max(0, totalZones - highRiskCount - mediumRiskCount);

  // Filtered hotspots
  const filteredHotspots = hotspots.filter((h) => {
    const level = (h.riskLevel || h.risk_level || 'low').toLowerCase();
    const matchesRisk =
      filterRisk === 'All' ||
      (filterRisk === 'High' && (level === 'high' || (h.riskScore || 0) >= 70)) ||
      (filterRisk === 'Medium' && (level === 'medium' || ((h.riskScore || 0) >= 40 && (h.riskScore || 0) < 70))) ||
      (filterRisk === 'Low' && level === 'low' && (h.riskScore || 0) < 40);

    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (h.zoneName && h.zoneName.toLowerCase().includes(q)) ||
      (h.dominantWasteType && h.dominantWasteType.toLowerCase().includes(q)) ||
      (h.id && h.id.toLowerCase().includes(q));

    return matchesRisk && matchesSearch;
  });

  if (loading) {
    return <Loading text={t('common.loading', 'Loading Waste Hotspots intelligence...')} />;
  }

  return (
    <div className="space-y-6 pb-12 overflow-x-hidden">
      
      {/* 1. TOP HEADER & ACTION BAR */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold shadow-2xs border border-rose-100">
              <Flame className="w-5 h-5 text-rose-500" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight font-heading">
              {t('hotspots.title', 'Waste Hotspots Intelligence')}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Municipal zones with high garbage density. Review active reports and dispatch sanitation field crews.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleResetMap}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            <Crosshair className="w-3.5 h-3.5 text-slate-500" />
            <span>Reset Map</span>
          </button>

          <button
            onClick={() => loadData(false)}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer shadow-2xs"
            title={t('common.refresh', 'Refresh data')}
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
            {t('hotspots.noHotspots', 'No Active Waste Hotspots Detected')}
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto font-medium">
            {meta?.message || 'There are no active waste hotspot zones reported in the city at this moment.'}
          </p>
        </div>
      )}

      {/* 2. STATS ROW */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between min-w-0">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] sm:text-[11px] text-slate-400 font-bold uppercase tracking-wider block truncate">Monitored Zones</span>
            <h4 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 font-heading truncate">{totalZones}</h4>
          </div>
          <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-slate-100 text-slate-700 border border-slate-200/70 flex items-center justify-center font-bold text-sm sm:text-base shadow-2xs shrink-0 ml-2">
            🏙️
          </span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-rose-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between min-w-0">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] sm:text-[11px] font-bold text-rose-700 uppercase tracking-wider block truncate">{t('priority.High', 'High Attention')}</span>
            <h4 className="text-xl sm:text-2xl font-bold text-rose-600 mt-1 font-heading truncate">{highRiskCount}</h4>
          </div>
          <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-rose-50 text-rose-600 border border-rose-200/70 flex items-center justify-center font-bold text-sm sm:text-base shadow-2xs shrink-0 ml-2">
            🔴
          </span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-amber-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between min-w-0">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] sm:text-[11px] font-bold text-amber-700 uppercase tracking-wider block truncate">{t('priority.Medium', 'Moderate Waste')}</span>
            <h4 className="text-xl sm:text-2xl font-bold text-amber-600 mt-1 font-heading truncate">{mediumRiskCount}</h4>
          </div>
          <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/70 flex items-center justify-center font-bold text-sm sm:text-base shadow-2xs shrink-0 ml-2">
            🟡
          </span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-emerald-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between min-w-0">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] sm:text-[11px] font-bold text-emerald-700 uppercase tracking-wider block truncate">{t('priority.Low', 'Clean & Normal')}</span>
            <h4 className="text-xl sm:text-2xl font-bold text-[#168A45] mt-1 font-heading truncate">{lowRiskCount}</h4>
          </div>
          <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-emerald-50 text-[#168A45] border border-emerald-200/70 flex items-center justify-center font-bold text-sm sm:text-base shadow-2xs shrink-0 ml-2">
            🟢
          </span>
        </div>
      </div>

      {/* 3. INTERACTIVE CITY HOTSPOT MAP & LIVE HOTSPOTS LIST */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left: GIS Map with Hotspots (7 Columns) */}
        <div id="admin-hotspots-map-container" className="lg:col-span-7 space-y-3">
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <MapPin className="w-4 h-4 text-emerald-600" />
              <span>{t('hotspots.mapView', 'City Hotspots Map Overview')}</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 font-semibold">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Urgent</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Moderate</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Clean</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-3 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] overflow-hidden">
            <MapComponent
              hotspots={filteredHotspots}
              complaints={complaints}
              showHotspots={true}
              center={mapCenter}
              zoom={mapZoom}
              height="530px"
              actionRole="admin"
              onHotspotClick={(h) => {
                setSelectedHotspot(h);
                handleFocusHotspot(h);
              }}
            />
          </div>
        </div>

        {/* Right: Search, Filter Tabs & Hotspot Cards (5 Columns) */}
        <div className="lg:col-span-5 space-y-4">
          
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-4">
            
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('common.search', 'Search area, landmark or waste type...')}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 shadow-2xs font-medium"
              />
            </div>

            {/* Filter Tabs */}
            <div className="grid grid-cols-4 gap-1 bg-slate-100/80 p-1 rounded-xl text-xs font-bold">
              {[
                { id: 'All', label: `${t('common.all', 'All')} Zones` },
                { id: 'High', label: '🔴 Urgent' },
                { id: 'Medium', label: '🟡 Moderate' },
                { id: 'Low', label: '🟢 Clean' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterRisk(tab.id)}
                  className={`py-1.5 rounded-lg text-center transition-all cursor-pointer text-xs ${
                    filterRisk === tab.id
                      ? 'bg-white text-slate-900 shadow-2xs font-bold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Zones List */}
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {filteredHotspots.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200 font-medium">
                  <Flame className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="font-bold text-slate-700">{t('common.noData', 'No Hotspot Zones Found')}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Try selecting another filter or searching.</p>
                </div>
              ) : (
                filteredHotspots.map((zone) => {
                  const isSelected = selectedHotspot?.id === zone.id;
                  const level = (zone.riskLevel || zone.risk_level || 'low').toLowerCase();
                  const pending = zone.pendingCount !== undefined ? zone.pendingCount : (zone.unresolved_last_7d || 0);

                  return (
                    <div
                      key={zone.id}
                      onClick={() => handleFocusHotspot(zone)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-3 ${
                        isSelected
                          ? 'bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-400/40 shadow-2xs'
                          : 'bg-white border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/60 shadow-2xs'
                      }`}
                    >
                      {/* Card Title & Urgency Badge */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-base shrink-0">
                            {level === 'high' ? '🔴' : level === 'medium' ? '🟡' : '🟢'}
                          </span>
                          <h3 className="font-bold text-sm text-slate-900 truncate font-heading">
                            {zone.zoneName}
                          </h3>
                        </div>
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase shrink-0 ${
                          level === 'high' ? 'bg-rose-100 text-rose-800 border border-rose-200' :
                          level === 'medium' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                          'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}>
                          {level === 'high' ? 'High Attention' : level === 'medium' ? 'Moderate' : 'Clean Area'}
                        </span>
                      </div>

                      {/* Clean Pending Reports Row */}
                      <div className="flex items-center justify-between bg-slate-50/80 px-3 py-2 rounded-xl border border-slate-200/80 text-xs">
                        <span className="text-slate-600 font-semibold">{t('status.Pending', 'Pending Reports')}:</span>
                        <strong className={pending > 0 ? 'text-rose-600 font-bold' : 'text-slate-700 font-bold'}>
                          {pending} {pending === 1 ? 'Report' : 'Reports'}
                        </strong>
                      </div>

                      {/* Advice */}
                      <p className="text-xs text-slate-600 bg-slate-50/70 p-2.5 rounded-xl border border-slate-100 font-medium">
                        💡 <strong>{t('tables.status', 'Status')}:</strong> {zone.simpleAdvice || 'Zone under regular municipal monitoring.'}
                      </p>

                      {/* Actions */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setZoneModalHotspot(zone);
                            }}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-600" />
                            <span>{t('common.view', 'View Reports')} ({zone.complaints?.length || pending})</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleFocusHotspot(zone);
                            }}
                            className="px-2.5 py-1.5 text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                          >
                            <Crosshair className="w-3.5 h-3.5" /> <span>Focus</span>
                          </button>
                        </div>

                        {pending > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const unassigned = zone.complaints?.find(c => c.status === 'Pending') || zone.complaints?.[0];
                              if (unassigned) {
                                navigate(`/admin/assign-worker?complaintId=${encodeURIComponent(unassigned.id || unassigned.complaintNumber || unassigned.dbId)}`);
                              } else {
                                setZoneModalHotspot(zone);
                              }
                            }}
                            className="px-3 py-1.5 bg-[#168A45] hover:bg-[#127339] text-white rounded-xl text-xs font-bold inline-flex items-center gap-1 shadow-xs cursor-pointer transition-all hover:shadow-glow-primary"
                          >
                            <UserCheck className="w-3.5 h-3.5" /> <span>{t('admin.assignWorkerBtn', 'Dispatch')}</span>
                          </button>
                        )}
                      </div>

                    </div>
                  );
                })
              )}
            </div>

          </div>

        </div>

      </div>

      {/* 4. MODAL: ZONE REPORTS & COMPLAINTS INSPECTION */}
      <Modal
        isOpen={!!zoneModalHotspot}
        onClose={() => setZoneModalHotspot(null)}
        title={`Reports in ${zoneModalHotspot?.zoneName || 'Hotspot Zone'}`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4 text-xs">
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center justify-between">
            <div>
              <p className="font-bold text-slate-900 text-sm font-heading">{zoneModalHotspot?.zoneName}</p>
              <p className="text-slate-500 mt-0.5 font-medium">
                {zoneModalHotspot?.estimatedWasteTons || zoneModalHotspot?.predictedSurgeTons || 1.5} Tons estimated • {t(`wasteTypes.${zoneModalHotspot?.dominantWasteType}`, zoneModalHotspot?.dominantWasteType || 'Mixed')} Waste
              </p>
            </div>
            <span className={`text-xs font-bold px-3 py-1 rounded-full uppercase ${
              (zoneModalHotspot?.riskLevel || '').toLowerCase() === 'high' ? 'bg-rose-100 text-rose-800 border border-rose-200' :
              (zoneModalHotspot?.riskLevel || '').toLowerCase() === 'medium' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
              'bg-emerald-100 text-emerald-800 border border-emerald-200'
            }`}>
              {zoneModalHotspot?.riskLevel || 'Active'}
            </span>
          </div>

          <div className="space-y-2.5 max-h-72 overflow-y-auto">
            {(!zoneModalHotspot?.complaints || zoneModalHotspot.complaints.length === 0) ? (
              <div className="text-center py-8 text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200 font-medium">
                <CheckCircle2 className="w-6 h-6 mx-auto mb-1 text-emerald-600" />
                <p className="font-bold text-slate-700">No Pending Complaints in this Zone</p>
                <p className="text-slate-400 text-xs">All citizen reports in this area have been resolved.</p>
              </div>
            ) : (
              zoneModalHotspot.complaints.map((c) => (
                <div
                  key={c.id || c.dbId}
                  className="p-3.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors shadow-2xs"
                >
                  <div className="space-y-1 min-w-0 font-medium">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900 text-xs">{c.id}</span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[10px]">
                        {t(`wasteTypes.${c.category}`, c.category)}
                      </span>
                    </div>
                    <p className="text-slate-500 truncate flex items-center gap-1 text-[11px]">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>{c.address}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={c.status} />
                    <button
                      type="button"
                      onClick={() => setInspectModalComplaint(c)}
                      className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer transition-colors shadow-2xs inline-flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" /> <span>{t('common.view', 'Inspect')}</span>
                    </button>
                    {c.status === 'Pending' && (
                      <Link
                        to={`/admin/assign-worker?complaintId=${encodeURIComponent(c.id || c.dbId)}`}
                        onClick={() => setZoneModalHotspot(null)}
                        className="px-3 py-1.5 bg-[#168A45] hover:bg-[#127339] text-white text-xs font-bold rounded-xl cursor-pointer transition-colors shadow-2xs inline-flex items-center gap-1"
                      >
                        <UserCheck className="w-3 h-3" /> <span>{t('admin.assignWorkerBtn', 'Assign')}</span>
                      </Link>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex justify-end pt-3.5 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setZoneModalHotspot(null)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
            >
              {t('common.close', 'Close')}
            </button>
          </div>
        </div>
      </Modal>

      {/* 5. MODAL: FULL COMPLAINT INSPECTION */}
      {inspectModalComplaint && (
        <ComplaintDetailsModal
          complaint={inspectModalComplaint}
          onClose={() => setInspectModalComplaint(null)}
          role="admin"
        />
      )}

    </div>
  );
};

export default AdminHotspots;
