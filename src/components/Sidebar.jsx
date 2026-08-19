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
  Truck,
  ShieldCheck,
  BarChart3,
  MapPin,
  CheckSquare,
  CheckCircle2,
  FileText,
  Bell,
  X,
  Settings,
  Flame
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
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 left-0 bottom-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Top Bar */}
        <div className="bg-[#09252A] text-white p-4 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center p-1 shrink-0">
              <img src="/logo.svg" alt="Nirmalam Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="font-extrabold text-base leading-tight text-white">Nirmalam</h2>
                <span className="text-[10px] text-emerald-400 font-semibold">निर्मलम</span>
              </div>
              <p className="text-[10px] text-slate-300 font-medium">Clean City Initiative</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Mini Profile & Customization Header */}
        <NavLink
          to={getProfilePath()}
          onClick={onClose}
          className="p-4 border-b border-slate-100 flex items-center gap-3 bg-slate-50/70 hover:bg-emerald-50/50 transition-colors group"
          title="Click to customize your profile"
        >
          <UserAvatar
            user={user}
            size="md"
            className="ring-2 ring-emerald-500/20 group-hover:ring-emerald-500 transition-all"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <span className="inline-block text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-[#168A45]">
                {user?.role === 'admin' ? 'Super Admin' : (user?.role === 'sanitation_worker' || user?.role === 'driver') ? 'Sanitation Worker' : 'Citizen'}
              </span>
              <Settings className="w-3 h-3 text-slate-400 group-hover:text-[#168A45] transition-colors" />
            </div>
            <h3 className="font-bold text-xs text-slate-800 truncate mt-1 group-hover:text-[#168A45] transition-colors">
              {user?.name || 'User Profile'}
            </h3>
            <p className="text-[11px] text-slate-400 truncate">
              {user?.email || 'Customize profile'}
            </p>
          </div>
        </NavLink>

        {/* Navigation Menu Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.name}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-[#168A45] text-white shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-[#EAF7EE]/60'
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
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
