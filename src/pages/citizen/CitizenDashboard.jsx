import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { complaintService } from '../../services/complaintService';
import { hotspotService } from '../../services/hotspotService';
import { greenCreditService } from '../../services/greenCreditService';
import { WASTE_CATEGORIES } from '../../data/wasteCategories';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import ComplaintDetailsModal from '../../components/ComplaintDetailsModal';
import CameraCaptureModal from '../../components/CameraCaptureModal';
import ClaimCreditModal from '../../components/ClaimCreditModal';
import LocationPreviewCard from '../../components/LocationPreviewCard';
import Loading from '../../components/Loading';
import { formatDate, formatDateTime } from '../../utils/dateUtils';
import {
  FileText,
  Clock,
  RotateCw,
  CheckCircle2,
  Camera,
  Trash2,
  Gift,
  Flame,
  Award,
  ArrowRight,
  Upload
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

import { getCurrentLocation, reverseGeocode, searchAddress } from '../../utils/geoUtils';
import { useScrollReveal } from '../../hooks/useScrollReveal';
import useLiveLocation from '../../hooks/useLiveLocation';

const RevealDiv = ({ className, children, delay = 0 }) => {
  const { ref, isVisible } = useScrollReveal();
  return (
    <div 
      ref={ref} 
      className={`${className} transition-all duration-1000 transform ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'}`}
      style={{ transitionDelay: `${delay}s` }}
    >
      {children}
    </div>
  );
};

const CitizenDashboard = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  // Hotspot prediction state
  const [hotspotSummary, setHotspotSummary] = useState({
    totalHotspots: 0,
    highRisk: 0,
    mediumRisk: 0,
    lowRisk: 0,
    lastUpdated: new Date().toISOString()
  });
  const [hotspotsList, setHotspotsList] = useState([]);

  // Quick report form state
  const [wasteType, setWasteType] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [locationAccuracy, setLocationAccuracy] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);

  const [photoFile, setPhotoFile] = useState(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [autoDetected, setAutoDetected] = useState(false);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);

  const [greenCredits, setGreenCredits] = useState(null);
  const [claimModalOpen, setClaimModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [citizenComplaints, summaryData, hotspotsData, creditRes] = await Promise.allSettled([
        complaintService.getComplaintsByCitizen(),
        hotspotService.getHotspotSummary(),
        hotspotService.getHotspots(),
        greenCreditService.getMyGreenCredits()
      ]);

      if (citizenComplaints.status === 'fulfilled') {
        setComplaints(Array.isArray(citizenComplaints.value) ? citizenComplaints.value : []);
      }
      if (summaryData.status === 'fulfilled' && summaryData.value) {
        setHotspotSummary(summaryData.value);
      }
      if (hotspotsData.status === 'fulfilled' && hotspotsData.value) {
        setHotspotsList(Array.isArray(hotspotsData.value.hotspots) ? hotspotsData.value.hotspots : []);
      }
      if (creditRes.status === 'fulfilled' && creditRes.value) {
        setGreenCredits(creditRes.value);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Periodic polling for real-time hotspot updates without full page reloads
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const [sum, hts] = await Promise.all([
          hotspotService.getHotspotSummary(),
          hotspotService.getHotspots()
        ]);
        if (sum) setHotspotSummary(sum);
        if (hts?.hotspots) setHotspotsList(hts.hotspots);
      } catch {}
    }, 25000);
    return () => clearInterval(interval);
  }, []);

  // 1. Continuous Live Location Tracking (System Override)
  const liveLocation = useLiveLocation(true);

  useEffect(() => {
    if (liveLocation.latitude && liveLocation.longitude) {
      // Reject static coordinates: Only update if the location is actively tracked
      if (latitude !== liveLocation.latitude || longitude !== liveLocation.longitude) {
        setLatitude(liveLocation.latitude);
        setLongitude(liveLocation.longitude);
        if (liveLocation.address && (!location || autoDetected)) {
          setLocation(liveLocation.address);
        }
        if (liveLocation.accuracy) {
          setLocationAccuracy(liveLocation.accuracy);
        }
        setAutoDetected(true);
      }
    }
  }, [liveLocation, latitude, longitude, location, autoDetected]);

  const detectLocation = useCallback(async (isSilent = false, isInitialMount = false) => {
    if (locating) return;
    setLocating(true);
    try {
      if (liveLocation.latitude && liveLocation.longitude && liveLocation.address) {
        setLatitude(liveLocation.latitude);
        setLongitude(liveLocation.longitude);
        setLocation(liveLocation.address);
        if (liveLocation.accuracy) setLocationAccuracy(liveLocation.accuracy);
        setAutoDetected(true);
        if (!isSilent && !isInitialMount) {
          showToast(`📍 Live location tagged: ${liveLocation.address}`, 'success');
        }
        return;
      }

      const pos = await getCurrentLocation({ highAccuracyTimeout: 6000, standardTimeout: 10000, allowIPFallback: true });
      const lat = pos.latitude;
      const lng = pos.longitude;
      const acc = pos.accuracy ? Math.round(pos.accuracy) : null;

      setLatitude(lat);
      setLongitude(lng);
      if (acc) setLocationAccuracy(acc);

      const addressData = await reverseGeocode(lat, lng);
      const formattedAddress = typeof addressData === 'string' ? addressData : (addressData?.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      setLocation(formattedAddress);
      setAutoDetected(true);

      if (!isSilent && !isInitialMount) {
        showToast(`📍 Location detected: ${formattedAddress}`, 'success');
      }
    } catch (err) {
      if (!isSilent && !isInitialMount) {
        showToast(`📍 ${err.message}`, 'warning', 4500);
      }
    } finally {
      setLocating(false);
    }
  }, [showToast, liveLocation, locating]);

  useEffect(() => {
    loadData();
    detectLocation(false, true);
  }, [user, loadData, detectLocation]);

  // Statistics calculation directly from PostgreSQL data
  const total = complaints.length;
  const pending = complaints.filter(c => c.status === 'Pending').length;
  const inProgress = complaints.filter(c => c.status === 'In Progress' || c.status === 'Assigned').length;
  const completed = complaints.filter(c => c.status === 'Completed' || c.status === 'Resolved').length;

  const chartData = [
    { name: t('status.Pending', 'Pending'), value: pending, color: '#EA580C' },
    { name: t('status.In Progress', 'In Progress'), value: inProgress, color: '#0284C7' },
    { name: t('status.Completed', 'Completed'), value: completed, color: '#168A45' }
  ];

  const handleLocationChange = ({ latitude: newLat, longitude: newLng, location: newLoc, accuracy: newAcc }) => {
    setLatitude(parseFloat(newLat));
    setLongitude(parseFloat(newLng));
    setLocation(newLoc);
    if (newAcc) setLocationAccuracy(newAcc);
    setAutoDetected(true);
    showToast(`📍 Pin updated: ${newLoc}`, 'info');
  };

  const handleCameraCapture = ({ previewUrl, file, location: locData }) => {
    setPhotoFile(file);
    setPhotoUrl(previewUrl);
    setPhotoName(file?.name || 'live-camera-capture.jpg');
    if (locData) {
      setLatitude(locData.latitude);
      setLongitude(locData.longitude);
      setLocation(locData.address);
      setLocationAccuracy(locData.accuracy);
      setAutoDetected(true);
      showToast(`📸 Photo captured & GPS location tagged: ${locData.address}`, 'success');
    } else {
      showToast('📸 Live photo captured successfully!', 'success');
      detectLocation(true);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        showToast('Please select a valid image file (JPG, PNG, WebP)', 'error');
        return;
      }
      setPhotoFile(file);
      setPhotoName(file.name);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoUrl(reader.result);
        showToast('📸 Photo attached successfully!', 'success');
      };
      reader.readAsDataURL(file);
      detectLocation(true);
    }
  };

  const handleRemovePhoto = () => {
    setPhotoFile(null);
    setPhotoUrl('');
    setPhotoName('');
  };

  const handleQuickSubmit = async (e) => {
    e.preventDefault();
    if (!wasteType) {
      showToast(t('citizen.wasteType', 'Please select a waste type'), 'error');
      return;
    }
    if (!description.trim()) {
      showToast(t('citizen.description', 'Please enter a description'), 'error');
      return;
    }

    const trimmedLoc = (location || '').trim();
    if (!trimmedLoc && (!latitude || !longitude)) {
      showToast(t('citizen.location', 'Please provide an incident location or pick on the map'), 'error');
      return;
    }

    setSubmitting(true);
    try {
      let finalLat = latitude ? parseFloat(latitude) : null;
      let finalLng = longitude ? parseFloat(longitude) : null;
      let finalLoc = trimmedLoc;

      if ((!finalLat || !finalLng) && trimmedLoc) {
        try {
          const geoResults = await searchAddress(trimmedLoc);
          if (geoResults && geoResults.length > 0) {
            finalLat = geoResults[0].latitude;
            finalLng = geoResults[0].longitude;
          }
        } catch {
          // Continue with location string
        }
      }

      const newComp = await complaintService.createComplaint({
        wasteType,
        description,
        location: finalLoc || (finalLat && finalLng ? `${finalLat.toFixed(5)}, ${finalLng.toFixed(5)}` : 'Reported Location'),
        priority: 'Medium',
        latitude: finalLat,
        longitude: finalLng,
        imageFile: photoFile || photoUrl || undefined
      });

      showToast(`Complaint ${newComp.id} registered successfully!`, 'success');
      setWasteType('');
      setDescription('');
      handleRemovePhoto();
      await loadData();
      navigate('/citizen/my-complaints');
    } catch (err) {
      showToast(err.message || 'Failed to submit report', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Loading text={t('common.loading', 'Loading citizen dashboard telemetry...')} />;
  }

  return (
    <div className="space-y-6 pb-12 overflow-x-hidden">
      
      {/* 1. TOP STATISTIC CARDS */}
      <RevealDiv className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5" delay={0.1}>
        <StatCard
          title={t('citizen.totalReports', 'Total Complaints')}
          value={total}
          icon={FileText}
          color="green"
        />
        <StatCard
          title={t('citizen.pending', 'Pending')}
          value={pending}
          icon={Clock}
          color="orange"
        />
        <StatCard
          title={t('citizen.inProgress', 'In Progress')}
          value={inProgress}
          icon={RotateCw}
          color="blue"
        />
        <StatCard
          title={t('citizen.resolved', 'Completed')}
          value={completed}
          icon={CheckCircle2}
          color="green"
        />
      </RevealDiv>

      {/* 1.5 GREEN CREDIT & CIVIC BADGE QUICK CARD */}
      <RevealDiv delay={0.15}>
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 w-full sm:w-auto">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-2xl flex items-center justify-center border border-emerald-200 shrink-0 shadow-2xs">
              {greenCredits?.badge?.icon || '🌱'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Civic Green Rank</span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#168A45]">
                  {greenCredits?.badge?.name || 'Eco Beginner'}
                </span>
              </div>
              <div className="flex flex-wrap items-baseline gap-2 mt-1">
                <span className={`text-xl font-extrabold font-heading ${
                  (greenCredits?.balance ?? 0) < 0 ? 'text-rose-600' : 'text-[#168A45]'
                }`}>
                  {greenCredits?.balance ?? 0}
                </span>
                <span className="text-xs font-semibold text-slate-600">{t('citizen.greenCredits', 'Green Credits')}</span>
                {greenCredits?.progress?.remainingCredits !== undefined && !greenCredits?.progress?.isMaxTier && (
                  <span className="text-xs text-slate-500 font-medium">
                    • <strong className="text-[#168A45]">{greenCredits.progress.remainingCredits} credits</strong> to {greenCredits.progress.nextBadge?.name}
                  </span>
                )}
                {greenCredits?.progress?.isMaxTier && (
                  <span className="text-xs text-[#168A45] font-bold">
                    • Maximum badge achieved
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end flex-wrap">
            <button
              type="button"
              onClick={() => setClaimModalOpen(true)}
              className="bg-amber-500 hover:bg-amber-600 text-white text-xs px-3.5 py-2.5 rounded-xl font-bold transition-all shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer hover:shadow-md"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{t('badges.claimRewardsBtn', 'Claim Rewards')}</span>
            </button>
            <Link
              to="/citizen/green-badges"
              className="bg-[#168A45] hover:bg-[#127339] text-white text-xs px-3.5 py-2.5 rounded-xl font-bold transition-all shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer hover:shadow-md"
            >
              <Award className="w-3.5 h-3.5" />
              <span>{t('badges.title', 'View Badges & Ledger')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </RevealDiv>

      {/* 2. TWO COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Report New Waste Form */}
        <RevealDiv className="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)]" delay={0.2}>
          <div className="flex items-center justify-between mb-5 border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight font-heading">
                {t('citizen.quickReport', 'Report New Waste')}
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">{t('citizen.quickReportDesc', 'Submit waste grievance with photo and GPS location')}</p>
            </div>
          </div>

          <form onSubmit={handleQuickSubmit} className="space-y-4">
            {/* Waste Type */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t('citizen.wasteType', 'Garbage Category & Type')}
              </label>
              <select
                value={wasteType}
                onChange={(e) => setWasteType(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 bg-white font-medium shadow-2xs transition-all"
              >
                <option value="">-- {t('common.select', 'Select Garbage Category & Type')} --</option>
                {WASTE_CATEGORIES.map((cat) => (
                  <optgroup
                    key={cat.groupId}
                    label={t(`wasteGroups.${cat.groupId}`, cat.groupName)}
                    className="font-bold text-slate-900 bg-slate-50"
                  >
                    {cat.types.map((type) => (
                      <option key={type.id} value={type.id} className="py-1 text-slate-700 bg-white">
                        {t(`wasteTypes.${type.id}`, type.name)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t('citizen.description', 'Description')}
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder={t('citizen.descriptionPlaceholder', 'Enter description or landmark details...')}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-slate-800 resize-none shadow-2xs transition-all placeholder-slate-400"
              />
            </div>

            {/* Photo Capture & Upload Section */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t('citizen.uploadPhoto', 'Waste Photo Evidence')}
              </label>

              {!photoUrl ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Option 1: Live Geotagged Camera */}
                  <button
                    type="button"
                    onClick={() => setCameraModalOpen(true)}
                    className="p-3 bg-emerald-50 hover:bg-emerald-100/90 text-[#168A45] border-2 border-dashed border-emerald-300 hover:border-emerald-500 rounded-2xl text-xs font-bold flex items-center gap-2.5 transition-all cursor-pointer group shadow-2xs text-left"
                  >
                    <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0">
                      <Camera className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="block font-bold text-xs text-slate-800 truncate">
                        {t('citizen.takePhoto', 'Live Camera')}
                      </span>
                      <span className="block text-[10px] text-slate-500 font-normal truncate">
                        Auto GPS geotag
                      </span>
                    </div>
                  </button>

                  {/* Option 2: Upload from Device */}
                  <label className="p-3 bg-slate-50 hover:bg-slate-100 text-slate-700 border-2 border-dashed border-slate-300 hover:border-slate-400 rounded-2xl text-xs font-bold flex items-center gap-2.5 transition-all cursor-pointer group shadow-2xs text-left">
                    <div className="w-8 h-8 rounded-xl bg-slate-800 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0">
                      <Upload className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="block font-bold text-xs text-slate-800 truncate">
                        Upload Photo
                      </span>
                      <span className="block text-[10px] text-slate-500 font-normal truncate">
                        Select from device
                      </span>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              ) : (
                <div className="p-3.5 bg-emerald-50/70 rounded-2xl border border-emerald-200 flex items-center justify-between gap-3 animate-in fade-in shadow-2xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={photoUrl}
                      alt="Captured evidence"
                      className="w-14 h-14 rounded-xl object-cover border border-emerald-300 shrink-0 shadow-2xs"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-800 truncate">
                          {photoName || 'Live Evidence Attached'}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full mt-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Evidence Photo Ready
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCameraModalOpen(true)}
                      className="px-2.5 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-[#168A45] rounded-xl transition-colors cursor-pointer text-xs font-bold flex items-center gap-1"
                      title="Retake live photo"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{t('citizen.retakePhoto', 'Camera')}</span>
                    </button>
                    <label className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer text-xs font-bold flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5" />
                      <span>File</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                      title="Remove photo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Live Location Display & Interactive Mini-Map */}
            <LocationPreviewCard
              location={location}
              latitude={latitude}
              longitude={longitude}
              accuracy={locationAccuracy}
              onDetectLocation={() => detectLocation(false)}
              onLocationChange={handleLocationChange}
              onLocationTextChange={(val) => setLocation(val)}
              locating={locating}
              autoDetected={autoDetected}
            />

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#168A45] hover:bg-[#127339] text-white py-3.5 rounded-xl font-bold text-xs sm:text-sm tracking-wide transition-all shadow-xs hover:shadow-glow-primary active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
            >
              {submitting ? t('common.loading', 'Submitting Report...') : t('citizen.submitReport', 'Submit Report')}
            </button>
          </form>
        </RevealDiv>

        {/* Right Column: Hotspots Forecast + Recent Complaints + Status Overview */}
        <RevealDiv className="lg:col-span-6 space-y-6" delay={0.3}>
          
          {/* Predicted Waste Hotspots Summary Card */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-600 flex items-center justify-center font-bold shadow-2xs">
                  <Flame className="w-4 h-4 text-rose-500 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 tracking-tight font-heading">
                    {t('hotspots.title', 'Nearby Waste Hotspots')}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Scheduled tracking for waste-prone municipal zones
                  </p>
                </div>
              </div>
              <span className="text-[10px] text-slate-400 font-semibold hidden sm:inline">
                Updated {new Date(hotspotSummary.lastUpdated || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 bg-rose-50/70 border border-rose-100 rounded-2xl">
                <span className="text-[11px] font-bold text-rose-800 flex items-center justify-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                  {t('priority.High', 'High Risk')}
                </span>
                <span className="text-xl font-extrabold text-rose-800 block mt-1 font-heading">
                  {hotspotSummary.highRisk || 0}
                </span>
              </div>
              <div className="p-3 bg-amber-50/70 border border-amber-100 rounded-2xl">
                <span className="text-[11px] font-bold text-amber-800 flex items-center justify-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  {t('priority.Medium', 'Medium Risk')}
                </span>
                <span className="text-xl font-extrabold text-amber-800 block mt-1 font-heading">
                  {hotspotSummary.mediumRisk || 0}
                </span>
              </div>
              <div className="p-3 bg-emerald-50/70 border border-emerald-100 rounded-2xl">
                <span className="text-[11px] font-bold text-emerald-800 flex items-center justify-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  {t('priority.Low', 'Low Risk')}
                </span>
                <span className="text-xl font-extrabold text-emerald-800 block mt-1 font-heading">
                  {hotspotSummary.lowRisk || 0}
                </span>
              </div>
            </div>

            {hotspotsList.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <span className="text-[11px] font-bold text-slate-700 block">
                  Active Predicted Areas ({hotspotsList.length}):
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {hotspotsList.slice(0, 3).map((h, i) => (
                    <div
                      key={h.hex_id || i}
                      className="p-2.5 bg-slate-50 hover:bg-slate-100/80 rounded-xl border border-slate-200/60 text-xs flex items-center justify-between transition-colors"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${
                            h.risk_level === 'high' ? 'bg-rose-500' :
                            h.risk_level === 'medium' ? 'bg-amber-500' : 'bg-emerald-500'
                          }`} />
                          <span className="font-bold text-slate-800 text-[11px] truncate">
                            {h.prediction_reason?.split(';')[0] || `Zone ${h.hex_id?.substring(0, 8)}`}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-medium block truncate pl-3.5 mt-0.5">
                          Probability: {Math.round((h.risk_score || 0) * 100)}% • {h.reports_last_7d || 0} recent reports
                        </span>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 capitalize ${
                        h.risk_level === 'high' ? 'bg-rose-100 text-rose-800' :
                        h.risk_level === 'medium' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {h.risk_level}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Recent Complaints Card */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight font-heading">
                {t('citizen.recentComplaints', 'Recent Complaints')}
              </h2>
              <Link to="/citizen/my-complaints" className="text-xs font-bold text-[#168A45] hover:underline">
                {t('citizen.viewAll', 'View All')}
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {complaints.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  <p className="font-semibold text-slate-600">{t('common.noData', 'No Complaints Filed Yet')}</p>
                </div>
              ) : (
                complaints.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedComplaint(item)}
                    className="py-3 flex items-start justify-between gap-3 hover:bg-slate-50/80 p-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-slate-900">{item.id}</span>
                        <span className="text-xs text-slate-600 font-medium truncate max-w-[180px]">{item.description}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
                        <StatusBadge status={item.status} />
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap font-medium">{formatDate(item.createdAt || item.date)}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Complaint Status Overview Donut Chart */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 mb-4 tracking-tight font-heading">
              {t('citizen.recentComplaints', 'Complaint Status Overview')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
              {/* Donut Chart */}
              <div className="sm:col-span-7 h-44 flex items-center justify-center">
                {total === 0 ? (
                  <p className="text-xs text-slate-400 text-center px-4 font-medium">
                    No complaints filed yet. Report waste above to see live progress.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={68}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val, name) => [`${val} complaints`, name]}
                        contentStyle={{ borderRadius: '12px', fontSize: '12px', border: '1px solid #E2E8F0' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>

              {/* Legend List */}
              <div className="sm:col-span-5 space-y-2.5 text-xs font-semibold">
                <div className="flex items-center gap-2.5">
                  <span className="w-3 h-3 rounded-md bg-[#EA580C] shrink-0"></span>
                  <span className="text-slate-700">{t('status.Pending', 'Pending')} ({pending})</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="w-3 h-3 rounded-md bg-[#0284C7] shrink-0"></span>
                  <span className="text-slate-700">{t('status.In Progress', 'In Progress')} ({inProgress})</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="w-3 h-3 rounded-md bg-[#168A45] shrink-0"></span>
                  <span className="text-slate-700">{t('status.Completed', 'Completed')} ({completed})</span>
                </div>
              </div>
            </div>
          </div>

        </RevealDiv>

      </div>

      {/* Complaint Details Modal */}
      <ComplaintDetailsModal
        isOpen={!!selectedComplaint}
        onClose={() => setSelectedComplaint(null)}
        complaint={selectedComplaint}
        role="citizen"
      />

      {/* Real-time Camera Capture Modal */}
      <CameraCaptureModal
        isOpen={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        onCapture={handleCameraCapture}
      />

      {/* Claim Rewards & Credits Modal */}
      <ClaimCreditModal
        isOpen={claimModalOpen}
        onClose={() => setClaimModalOpen(false)}
        currentBalance={greenCredits?.balance ?? 0}
        onClaimSuccess={() => loadData()}
      />

    </div>
  );
};

export default CitizenDashboard;
