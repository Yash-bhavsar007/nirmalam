import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { userService } from '../../services/userService';
import { workerService } from '../../services/workerService';
import UserAvatar from '../../components/UserAvatar';
import Loading from '../../components/Loading';
import {
  User,
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  Camera,
  Save,
  Radio,
  Building2
} from 'lucide-react';

const WorkerProfile = () => {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingDuty, setUpdatingDuty] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [dutyStatus, setDutyStatus] = useState('Active');
  const [avatarPreview, setAvatarPreview] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    try {
      const data = await userService.getProfile();
      setProfile(data);
      setName(data.name || '');
      setPhone(data.phone || '');
      setAddress(data.address || '');
      setCity(data.city || 'Ahmedabad');
      setAvatarPreview(data.avatar || '');
      const currentWorkerStatus = data.worker?.availabilityStatus || data.driver?.availabilityStatus || 'Active';
      setDutyStatus(currentWorkerStatus);
    } catch {
      showToast('Error loading sanitation worker profile', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDutyStatusChange = async (newStatus) => {
    setDutyStatus(newStatus);
    setUpdatingDuty(true);
    try {
      const idToUse = profile?.worker?.workerCode || profile?.driver?.driverCode || profile?.driver?.driverId || profile?.id || 'my';
      await workerService.updateWorkerStatus(idToUse, newStatus);
      showToast(`Duty status set to ${newStatus}`, 'success');
      await fetchProfile();
    } catch {
      showToast('Failed to update duty status', 'error');
    } finally {
      setUpdatingDuty(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('phone', phone);
      formData.append('address', address);
      formData.append('city', city);
      if (avatarFile) {
        formData.append('avatar', avatarFile);
      }

      const updated = await userService.updateProfile(formData);
      setProfile(prev => ({ ...prev, ...updated }));
      if (updateUser) {
        updateUser(updated);
      }
      showToast(t('profile.profileUpdated', 'Sanitation worker profile updated successfully!'), 'success');
      setAvatarFile(null);
    } catch (err) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Loading text={t('common.loading', 'Loading sanitation worker profile...')} />;
  }

  const workerMeta = profile?.driver || {};

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 overflow-x-hidden">
      
      {/* 1. TOP HEADER BANNER */}
      <div className="bg-white rounded-3xl p-5 sm:p-8 border border-slate-200/80 shadow-[0_2px_15px_rgba(0,0,0,0.03)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="relative">
              <UserAvatar
                user={{ ...profile, avatar: avatarPreview }}
                size="xl"
                className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl border-4 border-emerald-100 shadow-md object-cover"
              />
              <label
                htmlFor="worker-avatar-upload"
                className="absolute -bottom-1 -right-1 p-2 bg-[#168A45] hover:bg-[#127339] text-white rounded-xl cursor-pointer shadow-md transition-all hover:scale-105 active:scale-95 border-2 border-white"
                title={t('profile.uploadPhoto', 'Change Photo')}
              >
                <Camera className="w-3.5 h-3.5" />
                <input
                  id="worker-avatar-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 font-heading">{profile?.name}</h2>
                <span className="px-3 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs">
                  {workerMeta.driverCode || profile?.id || 'WRK-001'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 font-medium">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Municipal Sanitation Division • {workerMeta.zone || 'Central Sanitation Zone'}</span>
              </p>
            </div>
          </div>

          {/* Duty Status Selector Switch */}
          <div className="flex flex-col items-start sm:items-end gap-1.5 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
              <Radio className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
              <span>{t('driver.gpsStatus', 'Duty Availability')}</span>
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {['Active', 'On Break', 'Off Duty'].map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={updatingDuty}
                  onClick={() => handleDutyStatusChange(s)}
                  className={`px-3 sm:px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                    dutyStatus === s
                      ? s === 'Active'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : s === 'On Break'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-slate-700 text-white shadow-xs'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 shadow-2xs'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. OPERATIONAL KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        
        {/* Worker Badge ID */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-lg border border-emerald-200/70 shadow-2xs shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Badge Code</span>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 font-mono mt-0.5">{workerMeta.driverCode || profile?.id || 'WRK-001'}</h3>
            <p className="text-[11px] text-emerald-700 font-medium">Municipal Certified</p>
          </div>
        </div>

        {/* Completed Cleanups */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold text-lg border border-sky-200/70 shadow-2xs shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">{t('driver.tasksCleaned', 'Tasks Cleaned')}</span>
            <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 font-heading">{workerMeta.completedTasks || 0}</h3>
          </div>
        </div>

        {/* Operating Zone */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-lg border border-indigo-200/70 shadow-2xs shrink-0">
            <MapPin className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">{t('admin.zoneName', 'Assigned Zone')}</span>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5 font-heading truncate">{workerMeta.zone || 'Central Ahmedabad'}</h3>
            <p className="text-[11px] text-slate-400 font-medium">Ahmedabad Municipal</p>
          </div>
        </div>

      </div>

      {/* 3. EDIT PERSONAL INFORMATION FORM */}
      <div className="bg-white rounded-3xl p-5 sm:p-8 border border-slate-200/80 shadow-[0_2px_15px_rgba(0,0,0,0.03)]">
        <div className="border-b border-slate-100 pb-4 mb-5 sm:mb-6">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 font-heading">
            {t('profile.accountProfile', 'Sanitation Worker Credentials & Contact Details')}
          </h3>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            {t('profile.profileSubtitle', 'Update your verified contact details to receive dispatch instructions and citizen callback requests.')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('profile.fullName', 'Full Name')} *</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-900 font-medium shadow-2xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('profile.emailAddress', 'Email Address (Read-only)')}</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={profile?.email || ''}
                  disabled
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm text-slate-500 cursor-not-allowed font-mono shadow-2xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('profile.contactPhone', 'Contact Phone Number')} *</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  placeholder="+91 98250 12345"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-900 font-medium shadow-2xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('profile.cityRegion', 'Operational City')}</label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-900 font-medium shadow-2xs"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('profile.residentialAddress', 'Base Address / Station')}</label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <textarea
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={2}
                placeholder="Municipal Sanitation Division, Danapith, Ahmedabad"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs sm:text-sm text-slate-900 font-medium shadow-2xs"
              />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className="bg-[#168A45] hover:bg-[#127339] text-white px-5 sm:px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all shadow-xs hover:shadow-glow-primary active:scale-[0.99] disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? t('profile.saving', 'Saving Changes...') : t('profile.saveProfile', 'Save Profile Changes')}</span>
            </button>
          </div>
        </form>
      </div>

    </div>
  );
};

export default WorkerProfile;
