import React from 'react';
import { useTilt } from '../hooks/useTilt';
import AnimatedCounter from './AnimatedCounter';

const StatCard = ({ title, value, icon: Icon, color = 'green', subtitle, numberColor }) => {
  const colorStyles = {
    green: {
      bg: 'bg-emerald-50 text-[#168A45] border-emerald-200/70',
      text: 'text-[#168A45]'
    },
    blue: {
      bg: 'bg-blue-50 text-blue-600 border-blue-200/70',
      text: 'text-blue-600'
    },
    orange: {
      bg: 'bg-amber-50 text-amber-600 border-amber-200/70',
      text: 'text-amber-600'
    },
    purple: {
      bg: 'bg-purple-50 text-purple-700 border-purple-200/70',
      text: 'text-purple-700'
    },
    rose: {
      bg: 'bg-rose-50 text-rose-700 border-rose-200/70',
      text: 'text-rose-700'
    }
  };

  const style = colorStyles[color] || colorStyles.green;
  const isPending = title?.toLowerCase().includes('pending');
  const resolvedNumberColor = numberColor || (isPending ? 'text-[#E05638]' : 'text-slate-900');
  const tiltRef = useTilt({ max: 8, scale: 1.01 });

  return (
    <div
      ref={tiltRef}
      className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-card hover:border-slate-300 transition-all duration-200 flex items-center justify-between min-w-0"
    >
      <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
        {Icon && (
          <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center ${style.bg} border shadow-2xs shrink-0`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[11px] sm:text-xs font-semibold text-slate-500 uppercase tracking-wider truncate" title={title}>{title}</p>
          <h3 className={`text-xl sm:text-3xl font-extrabold tracking-tight mt-0.5 font-heading truncate ${resolvedNumberColor}`}>
            <AnimatedCounter end={value} />
          </h3>
          {subtitle && <p className="text-[10px] sm:text-xs text-slate-400 font-normal mt-0.5 truncate">{subtitle}</p>}
        </div>
      </div>
    </div>
  );
};

export default StatCard;
