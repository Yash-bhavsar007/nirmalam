import React from 'react';
import Modal from './Modal';
import StatusBadge from './StatusBadge';
import { MapPin, User, Clock, FileText, CheckCircle2, Phone, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import ImageWithFallback from './ImageWithFallback';

const ComplaintDetailsModal = ({ isOpen, onClose, complaint, role = 'admin', onAssignClick }) => {
  const { t } = useLanguage();
  if (!complaint) return null;

  const isAdmin = role === 'admin';
  const isCitizen = role === 'citizen';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`${t('nav.complaints', 'Complaint Details')} — ${complaint.id}`} maxWidth="max-w-2xl">
      <div className="space-y-5">
        
        {/* Top Header Summary Card */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-100">
          <div>
            <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider block">Status</span>
            <div className="mt-1">
              <StatusBadge status={complaint.status} />
            </div>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider block">Garbage Type</span>
            <p className="text-xs font-bold text-slate-800 mt-1">
              {t(`wasteTypes.${complaint.wasteType}`, complaint.wasteType)}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider block">Priority</span>
            <div className="mt-1">
              <StatusBadge status={complaint.priority} />
            </div>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider block">Reported On</span>
            <p className="text-xs font-bold text-slate-800 mt-1">{complaint.date || 'Recent'}</p>
          </div>
        </div>

        {/* Photos and Description Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Photos */}
          <div className="space-y-3">
            <div>
              <h4 className="text-xs font-bold text-slate-700 mb-1.5">
                Reported Waste Photo
              </h4>
              <div className="rounded-xl overflow-hidden border border-slate-200 aspect-video bg-slate-100 flex items-center justify-center">
                <ImageWithFallback
                  src={complaint.photoUrl}
                  alt="Reported waste"
                  className="w-full h-full object-cover"
                  fallbackClassName="w-full h-full bg-slate-100 flex flex-col items-center justify-center text-slate-400 p-4"
                  fallbackLabel="No Photo Attached"
                />
              </div>
            </div>

            {complaint.proofUrl && (
              <div>
                <h4 className="text-xs font-bold text-emerald-800 mb-1.5 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Cleaned & Resolved Photo
                </h4>
                <div className="rounded-xl overflow-hidden border border-emerald-200 aspect-video bg-emerald-50/50 flex items-center justify-center">
                  <ImageWithFallback
                    src={complaint.proofUrl}
                    alt="Cleaned Proof"
                    className="w-full h-full object-cover"
                    fallbackClassName="w-full h-full bg-emerald-50 flex flex-col items-center justify-center text-emerald-600 p-4"
                    fallbackLabel="Cleaned Photo Verified"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Location & Details Card */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-700">Location & Notes</h4>
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70 space-y-2.5 text-xs text-slate-700">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#168A45] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-bold text-slate-900 block text-xs">Location / Address</span>
                  <span className="text-slate-600 text-xs break-words">{complaint.location}</span>
                </div>
              </div>
              <div className="flex items-start gap-2 pt-2 border-t border-slate-200/60">
                <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-bold text-slate-900 block text-xs">Description</span>
                  <p className="text-slate-600 text-xs leading-relaxed break-words">{complaint.description || 'No additional notes provided.'}</p>
                </div>
              </div>
              {complaint.citizenName && (
                <div className="flex items-center gap-2 pt-2 border-t border-slate-200/60">
                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="text-xs">Reported by: <strong>{complaint.citizenName}</strong> {complaint.citizenPhone ? `(${complaint.citizenPhone})` : ''}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Assigned Sanitation Worker Section */}
        <div className="p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-100 space-y-2">
          <h4 className="text-xs font-bold text-[#168A45] flex items-center gap-1.5">
            <User className="w-4 h-4 text-[#168A45]" />
            Sanitation Worker Details
          </h4>
          {(complaint.assignedWorkerName || complaint.assignedDriverName) ? (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-lg border border-emerald-200/60 text-xs">
              <div>
                <span className="text-slate-500 block text-[11px]">Assigned Worker:</span>
                <p className="font-bold text-slate-900 text-xs mt-0.5">
                  {complaint.assignedWorkerName || complaint.assignedDriverName}
                </p>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">Phone Number:</span>
                <p className="font-bold text-slate-900 text-xs mt-0.5">
                  {complaint.workerPhone || complaint.driverPhone || 'Available via Municipal Control'}
                </p>
              </div>
              {(complaint.workerPhone || complaint.driverPhone) && (
                <a
                  href={`tel:${complaint.workerPhone || complaint.driverPhone}`}
                  className="bg-[#168A45] hover:bg-[#127339] text-white text-xs px-3 py-1.5 rounded-md font-bold transition-colors inline-flex items-center gap-1.5"
                >
                  <Phone className="w-3 h-3" />
                  Call Worker
                </a>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-amber-800 font-medium">
                {isCitizen 
                  ? 'A municipal sanitation worker will be assigned to clean this spot shortly.'
                  : 'No sanitation worker assigned yet.'}
              </span>
              {isAdmin && onAssignClick && (
                <button
                  onClick={() => {
                    onClose();
                    onAssignClick(complaint);
                  }}
                  className="bg-[#168A45] hover:bg-[#127339] text-white text-xs px-3 py-1.5 rounded-md font-bold transition-colors cursor-pointer"
                >
                  Assign Sanitation Worker
                </button>
              )}
            </div>
          )}
        </div>

        {/* Activity Log & Timeline */}
        {complaint.timeline && complaint.timeline.length > 0 && (
          <div>
            <h4 className="text-xs font-bold text-slate-700 mb-2.5 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-400" />
              Activity Updates & Progress
            </h4>
            <div className="space-y-2 pl-2 border-l-2 border-slate-200">
              {complaint.timeline.map((step, idx) => (
                <div key={idx} className="relative pl-4">
                  <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-[#168A45] ring-4 ring-emerald-50"></div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">{step.status}</span>
                    <span className="text-slate-400 text-[11px]">{step.date}</span>
                  </div>
                  {step.note && <p className="text-xs text-slate-600 mt-0.5">{step.note}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bottom Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
          
          <div className="flex items-center gap-2">
            {isCitizen && (
              <Link
                to={`/citizen/track-complaint/${complaint.id.replace('#', '')}`}
                onClick={onClose}
                className="bg-[#168A45] hover:bg-[#127339] text-white text-xs px-4 py-2 rounded-lg font-bold transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                Open Live Tracker
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>

      </div>
    </Modal>
  );
};

export default ComplaintDetailsModal;
