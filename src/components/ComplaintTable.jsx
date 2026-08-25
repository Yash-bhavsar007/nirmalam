import React from 'react';
import StatusBadge from './StatusBadge';
import { Navigation, Trash2, UserPlus, Eye, MapPin, Calendar, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const ComplaintTable = ({
  complaints = [],
  onView,
  onTrack,
  onDelete,
  onAssign,
  showFullColumns = false,
  role = 'admin'
}) => {
  const { t } = useLanguage();

  if (complaints.length === 0) {
    return (
      <div className="py-12 text-center text-xs text-slate-400 font-medium bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
        {t('common.noData', 'No complaints found matching current criteria.')}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* 1. MOBILE CARD VIEW (Screens < 640px) */}
      <div className="block sm:hidden space-y-3">
        {complaints.map((item) => (
          <div
            key={item.id}
            onClick={() => onView && onView(item)}
            className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:border-slate-300 transition-all space-y-3 cursor-pointer"
          >
            {/* Header: ID, Category & Status */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono font-bold text-xs text-slate-900">{item.id}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold truncate">
                  {t(`wasteTypes.${item.wasteType}`, item.wasteType)}
                </span>
              </div>
              <StatusBadge status={item.status} />
            </div>

            {/* Location & Date */}
            <div className="space-y-1.5 text-xs text-slate-600 font-medium">
              <p className="flex items-center gap-1.5 truncate" title={item.location}>
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{item.location}</span>
              </p>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{item.date}</span>
                {item.priority && (
                  <span className="ml-2">
                    <StatusBadge status={item.priority} />
                  </span>
                )}
              </div>
            </div>

            {/* Worker Assigned (Admin view) */}
            {role === 'admin' && (
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-slate-400 flex items-center gap-1">
                  <User className="w-3 h-3 text-slate-400" />
                  {t('tables.worker', 'Worker')}:
                </span>
                {item.assignedDriverName || item.assignedWorkerName ? (
                  <span className="font-bold text-slate-800 truncate max-w-[140px]">
                    {item.assignedDriverName || item.assignedWorkerName}
                  </span>
                ) : (
                  <span className="text-amber-700 font-semibold italic bg-amber-50 px-2 py-0.5 rounded-md text-[10px]">
                    Unassigned
                  </span>
                )}
              </div>
            )}

            {/* Actions Bar */}
            <div
              className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => onView && onView(item)}
                className="text-slate-700 bg-slate-100 hover:bg-slate-200 font-bold px-3 py-1.5 rounded-xl text-xs inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-slate-500" />
                <span>{t('common.view', 'View')}</span>
              </button>

              {onTrack && (
                <Link
                  to={`/citizen/track-complaint/${item.id.replace('#', '')}`}
                  className="text-white bg-[#168A45] hover:bg-[#127339] font-bold px-3 py-1.5 rounded-xl text-xs inline-flex items-center gap-1 transition-all shadow-2xs"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>{t('citizen.trackStatus', 'Track')}</span>
                </Link>
              )}

              {role === 'admin' && onAssign && !item.assignedDriverName && !item.assignedWorkerName && (
                <button
                  type="button"
                  onClick={() => onAssign(item)}
                  className="text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
                >
                  <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{t('admin.assignWorkerBtn', 'Assign')}</span>
                </button>
              )}

              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(item)}
                  className="text-rose-600 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                  title={t('common.delete', 'Delete complaint')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* 2. DESKTOP & TABLET TABLE VIEW (Screens >= 640px) */}
      <div className="hidden sm:block overflow-x-auto rounded-2xl border border-slate-200/80">
        <table className="w-full text-left border-collapse text-xs min-w-[620px]">
          <thead>
            <tr className="border-b border-slate-200/80 text-slate-500 font-bold uppercase text-[10px] tracking-wider bg-slate-50/80">
              <th className="py-3.5 px-4">{t('tables.complaintId', 'ID')}</th>
              <th className="py-3.5 px-4">{t('tables.location', 'Location')}</th>
              <th className="py-3.5 px-4">{t('tables.category', 'Type')}</th>
              {showFullColumns && <th className="py-3.5 px-4">{t('tables.priority', 'Priority')}</th>}
              <th className="py-3.5 px-4">{t('tables.status', 'Status')}</th>
              <th className="py-3.5 px-4">{t('tables.date', 'Date')}</th>
              {showFullColumns && role === 'admin' && <th className="py-3.5 px-4">{t('tables.worker', 'Worker')}</th>}
              <th className="py-3.5 px-4 text-right">{t('tables.actions', 'Actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {complaints.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                <td className="py-3.5 px-4 font-bold text-slate-900 font-mono text-[11px]">
                  {item.id}
                </td>
                <td className="py-3.5 px-4 text-slate-700 max-w-[200px] truncate font-medium" title={item.location}>
                  {item.location}
                </td>
                <td className="py-3.5 px-4 font-semibold text-slate-800">
                  {t(`wasteTypes.${item.wasteType}`, item.wasteType)}
                </td>
                {showFullColumns && (
                  <td className="py-3.5 px-4">
                    <StatusBadge status={item.priority} />
                  </td>
                )}
                <td className="py-3.5 px-4">
                  <StatusBadge status={item.status} />
                </td>
                <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap font-medium">
                  {item.date}
                </td>
                {showFullColumns && role === 'admin' && (
                  <td className="py-3.5 px-4 text-slate-600">
                    {item.assignedDriverName || item.assignedWorkerName ? (
                      <span className="font-bold text-slate-800">{item.assignedDriverName || item.assignedWorkerName}</span>
                    ) : (
                      <span className="text-amber-700 font-semibold italic bg-amber-50 px-2 py-0.5 rounded-md text-[10px]">Unassigned</span>
                    )}
                  </td>
                )}
                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  <div className="flex items-center justify-end gap-2">
                    {/* View Button */}
                    <button
                      onClick={() => onView && onView(item)}
                      className="text-slate-700 hover:text-slate-900 font-bold px-2.5 py-1.5 rounded-xl hover:bg-slate-100 transition-colors inline-flex items-center gap-1 cursor-pointer"
                      title={t('common.view', 'View details')}
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-400" />
                      <span>{t('common.view', 'View')}</span>
                    </button>

                    {/* Track link for citizen */}
                    {onTrack && (
                      <Link
                        to={`/citizen/track-complaint/${item.id.replace('#', '')}`}
                        className="text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 font-bold px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 transition-colors shadow-2xs"
                        title={t('citizen.trackStatus', 'Track progress')}
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>{t('citizen.trackStatus', 'Track')}</span>
                      </Link>
                    )}

                    {/* Assign Quick Action for Admin */}
                    {role === 'admin' && onAssign && !item.assignedDriverName && !item.assignedWorkerName && (
                      <button
                        onClick={() => onAssign(item)}
                        className="text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 p-1.5 rounded-xl transition-colors cursor-pointer shadow-2xs"
                        title={t('admin.assignWorkerBtn', 'Assign Sanitation Worker')}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* Delete Button */}
                    {onDelete && (
                      <button
                        onClick={() => onDelete(item)}
                        className="text-rose-500 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                        title={t('common.delete', 'Delete complaint')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ComplaintTable;
