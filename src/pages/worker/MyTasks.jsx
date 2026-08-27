import React, { useState, useEffect, useCallback } from 'react';
import { complaintService } from '../../services/complaintService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import StatusBadge from '../../components/StatusBadge';
import ImageWithFallback from '../../components/ImageWithFallback';
import ComplaintDetailsModal from '../../components/ComplaintDetailsModal';
import CameraCaptureModal from '../../components/CameraCaptureModal';
import Modal from '../../components/Modal';
import Loading from '../../components/Loading';
import EmptyState from '../../components/EmptyState';
import { getImageUrl } from '../../utils/imageUtils';
import { formatDateTime, formatDate, formatTime } from '../../utils/dateUtils';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Calendar,
  Eye,
  Camera,
  CheckCircle2,
  Search,
  Navigation,
  Phone,
  User,
  Route,
  Trash2
} from 'lucide-react';

const MyTasks = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewTarget, setViewTarget] = useState(null);

  // Status update modal
  const [updateTarget, setUpdateTarget] = useState(null);
  const [status, setStatus] = useState('On the Way');
  const [remarks, setRemarks] = useState('');
  const [proofPreview, setProofPreview] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [proofCapturedAt, setProofCapturedAt] = useState('');
  const [proofLocation, setProofLocation] = useState(null);
  const [proofGps, setProofGps] = useState(null);
  const [isProofCameraOpen, setIsProofCameraOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Image Lightbox Modal
  const [lightboxImage, setLightboxImage] = useState(null);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const myTasks = await complaintService.getComplaintsByWorker();
      setTasks(Array.isArray(myTasks) ? myTasks : []);
    } catch {
      showToast('Error loading assigned cleaning tasks', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchTasks();
  }, [user, fetchTasks]);

  const handleQuickStatus = async (task, targetStatus) => {
    try {
      await complaintService.updateStatus(
        task.id,
        targetStatus,
        `Status updated to ${targetStatus} by sanitation worker ${user?.name || 'Worker'}`
      );
      showToast(`Task ${task.id} updated to ${targetStatus}!`, 'success');
      await fetchTasks();
    } catch (err) {
      showToast(err.message || 'Status update failed', 'error');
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

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!updateTarget) return;

    if (status === 'Waste Collected' || status === 'Resolved' || status === 'Completed') {
      if (!proofFile && !proofPreview) {
        showToast('⚠️ Live camera proof photo is mandatory to complete this task. Please open the camera to capture real-time evidence.', 'error');
        return;
      }
      if (!proofGps || proofGps.latitude == null || proofGps.longitude == null) {
        showToast('⚠️ Real-time GPS location could not be verified. Please retake the live camera photo with Location enabled.', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const res = await complaintService.updateStatus(
        updateTarget.id,
        status,
        remarks || `Updated by sanitation worker ${user?.name || 'Worker'}`,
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
        showToast(`Complaint ${updateTarget.id} updated to ${status}!`, 'success');
      }

      setUpdateTarget(null);
      setRemarks('');
      setProofPreview('');
      setProofFile(null);
      setProofCapturedAt('');
      setProofLocation(null);
      setProofGps(null);
      await fetchTasks();
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Failed to update status';
      showToast(errorMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  // Turn-by-turn Navigation via Google Maps
  const handleNavigate = (task) => {
    if (task.latitude && task.longitude) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${task.latitude},${task.longitude}`;
      window.open(url, '_blank');
    } else {
      const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(task.location + ', Ahmedabad')}`;
      window.open(url, '_blank');
    }
  };

  // Filter Tasks
  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      (t.id || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.location || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.wasteType || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.citizenName || '').toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === 'All' ||
      (statusFilter === 'Pending' && (t.status === 'Pending' || t.status === 'Assigned')) ||
      (statusFilter === 'In Progress' && (t.status === 'In Progress' || t.status === 'On the Way' || t.status === 'Accepted' || t.status === 'Waste Collected')) ||
      (statusFilter === 'Completed' && (t.status === 'Completed' || t.status === 'Resolved'));

    return matchesSearch && matchesStatus;
  });

  const pendingCount = tasks.filter(t => t.status === 'Pending' || t.status === 'Assigned').length;
  const inProgressCount = tasks.filter(t => t.status === 'In Progress' || t.status === 'On the Way' || t.status === 'Accepted' || t.status === 'Waste Collected').length;
  const completedCount = tasks.filter(t => t.status === 'Completed' || t.status === 'Resolved').length;

  return (
    <div className="space-y-6 pb-12 overflow-x-hidden">
      
      {/* 1. HEADER BANNER */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight font-heading">
            {t('driver.todayTasks', 'My Assigned Tasks')}
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            View active field jobs, navigate to collection sites, and update cleanup status with photos.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs bg-emerald-50 text-emerald-800 font-bold px-3.5 py-1.5 rounded-full border border-emerald-200 shadow-2xs">
            {tasks.length} {t('common.all', 'Total Tasks')}
          </span>
        </div>
      </div>

      {/* 2. SEARCH & STATUS FILTER TABS */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto text-xs font-bold pb-1">
            {[
              { key: 'All', label: `${t('common.all', 'All')} (${tasks.length})` },
              { key: 'Pending', label: `${t('status.Pending', 'To Do')} (${pendingCount})` },
              { key: 'In Progress', label: `${t('status.In Progress', 'In Progress')} (${inProgressCount})` },
              { key: 'Completed', label: `${t('status.Completed', 'Done')} (${completedCount})` }
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`px-4 py-2 rounded-xl transition-all shrink-0 cursor-pointer shadow-2xs ${
                  statusFilter === tab.key
                    ? 'bg-[#168A45] text-white shadow-xs font-bold'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('common.search', 'Search by ID or location...')}
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-900 shadow-2xs font-medium"
            />
          </div>
        </div>
      </div>

      {/* 3. TASK CARDS GRID */}
      {loading ? (
        <Loading text={t('common.loading', 'Loading assigned tasks...')} />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          title={t('common.noData', 'No Tasks Found')}
          description={
            searchTerm || statusFilter !== 'All'
              ? 'No tasks match your search filter.'
              : 'You have no cleaning tasks assigned at the moment.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredTasks.map((task) => {
            const isCompleted = task.status === 'Completed' || task.status === 'Resolved';

            return (
              <div
                key={task.id}
                className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:border-slate-300 hover:shadow-card transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <ImageWithFallback
                        src={task.photoUrl || task.image || task.photo_url}
                        alt="Waste"
                        className="w-12 h-12 rounded-2xl object-cover border border-slate-200 shrink-0 cursor-pointer hover:opacity-90 transition-opacity shadow-2xs"
                        fallbackLabel="Waste"
                        onImageClick={() => {
                          const img = task.photoUrl || task.image || task.photo_url;
                          if (img) {
                            setLightboxImage({
                              url: getImageUrl(img),
                              title: `Waste #${task.id}`,
                              subtitle: `${task.wasteType} • ${task.date}`
                            });
                          }
                        }}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-xs text-slate-900">{task.id}</span>
                          <StatusBadge status={task.priority} />
                        </div>
                        <h4 className="font-bold text-xs text-slate-800 mt-0.5">{t(`wasteTypes.${task.wasteType}`, task.wasteType)} Waste</h4>
                      </div>
                    </div>
                    <StatusBadge status={task.status} />
                  </div>

                  {/* Body Content */}
                  <div className="mt-3 space-y-2 text-xs text-slate-700 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/60 font-medium">
                    <div className="flex items-start justify-between gap-2">
                      <p className="flex items-start gap-1.5 font-bold text-slate-900 font-heading break-words">
                        <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{task.location}</span>
                      </p>
                    </div>

                    {task.description && (
                      <p className="text-slate-600 pl-5 italic text-[11px] break-words">
                        "{task.description}"
                      </p>
                    )}

                    <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-200/60">
                      <span className="flex items-center gap-1 font-mono text-[11px]">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {task.date}
                      </span>
                      {task.citizenName && (
                        <span className="flex items-center gap-1 font-bold text-slate-700">
                          <User className="w-3.5 h-3.5 text-emerald-600" />
                          {task.citizenName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom Action Buttons */}
                <div className="space-y-2 pt-1">
                  {/* Secondary Contact, Details & Nav Row */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleNavigate(task)}
                      className="flex-1 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold py-2.5 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors border border-sky-200 cursor-pointer shadow-2xs"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Directions</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setViewTarget(task)}
                      className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold py-2.5 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors border border-slate-200 cursor-pointer shadow-2xs"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-600" />
                      <span>{t('common.view', 'Details')}</span>
                    </button>

                    <Link
                      to="/worker/dashboard"
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2.5 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 border border-slate-200 shadow-2xs"
                      title="View on Dashboard Map"
                    >
                      <Route className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Map</span>
                    </Link>

                    {task.citizenPhone && (
                      <a
                        href={`tel:${task.citizenPhone}`}
                        className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold py-2.5 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors border border-emerald-200 shrink-0 shadow-2xs"
                        title="Call Citizen"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call</span>
                      </a>
                    )}
                  </div>

                  {/* Primary Status Update Action */}
                  <div>
                    {task.status === 'Assigned' || task.status === 'Pending' ? (
                      <button
                        type="button"
                        onClick={() => handleQuickStatus(task, 'Accepted')}
                        className="w-full bg-[#168A45] hover:bg-[#127339] text-white text-xs font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 transition-all shadow-xs hover:shadow-glow-primary active:scale-[0.99] cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Accept Task</span>
                      </button>
                    ) : task.status === 'Accepted' ? (
                      <button
                        type="button"
                        onClick={() => handleQuickStatus(task, 'On the Way')}
                        className="w-full bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 transition-all shadow-xs active:scale-[0.99] cursor-pointer"
                      >
                        <Navigation className="w-4 h-4" />
                        <span>Start Driving (On the Way)</span>
                      </button>
                    ) : task.status === 'On the Way' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setUpdateTarget(task);
                          setStatus('Resolved');
                        }}
                        className="w-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 transition-all shadow-xs active:scale-[0.99] cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Complete & Snap Photo</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setUpdateTarget(task);
                          setStatus('Resolved');
                        }}
                        className={`w-full text-xs font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 transition-all shadow-2xs cursor-pointer ${
                          isCompleted
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                        }`}
                      >
                        <Camera className="w-4 h-4" />
                        <span>{isCompleted ? 'Update Notes / Photo' : 'Complete & Add Photo'}</span>
                      </button>
                    )}
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* Full Task Details Modal */}
      <ComplaintDetailsModal
        isOpen={!!viewTarget}
        onClose={() => setViewTarget(null)}
        complaint={viewTarget}
        role="driver"
      />

      {/* Completion & Proof Modal */}
      <Modal
        isOpen={!!updateTarget}
        onClose={() => setUpdateTarget(null)}
        title={`Update Task #${updateTarget?.id}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleStatusSubmit} className="space-y-4">
          <div className="p-3.5 bg-slate-50 rounded-2xl text-xs text-slate-800 space-y-1 border border-slate-200/60 font-medium">
            <p><strong className="text-slate-900">{t('tables.location', 'Location')}:</strong> {updateTarget?.location}</p>
            <p><strong className="text-slate-900">{t('tables.status', 'Current Status')}:</strong> <StatusBadge status={updateTarget?.status} /></p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">{t('tables.status', 'Select Status')}</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs font-bold text-slate-800 bg-white shadow-2xs"
            >
              <option value="Resolved">Done (Cleaned & Finished)</option>
              <option value="Waste Collected">Waste Cleaned (Area Cleared)</option>
              <option value="On the Way">On the Way (Driving to location)</option>
              <option value="Accepted">Accepted (Task Acknowledged)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">{t('citizen.description', 'Note (Optional)')}</label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={2}
              placeholder={t('modals.statusRemarksPlaceholder', 'e.g. Cleaned completely.')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 shadow-2xs font-medium resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center justify-between">
              <span>{t('driver.uploadProof', 'Cleaned Area Photo (Live Camera Proof)')}</span>
              {(status === 'Resolved' || status === 'Waste Collected') && (
                <span className="text-[10px] text-rose-600 font-bold uppercase tracking-wider bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                  Required
                </span>
              )}
            </label>

            {!proofPreview ? (
              <button
                type="button"
                onClick={() => setIsProofCameraOpen(true)}
                className="w-full bg-emerald-50 hover:bg-emerald-100 text-[#168A45] text-xs px-3.5 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2.5 transition-all border-2 border-dashed border-emerald-300 hover:border-emerald-500 shadow-2xs cursor-pointer group"
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0">
                  <Camera className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <span className="block font-bold text-xs text-slate-800">
                    Open Live Camera to Capture Proof
                  </span>
                  <span className="block text-[10px] text-slate-500 font-normal">
                    Point camera at cleaned site with automatic live timestamp
                  </span>
                </div>
              </button>
            ) : (
              <div className="p-3.5 bg-emerald-50/80 rounded-2xl border border-emerald-200 flex items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={proofPreview}
                    alt="Live Proof"
                    className="w-14 h-14 rounded-xl object-cover border border-emerald-300 shrink-0 shadow-2xs"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">Live Proof Captured</p>
                    <span className="text-[10px] text-emerald-800 font-semibold flex items-center gap-1 mt-0.5">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Live Camera Verified • {formatDateTime(proofCapturedAt)}
                    </span>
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
                    onClick={() => { setProofPreview(''); setProofFile(null); setProofCapturedAt(''); }}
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
                setUpdateTarget(null);
                setProofPreview('');
                setProofFile(null);
                setProofCapturedAt('');
              }}
              className="px-4 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
            >
              {t('common.cancel', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#168A45] hover:bg-[#127339] rounded-xl shadow-xs hover:shadow-glow-primary active:scale-[0.99] cursor-pointer disabled:opacity-50 transition-all"
            >
              {saving ? t('common.loading', 'Saving...') : 'Save Status'}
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

      {/* Lightbox Modal */}
      <Modal
        isOpen={!!lightboxImage}
        onClose={() => setLightboxImage(null)}
        title={lightboxImage?.title || 'Evidence Image'}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-3">
          {lightboxImage?.subtitle && (
            <p className="text-xs text-slate-500 font-medium">{lightboxImage.subtitle}</p>
          )}
          <div className="w-full max-h-[70vh] rounded-2xl overflow-hidden bg-black/95 flex items-center justify-center p-2">
            <img
              src={lightboxImage?.url}
              alt="Full view"
              className="max-w-full max-h-[65vh] object-contain rounded-xl"
            />
          </div>
          <div className="flex justify-end pt-2">
            <button
              onClick={() => setLightboxImage(null)}
              className="px-4 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer"
            >
              {t('common.close', 'Close')}
            </button>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default MyTasks;
