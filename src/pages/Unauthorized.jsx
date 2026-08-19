import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Unauthorized = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'admin') return '/admin/dashboard';
    if (user.role === 'sanitation_worker' || user.role === 'driver') return '/worker/dashboard';
    return '/citizen/dashboard';
  };

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
      <div className="w-16 h-16 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-4">
        <ShieldAlert className="w-8 h-8" />
      </div>
      <h2 className="text-2xl font-bold text-slate-800">Access Denied</h2>
      <p className="text-sm text-slate-500 max-w-md mt-2 mb-6">
        You are not authorized to access this section with your current role privileges.
      </p>
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-5 py-2.5 rounded-md text-sm font-semibold inline-flex items-center gap-2 transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          Go Back
        </button>
        <Link
          to={getDashboardPath()}
          className="bg-[#168A45] hover:bg-[#127339] text-white px-5 py-2.5 rounded-md text-sm font-semibold inline-flex items-center gap-2 transition-all shadow-xs"
        >
          <LayoutDashboard className="w-4 h-4" />
          My Dashboard
        </Link>
      </div>
    </div>
  );
};

export default Unauthorized;
