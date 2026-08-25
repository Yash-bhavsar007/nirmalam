import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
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
import { formatDate, formatDateTime } from '../../utils/dateUtils';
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
  const [creditFilter, setCreditFilter] = useState('All');

  // Modals
  const [viewTarget, setViewTarget] = useState(null);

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

    let matchesCredit = true;
    if (creditFilter === 'Pending') {
      matchesCredit = !c.creditDecision && (c.status === 'Completed' || !!c.proofUrl);
    } else if (creditFilter === 'Approved') {
      matchesCredit = c.creditDecision === 'APPROVED';
    } else if (creditFilter === 'Rejected') {
      matchesCredit = c.creditDecision === 'REJECTED';
    } else if (creditFilter === 'Fraud') {
      matchesCredit = c.creditDecision === 'FRAUD';
    } else if (creditFilter === 'Reversed') {
      matchesCredit = c.creditDecision === 'REVERSED';
    }

    return matchesSearch && matchesStatus && matchesType && matchesPriority && matchesCredit;
  });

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
    <div className="space-y-6 pb-12 overflow-x-hidden">
      
      {/* Page Header */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight font-heading">
            {t('nav.complaints', 'Complaints Management')}
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Total {complaints.length} registered municipal complaints recorded across all city zones.
          </p>
        </div>
        <button
          onClick={fetchData}
          className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors self-start sm:self-auto cursor-pointer shadow-2xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t('common.refresh', 'Refresh List')}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('common.search', 'Search ID, area, worker...')}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-900 font-medium shadow-2xs"
            />
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 bg-white font-semibold shadow-2xs"
            >
              <option value="All">{t('common.all', 'All Statuses')}</option>
              <option value="Pending">{t('status.Pending', 'Pending')}</option>
              <option value="In Progress">{t('status.In Progress', 'In Progress')}</option>
              <option value="Completed">{t('status.Completed', 'Completed')}</option>
            </select>
          </div>

          <div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 bg-white font-semibold shadow-2xs"
            >
              <option value="All">{t('common.all', 'All Waste Types')}</option>
              <option value="Plastic">{t('wasteTypes.Plastic', 'Plastic')}</option>
              <option value="Garbage">{t('wasteTypes.Garbage', 'Garbage')}</option>
              <option value="Waste">{t('wasteTypes.Organic', 'Waste')}</option>
              <option value="Other">{t('wasteTypes.Other', 'Other')}</option>
            </select>
          </div>

          <div>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 bg-white font-semibold shadow-2xs"
            >
              <option value="All">{t('common.all', 'All Priorities')}</option>
              <option value="High">{t('priority.High', 'High')}</option>
              <option value="Medium">{t('priority.Medium', 'Medium')}</option>
              <option value="Low">{t('priority.Low', 'Low')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Complaints Table & Cards */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] p-4 sm:p-5">
        {loading ? (
          <Loading text={t('common.loading', 'Loading all city complaints...')} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={t('common.noData', 'No Complaints Found')}
            description="Try changing your search keywords or filter values."
          />
        ) : (
          <div className="space-y-3">
            {/* 1. MOBILE CARDS (< 640px) */}
            <div className="block sm:hidden space-y-3">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setViewTarget(item)}
                  className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all space-y-3 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono font-bold text-xs text-slate-900">{item.id}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-white text-slate-700 font-semibold border border-slate-200/80 truncate">
                        {t(`wasteTypes.${item.wasteType}`, item.wasteType)}
                      </span>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <p className="truncate font-medium" title={item.location}>
                      📍 {item.location}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                      <span>📅 {item.date}</span>
                      <StatusBadge status={item.priority} />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Worker:</span>
                    {(item.assignedWorkerName || item.assignedDriverName) ? (
                      <span className="font-bold text-slate-800 truncate max-w-[140px]">{item.assignedWorkerName || item.assignedDriverName}</span>
                    ) : (
                      <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-semibold text-[10px]">Unassigned</span>
                    )}
                  </div>

                  {item.creditDecision === 'APPROVED' && (
                    <div className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md w-max">
                      🎉 +20 Green Credits Awarded
                    </div>
                  )}

                  <div
                    className="pt-2 border-t border-slate-200/60 flex items-center justify-end gap-2 flex-wrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setViewTarget(item)}
                      className="text-slate-700 bg-white hover:bg-slate-100 font-bold px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-400" />
                      <span>{t('common.view', 'View')}</span>
                    </button>

                    <Link
                      to={`/admin/assign-worker?complaintId=${encodeURIComponent(item.id)}`}
                      className="text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200/80 font-bold px-2.5 py-1.5 rounded-xl text-xs inline-flex items-center gap-1 transition-colors shadow-2xs"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{t('admin.assignWorkerBtn', 'Assign')}</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setStatusChangeTarget(item);
                        setNewStatus(item.status);
                      }}
                      className="text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 font-bold px-2.5 py-1.5 rounded-xl text-xs inline-flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      <span>{t('tables.status', 'Status')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="text-rose-500 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                      title={t('common.delete', 'Delete complaint')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* 2. DESKTOP TABLE (>= 640px) */}
            <div className="hidden sm:block overflow-x-auto rounded-2xl border border-slate-200/80">
              <table className="w-full text-left border-collapse text-xs min-w-[680px]">
                <thead>
                  <tr className="border-b border-slate-200/80 text-slate-500 font-bold uppercase text-[10px] tracking-wider bg-slate-50/80">
                    <th className="py-3.5 px-4">{t('tables.complaintId', 'Complaint ID')}</th>
                    <th className="py-3.5 px-4">{t('tables.location', 'Location')}</th>
                    <th className="py-3.5 px-4">{t('tables.category', 'Garbage Type')}</th>
                    <th className="py-3.5 px-4">{t('tables.priority', 'Priority')}</th>
                    <th className="py-3.5 px-4">{t('tables.status', 'Status')}</th>
                    <th className="py-3.5 px-4">{t('tables.date', 'Reported Date')}</th>
                    <th className="py-3.5 px-4">{t('tables.worker', 'Assigned Worker')}</th>
                    <th className="py-3.5 px-4 text-right">{t('tables.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 text-[11px]">
                        {item.id}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 max-w-[180px] truncate font-medium" title={item.location}>
                        {item.location}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        {t(`wasteTypes.${item.wasteType}`, item.wasteType)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={item.priority} />
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={item.status} />
                        {item.creditDecision === 'APPROVED' && (
                          <span className="block mt-1 text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md w-max">
                            +20 Credits
                          </span>
                        )}
                        {item.creditDecision === 'FRAUD' && (
                          <span className="block mt-1 text-[10px] font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md w-max">
                            -40 Penalty
                          </span>
                        )}
                        {item.creditDecision === 'REVERSED' && (
                          <span className="block mt-1 text-[10px] font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md w-max">
                            -20 Reversed
                          </span>
                        )}
                        {item.creditDecision === 'REJECTED' && (
                          <span className="block mt-1 text-[10px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md w-max">
                            0 Rejected
                          </span>
                        )}
                        {!item.creditDecision && (item.status === 'Completed' || item.proofUrl) && (
                          <span className="block mt-1 text-[10px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md w-max animate-pulse">
                            ⏳ Review Credits
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap font-medium text-xs">
                        {formatDate(item.createdAt || item.date)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">
                        {(item.assignedWorkerName || item.assignedDriverName) ? (
                          <span className="font-bold text-slate-800">{item.assignedWorkerName || item.assignedDriverName}</span>
                        ) : (
                          <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-semibold text-[10px]">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setViewTarget(item)}
                            className="text-slate-700 hover:text-slate-900 font-bold px-2.5 py-1.5 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-400" />
                            <span>{t('common.view', 'View')}</span>
                          </button>

                          <Link
                            to={`/admin/assign-worker?complaintId=${encodeURIComponent(item.id)}`}
                            className="text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200/80 font-bold px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
                            title="Assign in Assign Worker module"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>{t('admin.assignWorkerBtn', 'Assign')}</span>
                          </Link>

                          <button
                            onClick={() => {
                              setStatusChangeTarget(item);
                              setNewStatus(item.status);
                            }}
                            className="text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 font-bold px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
                            title="Override status"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>{t('tables.status', 'Status')}</span>
                          </button>

                          <button
                            onClick={() => setDeleteTarget(item)}
                            className="text-rose-500 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title={t('common.delete', 'Delete complaint')}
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
          </div>
        )}
      </div>

      {/* View Details Modal */}
      <ComplaintDetailsModal
        isOpen={!!viewTarget}
        onClose={() => setViewTarget(null)}
        complaint={viewTarget}
        role="admin"
        onUpdate={fetchData}
      />

      {/* Status Override Modal */}
      <Modal
        isOpen={!!statusChangeTarget}
        onClose={() => setStatusChangeTarget(null)}
        title={`Change Status - ${statusChangeTarget?.id}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleStatusChangeSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('tables.status', 'New Status')}</label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 bg-white font-semibold shadow-2xs"
            >
              <option value="Pending">{t('status.Pending', 'Pending')}</option>
              <option value="In Progress">{t('status.In Progress', 'In Progress')}</option>
              <option value="Completed">{t('status.Completed', 'Completed')}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('citizen.description', 'Admin Remarks (Optional)')}</label>
            <textarea
              value={statusRemarks}
              onChange={(e) => setStatusRemarks(e.target.value)}
              rows={2}
              placeholder={t('modals.statusRemarksPlaceholder', 'e.g. Priority dispatch escalated.')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 shadow-2xs font-medium resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3.5 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setStatusChangeTarget(null)}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
            >
              {t('common.cancel', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={updatingStatus}
              className="px-4 py-2 text-xs font-bold text-white bg-[#168A45] hover:bg-[#127339] rounded-xl shadow-xs cursor-pointer hover:shadow-md transition-all"
            >
              {updatingStatus ? t('common.loading', 'Updating...') : 'Save Status'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title={t('common.delete', 'Delete Complaint')}
        message={`Are you sure you want to delete complaint ${deleteTarget?.id}?`}
        confirmText={t('common.delete', 'Delete')}
        loading={deleting}
      />

    </div>
  );
};

export default Complaints;
