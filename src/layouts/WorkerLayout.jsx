import React, { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { workerService } from '../services/workerService';
import NotificationDropdown from '../components/NotificationDropdown';
import UserAvatar from '../components/UserAvatar';
import LanguageSelector from '../components/LanguageSelector';
import { useLanguage } from '../context/LanguageContext';
import { Menu, User, LogOut, ChevronDown } from 'lucide-react';
import { getCurrentLocation } from '../utils/geoUtils';

const WorkerLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [gpsActive, setGpsActive] = useState(false);
  const [lastGpsCoords, setLastGpsCoords] = useState(null);
  const dropdownRef = useRef(null);
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const beaconIntervalRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Background Geolocation Beacon: Transmit sanitation worker device's live GPS to backend every 25s
  useEffect(() => {
    const broadcastLocation = async () => {
      try {
        const pos = await getCurrentLocation({ highAccuracyTimeout: 6000, standardTimeout: 10000 });
        await workerService.updateMyLocation(pos.latitude, pos.longitude, pos.accuracy);
        setGpsActive(true);
        setLastGpsCoords({ lat: pos.latitude, lng: pos.longitude, acc: pos.accuracy });
      } catch (err) {
        console.warn('[Sanitation Worker GPS Permission/Error]:', err.message);
        setGpsActive(false);
      }
    };

    // Initial broadcast on mount
    broadcastLocation();

    // Periodic broadcast
    beaconIntervalRef.current = setInterval(broadcastLocation, 25000);

    return () => {
      if (beaconIntervalRef.current) {
        clearInterval(beaconIntervalRef.current);
      }
    };
  }, []);

  const getPageTitle = () => {
    const path = location.pathname;
    if (path.includes('hotspots')) return t('nav.workerHotspots', 'High Waste Zones');
    if (path.includes('tasks')) return t('nav.tasks', 'Cleaning Tasks');
    if (path.includes('notifications')) return t('nav.notifications', 'Notifications');
    if (path.includes('profile')) return t('nav.profile', 'Worker Profile');
    if (path.includes('change-password')) return t('nav.changePassword', 'Change Password');
    return t('nav.dashboard', 'Worker Dashboard');
  };

  const handleLogout = async () => {
    await logout();
    showToast(t('nav.logout', 'Logged out successfully'), 'info');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex overflow-x-hidden w-full">
      {/* Sidebar */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 w-full">
        {/* Top Header Bar */}
        <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 h-18 sm:h-20 flex items-center justify-between px-3 sm:px-6 lg:px-8 shadow-xs">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 lg:hidden cursor-pointer shrink-0"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm sm:text-xl font-extrabold text-slate-900 tracking-tight font-heading truncate max-w-[120px] sm:max-w-md">
              {getPageTitle()}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Live GPS Beacon Badge */}
            <div className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs">
              <span className={`w-2 h-2 rounded-full ${gpsActive ? 'bg-emerald-500 animate-ping' : 'bg-amber-400'}`}></span>
              <span>{gpsActive ? t('driver.liveGpsBeacon', 'GPS Beacon Live') : t('driver.gpsStandby', 'GPS Standby')}</span>
            </div>

            <LanguageSelector />

            <NotificationDropdown />

            {/* Profile Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-1.5 sm:gap-2 p-1 pl-1.5 pr-2 rounded-full border border-slate-200/80 hover:bg-slate-50 transition-colors cursor-pointer shadow-2xs"
                title="Open Profile Menu"
              >
                <UserAvatar user={user} size="sm" className="w-7 h-7 text-xs" />
                <span className="hidden md:inline text-xs font-bold text-slate-700 max-w-[100px] truncate">{user?.name?.split(' ')[0] || 'Worker'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {userDropdownOpen && (
                <div
                  className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-dropdown border border-slate-200/90 py-2 z-50 animate-in fade-in zoom-in-95 duration-100 overflow-hidden"
                  onClick={() => setUserDropdownOpen(false)}
                >
                  <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/50">
                    <p className="text-xs font-bold text-slate-900 truncate">{user?.name}</p>
                    <p className="text-[11px] text-slate-500 truncate font-medium">{user?.email}</p>
                  </div>
                  <div className="py-1">
                    <Link
                      to="/worker/profile"
                      className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      {t('driver.workerProfile', 'Worker Profile')}
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 text-left transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      {t('nav.logout', 'Logout')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dynamic Page Content */}
        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default WorkerLayout;
