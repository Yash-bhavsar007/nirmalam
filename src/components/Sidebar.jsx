import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import UserAvatar from './UserAvatar';
import {
  LayoutDashboard,
  ListOrdered,
  Search,
  User,
  KeyRound,
  LogOut,
  Users,
  ShieldCheck,
  MapPin,
  CheckSquare,
  FileText,
  Bell,
  X,
  Settings,
  Flame,
  Award
} from 'lucide-react';

const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    showToast(t('nav.logout', 'Logged out successfully'), 'info');
    navigate('/login');
  };

  const getProfilePath = () => {
    if (user?.role === 'admin') return '/admin/profile';
    if (user?.role === 'sanitation_worker' || user?.role === 'driver') return '/worker/profile';
    return '/citizen/profile';
  };

  const getCitizenMenu = () => [
    { name: t('nav.dashboard', 'Dashboard'), path: '/citizen/dashboard', icon: LayoutDashboard },
    { name: t('nav.myComplaints', 'My Complaints'), path: '/citizen/my-complaints', icon: ListOrdered },
    { name: t('nav.trackComplaint', 'Track Complaint'), path: '/citizen/track-complaint', icon: Search },
    { name: t('nav.greenBadges', 'Nirmalam Green Badges'), path: '/citizen/green-badges', icon: Award },
    { name: t('nav.profile', 'Profile'), path: '/citizen/profile', icon: User },
    { name: t('nav.changePassword', 'Change Password'), path: '/citizen/change-password', icon: KeyRound }
  ];

  const getAdminMenu = () => [
    { name: t('nav.dashboard', 'Dashboard'), path: '/admin/dashboard', icon: LayoutDashboard },
    { name: t('nav.complaints', 'Complaints'), path: '/admin/complaints', icon: FileText },
    { name: t('nav.hotspots', 'Waste Hotspots'), path: '/admin/hotspots', icon: Flame },
    { name: t('nav.assignWorker', 'Assign Sanitation Worker'), path: '/admin/assign-worker', icon: Users },
    { name: t('nav.workers', 'Sanitation Workers'), path: '/admin/workers', icon: Users },
    { name: t('nav.notifications', 'Notifications & Messaging'), path: '/admin/notifications', icon: Bell },
    { name: t('nav.citizens', 'Citizens'), path: '/admin/citizens', icon: ShieldCheck },
    { name: t('nav.complaintsMap', 'Complaints Map'), path: '/admin/map', icon: MapPin },
    { name: t('nav.profile', 'Profile'), path: '/admin/profile', icon: User }
  ];

  const getWorkerMenu = () => [
    { name: t('nav.dashboard', 'Dashboard'), path: '/worker/dashboard', icon: LayoutDashboard },
    { name: t('nav.tasks', 'Cleaning Tasks'), path: '/worker/tasks', icon: CheckSquare },
    { name: t('nav.workerHotspots', 'High Waste Zones'), path: '/worker/hotspots', icon: Flame },
    { name: t('nav.notifications', 'Notifications'), path: '/worker/notifications', icon: Bell },
    { name: t('nav.profile', 'Worker Profile'), path: '/worker/profile', icon: User },
    { name: t('nav.changePassword', 'Change Password'), path: '/worker/change-password', icon: KeyRound }
  ];

  let menuItems = [];
  if (user?.role === 'admin') menuItems = getAdminMenu();
  else if (user?.role === 'sanitation_worker' || user?.role === 'driver') menuItems = getWorkerMenu();
  else menuItems = getCitizenMenu();

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 left-0 bottom-0 z-50 w-64 bg-white border-r border-slate-200/90 shadow-soft flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Top Bar */}
        <div className="h-20 sm:h-22 px-4 flex items-center justify-between bg-[#0B1E23] text-white border-b border-[#14333B]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 flex items-center justify-center shrink-0">
              <img src="/assets/nirmalam_logo.png" alt="Smart Waste Logo" className="w-full h-full object-contain drop-shadow-sm" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="font-bold text-sm leading-tight text-white font-heading">Smart Waste</h2>
                <span className="text-[9px] text-emerald-300 font-semibold bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-500/30">निर्मलम</span>
              </div>
              <p className="text-[10px] text-slate-300 font-normal">Management System</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 lg:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Mini Profile Header */}
        <NavLink
          to={getProfilePath()}
          onClick={onClose}
          className="p-3.5 mx-3 mt-3 rounded-xl bg-slate-50 hover:bg-emerald-50/60 border border-slate-200/70 hover:border-emerald-200 transition-all flex items-center gap-3 group"
          title="Click to customize your profile"
        >
          <UserAvatar
            user={user}
            size="md"
            className="ring-2 ring-emerald-500/20 group-hover:ring-emerald-500 transition-all shrink-0 shadow-2xs"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <span className="inline-block text-[9px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-emerald-100/80 text-emerald-800">
                {user?.role === 'admin' ? t('auth.adminRole', 'Super Admin') : (user?.role === 'sanitation_worker' || user?.role === 'driver') ? t('auth.workerRole', 'Sanitation Worker') : t('auth.citizenRole', 'Citizen')}
              </span>
              <Settings className="w-3 h-3 text-slate-400 group-hover:text-[#168A45] transition-colors" />
            </div>
            <h3 className="font-bold text-xs text-slate-800 truncate mt-1 group-hover:text-[#168A45] transition-colors">
              {user?.name || 'User Profile'}
            </h3>
            <p className="text-[11px] text-slate-400 truncate">
              {user?.email || t('profile.accountProfile', 'View Profile')}
            </p>
          </div>
        </NavLink>

        {/* Navigation Menu Links */}
        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.name}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-[#168A45] text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100/80'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Logout Button */}
        <div className="p-3 border-t border-slate-100">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{t('nav.logout', 'Logout')}</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
