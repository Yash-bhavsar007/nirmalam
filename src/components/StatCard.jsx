import React from 'react';

const StatCard = ({ title, value, icon: Icon, color = 'green', subtitle }) => {
  const colorStyles = {
    green: {
      bg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
      text: 'text-emerald-700',
      badgeBg: 'bg-[#EAF7EE]'
    },
    blue: {
      bg: 'bg-sky-50 text-sky-600 border-sky-100',
      text: 'text-sky-700',
      badgeBg: 'bg-sky-50'
    },
    orange: {
      bg: 'bg-amber-50 text-amber-600 border-amber-100',
      text: 'text-amber-700',
      badgeBg: 'bg-amber-50'
    },
    purple: {
      bg: 'bg-purple-50 text-purple-600 border-purple-100',
      text: 'text-purple-700',
      badgeBg: 'bg-purple-50'
    }
  };

  const style = colorStyles[color] || colorStyles.green;

  return (
    <div className="bg-white rounded-[10px] p-5 border border-slate-100 shadow-soft hover:shadow-card transition-shadow flex items-center justify-between">
      <div className="flex items-center gap-4">
        {Icon && (
          <div className={`w-12 h-12 rounded-[10px] flex items-center justify-center ${style.bg} border shrink-0`}>
            <Icon className="w-6 h-6" />
          </div>
        )}
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{title}</p>
          <h3 className="text-2xl sm:text-3xl font-bold text-slate-800 tracking-tight mt-0.5">{value}</h3>
          {subtitle && <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
      </div>
    </div>
  );
};

export default StatCard;
