import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { workerService } from '../../services/workerService';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import Loading from '../../components/Loading';
import UserAvatar from '../../components/UserAvatar';
import { CheckCircle, Clock, Users, ArrowRight } from 'lucide-react';

const SanitationWorkers = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchWorkers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await workerService.getAllWorkers();
      setWorkers(Array.isArray(data) ? data : []);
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
    <div className="space-y-6 pb-12 overflow-x-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight font-heading">
            {t('nav.workers', 'Sanitation Workers')}
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Manage field sanitation workers, active allocations, and operational duty status.
          </p>
        </div>
        <span className="text-xs bg-emerald-50 text-emerald-800 font-bold px-3.5 py-1.5 rounded-full border border-emerald-200 shadow-2xs self-start sm:self-auto">
          {workers.length} {t('common.all', 'Registered Workers')}
        </span>
      </div>

      {loading ? (
        <Loading text={t('common.loading', 'Loading sanitation workers...')} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-5">
          {workers.map((worker) => (
            <div
              key={worker.id}
              className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-card hover:border-slate-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <UserAvatar user={worker} size="md" className="w-12 h-12 text-sm shadow-2xs" />
                    <div>
                      <h3 className="font-bold text-sm text-slate-900">{worker.name}</h3>
                      <p className="text-xs text-slate-500 font-medium">{worker.zone || 'Central Zone'}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleToggleStatus(worker)}
                    className={`text-xs px-3 py-1 rounded-full font-bold border transition-all cursor-pointer shadow-2xs ${
                      worker.status === 'Active'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {worker.status || 'Active'}
                  </button>
                </div>

                <div className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 font-medium text-[11px]">Worker Code</span>
                    <p className="font-bold text-slate-900 font-mono text-[11px]">{worker.id}</p>
                    <p className="text-[11px] text-slate-500 font-medium">{worker.zone || 'Ahmedabad Central'}</p>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium text-[11px]">{t('profile.phone', 'Contact Number')}</span>
                    <p className="font-semibold text-slate-800">{worker.phone || 'Available via Control'}</p>
                    <p className="text-[11px] text-slate-500 truncate font-medium">{worker.email}</p>
                  </div>
                </div>

                <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 font-medium">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                    <strong className="text-slate-900">{worker.completedTasks}</strong> {t('status.Completed', 'Completed')}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-sky-600" />
                    <strong className="text-slate-900">{worker.activeTasks}</strong> Active
                  </span>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
                <Link
                  to={`/admin/assign-worker?workerId=${encodeURIComponent(worker.id)}`}
                  className="w-full text-center bg-emerald-50 hover:bg-[#168A45] text-[#168A45] hover:text-white py-2.5 rounded-xl text-xs font-bold transition-all inline-flex items-center justify-center gap-1.5 shadow-2xs hover:shadow-xs"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{t('admin.assignTasks', 'Assign Cleaning Tasks')}</span>
                  <ArrowRight className="w-3 h-3 ml-0.5" />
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
