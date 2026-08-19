import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { complaintService } from '../../services/complaintService';
import { analyticsService } from '../../services/analyticsService';
import { hotspotService } from '../../services/hotspotService';
import { getCurrentLocation, searchAddress } from '../../utils/geoUtils';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import MapComponent from '../../components/MapComponent';
import ComplaintDetailsModal from '../../components/ComplaintDetailsModal';
import Modal from '../../components/Modal';
import Loading from '../../components/Loading';
import {
  CheckCircle2,
  Clock,
  Camera,
  Navigation,
  CheckSquare,
  MapPin,
  Edit3,
  Search,
  Crosshair,
  Route,
  Sparkles,
  Phone,
  AlertTriangle,
  Check,
  Flame,
  ArrowRight
} from 'lucide-react';

const WorkerDashboard = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();

  // State: Worker Tasks
  const [assignedComplaints, setAssignedComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMapCenter, setSelectedMapCenter] = useState(null);
  const [viewComplaint, setViewComplaint] = useState(null);

  // State: Worker Live GPS Location
  const [workerGps, setWorkerGps] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('locating'); // 'locating' | 'ready' | 'custom' | 'approximate' | 'denied'
  const [gpsErrorMsg, setGpsErrorMsg] = useState('');
  const [gpsRefreshing, setGpsRefreshing] = useState(false);
  const [isClickToSetStart, setIsClickToSetStart] = useState(false);

  // State: Adjust Location Modal
  const [isAdjustLocModalOpen, setIsAdjustLocModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [customLatInput, setCustomLatInput] = useState('');
  const [customLngInput, setCustomLngInput] = useState('');

  // State: Route Calculation
  const [optimizedRoute, setOptimizedRoute] = useState(null);
  const [optimizing, setOptimizing] = useState(false);

  // Status Update Modal
  const [statusUpdateTarget, setStatusUpdateTarget] = useState(null);
  const [newStatus, setNewStatus] = useState('On the Way');
  const [remarks, setRemarks] = useState('');
  const [proofPreview, setProofPreview] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [updating, setUpdating] = useState(false);

  // 1. Acquire Real Device GPS Position or Saved Location
  const fetchWorkerGps = useCallback(async (showToastNotice = false, forceDeviceGps = false) => {
    setGpsRefreshing(true);
    
    // Check if user previously saved a location
    if (!forceDeviceGps) {
      try {
        const saved = localStorage.getItem('worker_start_gps');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.latitude && parsed.longitude) {
            setWorkerGps(parsed);
            setGpsStatus('custom');
            setGpsErrorMsg('');
            setCustomLatInput(String(parsed.latitude));
            setCustomLngInput(String(parsed.longitude));
            if (showToastNotice) {
              showToast(`Using start location: ${parsed.latitude.toFixed(4)}, ${parsed.longitude.toFixed(4)}`, 'info');
            }
            setGpsRefreshing(false);
            return parsed;
          }
        }
      } catch {
        // Continue to device GPS
      }
    }

    try {
      const pos = await getCurrentLocation({
        highAccuracyTimeout: 10000,
        standardTimeout: 12000,
        allowIPFallback: true
      });

      const gpsData = {
        latitude: pos.latitude,
        longitude: pos.longitude,
        accuracy: pos.accuracy,
        source: pos.source || 'gps'
      };

      setWorkerGps(gpsData);
      setCustomLatInput(String(pos.latitude));
      setCustomLngInput(String(pos.longitude));
      setGpsStatus(pos.source?.includes('ip') ? 'approximate' : 'ready');
      setGpsErrorMsg('');
      
      if (showToastNotice) {
        showToast(`Location updated: ${pos.latitude.toFixed(4)}, ${pos.longitude.toFixed(4)}`, 'success');
      }
      return gpsData;
    } catch (err) {
      console.warn('[Worker GPS Error]:', err.message);
      if (err.code === 'PERMISSION_DENIED') {
        setGpsStatus('denied');
        setGpsErrorMsg('Location access blocked. Tap "Change Start" to set location.');
      } else {
        setGpsStatus('error');
        setGpsErrorMsg('Could not find location. Tap "Change Start" to set location.');
      }
      if (showToastNotice) {
        showToast('Location unavailable', 'error');
      }
      return null;
    } finally {
      setGpsRefreshing(false);
    }
  }, [showToast]);

  // Initial GPS fetch on mount
  useEffect(() => {
    fetchWorkerGps(false);
  }, [fetchWorkerGps]);

  const [hotspotSummary, setHotspotSummary] = useState(null);

  // 2. Fetch Worker Assigned Tasks
  const loadWorkerTasks = useCallback(async () => {
    setLoading(true);
    try {
      const [myTasks, hotSum] = await Promise.all([
        complaintService.getComplaintsByWorker(),
        hotspotService.getHotspotSummary().catch(() => null)
      ]);
      const taskList = Array.isArray(myTasks) ? myTasks : [];
      setAssignedComplaints(taskList);
      if (hotSum) setHotspotSummary(hotSum);
    } catch (err) {
      console.error(err);
      showToast('Error loading tasks', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadWorkerTasks();
  }, [user, loadWorkerTasks]);

  // Active / Pending Tasks
  const activePendingComplaints = assignedComplaints.filter(
    c => c.status !== 'Completed' && c.status !== 'Resolved' && c.status !== 'Rejected'
  );

  // 3. Route Calculation Handler
  const handleOptimizeRoute = async (customGps = null) => {
    if (activePendingComplaints.length === 0) {
      showToast('No pending tasks to route', 'info');
      return;
    }

    setOptimizing(true);
    try {
      let currentGps = customGps || workerGps;
      if (!currentGps || isNaN(currentGps.latitude) || isNaN(currentGps.longitude)) {
        currentGps = await fetchWorkerGps(false);
      }

      if (!currentGps || isNaN(currentGps.latitude) || isNaN(currentGps.longitude)) {
        showToast('Please set your start location first.', 'error');
        setOptimizing(false);
        return;
      }

      const activeIds = activePendingComplaints.map(c => c.id || c.dbId);
      const res = await analyticsService.optimizeRoute(activeIds, {
        latitude: currentGps.latitude,
        longitude: currentGps.longitude,
        accuracy: currentGps.accuracy
      });

      setOptimizedRoute(res);
      showToast('Best driving route ready!', 'success');
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Could not calculate route', 'error');
    } finally {
      setOptimizing(false);
    }
  };

  // Auto-optimize once active tasks and GPS become available
  const hasAutoOptimized = useRef(false);
  useEffect(() => {
    if (!hasAutoOptimized.current && workerGps && activePendingComplaints.length > 0 && !loading) {
      hasAutoOptimized.current = true;
      handleOptimizeRoute(workerGps);
    }
  }, [workerGps, activePendingComplaints.length, loading]);

  // Set Custom Start Location Handler
  const applyCustomStartLocation = (lat, lng, label = 'Start Location') => {
    const numLat = parseFloat(lat);
    const numLng = parseFloat(lng);
    if (isNaN(numLat) || isNaN(numLng) || numLat < -90 || numLat > 90 || numLng < -180 || numLng > 180) {
      showToast('Please provide valid coordinates.', 'error');
      return;
    }

    const newLoc = {
      latitude: numLat,
      longitude: numLng,
      accuracy: 5,
      source: 'custom_pin',
      label
    };

    setWorkerGps(newLoc);
    setGpsStatus('custom');
    setGpsErrorMsg('');
    setCustomLatInput(String(numLat));
    setCustomLngInput(String(numLng));
    setIsAdjustLocModalOpen(false);
    setIsClickToSetStart(false);

    try {
      localStorage.setItem('worker_start_gps', JSON.stringify(newLoc));
    } catch {
      // Ignore
    }

    showToast(`Start location set to: ${label}`, 'success');
    handleOptimizeRoute(newLoc);
  };

  // Address Search Handler in Location Modal
  const handleSearchAddress = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const results = await searchAddress(searchQuery);
      setSearchResults(results || []);
      if (!results || results.length === 0) {
        showToast('No locations found.', 'info');
      }
    } catch (err) {
      showToast('Search error: ' + err.message, 'error');
    } finally {
      setSearching(false);
    }
  };

  // Map Click to Set Location Handler
  const handleMapLocationSelect = (coords) => {
    if (isClickToSetStart && coords) {
      applyCustomStartLocation(coords.latitude, coords.longitude, 'Selected Map Point');
    }
  };

  // Statistics
  const assignedToday = assignedComplaints.length;
  const completedToday = assignedComplaints.filter(c => c.status === 'Completed' || c.status === 'Resolved').length;
  const pendingToday = Math.max(0, assignedToday - completedToday);

  // Focus Map on Task
  const handleViewOnMap = (complaint) => {
    if (complaint.latitude && complaint.longitude) {
      setSelectedMapCenter([parseFloat(complaint.latitude), parseFloat(complaint.longitude)]);
      const mapElem = document.getElementById('worker-route-map');
      if (mapElem) {
        mapElem.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  // Direct Turn-by-Turn GPS Navigation in Google Maps
  const handleNavigate = (complaint) => {
    if (complaint.latitude && complaint.longitude) {
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${complaint.latitude},${complaint.longitude}`, '_blank');
    } else {
      window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(complaint.location || complaint.address || 'Gandhinagar')}`, '_blank');
    }
  };

  const handleProofUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setProofFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setProofPreview(reader.result);
        showToast('Photo added', 'info');
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle Quick Status Update with Dynamic Route Update
  const handleUpdateStatusSubmit = async (e) => {
    e.preventDefault();
    if (!statusUpdateTarget) return;

    setUpdating(true);
    try {
      await complaintService.updateStatus(
        statusUpdateTarget.id,
        newStatus,
        remarks || `Status updated by ${user?.name || 'Worker'}`,
        proofFile || proofPreview
      );

      showToast(`Task ${statusUpdateTarget.id} updated!`, 'success');
      setStatusUpdateTarget(null);
      setRemarks('');
      setProofPreview('');
      setProofFile(null);

      // Refresh task list
      await loadWorkerTasks();

      // Dynamic Route Recalculation: Remove completed task from active route
      if (newStatus === 'Waste Collected' || newStatus === 'Resolved' || newStatus === 'Completed') {
        if (optimizedRoute && Array.isArray(optimizedRoute.ordered_stops)) {
          const updatedStops = optimizedRoute.ordered_stops.filter(
            s => String(s.id) !== String(statusUpdateTarget.id) && String(s.dbId) !== String(statusUpdateTarget.id)
          );
          if (updatedStops.length > 0) {
            setOptimizedRoute(prev => ({
              ...prev,
              ordered_stops: updatedStops,
              total_stops: updatedStops.length,
              totalStops: updatedStops.length
            }));
          } else {
            setOptimizedRoute(null);
          }
        }
      }
    } catch (err) {
      showToast(err.message || 'Failed to update status', 'error');
    } finally {
      setUpdating(false);
    }
  };

  // Determine next immediate stop to visit
  const nextStop = optimizedRoute?.ordered_stops && optimizedRoute.ordered_stops.length > 0
    ? optimizedRoute.ordered_stops[0]
    : null;

  return (
    <div className="space-y-5 pb-12">
      
      {/* 1. TOP BAR: STARTING LOCATION & SIMPLE ACTION BUTTON */}
      <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100/70 text-emerald-800 flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-slate-900">Start Location</span>
              {gpsStatus === 'custom' ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-sky-100 text-sky-800">
                  <Check className="w-3 h-3 text-sky-600" />
                  Saved Location
                </span>
              ) : gpsStatus === 'ready' ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-100 text-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                  Live GPS
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-100 text-amber-800">
                  Ready
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {workerGps ? (
                <span>
                  {workerGps.label ? <strong>{workerGps.label} • </strong> : null}
                  {workerGps.latitude.toFixed(4)}, {workerGps.longitude.toFixed(4)}
                </span>
              ) : (
                <span>{gpsErrorMsg || 'Waiting for location...'}</span>
              )}
            </p>
          </div>
        </div>

        {/* Action Buttons - Large, Touch-Friendly */}
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setIsAdjustLocModalOpen(true)}
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="w-4 h-4 text-slate-600" />
            <span>Change Start</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsClickToSetStart(!isClickToSetStart);
              if (!isClickToSetStart) {
                showToast('Tap anywhere on the map to set your start point', 'info');
              }
            }}
            className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              isClickToSetStart
                ? 'bg-amber-600 text-white shadow-xs ring-2 ring-amber-400'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Crosshair className={`w-4 h-4 ${isClickToSetStart ? 'animate-spin' : ''}`} />
            <span>{isClickToSetStart ? 'Tap on Map Now' : 'Tap on Map'}</span>
          </button>

          {/* Clean Main Route Button */}
          <button
            type="button"
            onClick={() => handleOptimizeRoute()}
            disabled={optimizing || activePendingComplaints.length === 0}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#168A45] hover:bg-[#127339] active:scale-98 transition-all inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
          >
            <Route className="w-4 h-4 text-emerald-200" />
            <span>{optimizing ? 'Getting Route...' : 'Show Route'}</span>
          </button>
        </div>
      </div>

      {/* Map Click Active Alert */}
      {isClickToSetStart && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs shadow-xs">
          <div className="flex items-center gap-2 font-medium">
            <Crosshair className="w-4 h-4 text-amber-700 animate-pulse shrink-0" />
            <span>Tap anywhere on the map to set your vehicle's starting point.</span>
          </div>
          <button
            type="button"
            onClick={() => setIsClickToSetStart(false)}
            className="text-xs font-bold text-amber-900 underline hover:text-black cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* 2. STATS ROW - LARGE & CLEAR */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <CheckSquare className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Today's Tasks</p>
            <p className="text-xl font-extrabold text-slate-900 mt-0.5">{assignedToday}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Done</p>
            <p className="text-xl font-extrabold text-emerald-700 mt-0.5">{completedToday}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">To Clean</p>
            <p className="text-xl font-extrabold text-amber-700 mt-0.5">{pendingToday}</p>
          </div>
        </div>
      </div>

      {/* HIGH WASTE ZONES BANNER */}
      {hotspotSummary && (
        <div className="bg-gradient-to-r from-rose-500/10 via-amber-500/5 to-emerald-500/10 rounded-xl p-4 border border-rose-200/60 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
              <Flame className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-extrabold text-slate-900 text-sm">
                  High Waste Cleanup Zones
                </h3>
                <span className="bg-rose-100 text-rose-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase">
                  {hotspotSummary.highRisk || 0} Urgent Spots
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Check nearby waste buildup areas and get driving directions.
              </p>
            </div>
          </div>

          <Link
            to="/worker/hotspots"
            className="px-4 py-2.5 bg-[#168A45] hover:bg-[#127339] text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            <span>View Waste Zones</span>
            <ArrowRight className="w-4 h-4 text-emerald-200" />
          </Link>
        </div>
      )}

      {/* 3. TWO-COLUMN: TODAY'S TASKS & ROUTE MAP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left Column: Tasks */}
        <div className="lg:col-span-6 bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 tracking-tight">Today's Tasks</h2>
                <p className="text-xs text-slate-500">
                  {activePendingComplaints.length} spots waiting for pickup
                </p>
              </div>
              <span className="text-xs font-bold text-[#168A45] bg-[#EAF7EE] px-3 py-1 rounded-full border border-emerald-200">
                {activePendingComplaints.length} Active
              </span>
            </div>

            {/* Task List */}
            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {assignedComplaints.length === 0 ? (
                <div className="text-center py-14 text-slate-400 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <CheckSquare className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="font-bold text-slate-700 text-sm">No Tasks Assigned</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tasks assigned to you will show here.
                  </p>
                </div>
              ) : (
                assignedComplaints.map((item) => {
                  const isCompleted = item.status === 'Completed' || item.status === 'Resolved';
                  
                  const stopItem = optimizedRoute?.ordered_stops?.find(
                    s => String(s.id) === String(item.id) || String(s.dbId) === String(item.id)
                  );

                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-xl border transition-all space-y-3 ${
                        isCompleted
                          ? 'bg-slate-50/80 border-slate-200 opacity-75'
                          : stopItem?.stop_number === 1
                          ? 'bg-emerald-50/40 border-emerald-300 shadow-xs ring-1 ring-emerald-400/40'
                          : 'bg-white border-slate-200/80 hover:border-slate-300 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {stopItem && (
                            <span className="bg-sky-600 text-white text-xs font-bold px-2.5 py-0.5 rounded-full shadow-2xs">
                              Stop #{stopItem.stop_number}
                            </span>
                          )}
                          <span className="font-extrabold text-sm text-slate-900">{item.id}</span>
                        </div>
                        <StatusBadge status={item.status} />
                      </div>

                      {/* Location & Details */}
                      <div className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200/60 space-y-1">
                        <p className="font-bold text-slate-900 text-sm flex items-start gap-1.5">
                          <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{item.location || item.address}</span>
                        </p>
                        <p className="text-slate-600 pl-5">
                          {item.description || `${item.wasteType || item.category || 'Garbage'} Waste`}
                        </p>
                      </div>

                      {/* Action Buttons - Large and Touch Friendly */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleNavigate(item)}
                          className="flex-1 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold py-2.5 px-3 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 border border-sky-200 cursor-pointer"
                        >
                          <Navigation className="w-4 h-4" />
                          Navigate
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setStatusUpdateTarget(item);
                            setNewStatus(item.status === 'Completed' ? 'Completed' : 'On the Way');
                          }}
                          className="flex-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold py-2.5 px-3 rounded-lg transition-colors border border-emerald-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Update
                        </button>

                        <button
                          type="button"
                          onClick={() => handleViewOnMap(item)}
                          className="bg-[#168A45] hover:bg-[#127339] text-white text-xs font-bold py-2.5 px-3 rounded-lg transition-colors shadow-2xs cursor-pointer"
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

        {/* Right Column: Route Map */}
        <div id="worker-route-map" className="lg:col-span-6 bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs flex flex-col space-y-4">
          
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Route className="w-5 h-5 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900 tracking-tight">
                  Driving Route Map
                </h2>
              </div>
              <span className="text-xs text-slate-500 font-medium">
                Shortest path from your start location
              </span>
            </div>
          </div>

          {/* Next Stop Highlight - Large & Clear */}
          {nextStop && (
            <div className="bg-emerald-50/80 border border-emerald-300 rounded-xl p-4 text-xs text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-bold text-emerald-950 text-sm">
                  <span className="bg-emerald-600 text-white text-xs px-2 py-0.5 rounded-full font-extrabold">Next Stop #1</span>
                  <span>{nextStop.id}</span>
                </div>
                <p className="text-xs text-emerald-900 flex items-center gap-1.5 font-medium">
                  <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="truncate">{nextStop.address}</span>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleNavigate(nextStop)}
                  className="w-full sm:w-auto px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-xl shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Navigation className="w-4 h-4" />
                  Start Navigation
                </button>
              </div>
            </div>
          )}

          {/* Interactive Map */}
          <div className="flex-1 min-h-[460px] relative rounded-xl overflow-hidden border border-slate-200">
            {loading ? (
              <Loading text="Loading map..." />
            ) : (
              <MapComponent
                complaints={activePendingComplaints}
                center={selectedMapCenter || (workerGps ? [workerGps.latitude, workerGps.longitude] : null)}
                workerLocation={workerGps}
                routeStops={optimizedRoute?.ordered_stops || []}
                zoom={13}
                height="460px"
                showRoute={Boolean(optimizedRoute?.routeCoordinates?.length > 1)}
                routeCoordinates={optimizedRoute?.routeCoordinates || []}
                actionRole="driver"
                interactivePin={isClickToSetStart}
                onLocationSelect={handleMapLocationSelect}
                autoFitBounds={true}
              />
            )}
          </div>

        </div>

      </div>

      {/* Adjust Start Location Modal */}
      <Modal
        isOpen={isAdjustLocModalOpen}
        onClose={() => setIsAdjustLocModalOpen(false)}
        title="Set Starting Location"
        maxWidth="max-w-lg"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 font-medium">
            Choose where your collection truck starts from:
          </p>

          {/* Quick Presets */}
          <div>
            <label className="block font-bold text-slate-800 mb-2">Quick Presets</label>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: 'Sector 24 Sanitation Depot', lat: 23.245000, lng: 72.645000 },
                { label: 'Sector 14 Central Station', lat: 23.230000, lng: 72.630000 },
                { label: 'Infocity Hub', lat: 23.189000, lng: 72.628000 },
                { label: 'Sector 28 Electronics Zone', lat: 23.250000, lng: 72.650000 }
              ].map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => applyCustomStartLocation(p.lat, p.lng, p.label)}
                  className="p-3 text-left rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 transition-all cursor-pointer"
                >
                  <p className="font-bold text-slate-900 truncate">{p.label}</p>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">{p.lat.toFixed(4)}, {p.lng.toFixed(4)}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Search Area */}
          <div>
            <label className="block font-bold text-slate-800 mb-2">Search Area / Landmark</label>
            <form onSubmit={handleSearchAddress} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. Sector 24, Infocity, Kudasan..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800"
                />
              </div>
              <button
                type="submit"
                disabled={searching || !searchQuery.trim()}
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                {searching ? 'Searching...' : 'Search'}
              </button>
            </form>

            {/* Search Results dropdown */}
            {searchResults.length > 0 && (
              <div className="mt-2 space-y-1.5 max-h-36 overflow-y-auto border border-slate-200 rounded-xl p-2 bg-slate-50">
                {searchResults.map((res, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => applyCustomStartLocation(res.latitude, res.longitude, res.displayName)}
                    className="w-full text-left p-2 rounded-lg hover:bg-white hover:shadow-2xs transition-all flex items-start gap-2 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-800 text-xs truncate">{res.displayName}</p>
                      <p className="text-[11px] text-slate-400 font-mono">{res.latitude.toFixed(5)}, {res.longitude.toFixed(5)}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Manual Coordinate Input */}
          <div className="pt-2 border-t border-slate-100">
            <label className="block font-bold text-slate-800 mb-1.5">Or Enter Coordinates</label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[11px] text-slate-500 block mb-0.5">Latitude</span>
                <input
                  type="number"
                  step="any"
                  value={customLatInput}
                  onChange={(e) => setCustomLatInput(e.target.value)}
                  placeholder="23.2450"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono"
                />
              </div>
              <div>
                <span className="text-[11px] text-slate-500 block mb-0.5">Longitude</span>
                <input
                  type="number"
                  step="any"
                  value={customLngInput}
                  onChange={(e) => setCustomLngInput(e.target.value)}
                  placeholder="72.6450"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setIsAdjustLocModalOpen(false);
                setIsClickToSetStart(true);
                showToast('Tap anywhere on the map to set your start point', 'info');
              }}
              className="text-xs font-bold text-sky-700 hover:text-sky-900 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Crosshair className="w-4 h-4" />
              Tap directly on map
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsAdjustLocModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => applyCustomStartLocation(customLatInput, customLngInput, 'Coordinates')}
                disabled={!customLatInput || !customLngInput}
                className="px-5 py-2 bg-[#168A45] hover:bg-[#127339] text-white rounded-xl font-bold text-xs shadow-xs cursor-pointer disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Update Status Modal */}
      <Modal
        isOpen={!!statusUpdateTarget}
        onClose={() => setStatusUpdateTarget(null)}
        title={`Update Task ${statusUpdateTarget?.id}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleUpdateStatusSubmit} className="space-y-4">
          <div className="p-3.5 bg-slate-50 rounded-xl text-xs text-slate-800 space-y-1.5 border border-slate-200/60">
            <p><strong>Location:</strong> {statusUpdateTarget?.location || statusUpdateTarget?.address}</p>
            <p><strong>Current Status:</strong> <StatusBadge status={statusUpdateTarget?.status} /></p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">Select New Status</label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs font-medium text-slate-800 bg-white"
            >
              <option value="Accepted">Accepted (Task Acknowledged)</option>
              <option value="On the Way">On the Way (Driving to location)</option>
              <option value="Waste Collected">Waste Cleaned (Area Cleared)</option>
              <option value="Resolved">Done (Cleaned & Finished)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">Note (Optional)</label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={2}
              placeholder="e.g. Area cleaned completely."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">Add Photo (Optional)</label>
            <div className="flex items-center gap-3">
              <label className="cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs px-3.5 py-2.5 rounded-xl font-bold inline-flex items-center gap-1.5 transition-colors border border-slate-200">
                <Camera className="w-4 h-4 text-slate-600" />
                <span>Choose Photo</span>
                <input type="file" accept="image/*" onChange={handleProofUpload} className="hidden" />
              </label>
              <span className="text-xs text-slate-500">
                {proofPreview ? 'Photo attached' : 'No photo chosen'}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setStatusUpdateTarget(null)}
              className="px-4 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updating}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#168A45] hover:bg-[#127339] rounded-xl shadow-xs cursor-pointer"
            >
              {updating ? 'Saving...' : 'Save & Done'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Details Modal */}
      <ComplaintDetailsModal
        isOpen={!!viewComplaint}
        onClose={() => setViewComplaint(null)}
        complaint={viewComplaint}
        role="driver"
      />

    </div>
  );
};

export default WorkerDashboard;
