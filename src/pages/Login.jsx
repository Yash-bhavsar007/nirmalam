import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Eye, EyeOff, Users, ShieldCheck, UserCheck, LogIn, ArrowRight, MessageSquare, KeyRound } from 'lucide-react';
import AnimatedWasteTruck from '../components/AnimatedWasteTruck';
import AdminLoginModal from '../components/AdminLoginModal';
import WhatsAppOtpModal from '../components/WhatsAppOtpModal';
import authService from '../services/authService';

const Login = () => {
  const { login, loginWithOtp } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  // Auth Mode: 'password' | 'whatsapp'
  const [authMode, setAuthMode] = useState('password');

  // Password Login States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // WhatsApp OTP Login States
  const [phone, setPhone] = useState('');
  const [portalRole, setPortalRole] = useState('citizen');
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');

  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const from = location.state?.from?.pathname;

  const handleSuccessfulAuth = (user) => {
    showToast(`Welcome back, ${user.name}!`, 'success');
    const role = String(user.role || 'citizen').trim().toLowerCase();

    let targetRoute = null;
    if (role === 'admin') {
      targetRoute = (from && from.startsWith('/admin')) ? from : '/admin/dashboard';
    } else if (role === 'sanitation_worker' || role === 'driver') {
      targetRoute = (from && from.startsWith('/worker')) ? from : '/worker/dashboard';
    } else {
      targetRoute = (from && from.startsWith('/citizen')) ? from : '/citizen/dashboard';
    }

    navigate(targetRoute, { replace: true });
  };

  const performLogin = async (loginEmail, loginPass) => {
    setLoading(true);
    try {
      const res = await login(loginEmail.trim().toLowerCase(), loginPass);
      if (res.success) {
        handleSuccessfulAuth(res.user);
      } else {
        showToast(res.error || 'Invalid email or password. Please check your credentials.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Login error occurred. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      showToast(t('auth.emailPlaceholder', 'Please enter your email and password'), 'error');
      return;
    }
    await performLogin(email, password);
  };

  // WhatsApp Login: Step 1 - Send OTP
  const handleRequestWhatsAppOTP = async (e) => {
    e.preventDefault();
    if (!phone.trim() || phone.trim().length < 10) {
      showToast('Please enter a valid WhatsApp phone number', 'error');
      return;
    }

    setLoading(true);
    setOtpError('');
    try {
      await authService.sendWhatsAppOTP(phone.trim(), 'login', portalRole);
      showToast(`Verification code sent to WhatsApp (${phone})`, 'info');
      setOtpModalOpen(true);
    } catch (err) {
      showToast(err.message || 'Failed to dispatch WhatsApp OTP.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // WhatsApp Login: Step 2 - Verify OTP and Login
  const handleVerifyLoginOtp = async (inputOtp) => {
    setOtpLoading(true);
    setOtpError('');
    try {
      const res = await loginWithOtp(phone.trim(), inputOtp, portalRole);
      if (res.success && res.user) {
        setOtpModalOpen(false);
        handleSuccessfulAuth(res.user);
      } else {
        setOtpError(res.error || 'Invalid or expired OTP code');
      }
    } catch (err) {
      setOtpError(err.message || 'Invalid or expired OTP code');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendLoginOtp = async () => {
    try {
      await authService.sendWhatsAppOTP(phone.trim(), 'login', portalRole);
      showToast('New verification code dispatched to WhatsApp', 'info');
    } catch (err) {
      setOtpError(err.message || 'Failed to resend code');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12 overflow-x-hidden">

      {/* Top Login Card */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden mb-10 sm:mb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">

          {/* Left Side: Form */}
          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-5">
              <div className="mb-4 sm:mb-5">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] tracking-tight font-heading">
                  {t('auth.signInTitle', 'Welcome Back!')}
                </h1>
                <p className="text-xs sm:text-sm text-[#6B7280] mt-1 font-normal">
                  {t('auth.signInSubtitle', 'Login to your account')}
                </p>
              </div>

              {location.state?.justRegistered && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs text-emerald-800 font-semibold mb-4">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0"></span>
                  <span>Registration successful! Please sign in below.</span>
                </div>
              )}

              {/* Login Method Toggle */}
              <div className="flex rounded-xl bg-slate-100/90 p-1 border border-slate-200/80 mb-4">
                <button
                  type="button"
                  onClick={() => setAuthMode('password')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                    authMode === 'password'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Password Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('whatsapp')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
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
                /* Password Login Form */
                <form onSubmit={handlePasswordSubmit} className="space-y-4">
                  {/* Email Field */}
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                      {t('auth.email', 'Email')}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t('auth.emailPlaceholder', 'Enter your email')}
                      required
                      autoComplete="email"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-900 bg-white shadow-2xs"
                    />
                  </div>

                  {/* Password Field */}
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                      {t('auth.password', 'Password')}
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t('auth.passwordPlaceholder', 'Enter your password')}
                        required
                        autoComplete="current-password"
                        className="w-full px-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-900 bg-white shadow-2xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#168A45] hover:bg-[#127339] text-white py-3 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <span>{t('auth.signInBtn', 'Login with Password')}</span>
                    )}
                  </button>
                </form>
              ) : (
                /* WhatsApp OTP Login Form */
                <form onSubmit={handleRequestWhatsAppOTP} className="space-y-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                      {t('auth.role', 'Select Portal')}
                    </label>
                    <select
                      value={portalRole}
                      onChange={(e) => setPortalRole(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-900 bg-white shadow-2xs font-semibold"
                    >
                      <option value="citizen">{t('auth.citizenRole', 'Citizen Portal')}</option>
                      <option value="sanitation_worker">{t('auth.driverRole', 'Sanitation Worker Portal')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                      {t('auth.phone', 'WhatsApp Phone Number')}
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      required
                      autoComplete="tel"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-900 bg-white shadow-2xs"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#168A45] hover:bg-[#127339] text-white py-3 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <MessageSquare className="w-4 h-4" />
                        <span>Send WhatsApp Code</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              <div className="text-center pt-4 mt-2 border-t border-slate-100 flex flex-col gap-2 text-xs sm:text-sm text-slate-600">
                <p>
                  {t('auth.noAccount', "Don't have an account?")}{' '}
                  <Link to="/register" className="text-[#168A45] font-bold hover:underline">
                    {t('auth.signUpBtn', 'Register here')}
                  </Link>
                </p>

                <p className="pt-1.5 border-t border-slate-100 text-xs text-slate-500">
                  <span>Municipal Official? </span>
                  <button
                    type="button"
                    onClick={() => setAdminModalOpen(true)}
                    className="text-slate-800 font-bold hover:text-emerald-700 underline cursor-pointer"
                  >
                    {t('auth.adminLoginTitle', 'Admin Login Gateway')}
                  </button>
                </p>
              </div>
            </div>
          </div>

          {/* Right Side: Animated Waste Truck */}
          <div className="lg:col-span-6 bg-slate-50/80 p-6 sm:p-10 flex flex-col items-center justify-center border-t lg:border-t-0 lg:border-l border-slate-100">
            <div className="w-full max-w-sm text-center">
              <AnimatedWasteTruck />
              <p className="text-xs text-slate-500 font-medium mt-3">
                {t('home.heroSubtitle', 'Smart Municipal Civic Waste Redressal')}
              </p>
            </div>
          </div>

        </div>
      </div>

      {/* Bottom Section: Our Platform */}
      <div>
        <div className="text-center mb-6 sm:mb-8">
          <h2 className="text-xl sm:text-2xl font-bold text-[#111827] tracking-tight font-heading">
            {t('nav.services', 'Our Platform')}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6 max-w-4xl mx-auto">

          {/* 1. Citizen Card */}
          <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] text-center flex flex-col items-center justify-between">
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#1F4E5B] text-white flex items-center justify-center mb-3 shadow-2xs">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-[#111827] mb-1 font-heading">{t('auth.citizenRole', 'Citizen')}</h3>
              <p className="text-xs text-[#6B7280] leading-relaxed">{t('citizen.quickReportDesc', 'Report waste and track complaints.')}</p>
            </div>
            <div className="mt-4">
              <Link
                to="/register"
                className="text-xs font-bold text-[#168A45] hover:underline inline-flex items-center gap-1"
              >
                <span>{t('auth.signUpTitle', 'Register as Citizen')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* 2. Admin Card */}
          <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] text-center flex flex-col items-center justify-between">
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#168A45] text-white flex items-center justify-center mb-3 shadow-2xs">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-[#111827] mb-1 font-heading">{t('auth.adminRole', 'Admin')}</h3>
              <p className="text-xs text-[#6B7280] leading-relaxed">{t('admin.subTitle', 'Manage complaints and workers.')}</p>
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => setAdminModalOpen(true)}
                className="text-xs font-bold text-slate-800 hover:text-emerald-700 underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{t('auth.adminLoginTitle', 'Admin Login Gateway')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 3. Driver Card */}
          <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] text-center flex flex-col items-center justify-between">
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#C28C1A] text-white flex items-center justify-center mb-3 shadow-2xs">
                <UserCheck className="w-6 h-6" />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-[#111827] mb-1 font-heading">{t('auth.workerRole', 'Sanitation Workers')}</h3>
              <p className="text-xs text-[#6B7280] leading-relaxed">{t('driver.todayTasks', 'View assigned tasks and update status.')}</p>
            </div>
            <div className="mt-4">
              <Link
                to="/register"
                className="text-xs font-bold text-amber-700 hover:underline inline-flex items-center gap-1"
              >
                <span>{t('auth.signUpTitle', 'Register as Worker')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

        </div>
      </div>

      {/* Admin Login Modal */}
      <AdminLoginModal
        isOpen={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
      />

      {/* WhatsApp OTP Modal */}
      <WhatsAppOtpModal
        isOpen={otpModalOpen}
        onClose={() => setOtpModalOpen(false)}
        phone={phone}
        title="WhatsApp Login Verification"
        subtitle={`Enter the 6-digit code sent to your WhatsApp to sign into ${
          portalRole === 'sanitation_worker' ? 'Worker Portal' : 'Citizen Portal'
        }`}
        onVerify={handleVerifyLoginOtp}
        onResend={handleResendLoginOtp}
        loading={otpLoading}
        error={otpError}
      />

    </div>
  );
};

export default Login;
