import React from 'react';
import { useLanguage } from '../context/LanguageContext';

const StatusBadge = ({ status }) => {
  const { t } = useLanguage();

  const getBadgeStyle = () => {
    switch (status?.toLowerCase()) {
      case 'pending':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'in progress':
      case 'assigned':
      case 'accepted':
      case 'on the way':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'completed':
      case 'resolved':
      case 'waste collected':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'high':
        return 'bg-rose-50 text-rose-700 border-rose-200 font-semibold';
      case 'medium':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'low':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  const translatedText = status ? t(`status.${status}`, t(`priority.${status}`, status)) : 'Unknown';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${getBadgeStyle()}`}
    >
      {translatedText}
    </span>
  );
};

export default StatusBadge;
