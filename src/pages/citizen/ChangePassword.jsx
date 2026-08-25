import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { authService } from '../../services/authService';
import { KeyRound, Lock } from 'lucide-react';

const ChangePassword = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!currentPassword || !newPassword || !confirmPassword) {
      showToast('Please fill all fields', 'error');
      return;
    }

    if (newPassword.length < 6) {
      showToast(t('changePassword.minChar', 'New password must be at least 6 characters'), 'error');
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast(t('changePassword.mismatch', 'New passwords do not match'), 'error');
      return;
    }

    setLoading(true);
    try {
      await authService.changePassword(user.id, currentPassword, newPassword);
      showToast(t('changePassword.success', 'Password updated successfully!'), 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      showToast(err.message || 'Failed to update password', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto overflow-x-hidden">
      <div className="bg-white rounded-3xl p-5 sm:p-8 border border-slate-200/80 shadow-[0_2px_15px_rgba(0,0,0,0.03)]">
        <div className="text-center mb-5 sm:mb-6">
          <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl bg-emerald-50 text-[#168A45] border border-emerald-200/70 flex items-center justify-center mx-auto mb-3.5 shadow-2xs">
            <KeyRound className="w-6 h-6" />
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 font-heading">
            {t('changePassword.title', 'Change Password')}
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            {t('changePassword.subtitle', 'Ensure your account uses a secure, modern password')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t('changePassword.currentPassword', 'Current Password')}
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder={t('changePassword.currentPasswordPlaceholder', 'Enter current password')}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white shadow-2xs font-medium transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t('changePassword.newPassword', 'New Password')}
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t('changePassword.newPasswordPlaceholder', 'Minimum 6 characters')}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white shadow-2xs font-medium transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t('changePassword.confirmPassword', 'Confirm New Password')}
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t('changePassword.confirmPasswordPlaceholder', 'Re-enter new password')}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white shadow-2xs font-medium transition-all"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#168A45] hover:bg-[#127339] text-white py-3 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-xs hover:shadow-glow-primary active:scale-[0.99] mt-4 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{loading ? t('changePassword.updating', 'Updating Password...') : t('changePassword.submitBtn', 'Update Password')}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChangePassword;
