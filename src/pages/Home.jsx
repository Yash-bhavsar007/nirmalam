import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import heroIllustration from '../assets/hero-illustration.svg';
import {
  FileText,
  Search,
  CheckCircle2,
  Clock,
  Truck,
  Users,
  ShieldCheck,
  ArrowRight,
  Sparkles
} from 'lucide-react';

const Home = () => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const features = [
    {
      title: 'Easy Waste Reporting',
      description: 'Click a photo and submit the location to report garbage in your area.',
      icon: FileText,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100'
    },
    {
      title: 'Live Tracking',
      description: 'Track the status of your complaint from review to final cleanup.',
      icon: Search,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100'
    },
    {
      title: 'Prompt Cleanup',
      description: 'Sanitation workers receive assigned tasks and clean sites promptly.',
      icon: Sparkles,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100'
    },
    {
      title: 'Cleaner Neighborhood',
      description: 'Together we keep our streets and public places clean and healthy.',
      icon: CheckCircle2,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100'
    }
  ];

  const steps = [
    {
      num: '1',
      title: '1. Report Waste',
      desc: 'Citizen uploads a photo and location.',
      icon: FileText
    },
    {
      num: '2',
      title: '2. Review & Assign',
      desc: 'Municipal team assigns a sanitation worker.',
      icon: ShieldCheck
    },
    {
      num: '3',
      title: '3. Clean Waste',
      desc: 'Sanitation worker visits the site and cleans the waste.',
      icon: Sparkles
    },
    {
      num: '4',
      title: '4. Clean & Resolved',
      desc: 'Area is cleaned and status is updated.',
      icon: CheckCircle2
    }
  ];

  return (
    <div className="space-y-16 sm:space-y-24 pb-16">
      
      {/* 1. HERO SECTION */}
      <section className="pt-8 sm:pt-14 pb-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          
          {/* Left Column Text */}
          <div className="lg:col-span-6 space-y-6">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#09252A] tracking-tight leading-[1.15]">
              Together<br />
              For a <span className="text-[#168A45]">Cleaner</span><br />
              Tomorrow
            </h1>
            
            <p className="text-base sm:text-lg text-slate-600 max-w-lg leading-relaxed">
              {t('home.heroSubtitle', 'Report garbage, track cleanup progress, and help keep our city clean and green.')}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to={user ? "/citizen/dashboard" : "/login"}
                state={!user ? { from: { pathname: '/citizen/dashboard' } } : undefined}
                className="bg-[#168A45] hover:bg-[#127339] text-white px-7 py-3.5 rounded-[8px] font-semibold text-sm transition-all shadow-md hover:shadow-lg inline-flex items-center gap-2"
              >
                {t('home.reportBtn', 'Report Waste')}
              </Link>
              
              <Link
                to={user ? "/citizen/track-complaint" : "/login"}
                state={!user ? { from: { pathname: '/citizen/track-complaint' } } : undefined}
                className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-7 py-3.5 rounded-[8px] font-semibold text-sm transition-all shadow-xs inline-flex items-center gap-2"
              >
                {t('home.trackBtn', 'Track Complaint')}
              </Link>
            </div>
          </div>

          {/* Right Column Illustration */}
          <div className="lg:col-span-6 flex justify-center items-center">
            <div className="w-full max-w-lg">
              <img
                src={heroIllustration}
                alt="Clean Green City Waste Management"
                className="w-full h-auto drop-shadow-sm"
              />
            </div>
          </div>

        </div>
      </section>

      {/* 2. WHY REPORT WASTE? */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Why <span className="text-[#168A45]">Report Waste</span>?
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            A simple, transparent way to keep our city clean and hygienic.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((card, idx) => {
            const Icon = card.icon;
            return (
              <div
                key={idx}
                className="bg-white rounded-[10px] p-6 border border-slate-100 shadow-soft hover:shadow-card hover:-translate-y-1 transition-all text-center flex flex-col items-center"
              >
                <div className={`w-14 h-14 rounded-full flex items-center justify-center mb-4 ${card.color} border`}>
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-slate-800 mb-2">{card.title}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{card.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. HOW IT WORKS */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            How It Works
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            Simple 4-step process from complaint to cleanup.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 relative">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={idx}
                className="bg-white rounded-[10px] p-6 border border-slate-100 shadow-soft text-center flex flex-col items-center relative group"
              >
                {/* Step Circle Badge */}
                <div className="w-14 h-14 rounded-full bg-[#EAF7EE] text-[#168A45] border border-emerald-200 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Icon className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800 mb-1.5">{step.title}</h4>
                <p className="text-xs text-slate-500 leading-relaxed">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. ROLES / SERVICES */}
      <section id="services" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-[14px] p-8 sm:p-12 border border-slate-100 shadow-soft">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Get Involved
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              Join as a citizen to report waste or sign in to your portal.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {/* Citizen */}
            <div className="p-6 rounded-[10px] bg-emerald-50/50 border border-emerald-100 flex flex-col items-center text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#168A45] flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-800 text-base">Citizen</h3>
              <p className="text-xs text-slate-500">Report garbage issues in your neighborhood and track resolution.</p>
              <Link
                to="/register"
                className="text-xs font-bold text-[#168A45] hover:underline inline-flex items-center gap-1 mt-2"
              >
                Register as Citizen <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Sanitation Worker */}
            <div className="p-6 rounded-[10px] bg-amber-50/50 border border-amber-100 flex flex-col items-center text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-800 text-base">Sanitation Worker</h3>
              <p className="text-xs text-slate-500">View assigned cleaning tasks and update status with photo proof.</p>
              <Link
                to="/register"
                className="text-xs font-bold text-amber-700 hover:underline inline-flex items-center gap-1 mt-2"
              >
                Register as Sanitation Worker <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
};

export default Home;
