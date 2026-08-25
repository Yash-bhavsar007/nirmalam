import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { greenCreditService } from '../../services/greenCreditService';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import ClaimCreditModal from '../../components/ClaimCreditModal';
import Loading from '../../components/Loading';
import {
  BADGE_TIERS,
  getBadgeForCredits,
  getBadgeProgress
} from '../../utils/greenCreditConstants';
import {
  Award,
  Coins,
  CheckCircle2,
  Lock,
  Gift,
  ArrowRight
} from 'lucide-react';

const GreenBadges = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creditData, setCreditData] = useState(null);
  const [filterType, setFilterType] = useState('ALL');
  const [claimModalOpen, setClaimModalOpen] = useState(false);

  const fetchCredits = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);

    try {
      const data = await greenCreditService.getMyGreenCredits();
      setCreditData(data);
    } catch (err) {
      showToast(err.message || 'Failed to load Green Credits', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchCredits();
  }, [fetchCredits]);

  if (loading) {
    return <Loading text={t('common.loading', 'Loading your Green Badges...')} />;
  }

  const balance = creditData?.balance ?? 0;
  const currentBadge = creditData?.badge || getBadgeForCredits(balance);
  const progress = creditData?.progress || getBadgeProgress(balance);
  const transactions = creditData?.transactions || [];

  const filteredTransactions = transactions.filter((txn) => {
    if (filterType === 'ALL') return true;
    return txn.transactionType === filterType;
  });

  return (
    <div className="space-y-6 pb-10 max-w-6xl mx-auto overflow-x-hidden">
      
      {/* 1. CURRENT STATUS & PROGRESS CARD */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          
          {/* Left: Badge & Balance */}
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-emerald-50 text-2xl sm:text-3xl flex items-center justify-center border border-emerald-200 shrink-0 shadow-2xs">
              {currentBadge.icon}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 font-heading">
                  {currentBadge.name}
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-[#168A45]">
                  Current Badge
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {currentBadge.description}
              </p>
              <div className="flex items-baseline gap-2 mt-2">
                <span className={`text-2xl font-black font-heading ${balance < 0 ? 'text-rose-600' : 'text-[#168A45]'}`}>
                  {balance}
                </span>
                <span className="text-xs font-semibold text-slate-600">{t('citizen.greenCredits', 'Green Credits')}</span>
                {balance < 0 && (
                  <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                    Negative Balance
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Progress to Next Tier & Claim Button */}
          <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-stretch gap-3 md:max-w-xs w-full">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 flex-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">Next Milestone:</span>
                <span className="font-bold text-slate-800">
                  {progress.isMaxTier ? 'Maximum Level' : progress.nextBadge?.name}
                </span>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#168A45] h-full rounded-full transition-all duration-300"
                  style={{ width: `${progress.percentage}%` }}
                ></div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500">
                {progress.isMaxTier ? (
                  <span className="text-[#168A45] font-bold">Maximum badge achieved</span>
                ) : (
                  <>
                    <span>{progress.currentCredits} credits</span>
                    <span className="font-bold text-[#168A45]">{progress.remainingCredits} remaining</span>
                    <span>{progress.creditsRequired} required</span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setClaimModalOpen(true)}
              className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer hover:shadow-md"
            >
              <Gift className="w-4 h-4" />
              <span>{t('badges.claimRewardsBtn', 'Claim & Redeem Rewards')}</span>
            </button>
          </div>

        </div>
      </div>

      {/* 2. BADGE LEVELS */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 font-heading flex items-center gap-2">
            <Award className="w-4 h-4 text-[#168A45]" />
            <span>{t('badges.title', 'Nirmalam Green Badges')}</span>
          </h3>
          <span className="text-[11px] text-slate-400 font-medium">7 Levels</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {BADGE_TIERS.map((tier) => {
            const isCurrent = currentBadge.id === tier.id;
            const isUnlocked = balance >= tier.minCredits;

            return (
              <div
                key={tier.id}
                className={`p-3 rounded-2xl border text-center flex flex-col items-center justify-between transition-all ${
                  isCurrent
                    ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400/30'
                    : isUnlocked
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-white border-slate-200/70 opacity-60'
                }`}
              >
                <div className="text-2xl mb-1.5">{tier.icon}</div>
                <h4 className="text-xs font-bold text-slate-900 line-clamp-1">{tier.name}</h4>
                <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                  {tier.maxCredits === Infinity ? `${tier.minCredits}+` : `${tier.minCredits} pts`}
                </p>

                <div className="mt-2.5 pt-2 border-t border-slate-200/60 w-full text-[10px] font-bold">
                  {isCurrent ? (
                    <span className="text-[#168A45]">Current</span>
                  ) : isUnlocked ? (
                    <span className="text-emerald-700 inline-flex items-center gap-0.5">
                      <CheckCircle2 className="w-3 h-3" /> Unlocked
                    </span>
                  ) : (
                    <span className="text-slate-400 inline-flex items-center gap-0.5">
                      <Lock className="w-2.5 h-2.5" /> Locked
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. TRANSACTION HISTORY */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 font-heading flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-500" />
              <span>{t('badges.historyTitle', 'Credit History')}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Authoritative record of earned rewards and adjustments
            </p>
          </div>

          {/* Clean Filter Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold self-start sm:self-auto">
            {[
              { id: 'ALL', label: t('common.all', 'All') },
              { id: 'EARNED', label: 'Earned' },
              { id: 'PENALTY', label: 'Penalties' },
              { id: 'REVERSAL', label: 'Reversals' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-3 py-1 rounded-lg transition-all cursor-pointer text-xs ${
                  filterType === tab.id
                    ? 'bg-white text-slate-900 shadow-2xs font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Transactions Table */}
        {filteredTransactions.length === 0 ? (
          <div className="text-center py-8 text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            {t('badges.noHistory', 'No credit transactions found.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[500px]">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="pb-2.5 px-3">{t('tables.date', 'Date')}</th>
                  <th className="pb-2.5 px-3">Report</th>
                  <th className="pb-2.5 px-3">Reason</th>
                  <th className="pb-2.5 px-3">Change</th>
                  <th className="pb-2.5 px-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((txn) => {
                  const isEarned = txn.transactionType === 'EARNED';
                  const isPenalty = txn.transactionType === 'PENALTY';

                  return (
                    <tr key={txn.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 whitespace-nowrap text-slate-600 font-medium">
                        {txn.date}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {txn.rawComplaintId ? (
                          <Link
                            to={`/citizen/track-complaint/${encodeURIComponent(txn.complaintId.replace('#', ''))}`}
                            className="text-[#168A45] hover:underline font-bold font-mono inline-flex items-center gap-1"
                          >
                            <span>{txn.complaintId}</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        ) : (
                          <span className="text-slate-500 font-medium">{txn.complaintId}</span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-slate-600 font-medium max-w-sm">
                        {txn.reason}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          isEarned
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : isPenalty
                            ? 'bg-rose-50 text-rose-800 border border-rose-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}>
                          {isEarned && `+${txn.amount}`}
                          {isPenalty && `${txn.amount}`}
                          {!isEarned && !isPenalty && `${txn.amount}`}
                        </span>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-right font-mono font-bold text-slate-800">
                        {txn.newBalance} pts
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Claim Rewards Modal */}
      <ClaimCreditModal
        isOpen={claimModalOpen}
        onClose={() => setClaimModalOpen(false)}
        currentBalance={balance}
      />

    </div>
  );
};

export default GreenBadges;
