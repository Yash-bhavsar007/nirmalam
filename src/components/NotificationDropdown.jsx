import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { notificationService } from '../services/notificationService';
import { Bell, Check, Megaphone, AlertTriangle, ArrowRight } from 'lucide-react';

const NotificationDropdown = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  const fetchNotifications = async () => {
    try {
      const data = await notificationService.getMyNotifications();
      setNotifications(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Failed to load notifications:', err.message);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000); // 15s polling
    return () => clearInterval(interval);
  }, []);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      await notificationService.markAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (err) {
      console.error(err);
    }
  };

  const handleItemClick = async (n) => {
    if (!n.isRead) {
      await handleMarkAsRead(n.id);
    }
    setIsOpen(false);
    if (n.actionUrl) {
      if (n.actionUrl.startsWith('http')) {
        window.open(n.actionUrl, '_blank');
      } else {
        navigate(n.actionUrl);
      }
    } else if (user?.role === 'sanitation_worker' || user?.role === 'driver') {
      navigate('/worker/notifications');
    }
  };

  const allNotificationsPath = user?.role === 'admin'
    ? '/admin/notifications'
    : (user?.role === 'sanitation_worker' || user?.role === 'driver')
    ? '/worker/notifications'
    : '/citizen/notifications';

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 transition-colors focus:outline-none cursor-pointer border border-transparent hover:border-slate-200/60"
        title={t('notifications.title', 'Notifications & Alerts')}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-emerald-600 text-white text-[10px] font-extrabold rounded-full flex items-center justify-center shadow-xs animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute -right-12 sm:right-0 mt-2 w-[calc(100vw-2.5rem)] sm:w-96 max-w-sm bg-white rounded-2xl shadow-dropdown border border-slate-200/90 py-2 z-50 animate-in fade-in zoom-in-95 duration-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-slate-900 font-heading">
                {t('notifications.title', 'Notifications')}
              </h3>
              {unreadCount > 0 && (
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                  {unreadCount} {t('notifications.unread', 'unread')}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-[11px] text-[#168A45] hover:text-[#127339] hover:underline font-bold cursor-pointer"
              >
                {t('notifications.markAllRead', 'Mark all read')}
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                <p className="font-semibold text-slate-600">{t('notifications.noNotifications', 'No notifications found')}</p>
                <p className="text-[11px] mt-0.5 text-slate-400">{t('common.noData', 'All caught up!')}</p>
              </div>
            ) : (
              notifications.map((n) => {
                const isUrgent = n.priority === 'Urgent';
                const isBroadcast = n.targetType === 'broadcast' || n.targetType === 'group' || n.broadcastId;

                return (
                  <div
                    key={n.id}
                    onClick={() => handleItemClick(n)}
                    className={`p-3.5 hover:bg-slate-50 transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                      !n.isRead ? (isUrgent ? 'bg-rose-50/60' : 'bg-emerald-50/40') : ''
                    }`}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isUrgent && (
                          <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-800 uppercase inline-flex items-center gap-0.5">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            {t('notifications.typeAlert', 'Urgent')}
                          </span>
                        )}
                        {isBroadcast && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-800 inline-flex items-center gap-0.5">
                            <Megaphone className="w-2.5 h-2.5" />
                            {t('notifications.broadcasts', 'Broadcast')}
                          </span>
                        )}
                        <p className={`text-xs truncate ${!n.isRead ? 'text-slate-900 font-bold' : 'text-slate-700 font-medium'}`}>
                          {n.title}
                        </p>
                      </div>

                      <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                        {n.message}
                      </p>

                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                        <span>{n.timeAgo || n.date || 'Just now'}</span>
                        {n.actionUrl && (
                          <span className="text-emerald-700 font-bold inline-flex items-center gap-0.5">
                            {t('common.view', 'View details')} <ArrowRight className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                    </div>

                    {!n.isRead && (
                      <button
                        onClick={(e) => handleMarkAsRead(n.id, e)}
                        className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-md shrink-0 mt-0.5 transition-colors cursor-pointer"
                        title={t('notifications.markAllRead', 'Mark as read')}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer View All Link */}
          <div className="px-4 py-2.5 border-t border-slate-100 text-center bg-slate-50/50">
            <Link
              to={allNotificationsPath}
              onClick={() => setIsOpen(false)}
              className="text-xs text-[#168A45] hover:text-[#127339] font-bold inline-flex items-center gap-1.5 hover:underline"
            >
              <span>{t('notifications.title', 'View All Notifications & Alerts')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationDropdown;
