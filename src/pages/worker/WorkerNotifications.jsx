import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { notificationService } from '../../services/notificationService';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import Loading from '../../components/Loading';
import EmptyState from '../../components/EmptyState';
import {
  Bell,
  Megaphone,
  Mail,
  Check,
  AlertTriangle,
  Clock,
  ArrowRight,
  RefreshCw,
  X
} from 'lucide-react';

const WorkerNotifications = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'unread' | 'broadcast' | 'direct' | 'urgent'
  const [selectedNotif, setSelectedNotif] = useState(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await notificationService.getMyNotifications();
      setNotifications(Array.isArray(data) ? data : []);
    } catch {
      showToast('Error loading sanitation worker notifications', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000); // 15s auto-refresh
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      await notificationService.markAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n));
      showToast(t('notifications.markAllRead', 'Notification marked as read'), 'info');
    } catch {
      showToast('Failed to mark notification as read', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true, readAt: new Date().toISOString() })));
      showToast(t('notifications.markAllRead', 'All notifications marked as read'), 'success');
    } catch {
      showToast('Failed to mark all as read', 'error');
    }
  };

  const handleActionClick = async (notif) => {
    if (!notif.isRead) {
      await handleMarkAsRead(notif.id);
    }
    if (notif.actionUrl) {
      if (notif.actionUrl.startsWith('http')) {
        window.open(notif.actionUrl, '_blank');
      } else {
        navigate(notif.actionUrl);
      }
    }
  };

  const unreadCount = useMemo(() => notifications.filter(n => !n.isRead).length, [notifications]);
  const broadcastCount = useMemo(() => notifications.filter(n => n.targetType === 'broadcast' || n.targetType === 'group' || n.broadcastId).length, [notifications]);
  const directCount = useMemo(() => notifications.filter(n => n.targetType === 'individual' || (!n.broadcastId && n.type === 'direct_message')).length, [notifications]);
  const urgentCount = useMemo(() => notifications.filter(n => n.priority === 'Urgent').length, [notifications]);

  const filteredNotifications = useMemo(() => {
    return notifications.filter(n => {
      if (statusFilter === 'unread') return !n.isRead;
      if (statusFilter === 'broadcast') return n.targetType === 'broadcast' || n.targetType === 'group' || n.broadcastId;
      if (statusFilter === 'direct') return n.targetType === 'individual' || (!n.broadcastId && n.type === 'direct_message');
      if (statusFilter === 'urgent') return n.priority === 'Urgent';
      return true;
    });
  }, [notifications, statusFilter]);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12 overflow-x-hidden">
      
      {/* 1. HEADER BANNER */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight font-heading flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#168A45]" />
              <span>{t('notifications.title', 'Control Room Notifications & Alerts')}</span>
            </h2>
            {unreadCount > 0 && (
              <span className="text-xs bg-emerald-50 text-emerald-800 font-bold px-2.5 py-0.5 rounded-full border border-emerald-200 shadow-2xs">
                {unreadCount} {t('notifications.unread', 'New')}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            {t('notifications.subtitle', 'Official instructions, emergency directives, and broadcast alerts from Municipal Control Room.')}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-emerald-600' : ''}`} />
            <span>{t('common.refresh', 'Refresh')}</span>
          </button>

          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="bg-[#168A45] hover:bg-[#127339] text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-xs hover:shadow-glow-primary active:scale-[0.99] transition-all cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{t('notifications.markAllRead', 'Mark All Read')}</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. FILTER TABS */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs font-bold">
        {[
          { key: 'all', label: `${t('common.all', 'All')} (${notifications.length})`, icon: Bell },
          { key: 'unread', label: `${t('notifications.unread', 'Unread')} (${unreadCount})`, icon: Clock },
          { key: 'broadcast', label: `Broadcasts (${broadcastCount})`, icon: Megaphone },
          { key: 'direct', label: `Direct Messages (${directCount})`, icon: Mail },
          { key: 'urgent', label: `🚨 Urgent (${urgentCount})`, icon: AlertTriangle }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 transition-all shrink-0 cursor-pointer shadow-2xs ${
                statusFilter === tab.key
                  ? 'bg-[#168A45] text-white shadow-xs font-bold'
                  : 'bg-white text-slate-700 border border-slate-200/80 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3. NOTIFICATION CARDS FEED */}
      {loading ? (
        <Loading text={t('common.loading', 'Loading official communications...')} />
      ) : filteredNotifications.length === 0 ? (
        <EmptyState
          title={t('notifications.noNotifications', 'No Notifications')}
          description={
            statusFilter !== 'all'
              ? 'No notifications match this filter.'
              : t('notifications.noNotifications', 'You have no notifications or broadcasts at this moment.')
          }
        />
      ) : (
        <div className="space-y-3.5">
          {filteredNotifications.map((notif) => {
            const isBroadcast = notif.targetType === 'broadcast' || notif.targetType === 'group' || notif.broadcastId;
            const isUrgent = notif.priority === 'Urgent';

            return (
              <div
                key={notif.id}
                onClick={() => setSelectedNotif(notif)}
                className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer relative flex flex-col justify-between gap-3 shadow-[0_2px_12px_rgba(0,0,0,0.03)] ${
                  !notif.isRead
                    ? isUrgent
                      ? 'bg-rose-50/60 border-rose-300 ring-1 ring-rose-200'
                      : 'bg-emerald-50/40 border-emerald-300 shadow-xs'
                    : 'bg-white border-slate-200/80 hover:border-slate-300'
                }`}
              >
                {/* Header row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    
                    {/* Priority Badge */}
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-flex items-center gap-1 ${
                      isUrgent
                        ? 'bg-rose-600 text-white shadow-2xs'
                        : notif.priority === 'High'
                        ? 'bg-amber-100 text-amber-800 border border-amber-200'
                        : 'bg-slate-100 text-slate-700'
                    }`}>
                      {isUrgent && <AlertTriangle className="w-3 h-3" />}
                      {notif.priority || 'Normal'}
                    </span>

                    {/* Type Badge */}
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                      isBroadcast ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {isBroadcast ? <Megaphone className="w-3 h-3" /> : <Mail className="w-3 h-3" />}
                      <span>{isBroadcast ? 'Broadcast Alert' : 'Direct Message'}</span>
                    </span>

                    <span className="text-[11px] text-slate-500 font-medium">
                      From: <strong className="text-slate-800">{notif.senderName}</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-slate-400 font-mono">
                      {notif.timeAgo || notif.date}
                    </span>

                    {!notif.isRead && (
                      <button
                        onClick={(e) => handleMarkAsRead(notif.id, e)}
                        className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                        title={t('notifications.markAllRead', 'Mark as read')}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Title and Message */}
                <div className="space-y-1">
                  <h3 className={`text-xs sm:text-sm font-bold font-heading ${!notif.isRead ? 'text-slate-900' : 'text-slate-800'}`}>
                    {notif.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap font-medium">
                    {notif.message}
                  </p>
                </div>

                {/* Action Link & Footer */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="text-[11px] text-slate-400 font-mono">
                    {notif.date} at {notif.time}
                  </div>

                  <div className="flex items-center gap-3">
                    {notif.actionUrl && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleActionClick(notif);
                        }}
                        className="bg-[#168A45] hover:bg-[#127339] text-white px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                      >
                        <span>Open Task / Link</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* DETAILS LIGHTBOX MODAL */}
      {selectedNotif && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-[calc(100vw-1.5rem)] sm:max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden animate-in zoom-in-95">
            
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shadow-2xs shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-xs sm:text-sm text-slate-900 font-heading">
                    {t('notifications.title', 'Control Room Instruction')}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 font-mono">{selectedNotif.date} at {selectedNotif.time}</p>
                </div>
              </div>

              <button
                onClick={() => setSelectedNotif(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-1">
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                  selectedNotif.priority === 'Urgent' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
                }`}>
                  {selectedNotif.priority} Priority
                </span>

                <span className="text-slate-500 font-medium text-[11px]">
                  Sender: <strong className="text-slate-800">{selectedNotif.senderName}</strong>
                </span>
              </div>

              <h4 className="font-bold text-sm sm:text-base text-slate-900 font-heading">{selectedNotif.title}</h4>
              <p className="text-slate-700 leading-relaxed whitespace-pre-wrap font-medium">{selectedNotif.message}</p>
            </div>

            <div className="p-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/60">
              <div>
                {!selectedNotif.isRead && (
                  <button
                    onClick={() => handleMarkAsRead(selectedNotif.id)}
                    className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t('notifications.markAllRead', 'Mark as read')}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {selectedNotif.actionUrl && (
                  <button
                    onClick={() => {
                      setSelectedNotif(null);
                      handleActionClick(selectedNotif);
                    }}
                    className="bg-[#168A45] hover:bg-[#127339] text-white px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <span>Proceed</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={() => setSelectedNotif(null)}
                  className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  {t('common.close', 'Close')}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default WorkerNotifications;
