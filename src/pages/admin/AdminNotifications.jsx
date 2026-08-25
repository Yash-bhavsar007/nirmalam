import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { notificationService } from '../../services/notificationService';
import { workerService } from '../../services/workerService';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import UserAvatar from '../../components/UserAvatar';
import Loading from '../../components/Loading';
import EmptyState from '../../components/EmptyState';
import ConfirmDialog from '../../components/ConfirmDialog';
import {
  Bell,
  Megaphone,
  Send,
  History,
  Users,
  User,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Check,
  RefreshCw,
  X,
  ChevronRight
} from 'lucide-react';

const AdminNotifications = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();

  // Active Main Tab: 'compose' or 'history'
  const [activeTab, setActiveTab] = useState('compose'); // 'compose' | 'history'

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [workers, setWorkers] = useState([]);
  const [history, setHistory] = useState([]);

  // Recipient Mode: 'all' (Broadcast) or 'single' (Direct)
  const [recipientMode, setRecipientMode] = useState('all'); // 'all' | 'single'
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [workerSearchQuery, setWorkerSearchQuery] = useState('');

  // Form Fields
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState('Normal'); // 'Normal' | 'High' | 'Urgent'
  const [sending, setSending] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // History Tab States
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState('all'); // 'all' | 'broadcast' | 'direct'
  const [selectedHistoryDetail, setSelectedHistoryDetail] = useState(null);

  // Fetch initial data
  const fetchData = useCallback(async () => {
    try {
      const [workersData, historyData] = await Promise.all([
        workerService.getAllWorkers(),
        notificationService.getAdminHistory()
      ]);
      setWorkers(Array.isArray(workersData) ? workersData : []);
      setHistory(Array.isArray(historyData) ? historyData : []);
    } catch {
      showToast('Unable to load notifications data', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const currentSelectedWorker = useMemo(() => {
    return workers.find(w => w.id === selectedWorkerId || w.userId === selectedWorkerId || String(w.dbId) === selectedWorkerId);
  }, [workers, selectedWorkerId]);

  // Submit Handler
  const handleSendClick = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Please enter a notification title', 'error');
      return;
    }
    if (!message.trim()) {
      showToast('Please write a message', 'error');
      return;
    }
    if (recipientMode === 'single' && !selectedWorkerId) {
      showToast('Please select a sanitation worker to receive this message', 'error');
      return;
    }
    if (recipientMode === 'all' && workers.length === 0) {
      showToast('No sanitation workers are registered in the system', 'error');
      return;
    }

    setShowConfirm(true);
  };

  const handleConfirmSend = async () => {
    setShowConfirm(false);
    setSending(true);

    try {
      if (recipientMode === 'all') {
        // Send Broadcast to All Workers
        await notificationService.sendBroadcastNotification({
          title: title.trim(),
          message: message.trim(),
          priority,
          targetGroup: 'all'
        });
        showToast(`Broadcast notification sent to all ${workers.length} workers!`, 'success');
      } else {
        // Send Direct Message to Single Worker
        await notificationService.sendDirectNotification({
          workerId: selectedWorkerId,
          title: title.trim(),
          message: message.trim(),
          priority
        });
        showToast(`Message sent directly to ${currentSelectedWorker?.name || 'Worker'}!`, 'success');
      }

      // Reset form & view history
      setTitle('');
      setMessage('');
      setSelectedWorkerId('');
      setWorkerSearchQuery('');
      await fetchData();
      setActiveTab('history');
    } catch (err) {
      showToast(err.message || 'Failed to send notification', 'error');
    } finally {
      setSending(false);
    }
  };

  // Filtered Sent History
  const filteredHistory = useMemo(() => {
    return history.filter(item => {
      const q = historySearch.toLowerCase();
      const matchesSearch =
        !q ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.message || '').toLowerCase().includes(q) ||
        (item.recipients || []).some(r => (r.name || '').toLowerCase().includes(q) || (r.userCode || '').toLowerCase().includes(q));

      const isBroadcast = item.targetType === 'broadcast' || item.targetType === 'group' || item.broadcastId;
      const matchesFilter =
        historyFilter === 'all' ||
        (historyFilter === 'broadcast' && isBroadcast) ||
        (historyFilter === 'direct' && !isBroadcast);

      return matchesSearch && matchesFilter;
    });
  }, [history, historySearch, historyFilter]);

  // Overall Stats
  const totalBroadcastsCount = history.filter(h => h.targetType === 'broadcast' || h.broadcastId).length;
  const totalDirectCount = history.filter(h => h.targetType === 'individual' || (!h.broadcastId && h.totalRecipients === 1)).length;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 overflow-x-hidden">
      
      {/* 1. TOP HEADER */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight font-heading flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#168A45]" />
            <span>{t('nav.notifications', 'Sanitation Worker Communications')}</span>
          </h2>
          <p className="text-xs text-slate-500 font-medium">
            Broadcast emergency alerts, zone updates, or direct instructions to municipal sanitation field workers.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-emerald-600' : ''}`} />
            <span>{t('common.refresh', 'Refresh')}</span>
          </button>

          <div className="text-xs bg-emerald-50 text-emerald-800 font-bold px-3.5 py-2 rounded-xl border border-emerald-200 flex items-center gap-1.5 shadow-2xs">
            <Users className="w-4 h-4 text-emerald-600" />
            <span>{workers.length} {t('common.all', 'Workers Available')}</span>
          </div>
        </div>
      </div>

      {/* 2. TAB SWITCHER */}
      <div className="flex bg-slate-100/80 p-1.5 rounded-2xl max-w-md border border-slate-200/60 shadow-2xs">
        <button
          onClick={() => setActiveTab('compose')}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'compose'
              ? 'bg-white text-[#168A45] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>Send Notification</span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'history'
              ? 'bg-white text-[#168A45] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Sent History ({history.length})</span>
        </button>
      </div>

      {loading ? (
        <Loading text={t('common.loading', 'Loading notification center...')} />
      ) : (
        <>
          {/* TAB 1: COMPOSE & SEND NOTIFICATION */}
          {activeTab === 'compose' && (
            <div className="bg-white rounded-3xl p-5 sm:p-8 border border-slate-200/80 shadow-[0_2px_15px_rgba(0,0,0,0.03)] space-y-7">
              
              <form onSubmit={handleSendClick} className="space-y-6">
                
                {/* STEP 1: CHOOSE RECIPIENT */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Step 1: Who should receive this notification?
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    
                    {/* Option A: All Workers */}
                    <div
                      onClick={() => setRecipientMode('all')}
                      className={`p-5 rounded-2xl border-2 cursor-pointer transition-all flex items-center gap-4 ${
                        recipientMode === 'all'
                          ? 'border-[#168A45] bg-emerald-50/50 shadow-2xs'
                          : 'border-slate-200 bg-white hover:bg-slate-50/80'
                      }`}
                    >
                      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs ${
                        recipientMode === 'all' ? 'bg-[#168A45] text-white' : 'bg-slate-100 text-slate-500'
                      }`}>
                        <Megaphone className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-slate-900 font-heading">All Sanitation Workers</h4>
                          {recipientMode === 'all' && <CheckCircle2 className="w-4 h-4 text-[#168A45]" />}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 font-medium">
                          Broadcast to all <strong>{workers.length} field workers</strong> simultaneously
                        </p>
                      </div>
                    </div>

                    {/* Option B: Specific Worker */}
                    <div
                      onClick={() => setRecipientMode('single')}
                      className={`p-5 rounded-2xl border-2 cursor-pointer transition-all flex items-center gap-4 ${
                        recipientMode === 'single'
                          ? 'border-[#168A45] bg-emerald-50/50 shadow-2xs'
                          : 'border-slate-200 bg-white hover:bg-slate-50/80'
                      }`}
                    >
                      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs ${
                        recipientMode === 'single' ? 'bg-[#168A45] text-white' : 'bg-slate-100 text-slate-500'
                      }`}>
                        <User className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-slate-900 font-heading">A Specific Worker</h4>
                          {recipientMode === 'single' && <CheckCircle2 className="w-4 h-4 text-[#168A45]" />}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 font-medium">
                          Send a private direct instruction to one selected worker
                        </p>
                      </div>
                    </div>

                  </div>

                  {/* Worker Dropdown Picker if Specific Worker is chosen */}
                  {recipientMode === 'single' && (
                    <div className="mt-3 p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-3 animate-in fade-in">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-800">Select Recipient Worker *</label>
                        {currentSelectedWorker && (
                          <span className="text-xs font-bold text-emerald-800 bg-emerald-100/70 px-2.5 py-0.5 rounded-full border border-emerald-200">
                            Selected: {currentSelectedWorker.name} ({currentSelectedWorker.id})
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                        {workers.map(w => {
                          const isSelected = selectedWorkerId === w.id;
                          return (
                            <div
                              key={w.id}
                              onClick={() => setSelectedWorkerId(w.id)}
                              className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between text-xs ${
                                isSelected
                                  ? 'bg-emerald-50 border-emerald-500 font-bold text-slate-900 shadow-2xs'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <UserAvatar user={w} size="sm" className="w-7 h-7 text-[10px] shadow-2xs" />
                                <div className="min-w-0 truncate">
                                  <p className="truncate font-bold text-slate-900">{w.name}</p>
                                  <p className="text-[10px] text-slate-400 font-mono">{w.id} • {w.zone || 'Central'}</p>
                                </div>
                              </div>
                              {isSelected && <Check className="w-4 h-4 text-[#168A45] shrink-0" />}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* STEP 2: TITLE & MESSAGE */}
                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Step 2: Message Content
                  </label>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Notification Title *
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Monsoon Drain Clearance Notice"
                      required
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 shadow-2xs font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Message Body *
                    </label>
                    <textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      rows={4}
                      placeholder="Write your announcement or instructions clearly here..."
                      required
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 shadow-2xs font-medium"
                    />
                  </div>
                </div>

                {/* STEP 3: URGENCY LEVEL */}
                <div className="pt-4 border-t border-slate-100">
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    Urgency Level
                  </label>
                  <div className="grid grid-cols-3 gap-2.5 text-xs max-w-md">
                    {[
                      { key: 'Normal', label: '🟢 Normal' },
                      { key: 'High', label: '🟡 Important' },
                      { key: 'Urgent', label: '🔴 Urgent Alert' }
                    ].map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => setPriority(p.key)}
                        className={`py-2.5 px-3 rounded-xl border font-bold text-center transition-all cursor-pointer ${
                          priority === p.key
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* SUBMIT BUTTON */}
                <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 font-medium">
                    {recipientMode === 'all' ? (
                      <span>Sending to <strong>all {workers.length} registered workers</strong></span>
                    ) : (
                      <span>Sending to <strong>{currentSelectedWorker?.name || '1 worker'}</strong></span>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={sending || (recipientMode === 'single' && !selectedWorkerId)}
                    className="bg-[#168A45] hover:bg-[#127339] text-white px-7 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 shadow-xs hover:shadow-glow-primary active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{sending ? t('common.loading', 'Sending Notification...') : recipientMode === 'all' ? `Broadcast to All Workers` : `Send Message`}</span>
                  </button>
                </div>

              </form>

            </div>
          )}

          {/* TAB 2: SENT NOTIFICATIONS & READ RECEIPTS HISTORY */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              
              {/* Search & Filter Bar */}
              <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row items-center justify-between gap-3">
                
                {/* Search */}
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder={t('common.search', 'Search sent messages...')}
                    className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 shadow-2xs font-medium"
                  />
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 w-full sm:w-auto text-xs font-bold overflow-x-auto pb-1">
                  {[
                    { key: 'all', label: `${t('common.all', 'All')} (${history.length})` },
                    { key: 'broadcast', label: `📣 Broadcasts (${totalBroadcastsCount})` },
                    { key: 'direct', label: `👤 Direct (${totalDirectCount})` }
                  ].map(f => (
                    <button
                      key={f.key}
                      onClick={() => setHistoryFilter(f.key)}
                      className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer shrink-0 ${
                        historyFilter === f.key
                          ? 'bg-[#168A45] text-white shadow-2xs font-bold'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

              </div>

              {/* Sent Messages List */}
              {filteredHistory.length === 0 ? (
                <EmptyState
                  title={t('notifications.noNotifications', 'No Sent Messages Found')}
                  description={
                    historySearch || historyFilter !== 'all'
                      ? 'No messages match your search criteria.'
                      : 'You haven’t sent any notifications yet. Click "Send a Notification" to get started!'
                  }
                />
              ) : (
                <div className="space-y-3">
                  {filteredHistory.map((item) => {
                    const isBroadcast = item.targetType === 'broadcast' || item.targetType === 'group' || item.broadcastId;
                    const readPercent = item.totalRecipients > 0 ? Math.round((item.readCount / item.totalRecipients) * 100) : 0;
                    const isUrgent = item.priority === 'Urgent';

                    return (
                      <div
                        key={item.id}
                        className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        {/* Left Info */}
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            
                            {/* Type Badge */}
                            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                              isBroadcast ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {isBroadcast ? <Megaphone className="w-3 h-3" /> : <User className="w-3 h-3" />}
                              <span>{isBroadcast ? `Broadcast to ${item.totalRecipients} Workers` : `Direct to ${item.recipient?.name || 'Worker'}`}</span>
                            </span>

                            {/* Priority Badge */}
                            {isUrgent && (
                              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                Urgent
                              </span>
                            )}

                            <span className="text-[11px] text-slate-400 font-mono">
                              Sent on {item.date} at {item.time}
                            </span>
                          </div>

                          <h3 className="text-sm font-bold text-slate-900 font-heading">{item.title}</h3>
                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed font-medium">{item.message}</p>
                        </div>

                        {/* Right: Read Status & View Details Button */}
                        <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2.5 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                          
                          {/* Read Status Badge */}
                          {isBroadcast ? (
                            <div className="text-right">
                              <span className="text-xs font-bold text-slate-800 block">
                                {item.readCount} of {item.totalRecipients} Read
                              </span>
                              <div className="w-24 bg-slate-100 h-1.5 rounded-full overflow-hidden mt-1">
                                <div
                                  className="bg-[#168A45] h-full rounded-full"
                                  style={{ width: `${readPercent}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <div>
                              {item.readCount > 0 ? (
                                <span className="inline-flex items-center gap-1 text-xs text-emerald-800 font-bold bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 shadow-2xs">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  Confirmed Read
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full font-medium">
                                  <Clock className="w-3.5 h-3.5" />
                                  Unread
                                </span>
                              )}
                            </div>
                          )}

                          <button
                            onClick={() => setSelectedHistoryDetail(item)}
                            className="text-xs font-bold text-[#168A45] hover:text-[#127339] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>{t('common.view', 'View Details')}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                      </div>
                    );
                  })}
                </div>
              )}

            </div>
          )}
        </>
      )}

      {/* SIMPLE DETAILS MODAL */}
      {selectedHistoryDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-[calc(100vw-1.5rem)] sm:max-w-xl w-full border border-slate-200 shadow-2xl overflow-hidden animate-in zoom-in-95">
            
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shadow-2xs shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-xs sm:text-sm text-slate-900 font-heading">Message Details</h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 font-mono">Sent on {selectedHistoryDetail.date} at {selectedHistoryDetail.time}</p>
                </div>
              </div>

              <button
                onClick={() => setSelectedHistoryDetail(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs max-h-[65vh] overflow-y-auto">
              {/* Message Content */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Title & Message</span>
                <h4 className="text-sm font-bold text-slate-900 font-heading">{selectedHistoryDetail.title}</h4>
                <p className="text-slate-700 leading-relaxed whitespace-pre-wrap font-medium">{selectedHistoryDetail.message}</p>
              </div>

              {/* Per-Worker Read Status */}
              <div className="space-y-2">
                <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                  Recipient Status ({selectedHistoryDetail.readCount} of {selectedHistoryDetail.totalRecipients} Read)
                </h4>

                <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {(selectedHistoryDetail.recipients || []).map((r, i) => (
                    <div key={i} className="p-3 flex items-center justify-between hover:bg-slate-50">
                      <div>
                        <p className="font-bold text-slate-900">{r.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{r.userCode} • {r.zone || 'Central Zone'}</p>
                      </div>

                      <div>
                        {r.isRead ? (
                          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 border border-emerald-200 shadow-2xs">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Read {r.readAt ? new Date(r.readAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 bg-slate-100 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 font-medium">
                            <Clock className="w-3 h-3" />
                            Unread
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 flex justify-end bg-slate-50/60">
              <button
                onClick={() => setSelectedHistoryDetail(null)}
                className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2 rounded-xl text-xs font-bold cursor-pointer"
              >
                {t('common.close', 'Close')}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* CONFIRMATION POPUP */}
      <ConfirmDialog
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleConfirmSend}
        title="Confirm Send Notification"
        message={
          recipientMode === 'all'
            ? `Are you sure you want to broadcast "${title}" to all ${workers.length} sanitation workers?`
            : `Are you sure you want to send "${title}" directly to ${currentSelectedWorker?.name}?`
        }
        confirmText={recipientMode === 'all' ? `Broadcast to All Workers` : `Send Message`}
        loading={sending}
      />

    </div>
  );
};

export default AdminNotifications;
