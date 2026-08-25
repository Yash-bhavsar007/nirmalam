import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { complaintService } from '../../services/complaintService';
import { driverService } from '../../services/driverService';
import { analyticsService } from '../../services/analyticsService';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import MapComponent from '../../components/MapComponent';
import StatusBadge from '../../components/StatusBadge';
import ComplaintDetailsModal from '../../components/ComplaintDetailsModal';
import Loading from '../../components/Loading';
import {
  Layers,
  RefreshCw,
  Route,
  Search,
  MapPin,
  Crosshair,
  UserCheck,
  Eye,
  CheckCircle2,
  Clock,
  RotateCw,
  SlidersHorizontal
} from 'lucide-react';

const DEFAULT_CENTER = [23.0500, 72.5350];
const DEFAULT_ZOOM = 12;

const ComplaintsMap = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();

  // Data states
  const [complaints, setComplaints] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [optimizedRoute, setOptimizedRoute] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(new Date());

  // Interactive Map Navigation States
  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);
  const [mapZoom, setMapZoom] = useState(DEFAULT_ZOOM);
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  // Layer switches
  const [showComplaintsLayer, setShowComplaintsLayer] = useState(true);
  const [showRouteLayer, setShowRouteLayer] = useState(false);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');

  // Modals
  const [inspectModalComplaint, setInspectModalComplaint] = useState(null);

  const isMountedRef = useRef(true);

  // Fetch live map intelligence data
  const loadMapData = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);

    try {
      const [compData, drvData] = await Promise.all([
        complaintService.getAllComplaints(),
        driverService.getAllDrivers()
      ]);

      if (isMountedRef.current) {
        setComplaints(Array.isArray(compData) ? compData : []);
        setDrivers(Array.isArray(drvData) ? drvData : []);
        setLastSyncTime(new Date());
      }
    } catch {
      if (!isSilent) {
        showToast('Error loading live map data', 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [showToast]);

  // Initial load & 15s auto-polling
  useEffect(() => {
    isMountedRef.current = true;
    loadMapData();

    const interval = setInterval(() => {
      loadMapData(true);
    }, 15000);

    return () => {
      isMountedRef.current = false;
      clearInterval(interval);
    };
  }, [loadMapData]);

  // Fly to complaint coordinates
  const handleFocusComplaint = (complaint) => {
    const lat = parseFloat(complaint.latitude);
    const lng = parseFloat(complaint.longitude);
    if (!isNaN(lat) && !isNaN(lng)) {
      setMapCenter([lat, lng]);
      setMapZoom(15);
      setSelectedComplaint(complaint);
    }
  };

  // Reset map view to city center
  const handleResetView = () => {
    setMapCenter(DEFAULT_CENTER);
    setMapZoom(DEFAULT_ZOOM);
    setSelectedComplaint(null);
  };

  // AI Route Optimization
  const handleOptimizeRoute = async () => {
    setOptimizing(true);
    try {
      const activeComplaintIds = complaints
        .filter(c => c.status === 'Pending' || c.status === 'In Progress')
        .map(c => c.id);

      if (activeComplaintIds.length === 0) {
        showToast('No pending or in-progress complaints to optimize', 'info');
        setOptimizing(false);
        return;
      }

      const routeData = await analyticsService.optimizeRoute(activeComplaintIds);
      setOptimizedRoute(routeData);
      setShowRouteLayer(true);
      showToast(`Optimized route computed! Saved ${routeData.distanceSavedKm} km & ${routeData.co2ReductionKg} kg CO2`, 'success');
    } catch {
      showToast('Failed to calculate optimal route', 'error');
    } finally {
      setOptimizing(false);
    }
  };

  // Filter complaints
  const filteredComplaints = complaints.filter((c) => {
    const matchesSearch =
      !searchTerm ||
      c.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.location && c.location.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (c.wasteType && c.wasteType.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (c.citizenName && c.citizenName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (c.assignedDriverName && c.assignedDriverName.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === 'All' || c.status.toLowerCase() === statusFilter.toLowerCase();
    const matchesType = typeFilter === 'All' || c.wasteType?.toLowerCase() === typeFilter.toLowerCase();
    const matchesPriority = priorityFilter === 'All' || c.priority?.toLowerCase() === priorityFilter.toLowerCase();

    return matchesSearch && matchesStatus && matchesType && matchesPriority;
  });

  const pendingCount = complaints.filter(c => c.status === 'Pending').length;
  const inProgressCount = complaints.filter(c => c.status === 'In Progress' || c.status === 'Assigned').length;
  const resolvedCount = complaints.filter(c => c.status === 'Completed' || c.status === 'Resolved').length;

  return (
    <div className="space-y-6 pb-12 overflow-x-hidden">
      
      {/* 1. TOP HEADER & TELEMETRY CONTROLS */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight font-heading">
              {t('nav.map', 'Complaints Geospatial GIS Map')}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Real-time geospatial visualization of reported grievances, active worker routes, and cleanup status.
          </p>
        </div>

        {/* Action Buttons & Sync Status */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleOptimizeRoute}
            disabled={optimizing}
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-2 shadow-xs transition-all disabled:opacity-50 cursor-pointer"
          >
            <Route className="w-3.5 h-3.5 text-emerald-400" />
            <span>{optimizing ? t('common.loading', 'Optimizing Route...') : t('driver.optimizedRoute', 'Optimize Collection Route')}</span>
          </button>

          <button
            onClick={handleResetView}
            className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            title="Reset Map to City Center"
          >
            <Crosshair className="w-3.5 h-3.5 text-slate-500" />
            <span>Reset View</span>
          </button>

          <button
            onClick={() => loadMapData(false)}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer shadow-2xs"
            title={`Last sync: ${lastSyncTime.toLocaleTimeString()}`}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing || loading ? 'animate-spin text-[#168A45]' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. LIVE METRIC CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between min-w-0">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] sm:text-[11px] text-slate-400 font-bold uppercase tracking-wider block truncate">{t('admin.totalComplaints', 'Total Complaints')}</span>
            <h4 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 font-heading truncate">{filteredComplaints.length}</h4>
          </div>
          <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 flex items-center justify-center font-bold text-sm shadow-2xs shrink-0 ml-2">
            📍
          </span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between min-w-0">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] sm:text-[11px] text-slate-400 font-bold uppercase tracking-wider block truncate">{t('admin.pendingReview', 'Pending Dispatch')}</span>
            <h4 className="text-xl sm:text-2xl font-bold text-amber-600 mt-1 font-heading truncate">{pendingCount}</h4>
          </div>
          <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-amber-50 text-amber-700 border border-amber-200/70 flex items-center justify-center font-bold text-sm shadow-2xs shrink-0 ml-2">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600" />
          </span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between min-w-0">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] sm:text-[11px] text-slate-400 font-bold uppercase tracking-wider block truncate">{t('admin.activePickups', 'In Progress Pickups')}</span>
            <h4 className="text-xl sm:text-2xl font-bold text-sky-600 mt-1 font-heading truncate">{inProgressCount}</h4>
          </div>
          <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-sky-50 text-sky-700 border border-sky-200/70 flex items-center justify-center font-bold text-sm shadow-2xs shrink-0 ml-2">
            <RotateCw className="w-4 h-4 sm:w-5 sm:h-5 text-sky-600" />
          </span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between min-w-0">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] sm:text-[11px] text-slate-400 font-bold uppercase tracking-wider block truncate">{t('admin.resolvedCleanups', 'Resolved Cleanups')}</span>
            <h4 className="text-xl sm:text-2xl font-bold text-emerald-600 mt-1 font-heading truncate">{resolvedCount}</h4>
          </div>
          <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 flex items-center justify-center font-bold text-sm shadow-2xs shrink-0 ml-2">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600" />
          </span>
        </div>
      </div>

      {/* 3. DYNAMIC SPLIT SCREEN: MAP CANVAS & INCIDENT DISPATCH STREAM */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left: GIS Map View (8 Columns) */}
        <div className="lg:col-span-8 space-y-4">
          
          {/* Layer Switcher Pill Bar */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-bold text-slate-800 flex items-center gap-1.5 mr-1">
                <Layers className="w-4 h-4 text-slate-400" />
                GIS Overlays:
              </span>

              <label className={`cursor-pointer px-3.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs ${
                showComplaintsLayer ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-slate-50 text-slate-500 border-slate-200'
              }`}>
                <input
                  type="checkbox"
                  checked={showComplaintsLayer}
                  onChange={() => setShowComplaintsLayer(!showComplaintsLayer)}
                  className="hidden"
                />
                <span className="w-2 h-2 rounded-full bg-[#168A45]"></span>
                Complaints Pins ({filteredComplaints.length})
              </label>

              {optimizedRoute && (
                <label className={`cursor-pointer px-3.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs ${
                  showRouteLayer ? 'bg-amber-50 text-amber-800 border-amber-300' : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}>
                  <input
                    type="checkbox"
                    checked={showRouteLayer}
                    onChange={() => setShowRouteLayer(!showRouteLayer)}
                    className="hidden"
                  />
                  <Route className="w-3.5 h-3.5 text-amber-600" />
                  Collection Route ({optimizedRoute.stops?.length || 0} Stops)
                </label>
              )}
            </div>

            {selectedComplaint && (
              <button
                onClick={() => setSelectedComplaint(null)}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-900 underline cursor-pointer"
              >
                Clear Pin Focus
              </button>
            )}
          </div>

          {/* Interactive Leaflet Map Container */}
          <div className="bg-white rounded-3xl p-3 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] overflow-hidden">
            {loading ? (
              <Loading text={t('common.loading', 'Rendering live GIS satellite overlay & incident telemetry...')} />
            ) : (
              <MapComponent
                complaints={showComplaintsLayer ? filteredComplaints : []}
                showRoute={showRouteLayer}
                routeCoordinates={optimizedRoute?.routeCoordinates || []}
                center={mapCenter}
                zoom={mapZoom}
                height="580px"
                actionRole="admin"
                autoFitBounds={filteredComplaints.length > 1 && !selectedComplaint}
                onMarkerClick={(c) => {
                  setSelectedComplaint(c);
                  handleFocusComplaint(c);
                }}
              />
            )}
          </div>
        </div>

        {/* Right: Live Dynamic Incidents Stream & Filter Panel (4 Columns) */}
        <div className="lg:col-span-4 space-y-4">
          
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900 font-heading flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#168A45]" />
                <span>Incident Quick Filter</span>
              </h3>
              <span className="text-xs font-bold text-slate-500">
                {filteredComplaints.length} found
              </span>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('common.search', 'Search ID, location, citizen...')}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 shadow-2xs font-medium"
              />
            </div>

            {/* Status Filter Tabs */}
            <div className="grid grid-cols-4 gap-1 bg-slate-100/80 p-1 rounded-xl text-[11px] font-bold">
              {['All', 'Pending', 'In Progress', 'Completed'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`py-1.5 rounded-lg text-center transition-all cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {st === 'In Progress' ? 'Active' : st === 'All' ? t('common.all', 'All') : t(`status.${st}`, st)}
                </button>
              ))}
            </div>

            {/* Waste Type and Priority Filters */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('tables.category', 'Waste Type')}</label>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 font-semibold shadow-2xs"
                >
                  <option value="All">{t('common.all', 'All Types')}</option>
                  <option value="Plastic">{t('wasteTypes.Plastic', 'Plastic')}</option>
                  <option value="Garbage">{t('wasteTypes.Garbage', 'Garbage')}</option>
                  <option value="Waste">{t('wasteTypes.Organic', 'Waste')}</option>
                  <option value="Other">{t('wasteTypes.Other', 'Other')}</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('tables.priority', 'Priority')}</label>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 font-semibold shadow-2xs"
                >
                  <option value="All">{t('common.all', 'All Priorities')}</option>
                  <option value="High">{t('priority.High', 'High Priority')}</option>
                  <option value="Medium">{t('priority.Medium', 'Medium Priority')}</option>
                  <option value="Low">{t('priority.Low', 'Low Priority')}</option>
                </select>
              </div>
            </div>

            {/* Live Incidents Scrollable List */}
            <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
              {filteredComplaints.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200 font-medium">
                  <MapPin className="w-6 h-6 mx-auto mb-1 text-slate-300" />
                  {t('common.noData', 'No incidents match the selected filters.')}
                </div>
              ) : (
                filteredComplaints.map((item) => {
                  const isSelected = selectedComplaint?.id === item.id;

                  return (
                    <div
                      key={item.id}
                      onClick={() => handleFocusComplaint(item)}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                        isSelected
                          ? 'bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-400/40 shadow-2xs'
                          : 'bg-white border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-xs text-slate-900">{item.id}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                            {t(`wasteTypes.${item.wasteType}`, item.wasteType)}
                          </span>
                        </div>
                        <StatusBadge status={item.status} />
                      </div>

                      <p className="text-[11px] text-slate-600 truncate flex items-center gap-1 font-medium">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{item.location}</span>
                      </p>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1 text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleFocusComplaint(item);
                            }}
                            className="text-sky-700 bg-sky-50 hover:bg-sky-100 px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                          >
                            <Crosshair className="w-3 h-3" /> Focus
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInspectModalComplaint(item);
                            }}
                            className="text-slate-700 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Eye className="w-3 h-3" /> {t('common.view', 'Details')}
                          </button>
                        </div>

                        {(!item.assignedDriverName || item.status === 'Pending') && (
                          <Link
                            to={`/admin/assign-worker?complaintId=${encodeURIComponent(item.id)}`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-white bg-[#168A45] hover:bg-[#127339] px-3 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 shadow-2xs cursor-pointer transition-all hover:shadow-xs"
                          >
                            <UserCheck className="w-3 h-3" /> <span>{t('admin.assignWorkerBtn', 'Assign')}</span>
                          </Link>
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

      {/* 4. MODAL: FULL COMPLAINT INSPECTION */}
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

export default ComplaintsMap;
