import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import UserAvatar from '../../components/UserAvatar';
import { Camera, Save, KeyRound, Trash2 } from 'lucide-react';

const Profile = () => {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [avatarFile, setAvatarFile] = useState(null);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: user?.address || '',
    city: user?.city || 'Ahmedabad',
    role: user?.role || 'citizen',
    avatar: user?.avatar || null
  });
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar || null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        address: user.address || '',
        city: user.city || 'Ahmedabad',
        role: user.role || 'citizen',
        avatar: user.avatar || null
      });
      setAvatarPreview(user.avatar || null);
    }
  }, [user]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result);
        showToast('New profile photo selected', 'info');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    setAvatarPreview(null);
    setFormData({ ...formData, avatar: null });
    showToast(t('profile.removePhoto', 'Profile photo removed'), 'info');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast('Please enter your full name', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await updateUser({
        ...formData,
        avatarFile
      });
      if (res.success) {
        showToast(t('profile.profileUpdated', 'Profile updated successfully!'), 'success');
        setAvatarFile(null);
      } else {
        showToast(res.error || 'Failed to update profile', 'error');
      }
    } catch {
      showToast('Error saving profile changes', 'error');
    } finally {
      setSaving(false);
    }
  };

  const changePasswordLink = user?.role === 'admin'
    ? '/admin/change-password'
    : user?.role === 'sanitation_worker' || user?.role === 'driver'
    ? '/worker/change-password'
    : '/citizen/change-password';

  return (
    <div className="max-w-3xl mx-auto space-y-6 overflow-x-hidden">
      <div className="bg-white rounded-3xl p-5 sm:p-8 border border-slate-200/80 shadow-[0_2px_15px_rgba(0,0,0,0.03)]">
        
        {/* Header */}
        <div className="border-b border-slate-100 pb-5 sm:pb-6 mb-5 sm:mb-6 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight font-heading">
              {t('profile.accountProfile', 'Account Profile')}
            </h2>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              {t('profile.profileSubtitle', 'Manage your personal information, contact numbers, and security settings')}
            </p>
          </div>
          <span className="text-[10px] sm:text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs">
            {formData.role === 'admin' ? t('auth.adminRole', 'Super Admin') : (formData.role === 'sanitation_worker' || formData.role === 'driver') ? t('auth.workerRole', 'Sanitation Worker') : t('auth.citizenRole', 'Citizen')}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
          
          {/* Avatar Section */}
          <div className="flex flex-wrap items-center gap-4 sm:gap-6 pb-5 sm:pb-6 border-b border-slate-100">
            <div className="relative group">
              <UserAvatar
                src={avatarPreview || formData.avatar}
                name={formData.name}
                size="xl"
                className="w-18 h-18 sm:w-20 sm:h-20 text-xl sm:text-2xl shadow-soft"
              />
              <label
                htmlFor="citizen-profile-avatar-upload"
                className="absolute bottom-0 right-0 p-2 bg-[#168A45] hover:bg-[#127339] text-white rounded-full cursor-pointer shadow-md transition-all hover:scale-110"
                title={t('profile.uploadPhoto', 'Upload Profile Photo')}
              >
                <Camera className="w-3.5 h-3.5" />
                <input
                  id="citizen-profile-avatar-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </label>
            </div>

            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 text-xs sm:text-sm truncate">{formData.name || 'User Profile'}</h3>
              <p className="text-xs text-slate-500 font-medium truncate">{formData.email}</p>
              <p className="text-[11px] text-slate-400 mt-1 font-medium">
                {t('profile.accountRole', 'Account Role')}: <span className="capitalize font-bold text-slate-700">{formData.role}</span>
              </p>

              {formData.avatar && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  className="mt-2 text-[11px] text-rose-600 hover:text-rose-700 hover:underline inline-flex items-center gap-1 font-bold cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{t('profile.removePhoto', 'Remove photo')}</span>
                </button>
              )}
            </div>
          </div>

          {/* Form Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('profile.fullName', 'Full Name')} *</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white shadow-2xs font-medium transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('profile.emailAddress', 'Email Address')}</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                disabled
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-500 bg-slate-100/70 cursor-not-allowed font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('profile.contactPhone', 'Contact Phone')}</label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white shadow-2xs font-medium transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('profile.cityRegion', 'City / Region')}</label>
              <input
                type="text"
                name="city"
                value={formData.city}
                onChange={handleChange}
                placeholder="Ahmedabad"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white shadow-2xs font-medium transition-all"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('profile.residentialAddress', 'Residential Address / Zone')}</label>
              <input
                type="text"
                name="address"
                value={formData.address}
                onChange={handleChange}
                placeholder="e.g. Science City Road, Sola, Ahmedabad, Gujarat"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white shadow-2xs font-medium transition-all"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <Link
              to={changePasswordLink}
              className="text-xs font-bold text-slate-600 hover:text-[#168A45] inline-flex items-center gap-1.5 py-2 hover:underline"
            >
              <KeyRound className="w-3.5 h-3.5 text-slate-400" />
              <span>{t('profile.changePasswordLink', 'Change Password')}</span>
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="bg-[#168A45] hover:bg-[#127339] text-white px-5 sm:px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all shadow-xs hover:shadow-glow-primary active:scale-[0.99] cursor-pointer disabled:opacity-70"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? t('profile.saving', 'Saving Changes...') : t('profile.saveProfile', 'Save Profile')}</span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};

export default Profile;
