import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { complaintService } from '../../services/complaintService';
import { ALL_WASTE_TYPES } from '../../data/wasteCategories';
import StatusBadge from '../../components/StatusBadge';
import ComplaintDetailsModal from '../../components/ComplaintDetailsModal';
import ConfirmDialog from '../../components/ConfirmDialog';
import Loading from '../../components/Loading';
import EmptyState from '../../components/EmptyState';
import {
  Search,
  PlusCircle,
  Eye,
  Navigation,
  Trash2
} from 'lucide-react';

const MyComplaints = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');

  const [viewComplaint, setViewComplaint] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const data = await complaintService.getComplaintsByCitizen();
      setComplaints(Array.isArray(data) ? data : []);
    } catch {
      showToast('Failed to fetch complaints', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  // Filtering Logic
  const filteredComplaints = complaints.filter((c) => {
    const matchesSearch =
      c.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.wasteType.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'All' || c.status.toLowerCase() === statusFilter.toLowerCase();
    const matchesType = typeFilter === 'All' || c.wasteType.toLowerCase() === typeFilter.toLowerCase();
    const matchesPriority = priorityFilter === 'All' || c.priority.toLowerCase() === priorityFilter.toLowerCase();

    return matchesSearch && matchesStatus && matchesType && matchesPriority;
  });

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await complaintService.deleteComplaint(deleteTarget.id);
      showToast(`Complaint ${deleteTarget.id} deleted`, 'info');
      setDeleteTarget(null);
      await fetchComplaints();
    } catch {
      showToast('Failed to delete complaint', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Page Header */}
      <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">My Reports</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track status and cleanup progress of your reported waste.
          </p>
        </div>
        <Link
          to="/citizen/dashboard"
          className="bg-[#168A45] hover:bg-[#127339] text-white px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all shadow-xs shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          Report Waste
        </Link>
      </div>

      {/* Filter and Search Controls */}
      <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by ID or area..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-900"
            />
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800 bg-white"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Done</option>
            </select>
          </div>

          {/* Waste Type Filter */}
          <div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800 bg-white"
            >
              <option value="All">All Types</option>
              {ALL_WASTE_TYPES.map((type) => (
                <option key={type.id} value={type.id}>
                  {t(`wasteTypes.${type.id}`, type.name)}
                </option>
              ))}
            </select>
          </div>

          {/* Priority Filter */}
          <div>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800 bg-white"
            >
              <option value="All">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

        </div>
      </div>

      {/* Table Section */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <Loading text="Loading reports..." />
        ) : filteredComplaints.length === 0 ? (
          <EmptyState
            title="No Reports Found"
            description={
              searchTerm || statusFilter !== 'All'
                ? 'Try adjusting your search.'
                : 'You have not submitted any reports yet.'
            }
            actionText="Report Waste"
            onAction={() => navigate('/citizen/dashboard')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 font-bold uppercase text-[11px] bg-slate-50">
                  <th className="py-3.5 px-4">Report #</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredComplaints.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {item.id}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-800">
                      {item.wasteType}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 max-w-[220px] truncate" title={item.location}>
                      {item.location}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                      {item.date}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/citizen/track-complaint/${item.id.replace('#', '')}`}
                          className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs px-3 py-1.5 rounded-lg inline-flex items-center gap-1 border border-emerald-200 transition-colors"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          Track
                        </Link>
                        <button
                          onClick={() => setViewComplaint(item)}
                          className="text-slate-700 hover:text-slate-900 font-semibold px-2 py-1.5 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Details
                        </button>
                        <button
                          onClick={() => setDeleteTarget(item)}
                          className="text-rose-500 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete"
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

      {/* View Modal */}
      <ComplaintDetailsModal
        isOpen={!!viewComplaint}
        onClose={() => setViewComplaint(null)}
        complaint={viewComplaint}
        role="citizen"
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Complaint"
        message={`Are you sure you want to delete complaint ${deleteTarget?.id}? This action cannot be undone.`}
        confirmText="Delete"
        loading={deleting}
      />

    </div>
  );
};

export default MyComplaints;
