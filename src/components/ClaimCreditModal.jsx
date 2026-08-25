import React from 'react';
import {
  Gift,
  Coins,
  X,
  Sparkles,
  Building2
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const ClaimCreditModal = ({ isOpen, onClose, currentBalance = 0, rewards = [] }) => {
  const { t } = useLanguage();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-2.5 sm:p-4">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity" onClick={onClose} />

      {/* Modal Card */}
      <div className="relative bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-[calc(100vw-1.5rem)] sm:max-w-lg overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-150 flex flex-col">
        
        {/* Header */}
        <div className="bg-[#0B1E23] text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
              <Gift className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </div>
            <div>
              <h3 className="font-bold text-xs sm:text-base text-white font-heading">
                {t('badges.claimRewardsBtn', 'Civic Rewards & Incentives')}
              </h3>
              <p className="text-[10px] sm:text-[11px] text-slate-300">
                {t('modals.claimCreditsTitle', 'Green credit redemption portal')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Balance Status Banner */}
        <div className="bg-emerald-50/80 px-4 sm:px-6 py-2.5 border-b border-emerald-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-[#168A45]" />
            <span className="text-xs text-slate-700 font-medium">{t('citizen.greenCredits', 'Your Balance')}:</span>
            <span className="text-xs sm:text-sm font-black text-[#168A45] font-heading">{currentBalance} Green Credits</span>
          </div>
          <span className="text-[10px] text-emerald-800 font-bold bg-emerald-100/90 px-2 py-0.5 rounded-md">
            {t('auth.citizenRole', 'Active Citizen')}
          </span>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 space-y-4">
          {rewards && rewards.length > 0 ? (
            /* If rewards exist */
            <div className="space-y-3">
              {rewards.map((reward) => (
                <div
                  key={reward.id}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-white flex items-center justify-between gap-3 shadow-2xs"
                >
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">{reward.title}</h4>
                    <p className="text-[11px] text-slate-500">{reward.provider}</p>
                  </div>
                  <span className="text-xs font-bold text-[#168A45] shrink-0">{reward.cost} Credits</span>
                </div>
              ))}
            </div>
          ) : (
            /* Clean Empty State (Flushed Rewards) */
            <div className="text-center py-5 sm:py-6 px-2 sm:px-4 space-y-4">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/80 flex items-center justify-center mx-auto shadow-2xs">
                <Building2 className="w-7 h-7 sm:w-8 sm:h-8 opacity-80" />
              </div>

              <div className="space-y-1.5 max-w-sm mx-auto">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 font-heading">
                  {t('badges.noHistory', 'No Active Rewards Available')}
                </h4>
                <p className="text-[11px] sm:text-xs text-slate-500 leading-relaxed">
                  Partner organizations and government authorities will publish rewards vouchers here.
                </p>
              </div>

              {/* Informational Notice */}
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 text-left flex items-start gap-2 text-xs text-slate-600">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed text-slate-600">
                  <strong className="text-slate-800">Coming Soon:</strong> Municipal vouchers, public transit rebates, and clean city perks. Keep earning credits by reporting waste!
                </p>
              </div>
            </div>
          )}

          {/* Footer Action */}
          <div className="pt-2 flex justify-end">
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              {t('common.close', 'Close')}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default ClaimCreditModal;
