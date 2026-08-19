import React, { useState, useEffect, useCallback, useRef } from 'react';
import { complaintService } from '../../services/complaintService';
import { driverService } from '../../services/driverService';
import { analyticsService } from '../../services/analyticsService';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import MapComponent from '../../components/MapComponent';
import StatusBadge from '../../components/StatusBadge';
import ComplaintDetailsModal from '../../components/ComplaintDetailsModal';
import Modal from '../../components/Modal';
import Loading from '../../components/Loading';
import {
  Layers,
  RefreshCw,
  Route,
  Sparkles,
  Search,
  MapPin,
  Crosshair,
  UserCheck,
  Eye,
  CheckCircle2,
  Clock,
  RotateCw,
  Radio,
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
  const [assignModalComplaint, setAssignModalComplaint] = useState(null);
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [assigning, setAssigning] = useState(false);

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

  // Quick In-Map Sanitation Worker Assignment
  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignModalComplaint || !selectedDriverId) {
      showToast('Please select a sanitation worker', 'error');
      return;
    }

    setAssigning(true);
    try {
      await complaintService.assignWorker(assignModalComplaint.id, selectedDriverId);
      const assignedDrv = drivers.find(d => d.id === selectedDriverId);
      showToast(`Incident ${assignModalComplaint.id} assigned to sanitation worker ${assignedDrv?.name || 'Worker'}!`, 'success');
      setAssignModalComplaint(null);
      setSelectedDriverId('');
      await loadMapData(true);
    } catch (err) {
      showToast(err.message || 'Assignment failed', 'error');
    } finally {
      setAssigning(false);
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
    <div className="space-y-6 pb-12">
      
      {/* 1. TOP COMMAND BAR */}
      <div className="bg-white rounded-[12px] p-6 border border-slate-100 shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl font-bold text-slate-800 tracking-tight">Complaints Map</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-[#168A45] border border-emerald-200 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
              Live
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Live map view of reported complaints and field collection progress.
          </p>
        </div>

        {/* Action Buttons & Sync Status */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleOptimizeRoute}
            disabled={optimizing}
            className="px-4 py-2 bg-[#09252A] hover:bg-[#123940] text-white rounded-[8px] text-xs font-semibold inline-flex items-center gap-2 shadow-xs transition-all disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            {optimizing ? 'Optimizing...' : 'Optimize Route (AI)'}
          </button>

          <button
            onClick={handleResetView}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Reset Map to City Center"
          >
            <Crosshair className="w-3.5 h-3.5 text-slate-500" />
            Reset View
          </button>

          <button
            onClick={() => loadMapData(false)}
            className="p-2 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            title={`Last sync: ${lastSyncTime.toLocaleTimeString()}`}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing || loading ? 'animate-spin text-[#168A45]' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. LIVE METRIC CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-[10px] border border-slate-100 shadow-soft flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-medium">Total Complaints</span>
            <h4 className="text-xl font-bold text-slate-800">{filteredComplaints.length}</h4>
          </div>
          <span className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-sm">
            📍
          </span>
        </div>

        <div className="bg-white p-4 rounded-[10px] border border-slate-100 shadow-soft flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-medium">Pending Dispatch</span>
            <h4 className="text-xl font-bold text-amber-600">{pendingCount}</h4>
          </div>
          <span className="w-9 h-9 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-sm">
            <Clock className="w-4 h-4 text-amber-600" />
          </span>
        </div>

        <div className="bg-white p-4 rounded-[10px] border border-slate-100 shadow-soft flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-medium">In Progress Pickups</span>
            <h4 className="text-xl font-bold text-sky-600">{inProgressCount}</h4>
          </div>
          <span className="w-9 h-9 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center font-bold text-sm">
            <RotateCw className="w-4 h-4 text-sky-600" />
          </span>
        </div>

        <div className="bg-white p-4 rounded-[10px] border border-slate-100 shadow-soft flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-medium">Resolved Areas</span>
            <h4 className="text-xl font-bold text-emerald-600">{resolvedCount}</h4>
          </div>
          <span className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </span>
        </div>
      </div>

      {/* 3. DYNAMIC SPLIT SCREEN: MAP CANVAS & INCIDENT DISPATCH STREAM */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left: GIS Map View (8 Columns) */}
        <div className="lg:col-span-8 space-y-4">
          
          {/* Layer Switcher Pill Bar */}
          <div className="bg-white rounded-[10px] p-3.5 border border-slate-100 shadow-soft flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-bold text-slate-700 flex items-center gap-1.5 mr-1">
                <Layers className="w-4 h-4 text-slate-400" />
                GIS Layers:
              </span>

              <label className={`cursor-pointer px-3 py-1 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                showComplaintsLayer ? 'bg-emerald-50 text-[#168A45] border-emerald-300 shadow-xs' : 'bg-slate-50 text-slate-500 border-slate-200'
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
                <label className={`cursor-pointer px-3 py-1 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  showRouteLayer ? 'bg-amber-50 text-amber-800 border-amber-300 shadow-xs' : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}>
                  <input
                    type="checkbox"
                    checked={showRouteLayer}
                    onChange={() => setShowRouteLayer(!showRouteLayer)}
                    className="hidden"
                  />
                  <Route className="w-3.5 h-3.5 text-amber-600" />
                  TSP Collection Route ({optimizedRoute.stops?.length || 0} Stops)
                </label>
              )}
            </div>

            {selectedComplaint && (
              <button
                onClick={() => setSelectedComplaint(null)}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 underline cursor-pointer"
              >
                Clear Pin Focus
              </button>
            )}
          </div>

          {/* Interactive Leaflet Map Container */}
          <div className="bg-white rounded-[12px] p-3 border border-slate-100 shadow-soft">
            {loading ? (
              <Loading text="Rendering live GIS satellite overlay & incident telemetry..." />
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
          
          <div className="bg-white rounded-[12px] p-5 border border-slate-100 shadow-soft space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#168A45]" />
                Incident Quick Filter
              </h3>
              <span className="text-xs font-semibold text-slate-500">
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
                placeholder="Search ID, location, citizen..."
                className="w-full pl-9 pr-3.5 py-2 rounded-[8px] border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#168A45]"
              />
            </div>

            {/* Status Filter Tabs */}
            <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-[8px] text-[11px] font-semibold">
              {['All', 'Pending', 'In Progress', 'Completed'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`py-1.5 rounded-md text-center transition-all cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {st === 'In Progress' ? 'Active' : st}
                </button>
              ))}
            </div>

            {/* Waste Type and Priority Filters */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Waste Type</label>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 text-xs bg-white text-slate-700 focus:outline-none"
                >
                  <option value="All">All Types</option>
                  <option value="Plastic">Plastic</option>
                  <option value="Garbage">Garbage</option>
                  <option value="Waste">Waste</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Priority</label>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 text-xs bg-white text-slate-700 focus:outline-none"
                >
                  <option value="All">All Priorities</option>
                  <option value="High">High Priority</option>
                  <option value="Medium">Medium Priority</option>
                  <option value="Low">Low Priority</option>
                </select>
              </div>
            </div>

            {/* Live Incidents Scrollable List */}
            <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
              {filteredComplaints.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs bg-slate-50 rounded-[8px] border border-dashed border-slate-200">
                  <MapPin className="w-6 h-6 mx-auto mb-1 text-slate-300" />
                  No incidents match the selected filters.
                </div>
              ) : (
                filteredComplaints.map((item) => {
                  const isSelected = selectedComplaint?.id === item.id;

                  return (
                    <div
                      key={item.id}
                      onClick={() => handleFocusComplaint(item)}
                      className={`p-3 rounded-[10px] border transition-all cursor-pointer space-y-2 ${
                        isSelected
                          ? 'bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-400/40 shadow-xs'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs text-slate-900">{item.id}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                            {item.wasteType}
                          </span>
                        </div>
                        <StatusBadge status={item.status} />
                      </div>

                      <p className="text-[11px] text-slate-600 truncate flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{item.location}</span>
                      </p>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1 text-[11px]">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleFocusComplaint(item);
                            }}
                            className="text-sky-700 bg-sky-50 hover:bg-sky-100 px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Crosshair className="w-3 h-3" /> Focus
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInspectModalComplaint(item);
                            }}
                            className="text-slate-700 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" /> Inspect
                          </button>
                        </div>

                        {(!item.assignedDriverName || item.status === 'Pending') && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAssignModalComplaint(item);
                            }}
                            className="text-white bg-[#168A45] hover:bg-[#127339] px-2.5 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 shadow-2xs cursor-pointer"
                          >
                            <UserCheck className="w-3 h-3" /> Assign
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

      {/* 4. MODAL: FULL COMPLAINT INSPECTION */}
      {inspectModalComplaint && (
        <ComplaintDetailsModal
          complaint={inspectModalComplaint}
          onClose={() => setInspectModalComplaint(null)}
          role="admin"
          onAssignClick={(c) => {
            setInspectModalComplaint(null);
            setAssignModalComplaint(c);
          }}
        />
      )}

      {/* 5. MODAL: FAST IN-MAP SANITATION WORKER ASSIGNMENT */}
      <Modal
        isOpen={!!assignModalComplaint}
        onClose={() => setAssignModalComplaint(null)}
        title={`Assign Sanitation Worker - ${assignModalComplaint?.id}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          <div className="p-3 bg-slate-50 rounded-[8px] text-xs text-slate-600 space-y-1">
            <p><strong>Incident Location:</strong> {assignModalComplaint?.location}</p>
            <p><strong>Waste Category:</strong> {assignModalComplaint?.wasteType}</p>
            <p><strong>Priority Level:</strong> <span className="font-semibold text-slate-800">{assignModalComplaint?.priority}</span></p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Select Sanitation Worker (Free & On Duty Prioritized) *
              </label>
              <span className="text-[10px] text-emerald-700 font-bold">
                {drivers.filter(d => (d.status === 'Active' || d.status === 'On Duty') && (parseInt(d.activeTasks, 10) || 0) === 0).length} Free
              </span>
            </div>
            <select
              value={selectedDriverId}
              onChange={(e) => setSelectedDriverId(e.target.value)}
              required
              className="w-full px-3 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800 bg-white"
            >
              <option value="">-- Choose Free & Available Sanitation Worker --</option>
              {[...drivers].sort((a, b) => {
                const aOnDuty = a.status === 'Active' || a.status === 'On Duty';
                const bOnDuty = b.status === 'Active' || b.status === 'On Duty';
                const aFree = aOnDuty && (parseInt(a.activeTasks, 10) || 0) === 0;
                const bFree = bOnDuty && (parseInt(b.activeTasks, 10) || 0) === 0;
                if (aFree && !bFree) return -1;
                if (!aFree && bFree) return 1;
                if (aOnDuty && !bOnDuty) return -1;
                if (!aOnDuty && bOnDuty) return 1;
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
              className="px-4 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={assigning || !selectedDriverId}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#168A45] hover:bg-[#127339] rounded-md shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {assigning ? 'Dispatching...' : 'Confirm & Dispatch Worker'}
            </button>
          </div>
        </form>
      </Modal>

    </div>
  );
};

export default ComplaintsMap;
