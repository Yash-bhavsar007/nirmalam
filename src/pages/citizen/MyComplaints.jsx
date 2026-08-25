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
import { formatDate, formatDateTime } from '../../utils/dateUtils';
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
    const q = searchTerm.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (c.id || c.complaintNumber || '').toLowerCase().includes(q) ||
      (c.location || c.address || '').toLowerCase().includes(q) ||
      (c.description || '').toLowerCase().includes(q) ||
      (c.wasteType || c.category || '').toLowerCase().includes(q);

    const matchesStatus = statusFilter === 'All' || (c.status || '').toLowerCase() === statusFilter.toLowerCase();
    const matchesType = typeFilter === 'All' || (c.wasteType || c.category || '').toLowerCase() === typeFilter.toLowerCase();
    const matchesPriority = priorityFilter === 'All' || (c.priority || '').toLowerCase() === priorityFilter.toLowerCase();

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
    <div className="space-y-6 pb-10 overflow-x-hidden">
      
      {/* Page Header */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight font-heading">
            {t('nav.myComplaints', 'My Reported Grievances')}
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            {t('home.trackComplaintsDesc', 'Monitor real-time status and cleanup progress of your reported garbage spots.')}
          </p>
        </div>
        <Link
          to="/citizen/dashboard"
          className="bg-[#168A45] hover:bg-[#127339] text-white px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all shadow-xs hover:shadow-glow-primary active:scale-[0.99] shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          <span>{t('citizen.quickReport', 'Report Waste')}</span>
        </Link>
      </div>

      {/* Filter and Search Controls */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('common.search', 'Search by ID or area...')}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-900 shadow-2xs font-medium"
            />
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 bg-white shadow-2xs font-semibold"
            >
              <option value="All">{t('common.all', 'All Statuses')}</option>
              <option value="Pending">{t('status.Pending', 'Pending')}</option>
              <option value="In Progress">{t('status.In Progress', 'In Progress')}</option>
              <option value="Completed">{t('status.Completed', 'Completed')}</option>
            </select>
          </div>

          {/* Waste Type Filter */}
          <div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 bg-white shadow-2xs font-semibold"
            >
              <option value="All">{t('common.all', 'All Waste Types')}</option>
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
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 bg-white shadow-2xs font-semibold"
            >
              <option value="All">{t('common.all', 'All Priorities')}</option>
              <option value="High">{t('priority.High', 'High Priority')}</option>
              <option value="Medium">{t('priority.Medium', 'Medium Priority')}</option>
              <option value="Low">{t('priority.Low', 'Low Priority')}</option>
            </select>
          </div>

        </div>
      </div>

      {/* Table & Cards Section */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] p-4 sm:p-5">
        {loading ? (
          <Loading text={t('common.loading', 'Loading reports...')} />
        ) : filteredComplaints.length === 0 ? (
          <EmptyState
            title={t('common.noData', 'No Reports Found')}
            description={
              searchTerm || statusFilter !== 'All'
                ? 'Try adjusting your filter or search query.'
                : 'You have not submitted any reports yet.'
            }
            actionText={t('citizen.quickReport', 'Report Waste')}
            onAction={() => navigate('/citizen/dashboard')}
          />
        ) : (
          <div className="space-y-3">
            {/* 1. MOBILE CARDS (< 640px) */}
            <div className="block sm:hidden space-y-3">
              {filteredComplaints.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setViewComplaint(item)}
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
                    <p className="text-[11px] text-slate-400 font-mono">
                      📅 {formatDate(item.createdAt || item.date)}
                    </p>
                  </div>

                  {item.creditDecision === 'APPROVED' && (
                    <div className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md w-max">
                      🎉 +20 Green Credits Awarded
                    </div>
                  )}
                  {item.creditDecision === 'FRAUD' && (
                    <div className="text-[10px] font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md w-max">
                      ⚠️ -40 Fraud Penalty
                    </div>
                  )}

                  <div
                    className="pt-2 border-t border-slate-200/60 flex items-center justify-end gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Link
                      to={`/citizen/track-complaint/${item.id.replace('#', '')}`}
                      className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs px-3 py-1.5 rounded-xl inline-flex items-center gap-1 border border-emerald-200/80 transition-colors shadow-2xs"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{t('nav.trackComplaint', 'Track')}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setViewComplaint(item)}
                      className="text-slate-700 bg-white hover:bg-slate-100 font-bold px-3 py-1.5 rounded-xl border border-slate-200 text-xs inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-400" />
                      <span>{t('common.view', 'Details')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="text-rose-500 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                      title={t('common.delete', 'Delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* 2. DESKTOP TABLE (>= 640px) */}
            <div className="hidden sm:block overflow-x-auto rounded-2xl border border-slate-200/80">
              <table className="w-full text-left border-collapse text-xs min-w-[620px]">
                <thead>
                  <tr className="border-b border-slate-200/80 text-slate-500 font-bold uppercase text-[10px] tracking-wider bg-slate-50/80">
                    <th className="py-3.5 px-4">{t('tables.complaintId', 'Report ID')}</th>
                    <th className="py-3.5 px-4">{t('tables.category', 'Waste Type')}</th>
                    <th className="py-3.5 px-4">{t('tables.location', 'Location')}</th>
                    <th className="py-3.5 px-4">{t('tables.date', 'Date')}</th>
                    <th className="py-3.5 px-4">{t('tables.status', 'Status')}</th>
                    <th className="py-3.5 px-4 text-right">{t('tables.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredComplaints.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 text-[11px]">
                        {item.id}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        {t(`wasteTypes.${item.wasteType}`, item.wasteType)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 max-w-[220px] truncate font-medium" title={item.location}>
                        {item.location}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap font-medium text-xs">
                        {formatDate(item.createdAt || item.date)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={item.status} />
                        {item.creditDecision === 'APPROVED' && (
                          <span className="block mt-1 text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md w-max">
                            🎉 +20 Credits
                          </span>
                        )}
                        {item.creditDecision === 'FRAUD' && (
                          <span className="block mt-1 text-[10px] font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md w-max">
                            ⚠️ -40 Penalty
                          </span>
                        )}
                        {item.creditDecision === 'REVERSED' && (
                          <span className="block mt-1 text-[10px] font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md w-max">
                            🔄 -20 Reversed
                          </span>
                        )}
                        {item.creditDecision === 'REJECTED' && (
                          <span className="block mt-1 text-[10px] font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md w-max">
                            0 Credits
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/citizen/track-complaint/${item.id.replace('#', '')}`}
                            className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs px-3 py-1.5 rounded-xl inline-flex items-center gap-1 border border-emerald-200/80 transition-colors shadow-2xs"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            <span>{t('nav.trackComplaint', 'Track')}</span>
                          </Link>
                          <button
                            onClick={() => setViewComplaint(item)}
                            className="text-slate-700 hover:text-slate-900 font-bold px-2.5 py-1.5 rounded-xl hover:bg-slate-100 inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-400" />
                            <span>{t('common.view', 'Details')}</span>
                          </button>
                          <button
                            onClick={() => setDeleteTarget(item)}
                            className="text-rose-500 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                            title={t('common.delete', 'Delete')}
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
        title={t('common.delete', 'Delete Complaint')}
        message={`Are you sure you want to delete complaint ${deleteTarget?.id}? This action cannot be undone.`}
        confirmText={t('common.delete', 'Delete')}
        loading={deleting}
      />

    </div>
  );
};

export default MyComplaints;
