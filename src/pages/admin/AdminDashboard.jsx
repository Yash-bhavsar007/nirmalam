import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { complaintService } from '../../services/complaintService';
import { driverService } from '../../services/driverService';
import { hotspotService } from '../../services/hotspotService';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import ComplaintDetailsModal from '../../components/ComplaintDetailsModal';
import Loading from '../../components/Loading';
import {
  FileText,
  Clock,
  RotateCw,
  CheckCircle2,
  Flame,
  ArrowRight
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const AdminDashboard = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [complaints, setComplaints] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Quick Assign state
  const [selectedComplaintId, setSelectedComplaintId] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [assigning, setAssigning] = useState(false);

  // View modal state
  const [viewComplaint, setViewComplaint] = useState(null);

  const [dashboardStats, setDashboardStats] = useState(null);
  const [hotspotSummary, setHotspotSummary] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [allComplaints, allDrivers, stats, hotspots] = await Promise.all([
        complaintService.getAllComplaints(),
        driverService.getAllDrivers(),
        complaintService.getStats().catch(() => null),
        hotspotService.getHotspotSummary().catch(() => null)
      ]);
      setComplaints(Array.isArray(allComplaints) ? allComplaints : []);
      setDrivers(Array.isArray(allDrivers) ? allDrivers : []);
      if (stats) setDashboardStats(stats);
      if (hotspots) setHotspotSummary(hotspots);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Stats calculation from live PostgreSQL data
  const total = dashboardStats?.total !== undefined ? dashboardStats.total : complaints.length;
  const pending = dashboardStats?.pending !== undefined ? dashboardStats.pending : complaints.filter(c => c.status === 'Pending').length;
  const inProgress = dashboardStats?.inProgress !== undefined ? dashboardStats.inProgress : complaints.filter(c => c.status === 'In Progress' || c.status === 'Assigned').length;
  const completed = dashboardStats?.completed !== undefined ? dashboardStats.completed : complaints.filter(c => c.status === 'Completed' || c.status === 'Resolved').length;

  // Real chart data for Complaints by Type
  const plasticCount = dashboardStats?.byType?.Plastic ?? complaints.filter(c => c.wasteType?.toLowerCase() === 'plastic').length;
  const garbageCount = dashboardStats?.byType?.Garbage ?? complaints.filter(c => c.wasteType?.toLowerCase() === 'garbage').length;
  const wasteCount = dashboardStats?.byType?.Waste ?? complaints.filter(c => c.wasteType?.toLowerCase() === 'waste').length;
  const otherCount = dashboardStats?.byType?.Other ?? complaints.filter(c => !['plastic', 'garbage', 'waste'].includes(c.wasteType?.toLowerCase())).length;

  const typeData = dashboardStats?.categoryBreakdown || [
    { name: 'Plastic', value: plasticCount, color: '#3B82F6' },
    { name: 'Garbage', value: garbageCount, color: '#C25E2B' },
    { name: 'Waste', value: wasteCount, color: '#14B8A6' },
    { name: 'Other', value: otherCount, color: '#EAB308' }
  ];

  const handleQuickAssign = async (e) => {
    e.preventDefault();
    if (!selectedComplaintId) {
      showToast('Please select a complaint', 'error');
      return;
    }
    if (!selectedDriverId) {
      showToast('Please select a driver', 'error');
      return;
    }

    setAssigning(true);
    try {
      await complaintService.assignDriver(selectedComplaintId, selectedDriverId);
      const driver = drivers.find(d => d.id === selectedDriverId);
      showToast(`Complaint ${selectedComplaintId} assigned to ${driver?.name || 'Driver'}`, 'success');
      setSelectedComplaintId('');
      setSelectedDriverId('');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Assignment failed', 'error');
    } finally {
      setAssigning(false);
    }
  };

  // Pending complaints available for assignment
  const unassignedComplaints = complaints.filter(c => !c.assignedDriverName || c.status === 'Pending');

  if (loading) {
    return <Loading text="Loading dashboard..." />;
  }

  return (
    <div className="space-y-6">
      
      {/* 1. TOP STATISTIC CARDS (Screenshot 5) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title={t('admin.totalComplaints', 'Total Complaints')}
          value={total}
          icon={FileText}
          color="green"
        />
        <StatCard
          title={t('admin.pendingReview', 'Pending')}
          value={pending}
          icon={Clock}
          color="orange"
        />
        <StatCard
          title={t('admin.activePickups', 'In Progress')}
          value={inProgress}
          icon={RotateCw}
          color="blue"
        />
        <StatCard
          title={t('admin.resolvedCleanups', 'Completed')}
          value={completed}
          icon={CheckCircle2}
          color="green"
        />
      </div>

      {/* WASTE HOTSPOTS HIGHLIGHT BANNER */}
      {hotspotSummary && (
        <div className="bg-gradient-to-r from-rose-500/10 via-amber-500/5 to-emerald-500/10 rounded-xl p-4 sm:p-5 border border-rose-200/60 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-rose-500 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
              <Flame className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-extrabold text-slate-900 text-sm">
                  Active Waste Hotspots Monitored
                </h3>
                <span className="bg-rose-100 text-rose-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase">
                  {hotspotSummary.highRisk || 0} Urgent Zones
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {hotspotSummary.totalHotspots || 0} municipal areas monitored • {hotspotSummary.totalPending || 0} pending complaints in active zones
              </p>
            </div>
          </div>

          <Link
            to="/admin/hotspots"
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            <span>Open Hotspots Module</span>
            <ArrowRight className="w-4 h-4 text-emerald-400" />
          </Link>
        </div>
      )}

      {/* 2. RECENT COMPLAINTS TABLE (Screenshot 5) */}
      <div className="bg-white rounded-[10px] p-6 border border-slate-100 shadow-soft">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-800 tracking-tight">
            {t('citizen.recentComplaints', 'Recent Complaints')}
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[11px] bg-slate-50/50">
                <th className="py-3 px-4">{t('nav.complaints', 'ID')}</th>
                <th className="py-3 px-4">{t('citizen.location', 'Location')}</th>
                <th className="py-3 px-4">{t('citizen.wasteType', 'Type')}</th>
                <th className="py-3 px-4">{t('status.Status', 'Status')}</th>
                <th className="py-3 px-4">{t('auth.date', 'Date')}</th>
                <th className="py-3 px-4 text-right">{t('common.action', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {complaints.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-8 text-slate-400 text-xs">
                    {t('common.noData', 'No complaints registered in the system yet.')}
                  </td>
                </tr>
              ) : (
                complaints.slice(0, 5).map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-800">
                      {item.id}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {item.location}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-700">
                      {item.wasteType}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                      {item.date}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setViewComplaint(item)}
                        className="text-[#168A45] hover:text-[#127339] font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        {t('common.view', 'View')}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. TWO-COLUMN BOTTOM SECTION (Screenshot 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Card: Assign Sanitation Worker */}
        <div id="quick-assign-form" className="lg:col-span-5 bg-white rounded-[10px] p-6 border border-slate-100 shadow-soft">
          <h2 className="text-base font-bold text-slate-800 mb-4 tracking-tight">
            Assign Sanitation Worker
          </h2>

          <form onSubmit={handleQuickAssign} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Complaint ID
              </label>
              <select
                value={selectedComplaintId}
                onChange={(e) => setSelectedComplaintId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800 bg-white disabled:bg-slate-50 disabled:text-slate-400"
                disabled={unassignedComplaints.length === 0}
              >
                <option value="">
                  {unassignedComplaints.length === 0 ? '-- No Pending Complaints Available --' : '-- Select Complaint --'}
                </option>
                {unassignedComplaints.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} - {c.location} ({c.wasteType})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Sanitation Worker
              </label>
              <select
                value={selectedDriverId}
                onChange={(e) => setSelectedDriverId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800 bg-white disabled:bg-slate-50 disabled:text-slate-400"
                disabled={drivers.length === 0}
              >
                <option value="">
                  {drivers.length === 0 ? '-- No Registered Sanitation Workers Available --' : '-- Select Sanitation Worker (Free & On Duty Prioritized) --'}
                </option>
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

            <button
              type="submit"
              disabled={assigning || unassignedComplaints.length === 0 || drivers.length === 0}
              className="bg-[#168A45] hover:bg-[#127339] disabled:opacity-50 text-white px-6 py-2.5 rounded-[6px] font-semibold text-xs transition-all shadow-xs flex items-center justify-center gap-1.5"
            >
              {assigning ? 'Assigning...' : 'Assign'}
            </button>
          </form>
        </div>

        {/* Right Card: Complaints by Type Pie Chart */}
        <div className="lg:col-span-7 bg-white rounded-[10px] p-6 border border-slate-100 shadow-soft">
          <h2 className="text-base font-bold text-slate-800 mb-4 tracking-tight">
            Complaints by Type
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
            {/* Pie Chart */}
            <div className="sm:col-span-7 h-48 flex items-center justify-center">
              {total === 0 ? (
                <p className="text-xs text-slate-400 text-center">No complaint breakdown data yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={typeData}
                      cx="50%"
                      cy="50%"
                      outerRadius={75}
                      dataKey="value"
                    >
                      {typeData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, name) => [`${val} reports`, name]}
                      contentStyle={{ borderRadius: '8px', fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Legend List (Matching Screenshot 5) */}
            <div className="sm:col-span-5 space-y-2.5 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-xs bg-[#3B82F6] shrink-0"></span>
                <span className="text-slate-700 font-medium">Plastic</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-xs bg-[#C25E2B] shrink-0"></span>
                <span className="text-slate-700 font-medium">Garbage</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-xs bg-[#14B8A6] shrink-0"></span>
                <span className="text-slate-700 font-medium">Waste</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-xs bg-[#EAB308] shrink-0"></span>
                <span className="text-slate-700 font-medium">Other</span>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Complaint Modal */}
      <ComplaintDetailsModal
        isOpen={!!viewComplaint}
        onClose={() => setViewComplaint(null)}
        complaint={viewComplaint}
        role="admin"
        onAssignClick={(c) => {
          setViewComplaint(null);
          setSelectedComplaintId(c.id);
          showToast(`Selected complaint ${c.id} for quick assignment`, 'info');
          const assignSection = document.getElementById('quick-assign-form');
          if (assignSection) {
            assignSection.scrollIntoView({ behavior: 'smooth' });
          }
        }}
      />

    </div>
  );
};

export default AdminDashboard;
