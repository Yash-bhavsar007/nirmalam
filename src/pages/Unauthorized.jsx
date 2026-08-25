import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const Unauthorized = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'admin') return '/admin/dashboard';
    if (user.role === 'sanitation_worker' || user.role === 'driver') return '/worker/dashboard';
    return '/citizen/dashboard';
  };

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
      <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mb-4 shadow-2xs">
        <ShieldAlert className="w-8 h-8" />
      </div>
      <h2 className="text-2xl font-bold text-slate-900 font-heading">
        {t('common.accessDenied', 'Access Denied')}
      </h2>
      <p className="text-xs sm:text-sm text-slate-500 max-w-md mt-2 mb-6 font-medium leading-relaxed">
        {t('common.accessDeniedMsg', 'You do not have authorization to access this portal with your current role privileges.')}
      </p>
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all shadow-2xs cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('common.back', 'Go Back')}</span>
        </button>
        <Link
          to={getDashboardPath()}
          className="bg-[#168A45] hover:bg-[#127339] text-white px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all shadow-xs hover:shadow-md"
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>{t('nav.dashboard', 'My Dashboard')}</span>
        </Link>
      </div>
    </div>
  );
};

export default Unauthorized;
