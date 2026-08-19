import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { UserPlus, Eye, EyeOff } from 'lucide-react';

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

  const { register } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name || !formData.email || !formData.password) {
      showToast('Please fill all mandatory fields', 'error');
      return;
    }

    if (formData.password.length < 6) {
      showToast('Password must be at least 6 characters', 'error');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      showToast('Passwords do not match', 'error');
      return;
    }

    setLoading(true);
    try {
      const cleanEmail = formData.email.trim().toLowerCase();
      const res = await register({
        name: formData.name.trim(),
        email: cleanEmail,
        phone: (formData.phone || '').trim(),
        address: (formData.address || '').trim(),
        role: formData.role,
        password: formData.password
      });

      if (res.success) {
        showToast('Registration successful! Please login with your credentials.', 'success');
        navigate('/login', {
          state: {
            justRegistered: true
          },
          replace: true
        });
      } else {
        showToast(res.error || 'Registration failed', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Error occurred', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="bg-white rounded-[14px] shadow-soft border border-slate-100 p-8 sm:p-10">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-full bg-[#EAF7EE] text-[#168A45] flex items-center justify-center mx-auto mb-3">
            <UserPlus className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">
            {t('auth.signUpTitle', 'Create an Account')}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {t('auth.signUpSubtitle', 'Join Nirmalam (निर्मलम) to report and track waste')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t('auth.fullName', 'Full Name')} *
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Rahul Patel"
              required
              className="w-full px-4 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-sm text-slate-800"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('auth.email', 'Email Address')} *
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="e.g. name@example.com"
                required
                className="w-full px-4 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-sm text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('auth.phone', 'Phone Number')}
              </label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="+91 98765 43210"
                className="w-full px-4 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-sm text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t('auth.address', 'Address / Zone')}
            </label>
            <input
              type="text"
              name="address"
              value={formData.address}
              onChange={handleChange}
              placeholder="e.g. SG Highway, Gota, Ahmedabad"
              className="w-full px-4 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-sm text-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t('auth.role', 'Select Account Role')}
            </label>
            <select
              name="role"
              value={formData.role}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-sm text-slate-800 bg-white font-medium"
            >
              <option value="citizen">{t('auth.citizenRole', 'Citizen')}</option>
              <option value="sanitation_worker">{t('auth.driverRole', 'Sanitation Worker')}</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="relative">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('auth.password', 'Password')} *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Min 6 characters"
                  required
                  className="w-full pl-4 pr-10 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-sm text-slate-800"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('auth.password', 'Confirm Password')} *
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter password"
                required
                className="w-full px-4 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-sm text-slate-800"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#168A45] hover:bg-[#127339] text-white py-3 rounded-[8px] font-semibold text-sm transition-all shadow-sm mt-4 flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? t('common.loading', 'Creating Account...') : t('auth.signUpBtn', 'Register Now')}
          </button>
        </form>

        <div className="text-center mt-6 text-xs text-slate-500">
          {t('auth.haveAccount', 'Already registered?')}{' '}
          <Link to="/login" className="text-[#168A45] font-semibold hover:underline">
            {t('auth.signInBtn', 'Login here')}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Register;
