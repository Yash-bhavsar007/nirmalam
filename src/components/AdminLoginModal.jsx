import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { ShieldCheck, Eye, EyeOff, X, AlertCircle, LogIn, MessageSquare, KeyRound } from 'lucide-react';
import WhatsAppOtpModal from './WhatsAppOtpModal';
import authService from '../services/authService';

const AdminLoginModal = ({ isOpen, onClose }) => {
  const { login, loginWithOtp, logout } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [authMode, setAuthMode] = useState('password'); // 'password' | 'whatsapp'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // WhatsApp OTP modal states
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      setEmail('');
      setPassword('');
      setPhone('');
      setShowPassword(false);
      setErrorMessage('');
      setAuthMode('password');
      setOtpModalOpen(false);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!email.trim() || !password.trim()) {
      setErrorMessage(t('auth.emailPlaceholder', 'Please enter email and password.'));
      return;
    }

    setLoading(true);
    try {
      const res = await login(email.trim().toLowerCase(), password);
      if (res.success) {
        if (res.user?.role === 'admin') {
          showToast(`Welcome back, ${res.user.name}!`, 'success');
          onClose();
          navigate('/admin/dashboard', { replace: true });
        } else {
          await logout();
          const denied = t('common.accessDeniedMsg', 'Access Denied: Administrator privileges required.');
          setErrorMessage(denied);
          showToast(denied, 'error');
        }
      } else {
        const err = res.error || t('auth.passwordPlaceholder', 'Invalid administrator credentials.');
        setErrorMessage(err);
        showToast(err, 'error');
      }
    } catch (err) {
      const msg = err.message || 'An error occurred during authentication.';
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSendAdminWhatsAppOtp = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!phone.trim() || phone.trim().length < 10) {
      setErrorMessage('Please enter a valid registered Admin WhatsApp phone number.');
      return;
    }

    setLoading(true);
    setOtpError('');
    try {
      await authService.sendWhatsAppOTP(phone.trim(), 'login', 'admin');
      showToast(`Admin verification code sent to WhatsApp (+${phone.replace(/\D/g, '')})`, 'info');
      setOtpModalOpen(true);
    } catch (err) {
      const msg = err.message || 'Failed to send admin verification code.';
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAdminOtp = async (inputOtp) => {
    setOtpLoading(true);
    setOtpError('');
    try {
      const res = await loginWithOtp(phone.trim(), inputOtp, 'admin');
      if (res.success && res.user) {
        const adminUser = res.user;
        const role = String(adminUser?.role || '').trim().toLowerCase();
        if (role === 'admin') {
          showToast(`Welcome back, ${adminUser.name}!`, 'success');
          setOtpModalOpen(false);
          onClose();
          navigate('/admin/dashboard', { replace: true });
        } else {
          await logout();
          setOtpError('Access Denied: Administrator privileges required.');
        }
      } else {
        setOtpError(res.error || 'Verification failed. Please try again.');
      }
    } catch (err) {
      setOtpError(err.message || 'Verification failed. Please try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendAdminOtp = async () => {
    try {
      await authService.sendWhatsAppOTP(phone.trim(), 'login', 'admin');
      showToast('New admin verification code dispatched to WhatsApp', 'info');
    } catch (err) {
      setOtpError(err.message || 'Failed to resend code');
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-2.5 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-login-title"
      >
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        {/* Modal Dialog */}
        <div
          className="relative bg-white rounded-2xl shadow-2xl border border-slate-200/90 w-full max-w-[calc(100vw-1.5rem)] sm:max-w-sm overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="bg-[#09252A] text-white px-4 sm:px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 id="admin-login-title" className="font-bold text-sm text-white font-heading">
                  {t('auth.adminLoginTitle', 'Admin Gateway')}
                </h3>
                <p className="text-[10px] text-slate-300">
                  {t('auth.adminLoginSubtitle', 'Authorized Personnel Only')}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form Body */}
          <div className="p-4 sm:p-6">
            {errorMessage && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200/80 flex items-start gap-2 text-xs text-rose-700 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Mode Switcher */}
            <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200/80 mb-4">
              <button
                type="button"
                onClick={() => { setAuthMode('password'); setErrorMessage(''); }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  authMode === 'password'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Password</span>
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('whatsapp'); setErrorMessage(''); }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  authMode === 'whatsapp'
                    ? 'bg-white text-[#168A45] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#168A45]" />
                <span>WhatsApp OTP</span>
              </button>
            </div>

            {authMode === 'password' ? (
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('auth.email', 'Admin Email')}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="sutharmarmik1511@gmail.com"
                    required
                    autoComplete="email"
                    autoFocus
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 placeholder-slate-400 bg-slate-50/50 hover:bg-white focus:bg-white transition-all shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('auth.password', 'Password')}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('auth.adminKeyPlaceholder', 'Enter administrator password')}
                      required
                      autoComplete="current-password"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 placeholder-slate-400 bg-slate-50/50 hover:bg-white focus:bg-white transition-all shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#168A45] hover:bg-[#127339] text-white py-3 rounded-xl font-bold text-xs transition-all shadow-xs hover:shadow-md flex items-center justify-center gap-2 mt-2 cursor-pointer disabled:opacity-70 active:scale-[0.99]"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" />
                      <span>{t('auth.signInBtn', 'Authenticate Admin')}</span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSendAdminWhatsAppOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Admin Registered WhatsApp Phone
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98000 15110"
                    required
                    autoComplete="tel"
                    autoFocus
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 placeholder-slate-400 bg-slate-50/50 hover:bg-white focus:bg-white transition-all shadow-2xs"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Enter your authorized administrator WhatsApp mobile number.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#168A45] hover:bg-[#127339] text-white py-3 rounded-xl font-bold text-xs transition-all shadow-xs hover:shadow-md flex items-center justify-center gap-2 mt-2 cursor-pointer disabled:opacity-70 active:scale-[0.99]"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <MessageSquare className="w-4 h-4" />
                      <span>Send Admin OTP</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Admin WhatsApp OTP Modal */}
      <WhatsAppOtpModal
        isOpen={otpModalOpen}
        onClose={() => setOtpModalOpen(false)}
        phone={phone}
        title="Admin WhatsApp Verification"
        subtitle="Please enter the 6-digit administrative verification code sent to your WhatsApp"
        onVerify={handleVerifyAdminOtp}
        onResend={handleResendAdminOtp}
        loading={otpLoading}
        error={otpError}
      />
    </>
  );
};

export default AdminLoginModal;
