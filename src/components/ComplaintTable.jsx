import React from 'react';
import StatusBadge from './StatusBadge';
import { Navigation, Trash2, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';

const ComplaintTable = ({
  complaints = [],
  onView,
  onTrack,
  onDelete,
  onAssign,
  showFullColumns = false,
  role = 'admin'
}) => {
  if (complaints.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-slate-500">
        No complaints found matching current criteria.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[11px] bg-slate-50/50">
            <th className="py-3 px-4">ID</th>
            <th className="py-3 px-4">Location</th>
            <th className="py-3 px-4">Type</th>
            {showFullColumns && <th className="py-3 px-4">Priority</th>}
            <th className="py-3 px-4">Status</th>
            <th className="py-3 px-4">Date</th>
            {showFullColumns && role === 'admin' && <th className="py-3 px-4">Driver</th>}
            <th className="py-3 px-4 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {complaints.map((item) => (
            <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
              <td className="py-3.5 px-4 font-bold text-slate-800">
                {item.id}
              </td>
              <td className="py-3.5 px-4 text-slate-600 max-w-[180px] truncate" title={item.location}>
                {item.location}
              </td>
              <td className="py-3.5 px-4 font-medium text-slate-700">
                {item.wasteType}
              </td>
              {showFullColumns && (
                <td className="py-3.5 px-4">
                  <StatusBadge status={item.priority} />
                </td>
              )}
              <td className="py-3.5 px-4">
                <StatusBadge status={item.status} />
              </td>
              <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                {item.date}
              </td>
              {showFullColumns && role === 'admin' && (
                <td className="py-3.5 px-4 text-slate-600">
                  {item.assignedDriverName ? (
                    <span className="font-medium text-slate-800">{item.assignedDriverName}</span>
                  ) : (
                    <span className="text-amber-600 font-medium italic">Unassigned</span>
                  )}
                </td>
              )}
              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                <div className="flex items-center justify-end gap-2.5">
                  {/* View Button */}
                  <button
                    onClick={() => onView && onView(item)}
                    className="text-[#168A45] hover:text-[#127339] font-medium hover:underline inline-flex items-center gap-1"
                    title="View details"
                  >
                    View
                  </button>

                  {/* Track link for citizen */}
                  {onTrack && (
                    <Link
                      to={`/citizen/track-complaint/${item.id.replace('#', '')}`}
                      className="text-sky-600 hover:text-sky-800 font-medium inline-flex items-center gap-1 ml-1"
                      title="Track progress"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Track
                    </Link>
                  )}

                  {/* Assign Quick Action for Admin */}
                  {role === 'admin' && onAssign && !item.assignedDriverName && (
                    <button
                      onClick={() => onAssign(item)}
                      className="text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1 rounded-md transition-colors"
                      title="Assign Driver"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {/* Delete Button */}
                  {onDelete && (
                    <button
                      onClick={() => onDelete(item)}
                      className="text-rose-500 hover:text-rose-700 p-1 hover:bg-rose-50 rounded-md transition-colors"
                      title="Delete complaint"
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
  );
};

export default ComplaintTable;
