import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { UserPlus, Eye, EyeOff, ArrowRight } from 'lucide-react';
import WhatsAppOtpModal from '../components/WhatsAppOtpModal';
import authService from '../services/authService';

const Register = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    role: 'citizen',
    password: '',
    confirmPassword: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // WhatsApp OTP Verification States
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');

  const { register } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const initiateRegistration = async (e) => {
    e.preventDefault();

    if (!formData.name || !formData.email || !formData.password) {
      showToast('Please fill all mandatory fields', 'error');
      return;
    }

    if (!formData.phone || formData.phone.trim().length < 10) {
      showToast('Please enter a valid WhatsApp phone number', 'error');
      return;
    }

    if (formData.password.length < 6) {
      showToast(t('changePassword.minChar', 'Password must be at least 6 characters'), 'error');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      showToast(t('changePassword.mismatch', 'Passwords do not match'), 'error');
      return;
    }

    // Step 1: Check existing user & Send WhatsApp OTP
    setLoading(true);
    setOtpError('');
    try {
      await authService.sendWhatsAppOTP(formData.phone.trim(), 'register', formData.role, formData.email.trim());
      showToast(`Verification code dispatched to WhatsApp (${formData.phone})`, 'info');
      setOtpModalOpen(true);
    } catch (err) {
      showToast(err.message || 'Failed to dispatch WhatsApp OTP. Please check your number.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP & Complete Registration (Anti-Bypass)
  const handleVerifyOtp = async (inputOtp) => {
    setOtpLoading(true);
    setOtpError('');
    try {
      // Cryptographically verify OTP and obtain signed token
      const verifyRes = await authService.verifyRegisterOTP(formData.phone.trim(), inputOtp, formData.role);

      if (!verifyRes || !verifyRes.phoneVerificationToken) {
        throw new Error(verifyRes?.message || 'Phone verification failed');
      }

      // Step 3: Complete registration using verified token
      const cleanEmail = formData.email.trim().toLowerCase();
      await authService.registerWithVerifiedPhone({
        phoneVerificationToken: verifyRes.phoneVerificationToken,
        name: formData.name.trim(),
        email: cleanEmail,
        address: (formData.address || '').trim(),
        role: formData.role,
        password: formData.password
      });

      setOtpModalOpen(false);
      showToast('Phone verified & Account created successfully! Please sign in.', 'success');
      navigate('/login', {
        state: { justRegistered: true },
        replace: true
      });
    } catch (err) {
      setOtpError(err.message || 'Invalid verification code');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async () => {
    try {
      await authService.sendWhatsAppOTP(formData.phone.trim(), 'register', formData.role, formData.email.trim());
      showToast('New verification code sent to your WhatsApp', 'info');
    } catch (err) {
      setOtpError(err.message || 'Failed to resend OTP');
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-8 sm:py-12 overflow-x-hidden">
      <div className="bg-white rounded-3xl shadow-[0_4px_30px_-5px_rgba(0,0,0,0.06)] border border-slate-200/90 p-6 sm:p-10">
        <div className="text-center mb-6 sm:mb-8">
          <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl bg-emerald-50 text-[#168A45] border border-emerald-200/70 flex items-center justify-center mx-auto mb-3.5 shadow-2xs">
            <UserPlus className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight font-heading">
            {t('auth.signUpTitle', 'Create an Account')}
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            {t('auth.signUpSubtitle', 'Join Nirmalam to report and track waste')}
          </p>
        </div>

        <form onSubmit={initiateRegistration} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t('auth.fullName', 'Full Name')} *
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder={t('auth.fullNamePlaceholder', 'Enter your full name')}
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white transition-all shadow-2xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t('auth.email', 'Email Address')} *
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder={t('auth.emailPlaceholder', 'Enter your email address')}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white transition-all shadow-2xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t('auth.phone', 'WhatsApp Phone Number')} *
              </label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder={t('auth.phonePlaceholder', '+91 98765 43210')}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white transition-all shadow-2xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t('auth.address', 'Address / Zone')}
            </label>
            <input
              type="text"
              name="address"
              value={formData.address}
              onChange={handleChange}
              placeholder={t('auth.addressPlaceholder', 'e.g. Science City Road, Sola, Ahmedabad')}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white transition-all shadow-2xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t('auth.role', 'Select Account Role')}
            </label>
            <select
              name="role"
              value={formData.role}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white transition-all font-semibold shadow-2xs"
            >
              <option value="citizen">{t('auth.citizenRole', 'Citizen')}</option>
              <option value="sanitation_worker">{t('auth.driverRole', 'Sanitation Worker')}</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="relative">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t('auth.password', 'Password')} *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder={t('changePassword.newPasswordPlaceholder', 'Min 6 characters')}
                  required
                  className="w-full px-4 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white transition-all shadow-2xs"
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

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t('auth.confirmPassword', 'Confirm Password')} *
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder={t('auth.confirmPasswordPlaceholder', 'Re-enter password')}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white transition-all shadow-2xs"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#168A45] hover:bg-[#127339] text-white py-3.5 rounded-xl font-bold text-xs sm:text-sm tracking-wide transition-all shadow-xs hover:shadow-glow-primary active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  <span>{t('auth.signUpBtn', 'Verify Phone & Create Account')}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>

        <div className="text-center pt-5 mt-5 border-t border-slate-100 text-xs sm:text-sm text-slate-600">
          <p>
            {t('auth.haveAccount', 'Already have an account?')}{' '}
            <Link to="/login" className="text-[#168A45] font-bold hover:underline">
              {t('auth.signInBtn', 'Sign in here')}
            </Link>
          </p>
        </div>
      </div>

      {/* WhatsApp OTP Verification Modal */}
      <WhatsAppOtpModal
        isOpen={otpModalOpen}
        onClose={() => setOtpModalOpen(false)}
        phone={formData.phone}
        title="Verify WhatsApp Number"
        subtitle="To secure your account and prevent spam, please enter the 6-digit code sent to your WhatsApp"
        onVerify={handleVerifyOtp}
        onResend={handleResendOtp}
        loading={otpLoading}
        error={otpError}
      />
    </div>
  );
};

export default Register;
