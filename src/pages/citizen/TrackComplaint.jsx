import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { complaintService } from '../../services/complaintService';
import StatusBadge from '../../components/StatusBadge';
import Loading from '../../components/Loading';
import MapComponent from '../../components/MapComponent';
import ImageWithFallback from '../../components/ImageWithFallback';
import Modal from '../../components/Modal';
import { getImageUrl } from '../../utils/imageUtils';
import { formatDateTime, formatDate, formatTime } from '../../utils/dateUtils';
import {
  Search,
  CheckCircle2,
  MapPin,
  AlertTriangle,
  RefreshCw,
  Phone,
  User,
  Clock,
  Check,
  Copy,
  XCircle,
  FileText,
  ExternalLink
} from 'lucide-react';

const TrackComplaint = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [complaintIdInput, setComplaintIdInput] = useState(id ? id.replace('#', '') : '');
  const [complaint, setComplaint] = useState(null);
  const [citizenComplaints, setCitizenComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [copiedId, setCopiedId] = useState(false);
  const [activeImageModal, setActiveImageModal] = useState(null);

  const pollTimerRef = useRef(null);

  // Load Citizen's Own Reports for Quick Selection
  const loadCitizenComplaints = useCallback(async () => {
    try {
      const myData = await complaintService.getComplaintsByCitizen();
      const list = Array.isArray(myData) ? myData : [];
      setCitizenComplaints(list);
      return list;
    } catch {
      return [];
    }
  }, []);

  // Fetch Report Data
  const fetchComplaint = useCallback(async (targetId, isBackground = false) => {
    if (!isBackground) {
      setLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setError(null);

    try {
      let activeTarget = targetId;

      // Default to latest report if no ID passed
      if (!activeTarget) {
        const myLatestList = await loadCitizenComplaints();
        if (myLatestList && myLatestList.length > 0) {
          activeTarget = myLatestList[0].id;
        }
      }

      if (!activeTarget) {
        setComplaint(null);
        setLoading(false);
        setIsRefreshing(false);
        return;
      }

      const data = await complaintService.getComplaintById(activeTarget);
      setComplaint(data);

      if (!isBackground) {
        setComplaintIdInput(data.id ? data.id.replace('#', '') : '');
      }
    } catch (err) {
      if (!isBackground) {
        setError(err.message || 'Report not found. Please check the ID.');
        setComplaint(null);
      }
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [loadCitizenComplaints]);

  useEffect(() => {
    loadCitizenComplaints();
    fetchComplaint(id, false);
  }, [id, loadCitizenComplaints, fetchComplaint]);

  // Background auto-refresh
  useEffect(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
    }

    if (id || complaint?.id) {
      pollTimerRef.current = setInterval(() => {
        const currentTarget = id || complaint?.id;
        if (currentTarget) {
          fetchComplaint(currentTarget, true);
        }
      }, 6000);
    }

    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
      }
    };
  }, [id, complaint?.id, fetchComplaint]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const clean = complaintIdInput.trim().replace('#', '');
    if (clean) {
      navigate(`/citizen/track-complaint/${encodeURIComponent(clean)}`);
    }
  };

  const handleManualRefresh = async () => {
    await fetchComplaint(id || complaint?.id, false);
    showToast('Updated status', 'info');
  };

  const handleCopyId = (idToCopy) => {
    if (!idToCopy) return;
    navigator.clipboard.writeText(idToCopy);
    setCopiedId(true);
    showToast(`Copied ${idToCopy}`, 'success');
    setTimeout(() => setCopiedId(false), 2000);
  };

  // Simple 4-Step Progress Calculation
  const getSimpleStepIndex = () => {
    if (!complaint) return 0;
    const status = (complaint.status || '').toLowerCase();
    
    if (status === 'completed' || status === 'resolved') return 3;
    if (status === 'waste collected') return 2.5;
    if (status === 'on the way' || status === 'in transit') return 2;
    if (status === 'accepted' || status === 'assigned' || status === 'in progress' || complaint.assignedWorkerName || complaint.assignedDriverName) return 1;
    return 0; // Reported
  };

  const stepIndex = getSimpleStepIndex();
  const isRejected = (complaint?.status || '').toLowerCase().includes('reject');
  const isCancelled = (complaint?.status || '').toLowerCase().includes('cancel');

  const SIMPLE_STEPS = [
    { title: t('citizen.trackStep1', 'Reported'), desc: 'Received' },
    { title: t('citizen.trackStep2', 'Assigned'), desc: 'Worker allocated' },
    { title: t('citizen.trackStep3', 'On the Way'), desc: 'Heading to site' },
    { title: t('citizen.trackStep4', 'Done'), desc: 'Waste cleaned' }
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 overflow-x-hidden">
      
      {/* 1. SEARCH & QUICK TABS */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight font-heading">
              {t('nav.trackComplaint', 'Track Grievance Status')}
            </h2>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              {t('home.trackComplaintsDesc', 'Check real-time cleanup progress and assigned sanitation worker details.')}
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">#</span>
              <input
                type="text"
                value={complaintIdInput}
                onChange={(e) => setComplaintIdInput(e.target.value)}
                placeholder="CM20260001"
                className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs font-bold text-slate-900 shadow-2xs transition-all"
              />
            </div>
            <button
              type="submit"
              className="bg-[#168A45] hover:bg-[#127339] text-white px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-xs hover:shadow-glow-primary shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>{t('home.trackBtn', 'Track')}</span>
            </button>
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing || loading}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors shrink-0 cursor-pointer shadow-2xs"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-emerald-600' : ''}`} />
            </button>
          </form>
        </div>

        {/* Quick Report Pills */}
        {citizenComplaints.length > 0 && (
          <div className="flex items-center gap-2 pt-3.5 border-t border-slate-100 overflow-x-auto text-xs pb-1">
            <span className="text-slate-400 font-bold text-[11px] shrink-0 flex items-center gap-1 uppercase tracking-wider">
              <Clock className="w-3.5 h-3.5" />
              Recent:
            </span>
            {citizenComplaints.slice(0, 6).map((c) => {
              const isActive = complaint?.id === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => navigate(`/citizen/track-complaint/${c.id.replace('#', '')}`)}
                  className={`px-3 py-1.5 rounded-xl transition-all shrink-0 font-bold text-xs flex items-center gap-1.5 border cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200/80 shadow-2xs'
                  }`}
                >
                  <span className="font-mono">{c.id}</span>
                  <span className={`w-2 h-2 rounded-full ${
                    c.status === 'Completed' || c.status === 'Resolved'
                      ? 'bg-emerald-400'
                      : c.status === 'Pending'
                      ? 'bg-amber-400'
                      : 'bg-sky-400'
                  }`} />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {loading ? (
        <Loading text={t('common.loading', 'Loading status...')} />
      ) : error ? (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900 font-heading">Report Not Found</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4 font-medium">{error}</p>
          <div className="flex items-center justify-center gap-3">
            <Link
              to="/citizen/dashboard"
              className="bg-[#168A45] hover:bg-[#127339] text-white text-xs px-4 py-2.5 rounded-xl font-bold transition-all shadow-xs"
            >
              {t('citizen.quickReport', 'Report Waste')}
            </Link>
            <Link
              to="/citizen/my-complaints"
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs px-4 py-2.5 rounded-xl font-bold transition-colors"
            >
              {t('nav.myComplaints', 'View My Reports')}
            </Link>
          </div>
        </div>
      ) : !complaint ? (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl bg-emerald-50 text-[#168A45] border border-emerald-200/70 flex items-center justify-center mx-auto mb-3.5 shadow-2xs">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 font-heading">{t('nav.trackComplaint', 'Track Any Grievance')}</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4 max-w-sm mx-auto font-medium">
            Enter a Report ID above to inspect live cleanup progress.
          </p>
          <Link
            to="/citizen/dashboard"
            className="bg-[#168A45] hover:bg-[#127339] text-white text-xs px-5 py-2.5 rounded-xl font-bold inline-flex items-center gap-2 shadow-xs transition-all"
          >
            {t('citizen.quickReport', 'Report Waste')}
          </Link>
        </div>
      ) : (
        <>
          {/* 2. SUMMARY & PROGRESS BAR */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-5 sm:space-y-6">
            
            {/* Top Row: ID, Category, Status */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-emerald-50 text-[#168A45] flex items-center justify-center font-bold text-base border border-emerald-200/80 shadow-2xs shrink-0">
                  {complaint.wasteType?.charAt(0) || 'W'}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 font-mono">{complaint.id}</h3>
                    <button
                      type="button"
                      onClick={() => handleCopyId(complaint.id)}
                      className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                      title="Copy ID"
                    >
                      {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <StatusBadge status={complaint.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">
                    {t(`wasteTypes.${complaint.wasteType}`, complaint.wasteType)} Waste • Reported on {complaint.date}
                  </p>
                </div>
              </div>
            </div>

            {/* Rejection / Cancellation Notice if any */}
            {(isRejected || isCancelled) && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-xs text-rose-900">
                <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block text-sm">Report {complaint.status}</span>
                  <p className="text-xs text-rose-700 mt-0.5 leading-relaxed">
                    {complaint.remarks || 'This report was closed. Please submit a new report if waste is still present.'}
                  </p>
                </div>
              </div>
            )}

            {/* Simple 4-Step Progress Bar */}
            {!isRejected && !isCancelled && (
              <div className="py-2">
                <div className="grid grid-cols-4 gap-2 text-center">
                  {SIMPLE_STEPS.map((step, idx) => {
                    const isDone = idx <= Math.floor(stepIndex);
                    const isCurrent = idx === Math.floor(stepIndex);

                    return (
                      <div key={idx} className="flex flex-col items-center gap-2">
                        {/* Step Circle */}
                        <div
                          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center font-bold text-xs transition-all ${
                            isDone
                              ? 'bg-[#168A45] text-white shadow-xs'
                              : 'bg-slate-100 text-slate-400 border border-slate-200'
                          } ${isCurrent ? 'ring-4 ring-emerald-100 scale-105' : ''}`}
                        >
                          {isDone ? <CheckCircle2 className="w-5 h-5" /> : idx + 1}
                        </div>

                        <div>
                          <p className={`text-xs font-bold ${isDone ? 'text-slate-900' : 'text-slate-400'}`}>
                            {step.title}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5 hidden sm:block font-medium">
                            {step.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. TWO CLEAN CARDS: WORKER & LOCATION/PHOTOS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 pt-4 border-t border-slate-100">
              
              {/* Worker Card */}
              <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/70 space-y-3 flex flex-col justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 mb-2.5">
                    <User className="w-4 h-4 text-[#168A45]" />
                    <span>{t('tables.assignedWorker', 'Sanitation Worker')}</span>
                  </h4>

                  {(complaint.assignedWorkerName || complaint.assignedDriverName) ? (
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                        <span className="text-slate-500 font-medium">Worker:</span>
                        <span className="font-bold text-slate-900 truncate">
                          {complaint.assignedWorkerName || complaint.assignedDriverName}
                        </span>
                      </div>

                      {(complaint.workerPhone || complaint.driverPhone) && (
                        <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                          <span className="text-slate-500 font-medium">{t('tables.contact', 'Phone')}:</span>
                          <span className="font-bold text-slate-900">
                            {complaint.workerPhone || complaint.driverPhone}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="py-4 px-3 text-xs text-amber-900 bg-amber-50 rounded-xl border border-amber-200">
                      <p className="font-bold">Assigning Worker</p>
                      <p className="text-[11px] text-amber-800 mt-0.5 font-medium">
                        A sanitation worker will be assigned to clean this spot soon.
                      </p>
                    </div>
                  )}
                </div>

                {/* Call Button */}
                {(complaint.workerPhone || complaint.driverPhone) && (
                  <a
                    href={`tel:${complaint.workerPhone || complaint.driverPhone}`}
                    className="w-full bg-[#168A45] hover:bg-[#127339] text-white py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all shadow-xs hover:shadow-glow-primary"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Call Worker</span>
                  </a>
                )}
              </div>

              {/* Location & Photos Card */}
              <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/70 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#168A45]" />
                  <span>{t('tables.location', 'Location')} & Photos</span>
                </h4>
                
                <div className="text-xs bg-white p-3 rounded-xl border border-slate-200/80 space-y-1 shadow-2xs">
                  <p className="font-bold text-slate-900 break-words">{complaint.location}</p>
                  {complaint.description && (
                    <p className="text-slate-600 italic text-[11px] pt-0.5 break-words">
                      "{complaint.description}"
                    </p>
                  )}
                </div>

                {/* Photos Row */}
                <div className="grid grid-cols-2 gap-2.5">
                  {/* Reported Photo */}
                  <div
                    onClick={() => {
                      const img = complaint.photoUrl || complaint.image || complaint.photo_url;
                      if (img) {
                        setActiveImageModal({
                          url: getImageUrl(img),
                          title: `Reported Photo — ${complaint.id}`,
                          subtitle: `${complaint.location} • Reported: ${formatDateTime(complaint.createdAt || complaint.date)}`
                        });
                      }
                    }}
                    className="bg-white p-2.5 rounded-xl border border-slate-200 text-center space-y-1 cursor-pointer hover:border-slate-300 transition-all shadow-2xs"
                  >
                    <ImageWithFallback
                      src={complaint.photoUrl || complaint.image || complaint.photo_url}
                      alt="Reported Waste"
                      className="w-full h-20 rounded-lg object-cover border border-slate-100"
                      fallbackLabel="Report Photo"
                    />
                    <span className="text-[11px] font-bold text-slate-800 block truncate">{t('citizen.uploadPhoto', 'Report Photo')}</span>
                    <span className="text-[9px] text-slate-400 font-medium block truncate">
                      {formatDateTime(complaint.createdAt || complaint.date)}
                    </span>
                  </div>

                  {/* Cleaned Photo */}
                  <div
                    onClick={() => {
                      const img = complaint.proofUrl || complaint.proofImage || complaint.proof_image;
                      if (img) {
                        setActiveImageModal({
                          url: getImageUrl(img),
                          title: `Cleaned Photo — ${complaint.id}`,
                          subtitle: `Live Verified Cleanup • ${formatDateTime(complaint.proofCapturedAt || complaint.resolvedAt)}`
                        });
                      }
                    }}
                    className={`p-2.5 rounded-xl border text-center space-y-1 transition-all shadow-2xs ${
                      (complaint.proofUrl || complaint.proofImage || complaint.proof_image)
                        ? 'bg-emerald-50/50 border-emerald-200 cursor-pointer hover:border-emerald-300'
                        : 'bg-white border-slate-200 opacity-60'
                    }`}
                  >
                    <ImageWithFallback
                      src={complaint.proofUrl || complaint.proofImage || complaint.proof_image}
                      alt="Cleaned Photo"
                      className="w-full h-20 rounded-lg object-cover border border-slate-100"
                      fallbackLabel="No Clean Photo Yet"
                    />
                    <span className="text-[11px] font-bold text-slate-800 block truncate">
                      {(complaint.proofUrl || complaint.proofImage || complaint.proof_image) ? t('driver.uploadProof', 'Cleaned Photo') : 'Pending Cleanup'}
                    </span>
                    <span className="text-[9px] font-medium block truncate text-emerald-700">
                      {(complaint.proofUrl || complaint.proofImage || complaint.proof_image) ? `Verified: ${formatDateTime(complaint.proofCapturedAt || complaint.resolvedAt)}` : 'Awaiting Live Camera'}
                    </span>

                    {(complaint.proofVerification?.latitude || complaint.proofVerification?.location) && (
                      <div className="text-[9px] text-slate-500 pt-1 border-t border-emerald-200/50 text-left space-y-0.5">
                        <span className="block truncate font-bold text-slate-700 flex items-center gap-0.5">
                          <MapPin className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                          <span>{complaint.proofVerification.location || 'Cleaning Site GPS'}</span>
                        </span>
                        {complaint.proofVerification.latitude && complaint.proofVerification.longitude && (
                          <div className="flex items-center justify-between font-mono text-[8px] text-slate-400">
                            <span>{parseFloat(complaint.proofVerification.latitude).toFixed(5)}, {parseFloat(complaint.proofVerification.longitude).toFixed(5)}</span>
                            <a
                              href={`https://www.google.com/maps?q=${complaint.proofVerification.latitude},${complaint.proofVerification.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-emerald-700 hover:underline font-bold inline-flex items-center gap-0.5"
                            >
                              <span>Map</span>
                              <ExternalLink className="w-2 h-2" />
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>

          </div>

          {/* 4. ACTIVITY UPDATES (If timeline exists) */}
          {complaint.timeline && complaint.timeline.length > 0 && (
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-3">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>Activity Timeline</span>
              </h4>

              <div className="space-y-2">
                {complaint.timeline.map((item, index) => (
                  <div key={index} className="p-3 bg-slate-50/80 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-900">{item.status}</span>
                      {item.note && <p className="text-slate-500 text-[11px] mt-0.5 font-medium">{item.note}</p>}
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium">{formatDateTime(item.created_at || item.createdAt || item.date)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. LOCATION MAP */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-emerald-600" />
                <span>{t('citizen.location', 'Incident Location Pin')}</span>
              </h4>
              <span className="text-xs text-slate-500 font-medium truncate max-w-[200px]">
                {complaint.location}
              </span>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-2xs">
              <MapComponent
                complaints={[complaint]}
                center={[parseFloat(complaint.latitude) || 23.0784, parseFloat(complaint.longitude) || 72.5081]}
                zoom={14}
                height="280px"
                actionRole="citizen"
              />
            </div>
          </div>
        </>
      )}

      {/* Lightbox Image Preview Modal */}
      <Modal
        isOpen={!!activeImageModal}
        onClose={() => setActiveImageModal(null)}
        title={activeImageModal?.title || 'Photo'}
        maxWidth="max-w-xl"
      >
        <div className="space-y-3">
          {activeImageModal?.subtitle && (
            <p className="text-xs text-slate-500 font-medium">{activeImageModal.subtitle}</p>
          )}
          <div className="w-full max-h-[60vh] rounded-2xl overflow-hidden bg-black/95 flex items-center justify-center p-2">
            <img
              src={activeImageModal?.url}
              alt="Preview"
              className="max-w-full max-h-[55vh] object-contain rounded-xl"
            />
          </div>
          <div className="flex justify-end pt-2">
            <button
              onClick={() => setActiveImageModal(null)}
              className="px-4 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl cursor-pointer"
            >
              {t('common.close', 'Close')}
            </button>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default TrackComplaint;
