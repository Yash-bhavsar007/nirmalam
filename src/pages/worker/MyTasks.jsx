import React, { useState, useEffect, useCallback } from 'react';
import { complaintService } from '../../services/complaintService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import StatusBadge from '../../components/StatusBadge';
import ImageWithFallback from '../../components/ImageWithFallback';
import ComplaintDetailsModal from '../../components/ComplaintDetailsModal';
import Modal from '../../components/Modal';
import Loading from '../../components/Loading';
import EmptyState from '../../components/EmptyState';
import { getImageUrl } from '../../utils/imageUtils';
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
  Users,
  User,
  Clock,
  ArrowRight,
  Sparkles,
  Route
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

  const handleProofChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setProofFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setProofPreview(reader.result);
        showToast('Proof photo attached', 'info');
      };
      reader.readAsDataURL(file);
    }
  };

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

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!updateTarget) return;

    setSaving(true);
    try {
      await complaintService.updateStatus(
        updateTarget.id,
        status,
        remarks || `Updated by sanitation worker ${user?.name || 'Worker'}`,
        proofFile || proofPreview
      );
      showToast(`Complaint ${updateTarget.id} updated to ${status}!`, 'success');
      setUpdateTarget(null);
      setRemarks('');
      setProofPreview('');
      setProofFile(null);
      await fetchTasks();
    } catch (err) {
      showToast(err.message || 'Failed to update status', 'error');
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
    <div className="space-y-6 pb-12">
      
      {/* 1. HEADER BANNER */}
      <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">My Tasks</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            View your cleaning tasks, navigate to locations, and update status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs bg-[#EAF7EE] text-[#168A45] font-bold px-3.5 py-1.5 rounded-full border border-emerald-200">
            {tasks.length} Total Tasks
          </span>
        </div>
      </div>

      {/* 2. SEARCH & STATUS FILTER TABS */}
      <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto text-xs font-bold">
            {[
              { key: 'All', label: `All (${tasks.length})` },
              { key: 'Pending', label: `To Do (${pendingCount})` },
              { key: 'In Progress', label: `In Progress (${inProgressCount})` },
              { key: 'Completed', label: `Done (${completedCount})` }
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`px-4 py-2 rounded-xl transition-all shrink-0 cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-[#168A45] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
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
              placeholder="Search by ID or location..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800"
            />
          </div>
        </div>
      </div>

      {/* 3. TASK CARDS GRID */}
      {loading ? (
        <Loading text="Loading tasks..." />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          title="No Tasks Found"
          description={
            searchTerm || statusFilter !== 'All'
              ? 'No tasks match your search filter.'
              : 'You have no cleaning tasks at the moment.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTasks.map((task) => {
            const isCompleted = task.status === 'Completed' || task.status === 'Resolved';

            return (
              <div
                key={task.id}
                className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs hover:shadow-card transition-all flex flex-col justify-between space-y-3.5"
              >
                <div>
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <ImageWithFallback
                        src={task.photoUrl}
                        alt="Waste"
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                        fallbackLabel="Waste"
                        onImageClick={() => {
                          if (task.photoUrl) {
                            setLightboxImage({
                              url: getImageUrl(task.photoUrl),
                              title: `Waste #${task.id}`,
                              subtitle: `${task.wasteType} • ${task.date}`
                            });
                          }
                        }}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-slate-900">{task.id}</span>
                          <StatusBadge status={task.priority} />
                        </div>
                        <h4 className="font-semibold text-xs text-slate-700 mt-0.5">{task.wasteType} Waste</h4>
                      </div>
                    </div>
                    <StatusBadge status={task.status} />
                  </div>

                  {/* Body Content */}
                  <div className="mt-3 space-y-2 text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="flex items-start justify-between gap-2">
                      <p className="flex items-start gap-1.5 font-bold text-slate-900">
                        <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{task.location}</span>
                      </p>
                    </div>

                    {task.description && (
                      <p className="text-slate-600 pl-5 italic">
                        "{task.description}"
                      </p>
                    )}

                    <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-200/60">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {task.date}
                      </span>
                      {task.citizenName && (
                        <span className="flex items-center gap-1 font-semibold text-slate-700">
                          <User className="w-3.5 h-3.5 text-emerald-600" />
                          {task.citizenName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom Action Buttons - Large & Touch Friendly */}
                <div className="space-y-2 pt-1">
                  {/* Secondary Contact, Details & Nav Row */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleNavigate(task)}
                      className="flex-1 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold py-2 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors border border-sky-200 cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Directions
                    </button>

                    <button
                      type="button"
                      onClick={() => setViewTarget(task)}
                      className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold py-2 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors border border-slate-200 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-600" />
                      Details
                    </button>

                    <Link
                      to="/worker/dashboard"
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 border border-slate-200"
                      title="View on Dashboard Map"
                    >
                      <Route className="w-3.5 h-3.5 text-emerald-600" />
                      Map
                    </Link>

                    {task.citizenPhone && (
                      <a
                        href={`tel:${task.citizenPhone}`}
                        className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold py-2 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors border border-emerald-200 shrink-0"
                        title="Call Citizen"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Call
                      </a>
                    )}
                  </div>

                  {/* Primary Status Update Action */}
                  <div>
                    {task.status === 'Assigned' || task.status === 'Pending' ? (
                      <button
                        type="button"
                        onClick={() => handleQuickStatus(task, 'Accepted')}
                        className="w-full bg-[#168A45] hover:bg-[#127339] text-white text-xs font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Accept Task
                      </button>
                    ) : task.status === 'Accepted' ? (
                      <button
                        type="button"
                        onClick={() => handleQuickStatus(task, 'On the Way')}
                        className="w-full bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
                      >
                        <Navigation className="w-4 h-4" />
                        Start Driving (On the Way)
                      </button>
                    ) : task.status === 'On the Way' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setUpdateTarget(task);
                          setStatus('Resolved');
                        }}
                        className="w-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        Complete & Snap Photo
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setUpdateTarget(task);
                          setStatus('Resolved');
                        }}
                        className={`w-full text-xs font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer ${
                          isCompleted
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        <Camera className="w-4 h-4" />
                        {isCompleted ? 'Update Notes / Photo' : 'Complete & Add Photo'}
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
          <div className="p-3.5 bg-slate-50 rounded-xl text-xs text-slate-800 space-y-1 border border-slate-200/60">
            <p><strong>Location:</strong> {updateTarget?.location}</p>
            <p><strong>Current Status:</strong> <StatusBadge status={updateTarget?.status} /></p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">Select Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs font-medium text-slate-800 bg-white"
            >
              <option value="Resolved">Done (Cleaned & Finished)</option>
              <option value="Waste Collected">Waste Cleaned (Area Cleared)</option>
              <option value="On the Way">On the Way (Driving to location)</option>
              <option value="Accepted">Accepted (Task Acknowledged)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">Note (Optional)</label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={2}
              placeholder="e.g. Cleaned completely."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">Add Photo (Optional)</label>
            <div className="flex items-center gap-3">
              <label className="cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs px-3.5 py-2.5 rounded-xl font-bold inline-flex items-center gap-1.5 transition-colors border border-slate-200">
                <Camera className="w-4 h-4 text-slate-600" />
                <span>Choose Photo</span>
                <input type="file" accept="image/*" onChange={handleProofChange} className="hidden" />
              </label>
              <span className="text-xs text-slate-500">
                {proofPreview ? 'Photo attached' : 'No photo chosen'}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setUpdateTarget(null)}
              className="px-4 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#168A45] hover:bg-[#127339] rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Status'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Lightbox Modal */}
      <Modal
        isOpen={!!lightboxImage}
        onClose={() => setLightboxImage(null)}
        title={lightboxImage?.title || 'Evidence Image'}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-3">
          {lightboxImage?.subtitle && (
            <p className="text-xs text-slate-500">{lightboxImage.subtitle}</p>
          )}
          <div className="w-full max-h-[70vh] rounded-lg overflow-hidden bg-black/95 flex items-center justify-center p-2">
            <img
              src={lightboxImage?.url}
              alt="Full view"
              className="max-w-full max-h-[65vh] object-contain rounded"
            />
          </div>
          <div className="flex justify-end pt-2">
            <button
              onClick={() => setLightboxImage(null)}
              className="px-4 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default MyTasks;
