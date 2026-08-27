import React from 'react';
import { useLanguage } from '../context/LanguageContext';

const StatusBadge = ({ status }) => {
  const { t } = useLanguage();

  const getBadgeStyle = () => {
    switch (status?.toLowerCase()) {
      case 'pending':
        return {
          wrapper: 'bg-amber-50 text-amber-800 border-amber-200/80',
          dot: 'bg-amber-500'
        };
      case 'queued':
        return {
          wrapper: 'bg-purple-50 text-purple-800 border-purple-200/80 font-medium',
          dot: 'bg-purple-500'
        };
      case 'under review':
      case 'admin review':
      case 'proof review':
      case 'proof awaiting review':
      case 'review required':
        return {
          wrapper: 'bg-amber-100/90 text-amber-900 border-amber-300 font-bold',
          dot: 'bg-amber-600'
        };
      case 'in progress':
      case 'assigned':
      case 'accepted':
      case 'on the way':
      case 'in transit':
        return {
          wrapper: 'bg-sky-50 text-sky-800 border-sky-200/80',
          dot: 'bg-sky-500'
        };
      case 'completed':
      case 'resolved':
      case 'waste collected':
        return {
          wrapper: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
          dot: 'bg-emerald-500'
        };
      case 'rejected':
      case 'cancelled':
        return {
          wrapper: 'bg-rose-50 text-rose-800 border-rose-200/80',
          dot: 'bg-rose-500'
        };
      case 'high':
      case 'urgent':
        return {
          wrapper: 'bg-rose-50 text-rose-800 border-rose-200/80 font-bold',
          dot: 'bg-rose-500'
        };
      case 'medium':
        return {
          wrapper: 'bg-amber-50 text-amber-800 border-amber-200/80',
          dot: 'bg-amber-500'
        };
      case 'low':
        return {
          wrapper: 'bg-slate-100 text-slate-700 border-slate-200/80',
          dot: 'bg-slate-400'
        };
      default:
        return {
          wrapper: 'bg-slate-100 text-slate-700 border-slate-200/80',
          dot: 'bg-slate-400'
        };
    }
  };

  const badgeStyle = getBadgeStyle();
  const translatedText = status ? t(`status.${status}`, t(`priority.${status}`, status)) : 'Unknown';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeStyle.wrapper} tracking-wide shadow-2xs`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${badgeStyle.dot} shrink-0`} />
      <span>{translatedText}</span>
    </span>
  );
};

export default StatusBadge;
