import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import heroIllustration from '../assets/hero-illustration.svg';
import Preloader from '../components/Preloader';
import {
  FileText,
  Search,
  CheckCircle2,
  Clock,
  Truck,
  Users,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  MapPin,
  Flame,
  Zap,
  Leaf,
  ClipboardList,
  Award
} from 'lucide-react';
import { useTilt } from '../hooks/useTilt';

const RevealSection = ({ id, className, children }) => {
  return (
    <section 
      id={id} 
      className={`${className} transition-all duration-300 opacity-100 translate-y-0`}
    >
      {children}
    </section>
  );
};

const TiltFeatureCard = ({ card }) => {
  const tiltRef = useTilt({ max: 8, scale: 1.02 });
  const Icon = card.icon;
  return (
    <div
      ref={tiltRef}
      className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-card hover:border-slate-300 text-center flex flex-col items-center group transition-all duration-200"
    >
      <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full flex items-center justify-center mb-4 bg-emerald-50 text-[#168A45] border border-emerald-100 shadow-2xs group-hover:scale-105 transition-transform duration-200">
        <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
      </div>
      <h3 className="text-sm sm:text-base font-bold text-[#111827] mb-2 font-heading">{card.title}</h3>
      <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed font-normal">{card.description}</p>
    </div>
  );
};

const TiltStepCard = ({ step }) => {
  const tiltRef = useTilt({ max: 8, scale: 1.02 });
  const Icon = step.icon;
  return (
    <div
      ref={tiltRef}
      className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-card hover:border-slate-300 text-center flex flex-col items-center relative group transition-all duration-200"
    >
      <div className="absolute -top-3 left-6 w-6 h-6 rounded-full bg-slate-900 text-white font-bold text-[11px] flex items-center justify-center shadow-xs">
        {step.num}
      </div>
      <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-emerald-50 text-[#168A45] border border-emerald-100 flex items-center justify-center mb-4 mt-1 group-hover:scale-105 transition-transform duration-200 shadow-2xs">
        <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
      </div>
      <h4 className="text-sm font-bold text-[#111827] mb-1.5 font-heading">{step.title}</h4>
      <p className="text-xs text-[#6B7280] leading-relaxed font-normal">{step.desc}</p>
    </div>
  );
};

const Home = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [showPreloader, setShowPreloader] = useState(() => {
    return !sessionStorage.getItem('nirmalam_preloader_seen');
  });

  const handlePreloaderFinish = () => {
    sessionStorage.setItem('nirmalam_preloader_seen', 'true');
    setShowPreloader(false);
  };

  const features = [
    {
      title: t('home.easyReporting', 'Easy Reporting'),
      description: t('home.easyReportingDesc', 'Report waste in just a few taps with photo and location.'),
      icon: FileText
    },
    {
      title: t('home.trackComplaints', 'Track Complaints'),
      description: t('home.trackComplaintsDesc', 'Track the status of your complaint in real-time.'),
      icon: ClipboardList
    },
    {
      title: t('home.fasterResolution', 'Faster Resolution'),
      description: t('home.fasterResolutionDesc', 'Smart routing helps in faster waste collection.'),
      icon: Zap
    },
    {
      title: t('home.cleanerEnvironment', 'Cleaner Environment'),
      description: t('home.cleanerEnvironmentDesc', 'Your small step today makes a big difference tomorrow.'),
      icon: Leaf
    }
  ];

  const steps = [
    {
      num: '1',
      title: t('home.step1Title', 'Report Waste'),
      desc: t('home.step1Desc', 'Citizen reports waste with photo & location.'),
      icon: FileText
    },
    {
      num: '2',
      title: t('home.step2Title', 'Admin Reviews'),
      desc: t('home.step2Desc', 'Admin verifies and assigns to sanitation worker.'),
      icon: ShieldCheck
    },
    {
      num: '3',
      title: t('home.step3Title', 'Worker Cleanup'),
      desc: t('home.step3Desc', 'Sanitation workers navigate via optimized routes and clean.'),
      icon: Truck
    },
    {
      num: '4',
      title: t('home.step4Title', 'Earn Rewards'),
      desc: t('home.step4Desc', 'Citizens earn Green Credits upon verified resolution.'),
      icon: Award
    },
    {
      num: '5',
      title: t('home.ctaTitle', 'Cleaner City'),
      desc: t('home.ctaSubtitle', 'We all contribute for a cleaner, greener environment.'),
      icon: Leaf
    }
  ];

  return (
    <>
      {showPreloader && <Preloader onFinish={handlePreloaderFinish} />}
      <div className="space-y-12 sm:space-y-20 pb-16 overflow-x-hidden">
      
      {/* 1. HERO SECTION */}
      <RevealSection className="pt-6 sm:pt-14 pb-4 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 items-center">
          
          {/* Left Column Text */}
          <div className="lg:col-span-6 space-y-4 sm:space-y-6">
            <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-extrabold text-[#111827] tracking-tight leading-[1.15] font-heading">
              Together <br />
              For a <span className="text-[#168A45]">Cleaner</span> <br />
              <span className="text-[#168A45]">Tomorrow</span>
            </h1>
            
            <p className="text-xs sm:text-base text-[#4B5563] max-w-lg leading-relaxed font-normal">
              {t('home.heroSubtitle', 'Report garbage, track cleanup progress in real-time, earn Green Credits, and help keep our city clean and sustainable.')}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={user ? "/citizen/dashboard" : "/login"}
                state={!user ? { from: { pathname: '/citizen/dashboard' } } : undefined}
                className="bg-[#168A45] hover:bg-[#127339] text-white px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl font-semibold text-xs sm:text-sm transition-all shadow-xs hover:shadow-glow-primary active:scale-[0.99] inline-flex items-center gap-2"
              >
                <span>{t('home.reportBtn', 'Report Waste')}</span>
              </Link>
              
              <Link
                to={user ? "/citizen/track-complaint" : "/login"}
                state={!user ? { from: { pathname: '/citizen/track-complaint' } } : undefined}
                className="bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl font-semibold text-xs sm:text-sm transition-all inline-flex items-center gap-2 shadow-2xs hover:shadow-xs"
              >
                <span>{t('home.trackBtn', 'Track Complaint')}</span>
              </Link>
            </div>
          </div>

          {/* Right Column Illustration */}
          <div className="lg:col-span-6 flex justify-center items-center">
            <div className="w-full max-w-xs sm:max-w-md">
              <img
                src={heroIllustration}
                alt="Clean Green City Waste Management"
                className="w-full h-auto drop-shadow-md animate-float"
              />
            </div>
          </div>

        </div>
      </RevealSection>

      {/* 2. WHY SMART WASTE MANAGEMENT? */}
      <RevealSection id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
          <h2 className="text-xl sm:text-3xl font-bold text-[#111827] tracking-tight font-heading">
            {t('home.featuresTitle', 'Platform Features')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-2">
            {t('home.featuresSubtitle', 'Everything you need for clean, transparent, and responsive municipal waste operations.')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {features.map((card, idx) => (
            <TiltFeatureCard key={idx} card={card} />
          ))}
        </div>
      </RevealSection>

      {/* 3. HOW IT WORKS */}
      <RevealSection id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
          <h2 className="text-xl sm:text-3xl font-bold text-[#111827] tracking-tight font-heading">
            {t('home.workflowTitle', 'How Nirmalam Works')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-2">
            {t('home.workflowSubtitle', 'A seamless 4-step process from citizen grievance to verified municipal cleanup.')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5 relative">
          {steps.map((step, idx) => (
            <TiltStepCard key={idx} step={step} />
          ))}
        </div>
      </RevealSection>

      {/* 4. ROLES / SERVICES */}
      <RevealSection id="services" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-3xl p-6 sm:p-12 border border-slate-200/80 shadow-[0_4px_25px_-5px_rgba(0,0,0,0.05)] relative overflow-hidden">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
            <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 tracking-tight font-heading">
              {t('nav.services', 'Services & Portals')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-2 font-medium">
              {t('home.missionSubtitle', 'Smart waste management connecting citizens, municipal teams, and field workers.')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 max-w-4xl mx-auto">
            {/* Citizen */}
            <div className="p-6 sm:p-7 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 flex flex-col items-center text-center space-y-3 hover:shadow-card hover:-translate-y-0.5 transition-all duration-200 group">
              <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl bg-emerald-100 text-[#168A45] flex items-center justify-center group-hover:scale-105 transition-transform shadow-2xs">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base font-heading">
                {t('citizen.dashboard', 'Citizen Portal')}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                {t('citizen.quickReportDesc', 'Report garbage incidents with GPS tagging and track live resolution progress.')}
              </p>
              <Link
                to="/register"
                className="text-xs font-bold text-[#168A45] hover:underline inline-flex items-center gap-1.5 pt-2"
              >
                <span>{t('auth.signUpTitle', 'Register as Citizen')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Sanitation Worker */}
            <div className="p-6 sm:p-7 rounded-2xl bg-amber-50/50 border border-amber-200/80 flex flex-col items-center text-center space-y-3 hover:shadow-card hover:-translate-y-0.5 transition-all duration-200 group">
              <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center group-hover:scale-105 transition-transform shadow-2xs">
                <Truck className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base font-heading">
                {t('driver.driverDesk', 'Sanitation Worker Portal')}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                {t('driver.todayTasks', 'View assigned cleaning tasks, navigate optimized routes, and submit photo proof.')}
              </p>
              <Link
                to="/register"
                className="text-xs font-bold text-amber-700 hover:underline inline-flex items-center gap-1.5 pt-2"
              >
                <span>{t('auth.signUpTitle', 'Register as Sanitation Worker')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </RevealSection>

      </div>
    </>
  );
};

export default Home;
