import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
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
  Building2,
  Users
} from 'lucide-react';

const WorkerProfile = () => {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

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
      showToast('Sanitation worker profile updated successfully!', 'success');
      setAvatarFile(null);
    } catch (err) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Loading text="Loading sanitation worker credentials & operational profile..." />;
  }

  const workerMeta = profile?.driver || {};

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      
      {/* 1. TOP HEADER BANNER */}
      <div className="bg-white rounded-[12px] p-6 border border-slate-100 shadow-soft">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative">
              <UserAvatar
                user={{ ...profile, avatar: avatarPreview }}
                size="xl"
                className="w-20 h-20 rounded-full border-4 border-emerald-100 shadow-sm"
              />
              <label
                htmlFor="worker-avatar-upload"
                className="absolute bottom-0 right-0 p-1.5 bg-[#168A45] hover:bg-[#127339] text-white rounded-full cursor-pointer shadow-md transition-transform hover:scale-105"
                title="Change Photo"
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
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-slate-900">{profile?.name}</h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EAF7EE] text-[#168A45] border border-emerald-200">
                  {workerMeta.driverCode || profile?.id || 'WRK-001'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Municipal Sanitation Division • {workerMeta.zone || 'Central Sanitation Zone'}</span>
              </p>
            </div>
          </div>

          {/* Duty Status Selector Switch */}
          <div className="flex flex-col items-start sm:items-end gap-1.5 bg-slate-50 p-3 rounded-[10px] border border-slate-200">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
              <Radio className="w-3.5 h-3.5 text-emerald-600" />
              Duty Availability
            </span>
            <div className="flex items-center gap-1.5">
              {['Active', 'On Break', 'Off Duty'].map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={updatingDuty}
                  onClick={() => handleDutyStatusChange(s)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                    dutyStatus === s
                      ? s === 'Active'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : s === 'On Break'
                        ? 'bg-amber-500 text-white shadow-2xs'
                        : 'bg-slate-700 text-white shadow-2xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. OPERATIONAL KPI CARD */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        
        {/* Worker Badge ID */}
        <div className="bg-white p-5 rounded-[10px] border border-slate-100 shadow-soft flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-lg border border-emerald-200">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">Worker Badge Code</span>
            <h3 className="text-sm font-bold text-slate-900 font-mono">{workerMeta.driverCode || profile?.id || 'WRK-001'}</h3>
            <p className="text-[10px] text-slate-400">Municipal Certified</p>
          </div>
        </div>

        {/* Completed Cleanups */}
        <div className="bg-white p-5 rounded-[10px] border border-slate-100 shadow-soft flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center font-bold text-lg border border-sky-200">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">Total Tasks Completed</span>
            <h3 className="text-xl font-bold text-slate-900">{workerMeta.completedTasks || 0}</h3>
          </div>
        </div>

        {/* Operating Zone */}
        <div className="bg-white p-5 rounded-[10px] border border-slate-100 shadow-soft flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-lg border border-indigo-200">
            <MapPin className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">Operating Zone</span>
            <h3 className="text-sm font-bold text-slate-900">{workerMeta.zone || 'Central Ahmedabad'}</h3>
            <p className="text-[10px] text-slate-400">Ahmedabad Municipal</p>
          </div>
        </div>

      </div>

      {/* 3. EDIT PERSONAL INFORMATION FORM */}
      <div className="bg-white rounded-[12px] p-6 sm:p-8 border border-slate-100 shadow-soft">
        <div className="border-b border-slate-100 pb-4 mb-6">
          <h3 className="text-base font-bold text-slate-800">Sanitation Worker Credentials & Contact Details</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Update your personal contact details to receive cleaning task alerts and control room calls.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name *</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address (Read-only)</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={profile?.email || ''}
                  disabled
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 text-xs text-slate-500 cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Contact Phone Number *</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  placeholder="+91 98250 12345"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Operational City</label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800 font-medium"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Base Address / Station</label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <textarea
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={2}
                placeholder="Municipal Sanitation Division, Danapith, Ahmedabad"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-[8px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168A45] text-xs text-slate-800"
              />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className="bg-[#168A45] hover:bg-[#127339] text-white px-6 py-2.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-2 transition-all shadow-xs disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving Changes...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      </div>

    </div>
  );
};

export default WorkerProfile;
