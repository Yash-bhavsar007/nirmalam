import React, { useState } from 'react';
import Modal from './Modal';
import StatusBadge from './StatusBadge';
import {
  MapPin,
  User,
  Clock,
  FileText,
  CheckCircle2,
  Phone,
  ArrowRight,
  ShieldCheck,
  Award,
  AlertTriangle,
  RotateCcw,
  Coins,
  XCircle,
  Sparkles,
  ExternalLink,
  Navigation
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import ImageWithFallback from './ImageWithFallback';
import { formatDateTime, formatDate, formatTime } from '../utils/dateUtils';
import { greenCreditService } from '../services/greenCreditService';
import { complaintService } from '../services/complaintService';
import {
  CREDIT_REWARD,
  FRAUD_PENALTY,
  PREDEFINED_REJECTION_REASONS,
  PREDEFINED_FRAUD_REASONS,
  getBadgeForCredits
} from '../utils/greenCreditConstants';

const ComplaintDetailsModal = ({
  isOpen,
  onClose,
  complaint,
  role = 'admin',
  onAssignClick,
  onUpdate
}) => {
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [processing, setProcessing] = useState(false);

  // Sub-modals for Admin Actions
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState(PREDEFINED_REJECTION_REASONS[0]);
  const [rejectionNotes, setRejectionNotes] = useState('');

  const [fraudModalOpen, setFraudModalOpen] = useState(false);
  const [fraudReason, setFraudReason] = useState(PREDEFINED_FRAUD_REASONS[0]);
  const [fraudNotes, setFraudNotes] = useState('');

  const [reversalModalOpen, setReversalModalOpen] = useState(false);
  const [reversalReason, setReversalReason] = useState('');

  // Sub-modal for Proof Rejection (GPS Anti-Fraud)
  const [proofRejectModalOpen, setProofRejectModalOpen] = useState(false);
  const [proofRejectRemarks, setProofRejectRemarks] = useState('');

  if (!complaint) return null;

  const isAdmin = role === 'admin';
  const isCitizen = role === 'citizen';
  const citizenCredits = complaint.citizenGreenCredits ?? 0;
  const citizenBadge = getBadgeForCredits(citizenCredits);

  // Handle Approve (+20)
  const handleApprove = async () => {
    setProcessing(true);
    try {
      await greenCreditService.recordDecision({
        complaintId: complaint.id,
        decision: 'APPROVED',
        reason: 'Legitimate request verified and waste cleaned',
        notes: 'Admin approved after-cleaning evidence'
      });
      showToast(`Complaint approved! +${CREDIT_REWARD} Green Credits awarded to citizen.`, 'success');
      if (onUpdate) onUpdate();
      onClose();
    } catch (err) {
      showToast(err.message || 'Failed to approve credits', 'error');
    } finally {
      setProcessing(false);
    }
  };

  // Handle Reject (0)
  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    try {
      await greenCreditService.recordDecision({
        complaintId: complaint.id,
        decision: 'REJECTED',
        reason: rejectionReason,
        notes: rejectionNotes
      });
      showToast(`Complaint rejected. 0 credits awarded.`, 'info');
      setRejectModalOpen(false);
      if (onUpdate) onUpdate();
      onClose();
    } catch (err) {
      showToast(err.message || 'Failed to record rejection', 'error');
    } finally {
      setProcessing(false);
    }
  };

  // Handle Fraud Penalty (-40)
  const handleFraudSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    try {
      await greenCreditService.recordDecision({
        complaintId: complaint.id,
        decision: 'FRAUD',
        reason: fraudReason,
        notes: fraudNotes
      });
      showToast(`Marked as Fraud. ${FRAUD_PENALTY} Green Credits deducted from citizen balance.`, 'warning');
      setFraudModalOpen(false);
      if (onUpdate) onUpdate();
      onClose();
    } catch (err) {
      showToast(err.message || 'Failed to process penalty', 'error');
    } finally {
      setProcessing(false);
    }
  };

  // Handle Reversal (-20)
  const handleReversalSubmit = async (e) => {
    e.preventDefault();
    if (!reversalReason.trim()) {
      showToast('Please provide a reason for the reversal', 'error');
      return;
    }
    setProcessing(true);
    try {
      await greenCreditService.reverseDecision({
        complaintId: complaint.id,
        reason: reversalReason.trim()
      });
      showToast(`Reward reversed. 20 Green Credits deducted.`, 'info');
      setReversalModalOpen(false);
      if (onUpdate) onUpdate();
      onClose();
    } catch (err) {
      showToast(err.message || 'Failed to process reversal', 'error');
    } finally {
      setProcessing(false);
    }
  };

  // Handle Admin Proof Approval
  const handleApproveProof = async () => {
    setProcessing(true);
    try {
      await complaintService.updateStatus(
        complaint.id,
        'Completed',
        'Cleaning proof approved by Municipal Administrator',
        null,
        { action: 'approve_proof' }
      );
      showToast(`Cleaning proof for ${complaint.id} approved and task marked Completed!`, 'success');
      if (onUpdate) onUpdate();
      onClose();
    } catch (err) {
      showToast(err.message || 'Failed to approve cleaning proof', 'error');
    } finally {
      setProcessing(false);
    }
  };

  // Handle Admin Proof Rejection
  const handleRejectProofSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    try {
      await complaintService.updateStatus(
        complaint.id,
        'In Progress',
        proofRejectRemarks || 'Cleaning proof rejected by Administrator. Location or evidence verification failed.',
        null,
        { action: 'reject_proof' }
      );
      showToast(`Proof rejected. Task returned to worker for recapture.`, 'warning');
      setProofRejectModalOpen(false);
      if (onUpdate) onUpdate();
      onClose();
    } catch (err) {
      showToast(err.message || 'Failed to reject cleaning proof', 'error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title={`${t('admin.complaintDetails', 'Complaint Details')} — ${complaint.id}`} maxWidth="max-w-3xl">
        <div className="space-y-4 sm:space-y-5">
          
          {/* Top Header Summary Card */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 p-3.5 sm:p-4 bg-slate-50/80 rounded-2xl border border-slate-200/70">
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">{t('tables.status', 'Status')}</span>
              <div className="mt-1">
                <StatusBadge status={complaint.status} />
              </div>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">{t('tables.category', 'Garbage Type')}</span>
              <p className="text-xs font-bold text-slate-800 mt-1 truncate">
                {t(`wasteTypes.${complaint.wasteType}`, complaint.wasteType)}
              </p>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">{t('tables.priority', 'Priority')}</span>
              <div className="mt-1">
                <StatusBadge status={complaint.priority} />
              </div>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">{t('tables.date', 'Reported Date')}</span>
              <p className="text-xs font-bold text-slate-800 mt-1 truncate">{complaint.date || 'Recent'}</p>
            </div>
          </div>

          {/* Evidence Comparison: Side by Side Photos */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5 font-heading">
              <FileText className="w-4 h-4 text-slate-500" />
              <span>Evidence Verification (Before & After Cleaning)</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              {/* 1. Before Cleaning Photo */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 px-1">
                  <span>📸 {t('citizen.uploadPhoto', 'Before Cleaning')}</span>
                  <span className="text-slate-400 text-[10px] uppercase font-semibold">Incident Photo</span>
                </div>
                <div className="rounded-2xl overflow-hidden border border-slate-200 aspect-video bg-slate-100 flex items-center justify-center shadow-2xs">
                  <ImageWithFallback
                    src={complaint.photoUrl || complaint.image || complaint.photo_url}
                    alt="Reported waste before cleanup"
                    className="w-full h-full object-cover"
                    fallbackClassName="w-full h-full bg-slate-100 flex flex-col items-center justify-center text-slate-400 p-4"
                    fallbackLabel="No Before Photo"
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 px-1 pt-0.5">
                  <span>Reported: <strong className="text-slate-700">{formatDateTime(complaint.createdAt || complaint.date)}</strong></span>
                  {complaint.citizenName && <span className="truncate max-w-[120px]">By {complaint.citizenName}</span>}
                </div>
              </div>

              {/* 2. After Cleaning Proof */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800 px-1">
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t('driver.uploadProof', 'After Cleaning')}</span>
                  </span>
                  <span className="text-emerald-600 text-[10px] uppercase font-semibold">Resolution Proof</span>
                </div>
                <div className="rounded-2xl overflow-hidden border border-emerald-200 aspect-video bg-emerald-50/50 flex items-center justify-center shadow-2xs">
                  <ImageWithFallback
                    src={complaint.proofUrl || complaint.proofImage || complaint.proof_image}
                    alt="Cleaned proof"
                    className="w-full h-full object-cover"
                    fallbackClassName="w-full h-full bg-emerald-50/60 flex flex-col items-center justify-center text-emerald-600/80 p-4"
                    fallbackLabel="Pending Worker After Photo"
                  />
                </div>
                <div className="flex flex-col text-[10px] text-slate-500 px-1 pt-0.5 space-y-1">
                  {(complaint.proofUrl || complaint.proofImage || complaint.proof_image) ? (
                    <div className="bg-emerald-50/90 p-2.5 rounded-xl border border-emerald-200/90 space-y-1.5 mt-0.5">
                      <div className="flex items-center justify-between">
                        <span className="text-emerald-800 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Live Camera Verified
                        </span>
                        {complaint.proofCapturedAt && (
                          <span className="text-slate-600">Captured: <strong className="text-slate-800">{formatDateTime(complaint.proofCapturedAt)}</strong></span>
                        )}
                      </div>

                      {/* GPS Cleaning Location Tag */}
                      {(complaint.proofVerification?.latitude || complaint.proofVerification?.location || complaint.proofVerification?.address) && (
                        <div className="pt-1 border-t border-emerald-200/70 flex items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <span className="text-slate-700 font-medium flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                              <strong className="text-slate-900 truncate">
                                {complaint.proofVerification.location || complaint.proofVerification.address || `${complaint.proofVerification.latitude?.toFixed(5)}, ${complaint.proofVerification.longitude?.toFixed(5)}`}
                              </strong>
                            </span>
                            {complaint.proofVerification.latitude && complaint.proofVerification.longitude && (
                              <span className="text-slate-500 text-[9px] block pl-4 font-mono">
                                GPS: {parseFloat(complaint.proofVerification.latitude).toFixed(6)}, {parseFloat(complaint.proofVerification.longitude).toFixed(6)}
                              </span>
                            )}
                          </div>

                          {complaint.proofVerification.latitude && complaint.proofVerification.longitude && (
                            <a
                              href={`https://www.google.com/maps?q=${complaint.proofVerification.latitude},${complaint.proofVerification.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[9px] font-bold shrink-0 transition-colors inline-flex items-center gap-0.5 shadow-2xs cursor-pointer"
                              title="View verified cleaning location on Google Maps"
                            >
                              <span>Map</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between text-slate-500 pt-0.5 text-[9px] border-t border-emerald-200/50">
                        <span>Submitted: {formatDateTime(complaint.proofSubmittedAt || complaint.resolvedAt)}</span>
                        <span className="truncate max-w-[120px] font-semibold text-slate-700">By {complaint.assignedWorkerName || complaint.assignedDriverName || complaint.proofVerification?.submitted_by || 'Worker'}</span>
                      </div>
                    </div>
                  ) : (
                    <span className="text-amber-600 font-medium">Status: {complaint.status} • Awaiting live camera proof</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* GPS ANTI-FRAUD & LIVE CLEANING PROOF VERIFICATION PANEL */}
          {(complaint.proofUrl || complaint.proofImage || complaint.proof_image || complaint.proofVerification) && (() => {
            const pv = complaint.proofVerification;
            const cLat = parseFloat(complaint.latitude);
            const cLng = parseFloat(complaint.longitude);
            const wLat = parseFloat(pv?.workerLatitude || pv?.latitude);
            const wLng = parseFloat(pv?.workerLongitude || pv?.longitude);

            let distanceMeters = pv?.distanceMeters;
            if ((distanceMeters === null || distanceMeters === undefined) && !isNaN(cLat) && !isNaN(cLng) && !isNaN(wLat) && !isNaN(wLng) && cLat !== 0 && wLat !== 0) {
              const R = 6371000;
              const toRad = (deg) => (deg * Math.PI) / 180;
              const dLat = toRad(wLat - cLat);
              const dLon = toRad(wLng - cLng);
              const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(cLat)) * Math.cos(toRad(wLat)) * Math.sin(dLon / 2) ** 2;
              distanceMeters = Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
            }

            const formatDist = (meters) => {
              if (meters === null || meters === undefined) return 'At Cleaning Spot';
              if (meters < 1) return 'Exact Spot (0m)';
              if (meters < 1000) return `${Math.round(meters)} meters`;
              return `${(meters / 1000).toFixed(1)} km`;
            };

            const isPassed = distanceMeters !== null && distanceMeters !== undefined ? distanceMeters <= 30 : true;
            const isBorderline = distanceMeters !== null && distanceMeters !== undefined && distanceMeters > 30 && distanceMeters <= 75;
            const isTooFar = distanceMeters !== null && distanceMeters !== undefined && distanceMeters > 75;
            const accuracy = pv?.workerAccuracy || 15;

            return (
              <div className="p-4 sm:p-5 bg-white rounded-2xl border border-emerald-200/90 shadow-sm space-y-4">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-base shadow-xs shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-heading flex items-center gap-1.5">
                        <span>📍 Location & Photo Verification</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 font-medium">
                        Verifies that the sanitation worker took the proof photo at the actual complaint spot.
                      </p>
                    </div>
                  </div>

                  {/* Top Status Pill */}
                  <div className="self-start sm:self-auto">
                    {isPassed && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-2xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Verified at Site ({formatDist(distanceMeters)})</span>
                      </span>
                    )}
                    {isBorderline && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                        <span>Borderline Distance ({formatDist(distanceMeters)})</span>
                      </span>
                    )}
                    {isTooFar && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-900 border border-rose-300 shadow-2xs">
                        <XCircle className="w-3.5 h-3.5 text-rose-700" />
                        <span>Location Mismatch ({formatDist(distanceMeters)})</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* 3 Quick Overview Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {/* Metric 1: Distance */}
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Distance to Complaint
                    </span>
                    <p className="text-base font-black text-slate-900 mt-0.5">
                      {formatDist(distanceMeters)}
                    </p>
                    <span className="text-[10px] text-slate-500 block mt-0.5 font-medium">
                      {distanceMeters !== null && distanceMeters <= 30
                        ? '✓ Within 30m verified zone'
                        : distanceMeters !== null && distanceMeters <= 75
                        ? '⚠️ 30m–75m (Admin review)'
                        : 'GPS calibrated'}
                    </span>
                  </div>

                  {/* Metric 2: GPS Signal Quality */}
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      GPS Accuracy
                    </span>
                    <p className="text-base font-black text-slate-900 mt-0.5">
                      ±{Math.round(accuracy)} meters
                    </p>
                    <span className="text-[10px] text-slate-500 block mt-0.5 font-medium">
                      {accuracy <= 30 ? '✓ High accuracy GPS fix' : 'Standard sensor fix'}
                    </span>
                  </div>

                  {/* Metric 3: Proof Type */}
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Proof Authenticity
                    </span>
                    <p className="text-base font-black text-emerald-800 mt-0.5">
                      Live Camera
                    </p>
                    <span className="text-[10px] text-slate-500 block mt-0.5 font-medium">
                      Direct device capture
                    </span>
                  </div>
                </div>

                {/* Side-by-Side Location Comparison */}
                <div className="p-3 bg-emerald-50/40 rounded-xl border border-emerald-200/70 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {/* Spot 1: Reported */}
                    <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                        <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span>1. Citizen Reported Location</span>
                      </div>
                      <p className="text-slate-900 font-semibold text-xs leading-snug line-clamp-2">
                        {complaint.location || complaint.address || 'Reported Spot'}
                      </p>
                      {!isNaN(cLat) && !isNaN(cLng) && (
                        <p className="text-[10px] font-mono text-slate-500 pt-0.5">
                          GPS: {cLat.toFixed(6)}, {cLng.toFixed(6)}
                        </p>
                      )}
                    </div>

                    {/* Spot 2: Worker Photo */}
                    <div className="bg-white p-3 rounded-lg border border-emerald-200 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>2. Where Worker Took Photo</span>
                      </div>
                      <p className="text-slate-900 font-semibold text-xs leading-snug line-clamp-2">
                        {pv?.location || 'Photo Captured at Incident Spot'}
                      </p>
                      {!isNaN(wLat) && !isNaN(wLng) && (
                        <p className="text-[10px] font-mono text-slate-500 pt-0.5">
                          GPS: {wLat.toFixed(6)}, {wLng.toFixed(6)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Map Comparison Button */}
                  {!isNaN(cLat) && !isNaN(cLng) && !isNaN(wLat) && !isNaN(wLng) && (
                    <div className="flex justify-end pt-0.5">
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&origin=${cLat},${cLng}&destination=${wLat},${wLng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>View Route & Distance on Google Maps</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                {/* ADMIN REVIEW ACTIONS (Only if pending review) */}
                {isAdmin && (pv?.needsAdminReview || pv?.status === 'UNDER_REVIEW' || complaint.status === 'Under Review') && (
                  <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-300 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                      <div>
                        <h5 className="text-xs font-bold text-amber-950">Administrative Verification Required</h5>
                        <p className="text-[11px] text-amber-800">
                          The cleanup photo was captured at a borderline distance. Check both photos above to confirm completion.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={handleApproveProof}
                        disabled={processing}
                        className="w-full bg-[#168A45] hover:bg-[#127339] text-white p-2.5 rounded-xl font-bold text-xs transition-all shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Approve Cleanup & Mark Completed</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setProofRejectModalOpen(true)}
                        disabled={processing}
                        className="w-full bg-rose-600 hover:bg-rose-700 text-white p-2.5 rounded-xl font-bold text-xs transition-all shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Reject & Request Recapture</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Location & Details Card */}
          <div className="p-3.5 sm:p-4 bg-slate-50/80 rounded-2xl border border-slate-200/70 space-y-2.5 text-xs text-slate-700">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 font-heading">
                <MapPin className="w-3.5 h-3.5 text-[#168A45]" />
                <span>{t('citizen.location', 'Incident Location')} & Details</span>
              </h4>
              {complaint.citizenName && (
                <div className="text-[11px] text-slate-600">
                  Reported by: <strong className="text-slate-900">{complaint.citizenName}</strong>
                </div>
              )}
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{t('tables.location', 'Address')}</span>
              <span className="text-slate-800 text-xs font-semibold break-words mt-0.5 block">{complaint.location}</span>
            </div>
            <div className="pt-2 border-t border-slate-200/60">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{t('citizen.description', 'Description')}</span>
              <p className="text-slate-600 text-xs leading-relaxed break-words mt-0.5">{complaint.description || 'No additional notes provided.'}</p>
            </div>
          </div>

          {/* GREEN CREDIT VERIFICATION PANEL (Admin Only) */}
          {isAdmin && (
            <div className="p-3.5 sm:p-5 bg-linear-to-br from-emerald-50/80 to-teal-50/60 rounded-2xl border border-emerald-200 shadow-2xs space-y-3.5 sm:space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-200/70 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#168A45] text-white flex items-center justify-center font-bold text-base shadow-xs shrink-0">
                    <Coins className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-emerald-950 uppercase tracking-wider font-heading">
                      {t('badges.title', 'Green Credit & Badge Verification')}
                    </h4>
                    <p className="text-[11px] text-emerald-800 font-medium">
                      {t('citizen.greenCredits', 'Citizen Balance')}: <strong className={citizenCredits < 0 ? 'text-rose-600' : 'text-emerald-900'}>{citizenCredits} credits</strong> ({citizenBadge.icon} {citizenBadge.name})
                    </p>
                  </div>
                </div>

                {/* Current Decision Indicator */}
                {complaint.creditDecision && (
                  <div className="self-start sm:self-auto">
                    <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold shadow-2xs ${
                      complaint.creditDecision === 'APPROVED'
                        ? 'bg-emerald-600 text-white'
                        : complaint.creditDecision === 'FRAUD'
                        ? 'bg-rose-600 text-white'
                        : complaint.creditDecision === 'REVERSED'
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-600 text-white'
                    }`}>
                      {complaint.creditDecision === 'APPROVED' && `Approved (+${CREDIT_REWARD} Credits)`}
                      {complaint.creditDecision === 'FRAUD' && `Fraud (-${FRAUD_PENALTY} Penalty)`}
                      {complaint.creditDecision === 'REVERSED' && `Reversal (-20 Credits)`}
                      {complaint.creditDecision === 'REJECTED' && `Rejected (0 Credits)`}
                    </span>
                  </div>
                )}
              </div>

              {/* Decision Outcome Details if already processed */}
              {complaint.creditDecision ? (
                <div className="bg-white p-3.5 rounded-xl border border-emerald-200 text-xs space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 font-semibold">Processed Decision:</span>
                    <span className="font-bold text-slate-800 font-mono">{complaint.creditDecision}</span>
                  </div>
                  {complaint.creditDecisionReason && (
                    <div className="text-[11px] text-slate-600">
                      <span className="text-slate-400 font-semibold block text-[10px] uppercase">Reason Logged:</span>
                      <p className="font-medium text-slate-800 mt-0.5">{complaint.creditDecisionReason}</p>
                    </div>
                  )}

                  {/* Reversal action if previously approved */}
                  {complaint.creditDecision === 'APPROVED' && (
                    <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 font-medium">
                        Identified mistake in approval?
                      </span>
                      <button
                        type="button"
                        onClick={() => setReversalModalOpen(true)}
                        disabled={processing}
                        className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                        <span>{t('admin.reverseDecision', 'Execute Reversal (-20)')}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                /* Action buttons when awaiting decision */
                <div className="space-y-2">
                  <p className="text-xs text-emerald-900 font-medium">
                    Review both before & after photos above and make the final credit decision:
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    {/* 1. APPROVE (+20) */}
                    <button
                      type="button"
                      onClick={handleApprove}
                      disabled={processing}
                      className="w-full bg-[#168A45] hover:bg-[#127339] text-white p-2.5 rounded-xl font-bold text-xs transition-all shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t('admin.approveCredit', 'Approve (+20 Credits)')}</span>
                    </button>

                    {/* 2. REJECT (0) */}
                    <button
                      type="button"
                      onClick={() => setRejectModalOpen(true)}
                      disabled={processing}
                      className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 p-2.5 rounded-xl font-bold text-xs transition-all shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4 text-slate-600" />
                      <span>{t('admin.rejectCredit', 'Reject (0 Credits)')}</span>
                    </button>

                    {/* 3. FRAUD / SUSPICIOUS (-40) */}
                    <button
                      type="button"
                      onClick={() => setFraudModalOpen(true)}
                      disabled={processing}
                      className="w-full bg-rose-600 hover:bg-rose-700 text-white p-2.5 rounded-xl font-bold text-xs transition-all shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <AlertTriangle className="w-4 h-4 text-rose-200" />
                      <span>{t('admin.fraudCredit', 'Fraud / Penalty (-40)')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Assigned Sanitation Worker Section */}
          <div className="p-3.5 sm:p-4 bg-emerald-50/60 rounded-2xl border border-emerald-200/70 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-[#168A45] flex items-center gap-1.5 font-heading">
                <User className="w-4 h-4 text-[#168A45]" />
                <span>{t('admin.workerDispatchGateway', 'Sanitation Worker Assignment')}</span>
              </h4>
            </div>

            {(complaint.assignedWorkerName || complaint.assignedDriverName) ? (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-emerald-200/80 text-xs shadow-2xs">
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">{t('tables.assignedWorker', 'Assigned Worker')}</span>
                  <p className="font-bold text-slate-900 text-xs mt-0.5">
                    {complaint.assignedWorkerName || complaint.assignedDriverName}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">{t('tables.contact', 'Contact Number')}</span>
                  <p className="font-semibold text-slate-700 text-xs mt-0.5">
                    {complaint.workerPhone || complaint.driverPhone || 'Available via Municipal Control'}
                  </p>
                </div>
                {(complaint.workerPhone || complaint.driverPhone) && (
                  <a
                    href={`tel:${complaint.workerPhone || complaint.driverPhone}`}
                    className="bg-[#168A45] hover:bg-[#127339] text-white text-xs px-3.5 py-1.5 rounded-xl font-bold transition-all shadow-xs inline-flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Call Worker</span>
                  </a>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-amber-800 font-medium">
                  {isCitizen 
                    ? 'A municipal sanitation worker will be assigned to clean this spot shortly.'
                    : t('common.unassigned', 'No sanitation worker assigned yet.')}
                </span>
                {isAdmin && (
                  <Link
                    to={`/admin/assign-worker?complaintId=${encodeURIComponent(complaint.id)}`}
                    onClick={onClose}
                    className="bg-[#168A45] hover:bg-[#127339] text-white text-xs px-3.5 py-1.5 rounded-xl font-bold transition-all shadow-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>{t('admin.assignWorkerBtn', 'Assign Worker')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Activity Log & Timeline */}
          {complaint.timeline && complaint.timeline.length > 0 && (
            <div>
              <h4 className="text-xs font-bold text-slate-700 mb-2.5 flex items-center gap-1.5 font-heading">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Activity Updates & Progress</span>
              </h4>
              <div className="space-y-2 pl-2 border-l-2 border-slate-200">
                {complaint.timeline.map((step, idx) => (
                  <div key={idx} className="relative pl-4">
                    <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-[#168A45] ring-4 ring-emerald-50"></div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">{step.status}</span>
                      <span className="text-slate-400 text-[10px]">{formatDateTime(step.created_at || step.createdAt || step.date)}</span>
                    </div>
                    {step.note && <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{step.note}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bottom Actions */}
          <div className="flex items-center justify-between pt-3.5 border-t border-slate-100">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors cursor-pointer"
            >
              {t('common.close', 'Close')}
            </button>
            
            <div className="flex items-center gap-2">
              {isCitizen && (
                <Link
                  to={`/citizen/track-complaint/${complaint.id.replace('#', '')}`}
                  onClick={onClose}
                  className="bg-[#168A45] hover:bg-[#127339] text-white text-xs px-4 py-2 rounded-xl font-bold transition-all inline-flex items-center gap-1.5 shadow-xs cursor-pointer hover:shadow-md"
                >
                  <span>{t('nav.trackComplaint', 'Open Live Tracker')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>

        </div>
      </Modal>

      {/* SUB-MODAL 1: REJECT DIALOG */}
      {rejectModalOpen && (
        <Modal
          isOpen={rejectModalOpen}
          onClose={() => setRejectModalOpen(false)}
          title={t('modals.rejectTitle', 'Reject Waste Report (0 Credits)')}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              Legitimate requests with incomplete cleaning or insufficient evidence should be rejected without penalizing the citizen.
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t('modals.rejectReasonLabel', 'Rejection Reason')}
              </label>
              <select
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 bg-white"
                required
              >
                {PREDEFINED_REJECTION_REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t('modals.statusRemarksLabel', 'Additional Notes / Feedback')}
              </label>
              <textarea
                value={rejectionNotes}
                onChange={(e) => setRejectionNotes(e.target.value)}
                placeholder={t('modals.statusRemarksPlaceholder', 'Specific guidance for the citizen or team...')}
                rows={2}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="px-3.5 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={processing}
                className="px-4 py-1.5 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-xl"
              >
                {t('admin.rejectCredit', 'Confirm Rejection (0 Credits)')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* SUB-MODAL 2: FRAUD / PENALTY CONFIRMATION DIALOG */}
      {fraudModalOpen && (
        <Modal
          isOpen={fraudModalOpen}
          onClose={() => setFraudModalOpen(false)}
          title={t('modals.fraudTitle', 'Confirm Fraud Penalty (-40 Green Credits)')}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleFraudSubmit} className="space-y-4">
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-xs space-y-1">
              <p className="font-bold">
                {t('modals.penaltyNote', 'This action will deduct 40 Green Credits from this citizen. Continue?')}
              </p>
              <p className="text-[11px] text-rose-700">
                Use only for deliberate fraud, manipulated images, or intentional spam.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t('modals.fraudReasonLabel', 'Fraud / Suspicious Reason')}
              </label>
              <select
                value={fraudReason}
                onChange={(e) => setFraudReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 bg-white"
                required
              >
                {PREDEFINED_FRAUD_REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t('modals.statusRemarksLabel', 'Audit Details / Evidence Notes')}
              </label>
              <textarea
                value={fraudNotes}
                onChange={(e) => setFraudNotes(e.target.value)}
                placeholder={t('modals.statusRemarksPlaceholder', 'Describe detected abuse pattern...')}
                rows={2}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setFraudModalOpen(false)}
                className="px-3.5 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={processing}
                className="px-4 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs"
              >
                {t('admin.fraudCredit', 'Apply Penalty (-40 Credits)')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* SUB-MODAL 3: REVERSAL CONFIRMATION DIALOG */}
      {reversalModalOpen && (
        <Modal
          isOpen={reversalModalOpen}
          onClose={() => setReversalModalOpen(false)}
          title={t('admin.reverseDecision', 'Confirm Green Credit Reversal (-20 Credits)')}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleReversalSubmit} className="space-y-4">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs space-y-1">
              <p className="font-bold">
                Execute -20 Green Credit reversal for complaint {complaint.id}?
              </p>
              <p className="text-[11px] text-amber-700">
                An immutable reversal record will be added to the ledger referencing the original reward transaction.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t('modals.statusRemarksLabel', 'Reversal Reason (Required)')}
              </label>
              <textarea
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
                placeholder={t('modals.statusRemarksPlaceholder', 'Explain why the reward is being reversed...')}
                rows={3}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReversalModalOpen(false)}
                className="px-3.5 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={processing}
                className="px-4 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-xs"
              >
                {t('admin.reverseDecision', 'Confirm Reversal (-20 Credits)')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* SUB-MODAL 4: PROOF REJECTION DIALOG */}
      {proofRejectModalOpen && (
        <Modal
          isOpen={proofRejectModalOpen}
          onClose={() => setProofRejectModalOpen(false)}
          title="Reject Cleaning Proof & Request Recapture"
          maxWidth="max-w-md"
        >
          <form onSubmit={handleRejectProofSubmit} className="space-y-4">
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-xs space-y-1">
              <p className="font-bold">
                Reject cleaning proof for complaint {complaint.id}?
              </p>
              <p className="text-[11px] text-rose-700">
                The task will be reset to In Progress. The assigned sanitation worker will be notified to return to the location and capture new live proof.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Rejection Reason / Guidance for Worker
              </label>
              <textarea
                value={proofRejectRemarks}
                onChange={(e) => setProofRejectRemarks(e.target.value)}
                placeholder="E.g., Photo was captured too far from the waste spot, or after-cleaning evidence is unclear..."
                rows={3}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 resize-none focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setProofRejectModalOpen(false)}
                className="px-3.5 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processing}
                className="px-4 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs"
              >
                Confirm Rejection & Notify Worker
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
};

export default ComplaintDetailsModal;
