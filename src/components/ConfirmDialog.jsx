import React from 'react';
import Modal from './Modal';
import { AlertTriangle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const ConfirmDialog = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  type = 'danger',
  loading = false
}) => {
  const { t } = useLanguage();

  const defaultTitle = title || t('modals.confirmBtn', 'Confirm Action');
  const defaultMessage = message || t('common.warning', 'Are you sure you want to proceed?');
  const defaultConfirmText = confirmText || t('modals.confirmBtn', 'Confirm');
  const defaultCancelText = cancelText || t('common.cancel', 'Cancel');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={defaultTitle} maxWidth="max-w-md">
      <div className="flex items-start gap-3.5">
        <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
          type === 'danger' ? 'bg-rose-50 text-rose-600 border border-rose-200/80' : 'bg-amber-50 text-amber-600 border border-amber-200/80'
        }`}>
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">{defaultMessage}</p>
        </div>
      </div>

      <div className="mt-5 sm:mt-6 flex items-center justify-end gap-2.5 pt-3.5 sm:pt-4 border-t border-slate-100">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors cursor-pointer"
        >
          {defaultCancelText}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={`px-4 py-2 text-xs font-bold text-white rounded-xl transition-all shadow-xs cursor-pointer ${
            type === 'danger'
              ? 'bg-rose-600 hover:bg-rose-700'
              : 'bg-[#168A45] hover:bg-[#127339]'
          }`}
        >
          {loading ? t('common.loading', 'Processing...') : defaultConfirmText}
        </button>
      </div>
    </Modal>
  );
};

export default ConfirmDialog;
