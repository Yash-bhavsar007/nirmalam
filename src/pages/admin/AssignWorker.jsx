import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { complaintService } from '../../services/complaintService';
import { workerService } from '../../services/workerService';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import StatusBadge from '../../components/StatusBadge';
import Loading from '../../components/Loading';
import UserAvatar from '../../components/UserAvatar';
import EmptyState from '../../components/EmptyState';
import ConfirmDialog from '../../components/ConfirmDialog';
import {
  Users,
  MapPin,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  Zap,
  Filter,
  UserCheck,
  UserX,
  Search,
  CheckSquare,
  Square,
  ArrowRight,
  RefreshCw,
  Layers,
  Calendar,
  AlertTriangle,
  RotateCcw,
  Check,
  X
} from 'lucide-react';

const AssignWorker = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // Active Tab: 'pending_dispatch' | 'active_assignments'
  const [activeTab, setActiveTab] = useState('pending_dispatch');

  const [complaints, setComplaints] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Selection states for Dispatch Tab
  const [selectedComplaintIds, setSelectedComplaintIds] = useState([]);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [workerFilterTab, setWorkerFilterTab] = useState('free'); // 'free' | 'busy' | 'all' | 'offduty'
  const [complaintSearch, setComplaintSearch] = useState('');
  const [complaintPriorityFilter, setComplaintPriorityFilter] = useState('All');
  const [workerSearch, setWorkerSearch] = useState('');
  const [dispatching, setDispatching] = useState(false);
  const [showDispatchConfirm, setShowDispatchConfirm] = useState(false);

  // States for Active Assignments Tab (Reassign & Unassign)
  const [activeSearch, setActiveSearch] = useState('');
  const [reassignTarget, setReassignTarget] = useState(null); // complaint object
  const [newReassignWorkerId, setNewReassignWorkerId] = useState('');
  const [reassigning, setReassigning] = useState(false);
  const [unassignTarget, setUnassignTarget] = useState(null); // complaint object
  const [unassigning, setUnassigning] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [allComplaints, allWorkers] = await Promise.all([
        complaintService.getAllComplaints(),
        workerService.getAllWorkers()
      ]);
      setComplaints(Array.isArray(allComplaints) ? allComplaints : []);
      setWorkers(Array.isArray(allWorkers) ? allWorkers : []);
    } catch {
      showToast('Error loading complaints and sanitation worker rosters', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle URL Query Params (e.g. ?complaintId=CM20260001 or ?workerId=WRK-001)
  useEffect(() => {
    const qComplaint = searchParams.get('complaintId');
    const qWorker = searchParams.get('workerId');
    const qTab = searchParams.get('tab');

    if (qTab === 'active') {
      setActiveTab('active_assignments');
    }
    if (qComplaint) {
      setSelectedComplaintIds([qComplaint]);
    }
    if (qWorker) {
      setSelectedWorkerId(qWorker);
    }
  }, [searchParams]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  // Categorize workers
  const { freeOnDutyWorkers, busyWorkers, offDutyWorkers, allSortedWorkers } = useMemo(() => {
    const free = [];
    const busy = [];
    const offDuty = [];

    workers.forEach(w => {
      const isOnDuty = w.status === 'Active' || w.status === 'On Duty';
      const activeCount = parseInt(w.activeTasks, 10) || 0;

      if (!isOnDuty) {
        offDuty.push({ ...w, isOnDuty: false, isFree: false, activeTasksCount: activeCount });
      } else if (activeCount === 0) {
        free.push({ ...w, isOnDuty: true, isFree: true, activeTasksCount: 0 });
      } else {
        busy.push({ ...w, isOnDuty: true, isFree: false, activeTasksCount: activeCount });
      }
    });

    free.sort((a, b) => (parseInt(b.completedTasks, 10) || 0) - (parseInt(a.completedTasks, 10) || 0));
    busy.sort((a, b) => a.activeTasksCount - b.activeTasksCount);

    return {
      freeOnDutyWorkers: free,
      busyWorkers: busy,
      offDutyWorkers: offDuty,
      allSortedWorkers: [...free, ...busy, ...offDuty]
    };
  }, [workers]);

  // Filter pending complaints
  const pendingComplaints = useMemo(() => {
    return complaints.filter(c => {
      const isPending = c.status === 'Pending' || (!c.assignedWorkerName && !c.assignedDriverName && c.status !== 'Completed');
      const q = complaintSearch.toLowerCase();
      const matchesSearch =
        !q ||
        (c.id || '').toLowerCase().includes(q) ||
        (c.wasteType || '').toLowerCase().includes(q) ||
        (c.location || '').toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q);

      const matchesPriority =
        complaintPriorityFilter === 'All' ||
        (c.priority || '').toLowerCase() === complaintPriorityFilter.toLowerCase();

      return isPending && matchesSearch && matchesPriority;
    });
  }, [complaints, complaintSearch, complaintPriorityFilter]);

  // Filter assigned/active complaints
  const assignedComplaints = useMemo(() => {
    return complaints.filter(c => {
      const isAssigned = (c.assignedWorkerName || c.assignedDriverName || c.assigned_driver_id) && c.status !== 'Completed';
      const q = activeSearch.toLowerCase();
      const matchesSearch =
        !q ||
        (c.id || '').toLowerCase().includes(q) ||
        (c.wasteType || '').toLowerCase().includes(q) ||
        (c.location || '').toLowerCase().includes(q) ||
        (c.assignedWorkerName || c.assignedDriverName || '').toLowerCase().includes(q) ||
        (c.assignedWorkerId || c.assignedDriverId || '').toLowerCase().includes(q);

      return isAssigned && matchesSearch;
    });
  }, [complaints, activeSearch]);

  // Filtered workers in Roster
  const displayedWorkers = useMemo(() => {
    let pool = allSortedWorkers;
    if (workerFilterTab === 'free') pool = freeOnDutyWorkers;
    else if (workerFilterTab === 'busy') pool = busyWorkers;
    else if (workerFilterTab === 'offduty') pool = offDutyWorkers;

    if (!workerSearch.trim()) return pool;
    const q = workerSearch.toLowerCase();
    return pool.filter(w =>
      (w.name || '').toLowerCase().includes(q) ||
      (w.id || '').toLowerCase().includes(q) ||
      (w.zone || '').toLowerCase().includes(q)
    );
  }, [allSortedWorkers, freeOnDutyWorkers, busyWorkers, offDutyWorkers, workerFilterTab, workerSearch]);

  const selectedWorkerObj = useMemo(() => {
    return workers.find(w => w.id === selectedWorkerId || w.userId === selectedWorkerId || String(w.dbId) === selectedWorkerId);
  }, [workers, selectedWorkerId]);

  // Toggle selection for complaint checkbox
  const handleToggleComplaint = (id) => {
    setSelectedComplaintIds(prev => {
      if (prev.includes(id)) return prev.filter(item => item !== id);
      return [...prev, id];
    });
  };

  const handleSelectAllPending = () => {
    if (selectedComplaintIds.length === pendingComplaints.length) {
      setSelectedComplaintIds([]);
    } else {
      setSelectedComplaintIds(pendingComplaints.map(c => c.id));
    }
  };

  // Auto-select best free worker
  const handleAutoSelectFreeWorker = () => {
    if (freeOnDutyWorkers.length > 0) {
      setSelectedWorkerId(freeOnDutyWorkers[0].id);
      showToast(`Selected top available worker: ${freeOnDutyWorkers[0].name} (Free & On Duty)`, 'info');
    } else if (busyWorkers.length > 0) {
      setSelectedWorkerId(busyWorkers[0].id);
      showToast(`Selected least busy worker: ${busyWorkers[0].name}`, 'info');
    } else {
      showToast('No on-duty sanitation workers currently available', 'error');
    }
  };

  // Submit Batch / Single Assignment
  const handleConfirmDispatch = async () => {
    setShowDispatchConfirm(false);
    if (selectedComplaintIds.length === 0 || !selectedWorkerId) return;

    setDispatching(true);
    try {
      if (selectedComplaintIds.length === 1) {
        await complaintService.assignWorker(selectedComplaintIds[0], selectedWorkerId);
        showToast(`Complaint ${selectedComplaintIds[0]} assigned to ${selectedWorkerObj?.name}!`, 'success');
      } else {
        await complaintService.batchAssignWorker(selectedComplaintIds, selectedWorkerId);
        showToast(`Assigned ${selectedComplaintIds.length} complaints to ${selectedWorkerObj?.name}!`, 'success');
      }

      setSelectedComplaintIds([]);
      setSelectedWorkerId('');
      await fetchData();
    } catch (err) {
      showToast(err.message || 'Failed to dispatch tasks', 'error');
    } finally {
      setDispatching(false);
    }
  };

  // Submit Reassignment
  const handleReassignSubmit = async (e) => {
    e.preventDefault();
    if (!reassignTarget || !newReassignWorkerId) {
      showToast('Please select a replacement sanitation worker', 'error');
      return;
    }

    setReassigning(true);
    try {
      await complaintService.assignWorker(reassignTarget.id, newReassignWorkerId);
      const newWorker = workers.find(w => w.id === newReassignWorkerId);
      showToast(`Complaint ${reassignTarget.id} successfully reassigned to ${newWorker?.name || 'new worker'}!`, 'success');
      setReassignTarget(null);
      setNewReassignWorkerId('');
      await fetchData();
    } catch (err) {
      showToast(err.message || 'Failed to reassign worker', 'error');
    } finally {
      setReassigning(false);
    }
  };

  // Submit Unassignment (Remove Worker)
  const handleConfirmUnassign = async () => {
    if (!unassignTarget) return;

    setUnassigning(true);
    try {
      await complaintService.unassignWorker(unassignTarget.id);
      showToast(`Worker assignment removed for ${unassignTarget.id}. Complaint returned to Pending pool.`, 'info');
      setUnassignTarget(null);
      await fetchData();
    } catch (err) {
      showToast(err.message || 'Failed to remove worker assignment', 'error');
    } finally {
      setUnassigning(false);
    }
  };

  if (loading) {
    return <Loading text="Loading centralized worker dispatch & assignment module..." />;
  }

  return (
    <div className="space-y-6 pb-12">
      
      {/* 1. TOP HEADER & SUMMARY METRICS */}
      <div className="bg-white rounded-[12px] p-6 border border-slate-100 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-[#168A45]" />
            Sanitation Worker Assignment & Dispatch Desk
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Centralized hub to assign pending cleaning grievances, manage active tasks, reassign routes, or unassign workers.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-3 py-2 text-xs font-semibold rounded-[8px] border border-slate-200 text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-emerald-600' : ''}`} />
            Refresh
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs bg-[#EAF7EE] text-[#168A45] font-bold px-3 py-1.5 rounded-full border border-emerald-200">
              {pendingComplaints.length} Pending Complaints
            </span>
            <span className="text-xs bg-sky-50 text-sky-800 font-bold px-3 py-1.5 rounded-full border border-sky-200">
              {assignedComplaints.length} Active Tasks
            </span>
          </div>
        </div>
      </div>

      {/* 2. TAB TOGGLES */}
      <div className="flex bg-slate-100 p-1 rounded-[10px] max-w-lg">
        <button
          onClick={() => setActiveTab('pending_dispatch')}
          className={`flex-1 py-2.5 px-4 rounded-[8px] text-xs font-bold transition-all flex items-center justify-center gap-2 ${
            activeTab === 'pending_dispatch'
              ? 'bg-white text-[#168A45] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          Assign Pending Complaints ({pendingComplaints.length})
        </button>

        <button
          onClick={() => setActiveTab('active_assignments')}
          className={`flex-1 py-2.5 px-4 rounded-[8px] text-xs font-bold transition-all flex items-center justify-center gap-2 ${
            activeTab === 'active_assignments'
              ? 'bg-white text-[#168A45] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Active Assignments ({assignedComplaints.length})
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: ASSIGN PENDING COMPLAINTS (SINGLE & BATCH DISPATCH)                */}
      {/* ========================================================================= */}
      {activeTab === 'pending_dispatch' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left 5 Cols: Pending Complaints Pool with Checkboxes */}
          <div className="lg:col-span-5 bg-white rounded-[12px] p-5 border border-slate-100 shadow-soft space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#168A45] flex items-center justify-center font-bold text-xs">
                    1
                  </span>
                  Select Complaints
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Pick one or multiple complaints to assign.
                </p>
              </div>

              {pendingComplaints.length > 0 && (
                <button
                  type="button"
                  onClick={handleSelectAllPending}
                  className="text-xs text-[#168A45] hover:underline font-bold inline-flex items-center gap-1"
                >
                  {selectedComplaintIds.length === pendingComplaints.length ? 'Deselect All' : 'Select All'}
                </button>
              )}
            </div>

            {/* Search & Priority Filter */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-2 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={complaintSearch}
                  onChange={(e) => setComplaintSearch(e.target.value)}
                  placeholder="Search pending complaints..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-[6px] border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#168A45]"
                />
              </div>

              <div>
                <select
                  value={complaintPriorityFilter}
                  onChange={(e) => setComplaintPriorityFilter(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-[6px] border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-[#168A45]"
                >
                  <option value="All">All Priorities</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>

            {/* Complaints Checkbox List */}
            <div className="max-h-[460px] overflow-y-auto space-y-2 pr-1">
              {pendingComplaints.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-[8px] border border-dashed border-slate-200 text-xs text-slate-400">
                  No pending complaints waiting for assignment.
                </div>
              ) : (
                pendingComplaints.map((c) => {
                  const isChecked = selectedComplaintIds.includes(c.id);

                  return (
                    <div
                      key={c.id}
                      onClick={() => handleToggleComplaint(c.id)}
                      className={`p-3.5 rounded-[8px] border cursor-pointer transition-all space-y-2 ${
                        isChecked
                          ? 'bg-[#EAF7EE] border-[#168A45] shadow-xs ring-1 ring-[#168A45]'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleComplaint(c.id)}
                            className="rounded text-[#168A45] focus:ring-[#168A45]"
                          />
                          <span className="font-bold text-xs text-slate-900">{c.id}</span>
                        </div>
                        <StatusBadge status={c.priority} />
                      </div>

                      <div className="text-[11px] text-slate-600 space-y-0.5 pl-5">
                        <p><strong>Category:</strong> {c.wasteType || c.category}</p>
                        <p className="flex items-center gap-1 text-slate-500 truncate">
                          <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span className="truncate">{c.location || c.address}</span>
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Selected Counter */}
            <div className="p-2.5 bg-slate-50 rounded-[8px] border border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-600">Selected for Assignment:</span>
              <strong className="text-emerald-700 font-bold">
                {selectedComplaintIds.length} Complaints
              </strong>
            </div>
          </div>

          {/* Right 7 Cols: Worker Roster Selection & Dispatch */}
          <div className="lg:col-span-7 bg-white rounded-[12px] p-5 sm:p-6 border border-slate-100 shadow-soft space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#168A45] flex items-center justify-center font-bold text-xs">
                      2
                    </span>
                    Select Sanitation Worker
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Choose an on-duty worker to receive the selected complaints.
                  </p>
                </div>

                {freeOnDutyWorkers.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAutoSelectFreeWorker}
                    className="text-[11px] font-bold text-[#168A45] hover:text-[#127339] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors self-start sm:self-auto"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    Auto-Select Top Free Worker
                  </button>
                )}
              </div>

              {/* Filter Tabs & Search */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-[8px] text-xs font-semibold w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setWorkerFilterTab('free')}
                    className={`px-3 py-1 rounded-[6px] transition-all flex items-center gap-1 ${
                      workerFilterTab === 'free' ? 'bg-[#168A45] text-white shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-300"></span>
                    Free ({freeOnDutyWorkers.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setWorkerFilterTab('busy')}
                    className={`px-3 py-1 rounded-[6px] transition-all flex items-center gap-1 ${
                      workerFilterTab === 'busy' ? 'bg-slate-800 text-white shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                    Busy ({busyWorkers.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setWorkerFilterTab('all')}
                    className={`px-3 py-1 rounded-[6px] transition-all ${
                      workerFilterTab === 'all' ? 'bg-slate-800 text-white shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All ({workers.length})
                  </button>
                </div>

                <div className="relative w-full sm:w-48">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={workerSearch}
                    onChange={(e) => setWorkerSearch(e.target.value)}
                    placeholder="Search worker..."
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-[6px] border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#168A45]"
                  />
                </div>
              </div>

              {/* Workers Grid / Cards */}
              <div className="max-h-[380px] overflow-y-auto space-y-2 pr-1">
                {displayedWorkers.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 rounded-[8px] border border-dashed border-slate-200 text-xs text-slate-400">
                    No sanitation workers found in this category.
                  </div>
                ) : (
                  displayedWorkers.map((w) => {
                    const isSelected = selectedWorkerId === w.id || selectedWorkerId === w.userId || String(selectedWorkerId) === String(w.dbId);
                    const isFree = w.isOnDuty && w.activeTasksCount === 0;

                    return (
                      <div
                        key={w.id}
                        onClick={() => setSelectedWorkerId(w.id)}
                        className={`p-3 rounded-[8px] border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-[#EAF7EE] border-[#168A45] ring-2 ring-[#168A45] shadow-xs'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <UserAvatar user={w} size="sm" className="w-8 h-8 text-xs shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-xs text-slate-900 truncate">{w.name}</h4>
                              <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase ${
                                isFree ? 'bg-emerald-100 text-emerald-800' : w.isOnDuty ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                              }`}>
                                {isFree ? 'Free & On Duty' : w.isOnDuty ? `${w.activeTasksCount} Active Tasks` : 'Off Duty'}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500 font-mono mt-0.5 truncate">
                              {w.id} • {w.zone || 'Central Zone'} • {w.completedTasks || 0} completed
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isSelected && <Check className="w-4 h-4 text-[#168A45]" />}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

            </div>

            {/* Bottom Dispatch Action Button */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                {selectedWorkerObj ? (
                  <span>
                    Assign to: <strong className="text-slate-900">{selectedWorkerObj.name}</strong> ({selectedComplaintIds.length} tasks selected)
                  </span>
                ) : (
                  <span className="text-slate-400">Please select a worker to proceed</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (selectedComplaintIds.length === 0) {
                    showToast('Please select at least one pending complaint', 'error');
                    return;
                  }
                  if (!selectedWorkerId) {
                    showToast('Please select a sanitation worker', 'error');
                    return;
                  }
                  setShowDispatchConfirm(true);
                }}
                disabled={dispatching || selectedComplaintIds.length === 0 || !selectedWorkerId}
                className="bg-[#168A45] hover:bg-[#127339] text-white px-7 py-2.5 rounded-[8px] text-xs font-bold inline-flex items-center gap-2 shadow-xs transition-all disabled:opacity-50 w-full sm:w-auto justify-center"
              >
                <CheckCircle2 className="w-4 h-4" />
                {dispatching ? 'Assigning...' : `Assign ${selectedComplaintIds.length} Task(s)`}
              </button>
            </div>

          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: ACTIVE ASSIGNMENTS & REASSIGNMENT DESK                             */}
      {/* ========================================================================= */}
      {activeTab === 'active_assignments' && (
        <div className="space-y-4">
          
          {/* Search Header */}
          <div className="bg-white rounded-[10px] p-4 border border-slate-100 shadow-soft flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={activeSearch}
                onChange={(e) => setActiveSearch(e.target.value)}
                placeholder="Search assigned complaint or worker name..."
                className="w-full pl-9 pr-3 py-2 rounded-[8px] border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#168A45]"
              />
            </div>

            <span className="text-xs text-slate-500">
              Showing <strong>{assignedComplaints.length} active assignments</strong>
            </span>
          </div>

          {/* Active Assignments Table */}
          <div className="bg-white rounded-[10px] border border-slate-100 shadow-soft overflow-hidden">
            {assignedComplaints.length === 0 ? (
              <EmptyState
                title="No Active Assignments Found"
                description={
                  activeSearch
                    ? 'No assigned complaints match your search query.'
                    : 'There are currently no active worker assignments. All assigned tasks are resolved!'
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[11px] bg-slate-50/60">
                      <th className="py-3.5 px-4">Complaint</th>
                      <th className="py-3.5 px-4">Category & Location</th>
                      <th className="py-3.5 px-4">Priority</th>
                      <th className="py-3.5 px-4">Assigned Sanitation Worker</th>
                      <th className="py-3.5 px-4">Task Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {assignedComplaints.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                        
                        <td className="py-3.5 px-4 font-bold text-slate-900 whitespace-nowrap">
                          {c.id}
                        </td>

                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="font-semibold text-slate-800">{c.wasteType || c.category}</p>
                          <p className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                            {c.location || c.address}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StatusBadge status={c.priority} />
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <UserAvatar
                              user={{ name: c.assignedWorkerName || c.assignedDriverName }}
                              size="sm"
                              className="w-7 h-7 text-[10px]"
                            />
                            <div>
                              <p className="font-bold text-slate-900">{c.assignedWorkerName || c.assignedDriverName || 'Assigned Worker'}</p>
                              <p className="text-[10px] text-slate-400 font-mono">{c.assignedWorkerId || c.assignedDriverId || 'WRK'}</p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StatusBadge status={c.status} />
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setReassignTarget(c);
                              setNewReassignWorkerId('');
                            }}
                            className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 rounded-[6px] border border-emerald-200 inline-flex items-center gap-1 transition-colors"
                          >
                            <RotateCcw className="w-3 h-3 text-emerald-600" />
                            Reassign
                          </button>

                          <button
                            type="button"
                            onClick={() => setUnassignTarget(c)}
                            className="px-2.5 py-1 text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-[6px] border border-rose-200 inline-flex items-center gap-1 transition-colors"
                          >
                            <UserX className="w-3 h-3 text-rose-600" />
                            Unassign
                          </button>
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* REASSIGN WORKER MODAL                                                     */}
      {/* ========================================================================= */}
      {reassignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-[14px] max-w-lg w-full border border-slate-100 shadow-2xl overflow-hidden animate-in zoom-in-95">
            
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-emerald-600" />
                <h3 className="font-bold text-sm text-slate-900">Reassign Sanitation Worker</h3>
              </div>
              <button
                onClick={() => setReassignTarget(null)}
                className="p-1 rounded text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReassignSubmit} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-[8px] border border-slate-200 space-y-1">
                <p><strong>Complaint:</strong> {reassignTarget.id} ({reassignTarget.wasteType})</p>
                <p><strong>Currently Assigned:</strong> {reassignTarget.assignedWorkerName || reassignTarget.assignedDriverName || 'Worker'}</p>
                <p className="text-slate-500">Location: {reassignTarget.location}</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Select New Sanitation Worker *
                </label>
                <select
                  value={newReassignWorkerId}
                  onChange={(e) => setNewReassignWorkerId(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-[8px] border border-slate-200 text-xs text-slate-800 bg-white focus:ring-2 focus:ring-[#168A45]"
                >
                  <option value="">-- Choose New Sanitation Worker --</option>
                  {workers.map(w => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.id}) - [{w.status === 'Active' ? 'Active / On Duty' : w.status}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReassignTarget(null)}
                  className="px-4 py-2 rounded-[8px] border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reassigning || !newReassignWorkerId}
                  className="bg-[#168A45] hover:bg-[#127339] text-white px-5 py-2 rounded-[8px] font-bold"
                >
                  {reassigning ? 'Reassigning...' : 'Confirm Reassignment'}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* UNASSIGN CONFIRMATION DIALOG                                              */}
      {/* ========================================================================= */}
      <ConfirmDialog
        isOpen={Boolean(unassignTarget)}
        onClose={() => setUnassignTarget(null)}
        onConfirm={handleConfirmUnassign}
        title="Unassign Sanitation Worker"
        message={
          unassignTarget
            ? `Are you sure you want to remove ${unassignTarget.assignedWorkerName || 'the assigned worker'} from complaint ${unassignTarget.id}? The complaint status will revert back to 'Pending' in the queue.`
            : ''
        }
        confirmText="Yes, Unassign Worker"
        loading={unassigning}
        danger={true}
      />

      {/* ========================================================================= */}
      {/* DISPATCH CONFIRMATION DIALOG                                              */}
      {/* ========================================================================= */}
      <ConfirmDialog
        isOpen={showDispatchConfirm}
        onClose={() => setShowDispatchConfirm(false)}
        onConfirm={handleConfirmDispatch}
        title="Confirm Worker Assignment"
        message={`Are you sure you want to assign ${selectedComplaintIds.length} complaint(s) to ${selectedWorkerObj?.name || 'the selected worker'}?`}
        confirmText={`Assign ${selectedComplaintIds.length} Task(s)`}
        loading={dispatching}
      />

    </div>
  );
};

export default AssignWorker;
