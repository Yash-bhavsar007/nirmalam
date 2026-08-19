import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Eye, EyeOff, Users, ShieldCheck, UserCheck, LogIn, ArrowRight } from 'lucide-react';
import AnimatedWasteTruck from '../components/AnimatedWasteTruck';

const Login = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  // No default or pre-filled credentials: user inputs email & password manually
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const from = location.state?.from?.pathname;

  const performLogin = async (loginEmail, loginPass) => {
    setLoading(true);
    try {
      const res = await login(loginEmail.trim().toLowerCase(), loginPass);
      if (res.success) {
        showToast(`Welcome back, ${res.user.name}!`, 'success');
        const role = String(res.user.role || 'citizen').trim().toLowerCase();

        // Check if `from` URL is valid for this user's specific role
        let targetRoute = null;
        if (role === 'admin') {
          targetRoute = (from && from.startsWith('/admin')) ? from : '/admin/dashboard';
        } else if (role === 'sanitation_worker' || role === 'driver') {
          targetRoute = (from && from.startsWith('/worker')) ? from : '/worker/dashboard';
        } else {
          targetRoute = (from && from.startsWith('/citizen')) ? from : '/citizen/dashboard';
        }

        navigate(targetRoute, { replace: true });
      } else {
        showToast(res.error || 'Invalid email or password. Please check your credentials or register first.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Login error occurred. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      showToast('Please enter your email and password', 'error');
      return;
    }
    await performLogin(email, password);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      
      {/* Top Login Card (Split Left Form / Right Illustration) */}
      <div className="bg-white rounded-[16px] shadow-soft border border-slate-100 overflow-hidden mb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
          
          {/* Left Side: Form */}
          <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-6">
              <div>
                <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                  {t('auth.signInTitle', 'Sign In')}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  {t('auth.signInSubtitle', 'Enter your registered email and password to access your account')}
                </p>
              </div>

              {location.state?.justRegistered && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-[8px] flex items-center gap-2.5 text-xs text-emerald-800 animate-in fade-in">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0"></span>
                  <span>
                    Registration successful! Please sign in with your email and password.
                  </span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Email Field */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('auth.email', 'Email Address')}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('auth.email', 'Enter your registered email')}
                    required
                    autoComplete="email"
                    className="w-full px-4 py-3 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] focus:border-transparent text-sm text-slate-800 placeholder-slate-400 transition-all bg-slate-50/50 hover:bg-white"
                  />
                </div>

                {/* Password Field */}
                <div className="relative">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('auth.password', 'Password')}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('auth.password', 'Enter your password')}
                      required
                      autoComplete="current-password"
                      className="w-full px-4 py-3 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] focus:border-transparent text-sm text-slate-800 placeholder-slate-400 transition-all bg-slate-50/50 hover:bg-white pr-10"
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
                  className="w-full bg-[#168A45] hover:bg-[#127339] text-white py-3.5 rounded-[8px] font-semibold text-sm transition-all shadow-sm hover:shadow active:scale-[0.99] flex items-center justify-center gap-2 mt-2 cursor-pointer"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" />
                      {t('auth.signInBtn', 'Sign In')}
                    </>
                  )}
                </button>
              </form>

              <div className="text-center pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-500">
                  {t('auth.noAccount', "Don't have an account?")}{' '}
                  <Link to="/register" className="text-[#168A45] font-bold hover:underline">
                    {t('auth.signUpBtn', 'Create a new account')}
                  </Link>
                </p>
              </div>
            </div>
          </div>

          {/* Right Side: Animated Waste Truck on Road */}
          <div className="lg:col-span-6 bg-[#EAF7EE]/30 p-6 sm:p-8 flex flex-col items-center justify-center border-t lg:border-t-0 lg:border-l border-slate-100">
            <div className="w-full max-w-md text-center">
              <AnimatedWasteTruck />
            </div>
          </div>

        </div>
      </div>

      {/* Bottom Section: Role Portals Information */}
      <div>
        <div className="text-center mb-8">
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            {t('nav.services', 'Our Platform Roles')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {t('auth.signInSubtitle', 'Register for your role or sign in to access your designated portal')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          
          {/* 1. Citizen Card */}
          <div className="bg-white rounded-[12px] p-6 border border-slate-100 shadow-soft hover:shadow-card hover:-translate-y-1 transition-all text-center flex flex-col items-center group">
            <div className="w-14 h-14 rounded-full bg-[#168A45]/10 text-[#168A45] flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-800 mb-1.5">{t('citizen.dashboard', 'Citizen Portal')}</h3>
            <p className="text-xs text-slate-500">{t('citizen.quickReport', 'Report waste incidents with photo and location, and track live.')}</p>
            <div className="mt-4 flex items-center gap-3">
              <Link
                to="/register"
                className="text-xs font-bold text-[#168A45] hover:underline inline-flex items-center gap-1"
              >
                {t('auth.signUpBtn', 'Register as Citizen')} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* 2. Sanitation Worker Card */}
          <div className="bg-white rounded-[12px] p-6 border border-slate-100 shadow-soft hover:shadow-card hover:-translate-y-1 transition-all text-center flex flex-col items-center group">
            <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <UserCheck className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-800 mb-1.5">{t('driver.workerDesk', 'Sanitation Worker Portal')}</h3>
            <p className="text-xs text-slate-500">{t('driver.todayTasks', 'View assigned cleaning tasks, update location, and submit completion proof photos.')}</p>
            <div className="mt-4 flex items-center gap-3">
              <Link
                to="/register"
                className="text-xs font-bold text-amber-700 hover:underline inline-flex items-center gap-1"
              >
                {t('auth.signUpBtn', 'Register as Sanitation Worker')} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

        </div>
      </div>

    </div>
  );
};

export default Login;


