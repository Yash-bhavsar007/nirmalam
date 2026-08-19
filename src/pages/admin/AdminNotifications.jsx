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
  Info,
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

  // Filtered workers list for single worker picker
  const filteredWorkers = useMemo(() => {
    if (!workerSearchQuery.trim()) return workers;
    const q = workerSearchQuery.toLowerCase();
    return workers.filter(w =>
      (w.name || '').toLowerCase().includes(q) ||
      (w.id || '').toLowerCase().includes(q) ||
      (w.zone || '').toLowerCase().includes(q) ||
      (w.phone || '').toLowerCase().includes(q)
    );
  }, [workers, workerSearchQuery]);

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
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      
      {/* 1. TOP HEADER */}
      <div className="bg-white rounded-[12px] p-6 border border-slate-100 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#168A45]" />
            Sanitation Worker Notifications
          </h2>
          <p className="text-xs text-slate-500">
            Easily send announcements to all sanitation workers or message an individual worker directly.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-3 py-2 text-xs font-semibold rounded-[8px] border border-slate-200 text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-emerald-600' : ''}`} />
            Refresh
          </button>

          <div className="text-xs bg-[#EAF7EE] text-[#168A45] font-bold px-3 py-2 rounded-[8px] border border-emerald-200 flex items-center gap-1.5">
            <Users className="w-4 h-4" />
            <span>{workers.length} Workers Available</span>
          </div>
        </div>
      </div>

      {/* 2. SIMPLE 2-TAB SWITCHER */}
      <div className="flex bg-slate-100 p-1 rounded-[10px] max-w-md">
        <button
          onClick={() => setActiveTab('compose')}
          className={`flex-1 py-2.5 px-4 rounded-[8px] text-xs font-bold transition-all flex items-center justify-center gap-2 ${
            activeTab === 'compose'
              ? 'bg-white text-[#168A45] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          Send a Notification
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2.5 px-4 rounded-[8px] text-xs font-bold transition-all flex items-center justify-center gap-2 ${
            activeTab === 'history'
              ? 'bg-white text-[#168A45] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Sent History ({history.length})
        </button>
      </div>

      {loading ? (
        <Loading text="Loading notification center..." />
      ) : (
        <>
          {/* ========================================================================= */}
          {/* TAB 1: COMPOSE & SEND NOTIFICATION (SIMPLE & INTUITIVE)                  */}
          {/* ========================================================================= */}
          {activeTab === 'compose' && (
            <div className="bg-white rounded-[12px] p-6 sm:p-8 border border-slate-100 shadow-soft space-y-7">
              
              <form onSubmit={handleSendClick} className="space-y-6">
                
                {/* STEP 1: CHOOSE WHO RECEIVES THIS */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Step 1: Who should receive this notification?
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    
                    {/* Option A: All Workers */}
                    <div
                      onClick={() => setRecipientMode('all')}
                      className={`p-4 rounded-[10px] border-2 cursor-pointer transition-all flex items-center gap-3.5 ${
                        recipientMode === 'all'
                          ? 'border-[#168A45] bg-[#EAF7EE]/60 shadow-xs'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        recipientMode === 'all' ? 'bg-[#168A45] text-white' : 'bg-slate-100 text-slate-500'
                      }`}>
                        <Megaphone className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-slate-900">All Sanitation Workers</h4>
                          {recipientMode === 'all' && <CheckCircle2 className="w-4 h-4 text-[#168A45]" />}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Broadcast to all <strong>{workers.length} workers</strong> simultaneously
                        </p>
                      </div>
                    </div>

                    {/* Option B: Specific Worker */}
                    <div
                      onClick={() => setRecipientMode('single')}
                      className={`p-4 rounded-[10px] border-2 cursor-pointer transition-all flex items-center gap-3.5 ${
                        recipientMode === 'single'
                          ? 'border-[#168A45] bg-[#EAF7EE]/60 shadow-xs'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        recipientMode === 'single' ? 'bg-[#168A45] text-white' : 'bg-slate-100 text-slate-500'
                      }`}>
                        <User className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-slate-900">A Specific Worker</h4>
                          {recipientMode === 'single' && <CheckCircle2 className="w-4 h-4 text-[#168A45]" />}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Send a private message to one selected worker
                        </p>
                      </div>
                    </div>

                  </div>

                  {/* Worker Dropdown Picker if Specific Worker is chosen */}
                  {recipientMode === 'single' && (
                    <div className="mt-3 p-4 bg-slate-50 rounded-[10px] border border-slate-200 space-y-3 animate-in fade-in">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">Select Recipient Worker *</label>
                        {currentSelectedWorker && (
                          <span className="text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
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
                              className={`p-2.5 rounded-[8px] border cursor-pointer transition-all flex items-center justify-between text-xs ${
                                isSelected
                                  ? 'bg-[#EAF7EE] border-[#168A45] font-bold text-slate-900'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <UserAvatar user={w} size="sm" className="w-7 h-7 text-[10px]" />
                                <div className="min-w-0 truncate">
                                  <p className="truncate font-semibold">{w.name}</p>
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
                <div className="space-y-4 pt-1 border-t border-slate-100">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Step 2: Message Content
                  </label>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Notification Title *
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Monsoon Drain Clearance Notice"
                      required
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#168A45]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Message Body *
                    </label>
                    <textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      rows={4}
                      placeholder="Write your announcement or instructions clearly here..."
                      required
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#168A45]"
                    />
                  </div>
                </div>

                {/* STEP 3: URGENCY LEVEL */}
                <div className="pt-1 border-t border-slate-100">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Urgency Level
                  </label>
                  <div className="grid grid-cols-3 gap-2 text-xs max-w-md">
                    {[
                      { key: 'Normal', label: '🟢 Normal' },
                      { key: 'High', label: '🟡 Important' },
                      { key: 'Urgent', label: '🔴 Urgent Alert' }
                    ].map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => setPriority(p.key)}
                        className={`py-2 px-2 rounded-[8px] border font-semibold text-center transition-all ${
                          priority === p.key
                            ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* SUBMIT BUTTON */}
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                  <div className="text-xs text-slate-500">
                    {recipientMode === 'all' ? (
                      <span>Sending to <strong>all {workers.length} workers</strong></span>
                    ) : (
                      <span>Sending to <strong>{currentSelectedWorker?.name || '1 worker'}</strong></span>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={sending || (recipientMode === 'single' && !selectedWorkerId)}
                    className="bg-[#168A45] hover:bg-[#127339] text-white px-7 py-2.5 rounded-[8px] text-xs font-bold inline-flex items-center gap-2 shadow-xs transition-all disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    {sending ? 'Sending Notification...' : recipientMode === 'all' ? `Broadcast to All Workers` : `Send Message`}
                  </button>
                </div>

              </form>

            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: SENT NOTIFICATIONS & READ RECEIPTS HISTORY                        */}
          {/* ========================================================================= */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              
              {/* Search & Filter Bar */}
              <div className="bg-white rounded-[10px] p-4 border border-slate-100 shadow-soft flex flex-col sm:flex-row items-center justify-between gap-3">
                
                {/* Search */}
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Search sent messages..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-[8px] border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#168A45]"
                  />
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 w-full sm:w-auto text-xs font-semibold">
                  {[
                    { key: 'all', label: `All (${history.length})` },
                    { key: 'broadcast', label: `📣 Broadcasts (${totalBroadcastsCount})` },
                    { key: 'direct', label: `👤 Direct (${totalDirectCount})` }
                  ].map(f => (
                    <button
                      key={f.key}
                      onClick={() => setHistoryFilter(f.key)}
                      className={`px-3 py-1.5 rounded-full transition-all ${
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
                  title="No Sent Messages Found"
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
                        className="bg-white rounded-[12px] p-5 border border-slate-100 shadow-soft hover:border-slate-200 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        {/* Left Info */}
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            
                            {/* Type Badge */}
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                              isBroadcast ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {isBroadcast ? <Megaphone className="w-3 h-3" /> : <User className="w-3 h-3" />}
                              {isBroadcast ? `Broadcast to ${item.totalRecipients} Workers` : `Direct to ${item.recipient?.name || 'Worker'}`}
                            </span>

                            {/* Priority Badge */}
                            {isUrgent && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                Urgent
                              </span>
                            )}

                            <span className="text-[11px] text-slate-400">
                              Sent on {item.date} at {item.time}
                            </span>
                          </div>

                          <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{item.message}</p>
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
                                <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-bold bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  Confirmed Read
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                                  <Clock className="w-3.5 h-3.5" />
                                  Unread
                                </span>
                              )}
                            </div>
                          )}

                          <button
                            onClick={() => setSelectedHistoryDetail(item)}
                            className="text-xs font-bold text-[#168A45] hover:text-[#127339] hover:underline inline-flex items-center gap-1"
                          >
                            <span>View Details</span>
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

      {/* ========================================================================= */}
      {/* SIMPLE DETAILS MODAL                                                      */}
      {/* ========================================================================= */}
      {selectedHistoryDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-[14px] max-w-xl w-full border border-slate-100 shadow-2xl overflow-hidden animate-in zoom-in-95">
            
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Message Details</h3>
                  <p className="text-[11px] text-slate-500">Sent on {selectedHistoryDetail.date} at {selectedHistoryDetail.time}</p>
                </div>
              </div>

              <button
                onClick={() => setSelectedHistoryDetail(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs max-h-[65vh] overflow-y-auto">
              {/* Message Content */}
              <div className="p-4 bg-slate-50 rounded-[10px] border border-slate-200 space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Title & Message</span>
                <h4 className="text-sm font-bold text-slate-900">{selectedHistoryDetail.title}</h4>
                <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">{selectedHistoryDetail.message}</p>
              </div>

              {/* Per-Worker Read Status */}
              <div className="space-y-2">
                <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                  Recipient Status ({selectedHistoryDetail.readCount} of {selectedHistoryDetail.totalRecipients} Read)
                </h4>

                <div className="border border-slate-200 rounded-[8px] divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {(selectedHistoryDetail.recipients || []).map((r, i) => (
                    <div key={i} className="p-2.5 flex items-center justify-between hover:bg-slate-50">
                      <div>
                        <p className="font-bold text-slate-900">{r.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{r.userCode} • {r.zone || 'Central Zone'}</p>
                      </div>

                      <div>
                        {r.isRead ? (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full inline-flex items-center gap-1 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Read {r.readAt ? new Date(r.readAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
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
                className="bg-slate-800 hover:bg-slate-900 text-white px-5 py-2 rounded-[8px] text-xs font-semibold"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CONFIRMATION POPUP                                                        */}
      {/* ========================================================================= */}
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
