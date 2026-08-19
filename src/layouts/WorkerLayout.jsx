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
import { Menu, User, LogOut, Radio, MapPin } from 'lucide-react';
import { getCurrentLocation } from '../utils/geoUtils';

const WorkerLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [gpsActive, setGpsActive] = useState(false);
  const [lastGpsCoords, setLastGpsCoords] = useState(null);
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const beaconIntervalRef = useRef(null);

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
    if (path.includes('profile')) return t('nav.profile', 'Worker Profile');
    if (path.includes('change-password')) return t('nav.changePassword', 'Change Password');
    return t('nav.dashboard', 'Dashboard');
  };

  const handleLogout = async () => {
    await logout();
    showToast('Logged out successfully', 'info');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-bgLight flex">
      {/* Sidebar */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Header Bar */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30 h-16 flex items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-xl font-bold text-slate-800 tracking-tight">{getPageTitle()}</h1>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            {/* Live GPS Beacon Badge */}
            <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300">
              <span className={`w-2 h-2 rounded-full ${gpsActive ? 'bg-emerald-500 animate-ping' : 'bg-amber-400'}`}></span>
              <span>{gpsActive ? 'GPS Beacon Live' : 'GPS Standby'}</span>
            </div>

            <LanguageSelector />

            <NotificationDropdown />

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2 p-1 rounded-full hover:bg-slate-100 transition-colors"
                title="Open Profile Menu"
              >
                <UserAvatar user={user} size="sm" />
              </button>

              {userDropdownOpen && (
                <div
                  className="absolute right-0 mt-2 w-48 bg-white rounded-custom shadow-dropdown border border-slate-100 py-1.5 z-50"
                  onClick={() => setUserDropdownOpen(false)}
                >
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-xs font-semibold text-slate-800 truncate">{user?.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                  </div>
                  <Link
                    to="/worker/profile"
                    className="flex items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <User className="w-3.5 h-3.5" />
                    Worker Profile
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 text-left"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dynamic Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default WorkerLayout;
