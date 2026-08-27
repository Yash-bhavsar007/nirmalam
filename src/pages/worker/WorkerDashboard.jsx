import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { complaintService } from '../../services/complaintService';
import { analyticsService } from '../../services/analyticsService';
import { hotspotService } from '../../services/hotspotService';
import { getCurrentLocation, searchAddress } from '../../utils/geoUtils';
import StatusBadge from '../../components/StatusBadge';
import MapComponent from '../../components/MapComponent';
import ComplaintDetailsModal from '../../components/ComplaintDetailsModal';
import CameraCaptureModal from '../../components/CameraCaptureModal';
import Modal from '../../components/Modal';
import Loading from '../../components/Loading';
import useLiveLocation from '../../hooks/useLiveLocation';
import { formatDateTime } from '../../utils/dateUtils';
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
  Check,
  Flame,
  ArrowRight,
  Leaf,
  FileText,
  Users,
  Truck,
  Trash2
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
  const [proofCapturedAt, setProofCapturedAt] = useState('');
  const [proofLocation, setProofLocation] = useState(null);
  const [proofGps, setProofGps] = useState(null);
  const [isProofCameraOpen, setIsProofCameraOpen] = useState(false);
  const [updating, setUpdating] = useState(false);

  // 1. Continuous Live Location Tracking
  const liveLocation = useLiveLocation(true);

  // Sync Live Location to Worker State Automatically
  useEffect(() => {
    if (liveLocation.latitude && liveLocation.longitude) {
      const gpsData = {
        latitude: liveLocation.latitude,
        longitude: liveLocation.longitude,
        accuracy: liveLocation.accuracy,
        source: 'gps_live'
      };
      
      if (gpsData.latitude !== workerGps?.latitude || gpsData.longitude !== workerGps?.longitude) {
        setWorkerGps(gpsData);
        setCustomLatInput(String(gpsData.latitude));
        setCustomLngInput(String(gpsData.longitude));
        setGpsStatus('ready');
        setGpsErrorMsg('');
      }
    } else if (liveLocation.error) {
      setGpsStatus('error');
      setGpsErrorMsg('Live tracking lost. Attempting to reconnect...');
    } else if (liveLocation.locating) {
      setGpsStatus('locating');
    }
  }, [liveLocation.latitude, liveLocation.longitude, liveLocation.error, liveLocation.locating, workerGps?.latitude, workerGps?.longitude]);

  const [hotspotSummary, setHotspotSummary] = useState(null);

  // 2. Fetch Worker Assigned Tasks
  const loadWorkerTasks = useCallback(async () => {
    setLoading(true);
    try {
      const [tasks, summary] = await Promise.all([
        complaintService.getComplaintsByWorker(),
        hotspotService.getHotspotSummary().catch(() => null)
      ]);
      setAssignedComplaints(Array.isArray(tasks) ? tasks : []);
      if (summary) setHotspotSummary(summary);
    } catch {
      showToast('Error loading assigned cleaning tasks', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadWorkerTasks();
  }, [user, loadWorkerTasks]);

  const activePendingComplaints = assignedComplaints.filter(
    c => c.status !== 'Completed' && c.status !== 'Resolved'
  );

  // 3. Smart Route Optimization Calculation
  const handleOptimizeRoute = useCallback(async (customStartCoords = null, silent = false) => {
    if (activePendingComplaints.length === 0) {
      if (!silent) showToast('No pending tasks to route!', 'info');
      setOptimizedRoute(null);
      return;
    }

    setOptimizing(true);
    try {
      const startPoint = customStartCoords || workerGps || (liveLocation.latitude && liveLocation.longitude ? {
        latitude: liveLocation.latitude,
        longitude: liveLocation.longitude
      } : null);

      const res = await analyticsService.optimizeRoute(
        activePendingComplaints.map(c => c.id),
        startPoint ? { latitude: startPoint.latitude, longitude: startPoint.longitude } : null
      );

      if (res && ((res.ordered_stops && res.ordered_stops.length > 0) || (res.stops && res.stops.length > 0))) {
        setOptimizedRoute(res);
        if (!silent) {
          const stopsCount = res.ordered_stops?.length || res.stops?.length || 0;
          showToast(`Route optimized! ${stopsCount} collection stops sequenced.`, 'success');
        }
      } else {
        if (!silent) {
          showToast('Route generated based on task priority order.', 'info');
        }
      }
    } catch (err) {
      if (!silent) {
        showToast(err.message || 'Route calculation failed', 'error');
      }
    } finally {
      setOptimizing(false);
    }
  }, [activePendingComplaints, workerGps, liveLocation.latitude, liveLocation.longitude, showToast]);

  // Auto-calculate route on initial load or when pending task count updates
  useEffect(() => {
    if (activePendingComplaints.length > 0 && !optimizedRoute && !optimizing) {
      handleOptimizeRoute(null, true);
    }
  }, [activePendingComplaints.length, handleOptimizeRoute, optimizedRoute, optimizing]);

  const applyCustomStartLocation = (lat, lng, label = 'Custom Station') => {
    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);
    if (isNaN(latNum) || isNaN(lngNum)) {
      showToast('Invalid coordinates', 'error');
      return;
    }

    const customGps = {
      latitude: latNum,
      longitude: lngNum,
      label,
      source: 'custom_station'
    };

    setWorkerGps(customGps);
    setGpsStatus('custom');
    setGpsErrorMsg('');
    setIsAdjustLocModalOpen(false);
    setIsClickToSetStart(false);
    showToast(`Start location updated: ${label}`, 'success');

    if (activePendingComplaints.length > 0) {
      handleOptimizeRoute(customGps);
    }
  };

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

  const handleLiveProofCaptured = (data) => {
    setProofFile(data.file);
    setProofPreview(data.previewUrl);
    setProofCapturedAt(data.capturedAt || new Date().toISOString());
    setProofLocation(data.location || null);
    setProofGps({ latitude: data.latitude, longitude: data.longitude, accuracy: data.accuracy });
    setIsProofCameraOpen(false);
    showToast('📸 Live camera cleaning proof captured!', 'success');
  };

  // Handle Quick Status Update with Dynamic Route Update
  const handleUpdateStatusSubmit = async (e) => {
    e.preventDefault();
    if (!statusUpdateTarget) return;

    if (newStatus === 'Waste Collected' || newStatus === 'Resolved' || newStatus === 'Completed') {
      if (!proofFile && !proofPreview) {
        showToast('⚠️ Live camera proof photo is mandatory to complete this task. Please open the camera to capture real-time evidence.', 'error');
        return;
      }
      if (!proofGps || proofGps.latitude == null || proofGps.longitude == null) {
        showToast('⚠️ Real-time GPS location could not be verified. Please retake the live camera photo with Location enabled.', 'error');
        return;
      }
    }

    setUpdating(true);
    try {
      const res = await complaintService.updateStatus(
        statusUpdateTarget.id,
        newStatus,
        remarks || `Status updated by ${user?.name || 'Worker'}`,
        proofFile || proofPreview,
        {
          capturedAt: proofCapturedAt || new Date().toISOString(),
          isLiveCapture: true,
          latitude: proofGps?.latitude || null,
          longitude: proofGps?.longitude || null,
          accuracy: proofGps?.accuracy || null,
          location: proofLocation || null
        }
      );

      if (res?.needsAdminReview || res?.data?.needsAdminReview) {
        showToast(`📍 Cleaning proof submitted for Municipal Admin verification (Distance: ~${Math.round(res?.distanceMeters || res?.data?.distanceMeters || 0)}m).`, 'info');
      } else {
        showToast(`Task ${statusUpdateTarget.id} updated!`, 'success');
      }

      setStatusUpdateTarget(null);
      setRemarks('');
      setProofPreview('');
      setProofFile(null);
      setProofCapturedAt('');
      setProofLocation(null);
      setProofGps(null);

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
    <div className="space-y-5 pb-12 overflow-x-hidden">
      
      {/* 1. TOP GPS & VEHICLE START BAR */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        
        {/* GPS Status Indicator */}
        <div className="flex items-center gap-3.5">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs ${
            gpsStatus === 'ready' || gpsStatus === 'custom'
              ? 'bg-emerald-50 text-[#168A45] border border-emerald-200'
              : 'bg-amber-50 text-amber-600 border border-amber-200'
          }`}>
            <Navigation className="w-5 h-5 text-emerald-600" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-slate-900 font-heading">Start Location</span>
              {gpsStatus === 'custom' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200 shadow-2xs">
                  <Check className="w-3 h-3 text-sky-600" />
                  Saved Location
                </span>
              ) : gpsStatus === 'ready' ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                  Live GPS
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 shadow-2xs">
                  Ready
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">
              {workerGps ? (
                <span>
                  {workerGps.label ? <strong>{workerGps.label} • </strong> : null}
                  {workerGps.latitude.toFixed(4)}, {workerGps.longitude.toFixed(4)}
                </span>
              ) : (
                <span>{gpsErrorMsg || 'Waiting for location signal...'}</span>
              )}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setIsAdjustLocModalOpen(true)}
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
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
            className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs ${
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
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#168A45] hover:bg-[#127339] active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 shadow-xs hover:shadow-glow-primary cursor-pointer disabled:opacity-50"
          >
            <Route className="w-4 h-4 text-emerald-200" />
            <span>{optimizing ? 'Calculating Route...' : t('driver.optimizedRoute', 'Show Best Route')}</span>
          </button>
        </div>
      </div>

      {/* Map Click Active Alert */}
      {isClickToSetStart && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs shadow-xs">
          <div className="flex items-center gap-2 font-medium">
            <Crosshair className="w-4 h-4 text-amber-700 animate-pulse shrink-0" />
            <span>Tap anywhere on the map to set your vehicle's starting point.</span>
          </div>
          <button
            type="button"
            onClick={() => setIsClickToSetStart(false)}
            className="text-xs font-bold text-amber-900 underline hover:text-black cursor-pointer"
          >
            {t('common.cancel', 'Cancel')}
          </button>
        </div>
      )}

      {/* 2. STATS ROW */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <div className="bg-white rounded-2xl p-3 sm:p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row items-center sm:items-center gap-2 sm:gap-3.5 text-center sm:text-left min-w-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-blue-50 text-blue-600 border border-blue-200/70 flex items-center justify-center shrink-0 shadow-2xs">
            <CheckSquare className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider truncate" title={t('driver.assignedToday', 'Assigned Today')}>
              {t('driver.assignedToday', 'Assigned Today')}
            </p>
            <p className="text-xl sm:text-3xl font-extrabold text-slate-900 mt-0.5 font-heading leading-tight">
              {assignedToday}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-3 sm:p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row items-center sm:items-center gap-2 sm:gap-3.5 text-center sm:text-left min-w-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-emerald-50 text-[#168A45] border border-emerald-200/70 flex items-center justify-center shrink-0 shadow-2xs">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider truncate" title={t('driver.completedToday', 'Completed Today')}>
              {t('driver.completedToday', 'Completed Today')}
            </p>
            <p className="text-xl sm:text-3xl font-extrabold text-[#168A45] mt-0.5 font-heading leading-tight">
              {completedToday}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-3 sm:p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row items-center sm:items-center gap-2 sm:gap-3.5 text-center sm:text-left min-w-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/70 flex items-center justify-center shrink-0 shadow-2xs">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider truncate" title={t('driver.pendingTasks', 'Pending')}>
              {t('driver.pendingTasks', 'Pending')}
            </p>
            <p className="text-xl sm:text-3xl font-extrabold text-[#E05638] mt-0.5 font-heading leading-tight">
              {pendingToday}
            </p>
          </div>
        </div>
      </div>

      {/* HIGH WASTE ZONES BANNER */}
      {hotspotSummary && (
        <div className="bg-linear-to-r from-rose-50 via-amber-50/50 to-emerald-50 rounded-2xl p-5 border border-rose-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-rose-500 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
              <Flame className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-slate-900 text-sm font-heading">
                  {t('hotspots.title', 'High Waste Cleanup Hotspots')}
                </h3>
                <span className="bg-rose-100 text-rose-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase">
                  {hotspotSummary.highRisk || 0} {t('priority.High', 'Urgent Areas')}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5 font-medium">
                Check nearby waste accumulation zones and plan ahead.
              </p>
            </div>
          </div>

          <Link
            to="/worker/hotspots"
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            <span>{t('hotspots.title', 'View Waste Zones')}</span>
            <ArrowRight className="w-4 h-4 text-emerald-400" />
          </Link>
        </div>
      )}

      {/* 3. TWO-COLUMN: TODAY'S TASKS & ROUTE MAP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left Column: Tasks */}
        <div className="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 tracking-tight font-heading">
                  {t('driver.todayTasks', "Today's Assigned Tasks")}
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  {activePendingComplaints.length} spots queued for collection
                </p>
              </div>
              <span className="text-xs font-bold text-[#168A45] bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 shadow-2xs">
                {activePendingComplaints.length} Active
              </span>
            </div>

            {/* Task List */}
            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {assignedComplaints.length === 0 ? (
                <div className="text-center py-14 text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200 font-medium">
                  <CheckSquare className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="font-bold text-slate-700 text-sm">{t('common.noData', 'No Tasks Assigned')}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tasks assigned to you by administrators will appear here.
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
                      className={`p-4 rounded-2xl border transition-all space-y-3 ${
                        isCompleted
                          ? 'bg-slate-50/80 border-slate-200 opacity-75'
                          : stopItem?.stop_number === 1
                          ? 'bg-emerald-50/40 border-emerald-300 shadow-2xs ring-1 ring-emerald-400/40'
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
                          <span className="font-mono font-bold text-xs text-slate-900">{item.id}</span>
                        </div>
                        <StatusBadge status={item.status} />
                      </div>

                      {/* Location & Details */}
                      <div className="text-xs text-slate-700 bg-slate-50/80 p-3.5 rounded-xl border border-slate-200/60 space-y-1">
                        <p className="font-bold text-slate-900 text-xs flex items-start gap-1.5 font-heading break-words">
                          <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{item.location || item.address}</span>
                        </p>
                        <p className="text-slate-600 pl-5 font-medium break-words">
                          {item.description || `${t(`wasteTypes.${item.wasteType || item.category}`, item.wasteType || item.category || 'Garbage')} Waste`}
                        </p>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleNavigate(item)}
                          className="flex-1 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold py-2.5 px-3 rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 border border-sky-200 cursor-pointer shadow-2xs"
                        >
                          <Navigation className="w-4 h-4" />
                          <span>Navigate</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setStatusUpdateTarget(item);
                            setNewStatus(item.status === 'Completed' ? 'Completed' : 'On the Way');
                          }}
                          className="flex-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold py-2.5 px-3 rounded-xl transition-colors border border-emerald-200 inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Update</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleViewOnMap(item)}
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

        {/* Right Column: Route Map */}
        <div id="worker-route-map" className="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col space-y-4">
          
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Route className="w-5 h-5 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900 tracking-tight font-heading">
                  {t('driver.driverDesk', 'Driving Route Map')}
                </h2>
              </div>
              <span className="text-xs text-slate-500 font-medium">
                Shortest collection path calculated from your current start location
              </span>
            </div>
          </div>

          {/* Route Summary Pill Badges */}
          {optimizedRoute && ((optimizedRoute.totalDistanceKm || 0) > 0 || (optimizedRoute.total_distance_km || 0) > 0) && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-2.5 rounded-2xl border border-slate-200/80 text-xs">
              <div className="text-center p-1.5 bg-white rounded-xl shadow-2xs border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Stops</span>
                <span className="font-extrabold text-slate-900 font-heading">
                  {optimizedRoute.total_stops || optimizedRoute.ordered_stops?.length || 0}
                </span>
              </div>
              <div className="text-center p-1.5 bg-white rounded-xl shadow-2xs border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Distance</span>
                <span className="font-extrabold text-sky-700 font-heading">
                  {optimizedRoute.totalDistanceKm || optimizedRoute.total_distance_km} km
                </span>
              </div>
              <div className="text-center p-1.5 bg-white rounded-xl shadow-2xs border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Est. Drive</span>
                <span className="font-extrabold text-amber-700 font-heading">
                  {optimizedRoute.totalDurationMinutes || optimizedRoute.total_duration_minutes} min
                </span>
              </div>
              <div className="text-center p-1.5 bg-white rounded-xl shadow-2xs border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">CO₂ Saved</span>
                <span className="font-extrabold text-[#168A45] font-heading">
                  {optimizedRoute.co2ReductionKg || optimizedRoute.co2_reduction_kg || 0} kg
                </span>
              </div>
            </div>
          )}

          {/* Next Stop Highlight */}
          {nextStop && (
            <div className="bg-emerald-50/80 border border-emerald-300 rounded-2xl p-4 text-xs text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 font-bold text-emerald-950 text-sm font-heading">
                  <span className="bg-emerald-600 text-white text-xs px-2.5 py-0.5 rounded-full font-bold">Next Stop #1</span>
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
                  className="w-full sm:w-auto px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-xl shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Navigation className="w-4 h-4" />
                  <span>Start Navigation</span>
                </button>
              </div>
            </div>
          )}

          {/* Interactive Map */}
          <div className="flex-1 min-h-[460px] relative rounded-2xl overflow-hidden border border-slate-200">
            {loading ? (
              <Loading text={t('common.loading', 'Loading route map...')} />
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

      {/* 5-STEP HOW IT WORKS FLOW */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-[#111827] tracking-tight font-heading">
            {t('home.workflowTitle', 'How It Works')}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-6 text-center">
          {/* Step 1 */}
          <div className="flex flex-col items-center">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#168A45] border border-emerald-100 flex items-center justify-center mb-3 shadow-2xs">
              <FileText className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-[#111827] mb-1 font-heading">1. {t('home.step1Title', 'Report Waste')}</h4>
            <p className="text-xs text-[#6B7280] leading-relaxed">{t('home.step1Desc', 'Citizen reports waste with photo & location.')}</p>
          </div>

          {/* Step 2 */}
          <div className="flex flex-col items-center">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#168A45] border border-emerald-100 flex items-center justify-center mb-3 shadow-2xs">
              <Users className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-[#111827] mb-1 font-heading">2. {t('home.step2Title', 'Admin Reviews')}</h4>
            <p className="text-xs text-[#6B7280] leading-relaxed">{t('home.step2Desc', 'Admin verifies and assigns to driver.')}</p>
          </div>

          {/* Step 3 */}
          <div className="flex flex-col items-center">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#168A45] border border-emerald-100 flex items-center justify-center mb-3 shadow-2xs">
              <Truck className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-[#111827] mb-1 font-heading">3. {t('home.step3Title', 'Driver Assigned')}</h4>
            <p className="text-xs text-[#6B7280] leading-relaxed">{t('home.step3Desc', 'Driver receives the task and collects waste.')}</p>
          </div>

          {/* Step 4 */}
          <div className="flex flex-col items-center">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#168A45] border border-emerald-100 flex items-center justify-center mb-3 shadow-2xs">
              <Clock className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-[#111827] mb-1 font-heading">4. {t('home.step4Title', 'Update Status')}</h4>
            <p className="text-xs text-[#6B7280] leading-relaxed">{t('home.step4Desc', 'Driver updates status after collection.')}</p>
          </div>

          {/* Step 5 */}
          <div className="flex flex-col items-center">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#168A45] border border-emerald-100 flex items-center justify-center mb-3 shadow-2xs">
              <Leaf className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-[#111827] mb-1 font-heading">5. {t('home.ctaTitle', 'Cleaner City')}</h4>
            <p className="text-xs text-[#6B7280] leading-relaxed">{t('home.ctaSubtitle', 'We all contribute for a cleaner environment.')}</p>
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
                  className="p-3 text-left rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 transition-all cursor-pointer shadow-2xs"
                >
                  <p className="font-bold text-slate-900 truncate">{p.label}</p>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">{p.lat.toFixed(4)}, {p.lng.toFixed(4)}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Search Area */}
          <div>
            <label className="block font-bold text-slate-800 mb-1.5">Search Area / Landmark</label>
            <form onSubmit={handleSearchAddress} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. Sector 24, Infocity, Kudasan..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 shadow-2xs font-medium"
                />
              </div>
              <button
                type="submit"
                disabled={searching || !searchQuery.trim()}
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50 shrink-0 shadow-xs"
              >
                {searching ? t('common.loading', 'Searching...') : t('common.search', 'Search')}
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
          <div className="pt-3 border-t border-slate-100">
            <label className="block font-bold text-slate-800 mb-1.5">Or Enter Coordinates</label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[11px] text-slate-500 block mb-0.5 font-medium">Latitude</span>
                <input
                  type="number"
                  step="any"
                  value={customLatInput}
                  onChange={(e) => setCustomLatInput(e.target.value)}
                  placeholder="23.2450"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono shadow-2xs"
                />
              </div>
              <div>
                <span className="text-[11px] text-slate-500 block mb-0.5 font-medium">Longitude</span>
                <input
                  type="number"
                  step="any"
                  value={customLngInput}
                  onChange={(e) => setCustomLngInput(e.target.value)}
                  placeholder="72.6450"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono shadow-2xs"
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
              <span>Tap directly on map</span>
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsAdjustLocModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs cursor-pointer"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => applyCustomStartLocation(customLatInput, customLngInput, 'Coordinates')}
                disabled={!customLatInput || !customLngInput}
                className="px-5 py-2 bg-[#168A45] hover:bg-[#127339] text-white rounded-xl font-bold text-xs shadow-xs cursor-pointer disabled:opacity-50"
              >
                {t('profile.saveProfile', 'Save')}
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
          <div className="p-3.5 bg-slate-50 rounded-2xl text-xs text-slate-800 space-y-1.5 border border-slate-200/60 font-medium">
            <p><strong className="text-slate-900">{t('tables.location', 'Location')}:</strong> {statusUpdateTarget?.location || statusUpdateTarget?.address}</p>
            <p><strong className="text-slate-900">{t('tables.status', 'Current Status')}:</strong> <StatusBadge status={statusUpdateTarget?.status} /></p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">{t('tables.status', 'Select New Status')}</label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs font-bold text-slate-800 bg-white shadow-2xs"
            >
              <option value="Accepted">Accepted (Task Acknowledged)</option>
              <option value="On the Way">On the Way (Driving to location)</option>
              <option value="Waste Collected">Waste Cleaned (Area Cleared)</option>
              <option value="Resolved">Done (Cleaned & Finished)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">{t('citizen.description', 'Note (Optional)')}</label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={2}
              placeholder={t('modals.statusRemarksPlaceholder', 'e.g. Area cleaned completely.')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 shadow-2xs font-medium resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold text-slate-900">
                <Camera className="w-4 h-4 text-emerald-600" />
                <span>{t('driver.uploadProof', 'Cleaned Area Photo (Live Camera Only)')}</span>
              </span>
              {(newStatus === 'Resolved' || newStatus === 'Waste Collected' || newStatus === 'Completed') ? (
                <span className="text-[10px] text-rose-600 font-extrabold uppercase tracking-wider bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-300">
                  Mandatory for Completion
                </span>
              ) : (
                <span className="text-[10px] text-slate-400 font-semibold">
                  Live Camera
                </span>
              )}
            </label>

            {!proofPreview ? (
              <button
                type="button"
                onClick={() => setIsProofCameraOpen(true)}
                className={`w-full text-xs px-4 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all border-2 border-dashed shadow-2xs cursor-pointer group ${
                  (newStatus === 'Resolved' || newStatus === 'Waste Collected' || newStatus === 'Completed')
                    ? 'bg-rose-50/60 hover:bg-rose-100/60 text-rose-700 border-rose-300 hover:border-rose-500'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-[#168A45] border-emerald-300 hover:border-emerald-500'
                }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0 ${
                  (newStatus === 'Resolved' || newStatus === 'Waste Collected' || newStatus === 'Completed')
                    ? 'bg-rose-600 text-white'
                    : 'bg-emerald-600 text-white'
                }`}>
                  <Camera className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <span className="block font-bold text-xs text-slate-900">
                    Open Live Camera to Capture Proof
                  </span>
                  <span className="block text-[10px] text-slate-500 font-normal">
                    {(newStatus === 'Resolved' || newStatus === 'Waste Collected' || newStatus === 'Completed')
                      ? '⚠️ Live camera snapshot required to complete task'
                      : 'Point camera at cleaned site with automatic live timestamp'}
                  </span>
                </div>
              </button>
            ) : (
              <div className="p-3.5 bg-emerald-50/90 rounded-2xl border border-emerald-300 flex items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={proofPreview}
                    alt="Live Proof"
                    className="w-14 h-14 rounded-xl object-cover border border-emerald-300 shrink-0 shadow-2xs ring-2 ring-emerald-400"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">Live Proof Captured</p>
                    <span className="text-[10px] text-emerald-800 font-bold flex items-center gap-1 mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Live Camera Verified • {formatDateTime(proofCapturedAt)}
                    </span>
                    {proofLocation && (
                      <span className="text-[9px] text-slate-500 block truncate mt-0.5">
                        📍 {proofLocation}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsProofCameraOpen(true)}
                    className="px-2.5 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-[#168A45] rounded-xl transition-colors cursor-pointer text-xs font-bold flex items-center gap-1"
                    title="Retake live photo"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Retake</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProofPreview('');
                      setProofFile(null);
                      setProofCapturedAt('');
                      setProofLocation(null);
                      setProofGps(null);
                    }}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                    title="Remove photo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-3.5 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setStatusUpdateTarget(null);
                setProofPreview('');
                setProofFile(null);
                setProofCapturedAt('');
                setProofLocation(null);
                setProofGps(null);
              }}
              className="px-4 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
            >
              {t('common.cancel', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={updating}
              className={`px-5 py-2.5 text-xs font-bold text-white rounded-xl shadow-xs transition-all cursor-pointer ${
                ((newStatus === 'Waste Collected' || newStatus === 'Resolved' || newStatus === 'Completed') && !proofFile && !proofPreview)
                  ? 'bg-slate-400 hover:bg-slate-500 opacity-90'
                  : 'bg-[#168A45] hover:bg-[#127339] hover:shadow-glow-primary active:scale-[0.99]'
              }`}
            >
              {updating
                ? t('common.loading', 'Saving...')
                : ((newStatus === 'Waste Collected' || newStatus === 'Resolved' || newStatus === 'Completed') && !proofFile && !proofPreview)
                ? 'Capture Live Proof to Complete'
                : 'Save & Done'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Live Proof Camera Modal */}
      <CameraCaptureModal
        isOpen={isProofCameraOpen}
        onClose={() => setIsProofCameraOpen(false)}
        onCapture={handleLiveProofCaptured}
      />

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
