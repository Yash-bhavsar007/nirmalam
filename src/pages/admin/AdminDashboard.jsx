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

  // Pending complaints available for assignment
  const unassignedComplaints = complaints.filter(c => !c.assignedDriverName || c.status === 'Pending');

  if (loading) {
    return <Loading text={t('common.loading', 'Loading dashboard...')} />;
  }

  return (
    <div className="space-y-6 pb-12 overflow-x-hidden">
      
      {/* 1. TOP STATISTIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <StatCard
          title={t('admin.totalComplaints', 'Total Complaints')}
          value={total}
          icon={FileText}
          color="green"
        />
        <StatCard
          title={t('admin.pendingReview', 'Pending Review')}
          value={pending}
          icon={Clock}
          color="orange"
        />
        <StatCard
          title={t('admin.activePickups', 'Active Pickups')}
          value={inProgress}
          icon={RotateCw}
          color="blue"
        />
        <StatCard
          title={t('admin.resolvedCleanups', 'Resolved Cleanups')}
          value={completed}
          icon={CheckCircle2}
          color="green"
        />
      </div>

      {/* WASTE HOTSPOTS HIGHLIGHT BANNER */}
      {hotspotSummary && (
        <div className="bg-linear-to-r from-rose-50 via-amber-50/50 to-emerald-50 rounded-3xl p-5 border border-rose-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-rose-500 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
              <Flame className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-extrabold text-slate-900 text-sm font-heading">
                  {t('hotspots.title', 'Active Waste Hotspots Monitored')}
                </h3>
                <span className="bg-rose-100 text-rose-800 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase">
                  {hotspotSummary.highRisk || 0} {t('priority.High', 'Urgent Zones')}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5 font-medium">
                {hotspotSummary.totalHotspots || 0} municipal areas monitored • {hotspotSummary.totalPending || 0} pending complaints in active zones
              </p>
            </div>
          </div>

          <Link
            to="/admin/hotspots"
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            <span>{t('admin.hotspotsModule', 'Open Hotspots Module')}</span>
            <ArrowRight className="w-4 h-4 text-emerald-400" />
          </Link>
        </div>
      )}

      {/* 2. RECENT COMPLAINTS TABLE */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900 tracking-tight font-heading">
            {t('citizen.recentComplaints', 'Recent Complaints')}
          </h2>
          <Link to="/admin/complaints" className="text-xs font-bold text-[#168A45] hover:underline">
            {t('citizen.viewAll', 'View All')}
          </Link>
        </div>

        {complaints.length === 0 ? (
          <div className="text-center py-8 text-slate-400 text-xs font-medium bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
            {t('common.noData', 'No complaints registered in the system yet.')}
          </div>
        ) : (
          <div className="space-y-3">
            {/* 1. Mobile Cards (< 640px) */}
            <div className="block sm:hidden space-y-3">
              {complaints.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  onClick={() => setViewComplaint(item)}
                  className="bg-slate-50/70 p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all space-y-2.5 cursor-pointer"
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
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="truncate max-w-[180px] font-medium" title={item.location}>📍 {item.location}</span>
                    <span className="text-[11px] text-slate-400 font-mono">📅 {item.date}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200/60 flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => setViewComplaint(item)}
                      className="text-[#168A45] hover:text-[#127339] font-bold text-xs hover:underline cursor-pointer"
                    >
                      {t('common.view', 'View Details')} &rarr;
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* 2. Desktop Table (>= 640px) */}
            <div className="hidden sm:block overflow-x-auto rounded-2xl border border-slate-200/80">
              <table className="w-full text-left border-collapse text-xs min-w-[600px]">
                <thead>
                  <tr className="border-b border-slate-200/80 text-slate-500 font-bold uppercase text-[10px] tracking-wider bg-slate-50/80">
                    <th className="py-3 px-4">{t('tables.complaintId', 'ID')}</th>
                    <th className="py-3 px-4">{t('tables.location', 'Location')}</th>
                    <th className="py-3 px-4">{t('tables.category', 'Type')}</th>
                    <th className="py-3 px-4">{t('tables.status', 'Status')}</th>
                    <th className="py-3 px-4">{t('tables.date', 'Date')}</th>
                    <th className="py-3 px-4 text-right">{t('tables.actions', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {complaints.slice(0, 5).map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 text-xs">
                        {item.id}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 font-medium text-xs max-w-[200px] truncate" title={item.location}>
                        {item.location}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-800 text-xs">
                        {t(`wasteTypes.${item.wasteType}`, item.wasteType)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap font-medium text-xs">
                        {item.date}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => setViewComplaint(item)}
                          className="text-[#168A45] hover:text-[#127339] font-semibold text-xs hover:underline cursor-pointer"
                        >
                          {t('common.view', 'View')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 3. TWO-COLUMN BOTTOM SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Card: Worker Dispatch Module Gateway */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-900 tracking-tight font-heading">
                {t('admin.workerDispatchGateway', 'Worker Assignment & Dispatch')}
              </h2>
              <span className="text-xs bg-emerald-50 text-emerald-800 font-bold px-2.5 py-1 rounded-full border border-emerald-200">
                Single Module
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed font-medium mb-4">
              All worker task allocations, route assignments, and busy worker queue management are performed exclusively in the dedicated <strong>Assign Worker</strong> module.
            </p>

            <div className="space-y-2.5 p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200/70 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Pending Complaints Awaiting Dispatch:</span>
                <strong className="font-bold text-emerald-800 font-mono">{unassignedComplaints.length}</strong>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                <span className="text-slate-500 font-medium">Registered Sanitation Workers:</span>
                <strong className="font-bold text-slate-800 font-mono">{drivers.length}</strong>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <Link
              to="/admin/assign-worker"
              className="w-full bg-[#168A45] hover:bg-[#127339] text-white py-3 rounded-xl font-bold text-xs transition-all shadow-xs hover:shadow-glow-primary active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{t('admin.assignWorkerBtn', 'Open Assign Worker Module')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Right Card: Complaints by Type Pie Chart */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <h2 className="text-base font-bold text-slate-900 mb-4 tracking-tight font-heading">
            Complaints by Garbage Category
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
            {/* Pie Chart */}
            <div className="sm:col-span-7 h-48 flex items-center justify-center">
              {total === 0 ? (
                <p className="text-xs text-slate-400 text-center font-medium">{t('common.noData', 'No complaint breakdown data yet.')}</p>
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
                      contentStyle={{ borderRadius: '12px', fontSize: '12px', border: '1px solid #E2E8F0' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Legend List */}
            <div className="sm:col-span-5 space-y-2.5 text-xs font-semibold">
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-md bg-[#3B82F6] shrink-0"></span>
                <span className="text-slate-700">Plastic Waste</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-md bg-[#C25E2B] shrink-0"></span>
                <span className="text-slate-700">General Garbage</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-md bg-[#14B8A6] shrink-0"></span>
                <span className="text-slate-700">Organic Waste</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-md bg-[#EAB308] shrink-0"></span>
                <span className="text-slate-700">Other Types</span>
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
      />

    </div>
  );
};

export default AdminDashboard;
