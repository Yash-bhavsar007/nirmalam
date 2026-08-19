import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { workerService } from '../../services/workerService';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import Loading from '../../components/Loading';
import UserAvatar from '../../components/UserAvatar';
import { CheckCircle, Clock, Users } from 'lucide-react';

const SanitationWorkers = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchWorkers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await workerService.getAllWorkers();
      setWorkers(data);
    } catch {
      showToast('Failed to load sanitation workers', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchWorkers();
  }, [fetchWorkers]);

  const handleToggleStatus = async (worker) => {
    const newStatus = worker.status === 'Active' ? 'On Leave' : 'Active';
    try {
      await workerService.updateWorkerStatus(worker.id, newStatus);
      showToast(`Worker status updated to ${newStatus}`, 'success');
      fetchWorkers();
    } catch {
      showToast('Failed to update status', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-[10px] p-6 border border-slate-100 shadow-soft">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            {t('nav.workers', 'Sanitation Workers')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Manage field sanitation workers, active allocations, and operational duty status.
          </p>
        </div>
        <span className="text-xs bg-[#EAF7EE] text-[#168A45] font-bold px-3 py-1.5 rounded-full border border-emerald-200">
          {workers.length} {t('nav.workers', 'Sanitation Workers')}
        </span>
      </div>

      {loading ? (
        <Loading text="Loading sanitation workers..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-5">
          {workers.map((worker) => (
            <div
              key={worker.id}
              className="bg-white rounded-[10px] p-5 border border-slate-100 shadow-soft hover:shadow-card transition-all"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <UserAvatar user={worker} size="md" className="w-12 h-12 text-sm" />
                  <div>
                    <h3 className="font-bold text-sm text-slate-800">{worker.name}</h3>
                    <p className="text-xs text-slate-500">{worker.zone || 'Central Zone'}</p>
                  </div>
                </div>

                <button
                  onClick={() => handleToggleStatus(worker)}
                  className={`text-xs px-2.5 py-1 rounded-md font-semibold border transition-colors ${
                    worker.status === 'Active'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  {worker.status || 'Active'}
                </button>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400">Worker Code</span>
                  <p className="font-semibold text-slate-700 font-mono">{worker.id}</p>
                  <p className="text-[11px] text-slate-500">{worker.zone || 'Ahmedabad Central'}</p>
                </div>
                <div>
                  <span className="text-slate-400">Contact Number</span>
                  <p className="font-semibold text-slate-700">{worker.phone || 'Available via Control'}</p>
                  <p className="text-[11px] text-slate-500 truncate">{worker.email}</p>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <strong>{worker.completedTasks}</strong> Completed
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-sky-600" />
                  <strong>{worker.activeTasks}</strong> Active
                </span>
              </div>

              <div className="mt-3 pt-2 border-t border-slate-100 flex justify-end">
                <Link
                  to={`/admin/assign-worker?workerId=${encodeURIComponent(worker.id)}`}
                  className="w-full text-center bg-[#EAF7EE] hover:bg-[#168A45] text-[#168A45] hover:text-white py-1.5 rounded-[6px] text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5" />
                  Assign Cleaning Tasks
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SanitationWorkers;
