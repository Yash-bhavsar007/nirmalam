import React, { useState, useEffect, useCallback } from 'react';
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
  AlertTriangle,
  CheckCircle2,
  Clock,
  Search,
  Crosshair,
  UserCheck,
  Eye,
  RefreshCw,
  Sparkles,
  Layers,
  Trash2,
  Navigation
} from 'lucide-react';

const AdminHotspots = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [hotspots, setHotspots] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters & Map Navigation
  const [filterRisk, setFilterRisk] = useState('All'); // 'All' | 'High' | 'Medium' | 'Low'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedHotspot, setSelectedHotspot] = useState(null);
  const [mapCenter, setMapCenter] = useState([23.0384, 72.5120]);
  const [mapZoom, setMapZoom] = useState(12);

  // Inspection & Assignment Modals
  const [zoneModalHotspot, setZoneModalHotspot] = useState(null);
  const [assignModalComplaint, setAssignModalComplaint] = useState(null);
  const [inspectComplaint, setInspectComplaint] = useState(null);
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadData = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);

    try {
      const [hotspotRes, compData, drvData] = await Promise.all([
        hotspotService.getHotspots(),
        complaintService.getAllComplaints().catch(() => []),
        driverService.getAllDrivers().catch(() => [])
      ]);

      const list = Array.isArray(hotspotRes?.hotspots) ? hotspotRes.hotspots : [];
      setHotspots(list);
      setMeta({
        status: hotspotRes?.status || 'success',
        message: hotspotRes?.message,
        retrievalTimestamp: hotspotRes?.retrievalTimestamp || new Date().toISOString(),
        liveRecordsEvaluated: hotspotRes?.liveRecordsEvaluated ?? compData?.length ?? 0,
        dataSource: hotspotRes?.dataSource || 'postgresql_live_complaints',
        executionTimeMs: hotspotRes?.executionTimeMs || 0,
        freshnessVerified: hotspotRes?.freshnessVerified ?? true
      });
      setComplaints(Array.isArray(compData) ? compData : []);
      setDrivers(Array.isArray(drvData) ? drvData : []);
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

  // Quick Dispatch submit
  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignModalComplaint || !selectedDriverId) {
      showToast('Please select a sanitation worker', 'error');
      return;
    }

    setAssigning(true);
    try {
      await complaintService.assignWorker(assignModalComplaint.id || assignModalComplaint.dbId, selectedDriverId);
      const assignedDrv = drivers.find(d => d.id === selectedDriverId);
      showToast(`Complaint assigned to ${assignedDrv?.name || 'Sanitation Worker'}!`, 'success');
      setAssignModalComplaint(null);
      setSelectedDriverId('');
      await loadData(true);
    } catch (err) {
      showToast(err.message || 'Assignment failed', 'error');
    } finally {
      setAssigning(false);
    }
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
    return <Loading text="Loading Waste Hotspots intelligence..." />;
  }

  return (
    <div className="space-y-6 pb-12">
      
      {/* 1. TOP HEADER & ACTION BAR */}
      <div className="bg-white rounded-xl p-5 border border-slate-100 shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
              <Flame className="w-4 h-4 text-rose-500" />
            </div>
            <h2 className="text-lg font-bold text-slate-800 tracking-tight">Waste Hotspots</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Municipal zones with high garbage accumulation. Review active complaints and dispatch sanitation workers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleResetMap}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-slate-500" />
            Reset Map View
          </button>

          <button
            onClick={() => loadData(false)}
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            title="Refresh data"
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
            No Active Waste Hotspots Detected
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            {meta?.message || 'There are no active waste hotspot zones reported in the city at this moment.'}
          </p>
        </div>
      )}

      {/* 2. STATS ROW - SIMPLE, CLEAR CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-soft flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-500 font-medium">Monitored Zones</span>
            <h4 className="text-xl font-extrabold text-slate-900 mt-0.5">{totalZones}</h4>
          </div>
          <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-base">
            🏙️
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-rose-100 shadow-soft flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-rose-700">High Attention Needed</span>
            <h4 className="text-xl font-extrabold text-rose-600 mt-0.5">{highRiskCount}</h4>
          </div>
          <span className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold text-base">
            🔴
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-100 shadow-soft flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-amber-700">Moderate Waste</span>
            <h4 className="text-xl font-extrabold text-amber-600 mt-0.5">{mediumRiskCount}</h4>
          </div>
          <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-base">
            🟡
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-100 shadow-soft flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-emerald-700">Clean & Normal</span>
            <h4 className="text-xl font-extrabold text-[#168A45] mt-0.5">{lowRiskCount}</h4>
          </div>
          <span className="w-10 h-10 rounded-xl bg-emerald-50 text-[#168A45] flex items-center justify-center font-bold text-base">
            🟢
          </span>
        </div>
      </div>

      {/* 3. INTERACTIVE CITY HOTSPOT MAP & LIVE HOTSPOTS LIST */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left: GIS Map with Hotspots (7 Columns) */}
        <div id="admin-hotspots-map-container" className="lg:col-span-7 space-y-3">
          <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-soft flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <MapPin className="w-4 h-4 text-emerald-600" />
              <span>City Hotspots Map Overview</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Urgent</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Moderate</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Clean</span>
            </div>
          </div>

          <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-soft">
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
          
          <div className="bg-white rounded-xl p-5 border border-slate-100 shadow-soft space-y-3.5">
            
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search area, landmark or waste type..."
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#168A45]"
              />
            </div>

            {/* Filter Tabs */}
            <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
              {[
                { id: 'All', label: 'All Zones' },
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
                      ? 'bg-white text-slate-900 shadow-xs font-bold'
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
                <div className="text-center py-12 text-slate-400 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <Flame className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="font-bold text-slate-700">No Hotspot Zones Found</p>
                  <p className="text-xs text-slate-400 mt-0.5">Try selecting another filter or searching.</p>
                </div>
              ) : (
                filteredHotspots.map((zone) => {
                  const isSelected = selectedHotspot?.id === zone.id;
                  const level = (zone.riskLevel || zone.risk_level || 'low').toLowerCase();
                  const pending = zone.pendingCount !== undefined ? zone.pendingCount : (zone.unresolved_last_7d || 0);
                  const tons = zone.estimatedWasteTons || zone.predictedSurgeTons || 1.5;

                  return (
                    <div
                      key={zone.id}
                      onClick={() => handleFocusHotspot(zone)}
                      className={`p-4 rounded-xl border transition-all cursor-pointer space-y-3 ${
                        isSelected
                          ? 'bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-400/40 shadow-xs'
                          : 'bg-white border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/60 shadow-2xs'
                      }`}
                    >
                      {/* Card Title & Urgency Badge */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-base shrink-0">
                            {level === 'high' ? '🔴' : level === 'medium' ? '🟡' : '🟢'}
                          </span>
                          <h3 className="font-bold text-sm text-slate-900 truncate">
                            {zone.zoneName}
                          </h3>
                        </div>
                        <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase shrink-0 ${
                          level === 'high' ? 'bg-rose-100 text-rose-800 border border-rose-200' :
                          level === 'medium' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                          'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}>
                          {level === 'high' ? 'High Attention' : level === 'medium' ? 'Moderate' : 'Clean Area'}
                        </span>
                      </div>

                      {/* Clean Pending Reports Row */}
                      <div className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-lg border border-slate-100 text-xs">
                        <span className="text-slate-600 font-medium">Pending Reports:</span>
                        <strong className={pending > 0 ? 'text-rose-600 font-bold' : 'text-slate-700'}>
                          {pending} {pending === 1 ? 'Report' : 'Reports'}
                        </strong>
                      </div>

                      {/* Plain Language Advice */}
                      <p className="text-xs text-slate-600 bg-slate-50/70 p-2.5 rounded-lg border border-slate-100">
                        💡 <strong>Status:</strong> {zone.simpleAdvice || 'Zone under regular monitoring.'}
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
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-600" />
                            View Reports ({zone.complaints?.length || pending})
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleFocusHotspot(zone);
                            }}
                            className="px-2.5 py-1.5 text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Crosshair className="w-3.5 h-3.5" /> Focus Map
                          </button>
                        </div>

                        {pending > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              // Pick first unassigned complaint or open zone
                              const unassigned = zone.complaints?.find(c => c.status === 'Pending') || zone.complaints?.[0] || {
                                id: `${zone.id}-C1`,
                                location: zone.zoneName,
                                wasteType: zone.dominantWasteType || 'General Waste',
                                priority: level === 'high' ? 'High' : 'Medium'
                              };
                              setAssignModalComplaint(unassigned);
                            }}
                            className="px-3 py-1.5 bg-[#168A45] hover:bg-[#127339] text-white rounded-lg text-xs font-bold inline-flex items-center gap-1 shadow-xs cursor-pointer transition-colors"
                          >
                            <UserCheck className="w-3.5 h-3.5" /> Dispatch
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
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between">
            <div>
              <p className="font-bold text-slate-800 text-sm">{zoneModalHotspot?.zoneName}</p>
              <p className="text-slate-500 mt-0.5">
                {zoneModalHotspot?.estimatedWasteTons || zoneModalHotspot?.predictedSurgeTons || 1.5} Tons estimated • {zoneModalHotspot?.dominantWasteType || 'Mixed'} Waste
              </p>
            </div>
            <span className={`text-xs font-extrabold px-3 py-1 rounded-full uppercase ${
              (zoneModalHotspot?.riskLevel || '').toLowerCase() === 'high' ? 'bg-rose-100 text-rose-800' :
              (zoneModalHotspot?.riskLevel || '').toLowerCase() === 'medium' ? 'bg-amber-100 text-amber-800' :
              'bg-emerald-100 text-emerald-800'
            }`}>
              {zoneModalHotspot?.riskLevel || 'Active'}
            </span>
          </div>

          <div className="space-y-2.5 max-h-72 overflow-y-auto">
            {(!zoneModalHotspot?.complaints || zoneModalHotspot.complaints.length === 0) ? (
              <div className="text-center py-8 text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <CheckCircle2 className="w-6 h-6 mx-auto mb-1 text-emerald-600" />
                <p className="font-bold text-slate-700">No Pending Complaints in this Zone</p>
                <p className="text-slate-400 text-xs">All citizen reports in this area have been resolved.</p>
              </div>
            ) : (
              zoneModalHotspot.complaints.map((c) => (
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

                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={c.status} />
                    {c.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => {
                          setZoneModalHotspot(null);
                          setAssignModalComplaint(c);
                        }}
                        className="px-3 py-1 bg-[#168A45] hover:bg-[#127339] text-white text-xs font-bold rounded-lg cursor-pointer transition-colors"
                      >
                        Assign Worker
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setZoneModalHotspot(null)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>

      {/* 5. MODAL: FAST SANITATION WORKER ASSIGNMENT */}
      <Modal
        isOpen={!!assignModalComplaint}
        onClose={() => setAssignModalComplaint(null)}
        title={`Dispatch Worker to ${assignModalComplaint?.id || 'Hotspot Area'}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl space-y-1 border border-slate-200/80">
            <p><strong>Location:</strong> {assignModalComplaint?.address || assignModalComplaint?.location}</p>
            <p><strong>Waste Type:</strong> {assignModalComplaint?.category || assignModalComplaint?.wasteType}</p>
            <p><strong>Priority:</strong> <span className="font-bold text-slate-800">{assignModalComplaint?.priority || 'High'}</span></p>
          </div>

          <div>
            <label className="block font-bold text-slate-800 mb-1.5">
              Select Sanitation Worker *
            </label>
            <select
              value={selectedDriverId}
              onChange={(e) => setSelectedDriverId(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800 bg-white"
            >
              <option value="">-- Choose Free & Available Sanitation Worker --</option>
              {[...drivers].sort((a, b) => {
                const aOnDuty = a.status === 'Active' || a.status === 'On Duty';
                const bOnDuty = b.status === 'Active' || b.status === 'On Duty';
                const aFree = aOnDuty && (parseInt(a.activeTasks, 10) || 0) === 0;
                const bFree = bOnDuty && (parseInt(b.activeTasks, 10) || 0) === 0;
                if (aFree && !bFree) return -1;
                if (!aFree && bFree) return 1;
                return (parseInt(a.activeTasks, 10) || 0) - (parseInt(b.activeTasks, 10) || 0);
              }).map((d) => {
                const isOnDuty = d.status === 'Active' || d.status === 'On Duty';
                const activeCount = parseInt(d.activeTasks, 10) || 0;
                const statusTag = !isOnDuty ? '[OFF DUTY]' : (activeCount === 0 ? '🟢 [FREE & ON DUTY]' : `🟡 [BUSY - ${activeCount} TASKS]`);
                return (
                  <option key={d.id} value={d.id}>
                    {statusTag} {d.name} ({d.zone || 'Central Zone'})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAssignModalComplaint(null)}
              className="px-4 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={assigning || !selectedDriverId}
              className="px-5 py-2 text-white bg-[#168A45] hover:bg-[#127339] rounded-xl font-bold shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {assigning ? 'Dispatching...' : 'Dispatch Worker'}
            </button>
          </div>
        </form>
      </Modal>

    </div>
  );
};

export default AdminHotspots;
