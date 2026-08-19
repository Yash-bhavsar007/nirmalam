import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { complaintService } from '../../services/complaintService';
import { driverService } from '../../services/driverService';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import StatusBadge from '../../components/StatusBadge';
import ComplaintDetailsModal from '../../components/ComplaintDetailsModal';
import ConfirmDialog from '../../components/ConfirmDialog';
import Modal from '../../components/Modal';
import Loading from '../../components/Loading';
import EmptyState from '../../components/EmptyState';
import {
  Search,
  UserCheck,
  Eye,
  Trash2,
  Edit,
  RefreshCw
} from 'lucide-react';

const Complaints = () => {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('search') || '';

  const { showToast } = useToast();
  const { t } = useLanguage();
  const [complaints, setComplaints] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Search and Filters
  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');

  // Modals
  const [viewTarget, setViewTarget] = useState(null);
  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Status Change Modal
  const [statusChangeTarget, setStatusChangeTarget] = useState(null);
  const [newStatus, setNewStatus] = useState('');
  const [statusRemarks, setStatusRemarks] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Delete Target
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [allComplaints, allDrivers] = await Promise.all([
        complaintService.getAllComplaints(),
        driverService.getAllDrivers()
      ]);
      setComplaints(allComplaints);
      setDrivers(allDrivers);
    } catch {
      showToast('Error loading complaints', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Filter Logic
  const filtered = complaints.filter((c) => {
    const matchesSearch =
      c.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.wasteType.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.assignedDriverName && c.assignedDriverName.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === 'All' || c.status.toLowerCase() === statusFilter.toLowerCase();
    const matchesType = typeFilter === 'All' || c.wasteType.toLowerCase() === typeFilter.toLowerCase();
    const matchesPriority = priorityFilter === 'All' || c.priority.toLowerCase() === priorityFilter.toLowerCase();

    return matchesSearch && matchesStatus && matchesType && matchesPriority;
  });

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDriverId) {
      showToast('Please select a sanitation worker', 'error');
      return;
    }
    setAssigning(true);
    try {
      await complaintService.assignWorker(assignTarget.id, selectedDriverId);
      showToast(`Sanitation worker assigned to complaint ${assignTarget.id}`, 'success');
      setAssignTarget(null);
      setSelectedDriverId('');
      await fetchData();
    } catch {
      showToast('Failed to assign sanitation worker', 'error');
    } finally {
      setAssigning(false);
    }
  };

  const handleStatusChangeSubmit = async (e) => {
    e.preventDefault();
    if (!newStatus) return;
    setUpdatingStatus(true);
    try {
      await complaintService.updateStatus(statusChangeTarget.id, newStatus, statusRemarks);
      showToast(`Status updated to ${newStatus}`, 'success');
      setStatusChangeTarget(null);
      setNewStatus('');
      setStatusRemarks('');
      await fetchData();
    } catch {
      showToast('Failed to update status', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await complaintService.deleteComplaint(deleteTarget.id);
      showToast(`Complaint ${deleteTarget.id} removed`, 'info');
      setDeleteTarget(null);
      await fetchData();
    } catch {
      showToast('Failed to delete complaint', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Page Header */}
      <div className="bg-white rounded-[10px] p-6 border border-slate-100 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Complaints Management</h2>
          <p className="text-xs text-slate-500 mt-1">
            Total {complaints.length} complaints recorded across all city zones.
          </p>
        </div>
        <button
          onClick={fetchData}
          className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-[8px] text-xs font-semibold inline-flex items-center gap-2 transition-colors self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh List
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-[10px] p-4 border border-slate-100 shadow-soft">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ID, area, worker..."
              className="w-full pl-9 pr-4 py-2 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800"
            />
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-700 bg-white"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          <div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-700 bg-white"
            >
              <option value="All">All Waste Types</option>
              <option value="Plastic">Plastic</option>
              <option value="Garbage">Garbage</option>
              <option value="Waste">Waste</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-700 bg-white"
            >
              <option value="All">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Complaints Table */}
      <div className="bg-white rounded-[10px] border border-slate-100 shadow-soft overflow-hidden">
        {loading ? (
          <Loading text="Loading all city complaints..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No Complaints Found"
            description="Try changing your search keywords or filter values."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[11px] bg-slate-50/60">
                  <th className="py-3.5 px-4">Complaint ID</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Garbage Type</th>
                  <th className="py-3.5 px-4">Priority</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Reported Date</th>
                  <th className="py-3.5 px-4">Assigned Worker</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {item.id}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 max-w-[180px] truncate" title={item.location}>
                      {item.location}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-800">
                      {item.wasteType}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={item.priority} />
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                      {item.date}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {(item.assignedWorkerName || item.assignedDriverName) ? (
                        <span className="font-semibold text-slate-800">{item.assignedWorkerName || item.assignedDriverName}</span>
                      ) : (
                        <span className="text-amber-600 italic font-medium">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2.5">
                        <button
                          onClick={() => setViewTarget(item)}
                          className="text-[#168A45] hover:text-[#127339] font-medium hover:underline inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>

                        <button
                          onClick={() => {
                            setAssignTarget(item);
                            setSelectedDriverId(item.assignedWorkerId || item.assignedDriverId || '');
                          }}
                          className="text-sky-600 hover:text-sky-800 font-medium inline-flex items-center gap-1"
                          title="Assign or reassign sanitation worker"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          Assign
                        </button>

                        <button
                          onClick={() => {
                            setStatusChangeTarget(item);
                            setNewStatus(item.status);
                          }}
                          className="text-amber-600 hover:text-amber-800 font-medium inline-flex items-center gap-1"
                          title="Override status"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          Status
                        </button>

                        <button
                          onClick={() => setDeleteTarget(item)}
                          className="text-rose-500 hover:text-rose-700 p-1 hover:bg-rose-50 rounded-md transition-colors"
                          title="Delete complaint"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* View Details Modal */}
      <ComplaintDetailsModal
        isOpen={!!viewTarget}
        onClose={() => setViewTarget(null)}
        complaint={viewTarget}
        role="admin"
        onAssignClick={(c) => {
          setViewTarget(null);
          setAssignTarget(c);
          setSelectedDriverId(c?.assignedWorkerId || c?.assignedDriverId || '');
        }}
      />

      {/* Assign Sanitation Worker Modal */}
      <Modal
        isOpen={!!assignTarget}
        onClose={() => setAssignTarget(null)}
        title={`Assign Sanitation Worker to ${assignTarget?.id}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          <div className="p-3 bg-slate-50 rounded-[8px] text-xs text-slate-700 space-y-1">
            <p><strong>Location:</strong> {assignTarget?.location}</p>
            <p><strong>Waste Type:</strong> {assignTarget?.wasteType} ({assignTarget?.priority} Priority)</p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                Select Sanitation Worker (Free & On Duty Prioritized)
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
              onClick={() => setAssignTarget(null)}
              className="px-4 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={assigning}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#168A45] hover:bg-[#127339] rounded-md shadow-xs"
            >
              {assigning ? 'Assigning...' : 'Confirm Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Status Override Modal */}
      <Modal
        isOpen={!!statusChangeTarget}
        onClose={() => setStatusChangeTarget(null)}
        title={`Change Status - ${statusChangeTarget?.id}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleStatusChangeSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Status</label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800 bg-white"
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Admin Remarks (Optional)</label>
            <textarea
              value={statusRemarks}
              onChange={(e) => setStatusRemarks(e.target.value)}
              rows={2}
              placeholder="e.g. Priority dispatch escalated."
              className="w-full px-3 py-2 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setStatusChangeTarget(null)}
              className="px-4 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updatingStatus}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#168A45] hover:bg-[#127339] rounded-md shadow-xs"
            >
              {updatingStatus ? 'Updating...' : 'Save Status'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Complaint"
        message={`Are you sure you want to delete complaint ${deleteTarget?.id}?`}
        confirmText="Delete"
        loading={deleting}
      />

    </div>
  );
};

export default Complaints;
