import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Recycle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const Footer = () => {
  const { t } = useLanguage();

  return (
    <footer className="bg-white/90 backdrop-blur-md text-slate-700 pt-10 sm:pt-14 pb-8 border-t border-slate-200/80 rounded-t-[2rem] sm:rounded-t-[2.5rem] mt-12 sm:mt-16 shadow-[0_-4px_20px_rgba(0,0,0,0.02)] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10 pb-10 sm:pb-12 border-b border-slate-200/80">
          
          {/* Col 1: Brand & Bio */}
          <div className="space-y-3.5 sm:space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 flex items-center justify-center shrink-0">
                <img src="/assets/nirmalam_logo.png" alt="Nirmalam Logo" className="w-full h-full object-contain drop-shadow-xs" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-xl text-slate-900 block font-heading">Nirmalam</span>
                  <span className="text-[10px] text-emerald-800 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">निर्मलम</span>
                </div>
                <span className="text-xs text-slate-500 font-semibold block">Clean City Initiative</span>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              {t('footer.brandTagline', 'Connecting citizens, municipal administrators, and field sanitation workers for faster waste reporting and cleaner communities.')}
            </p>
          </div>

          {/* Col 2: Quick Links */}
          <div>
            <h4 className="text-slate-900 font-bold text-xs tracking-wider uppercase mb-3.5 sm:mb-4 font-heading">
              {t('footer.quickLinks', 'Quick Links')}
            </h4>
            <ul className="space-y-2.5 text-xs font-semibold text-slate-600">
              <li><Link to="/" className="hover:text-emerald-700 transition-colors">{t('footer.homePage', 'Home Page')}</Link></li>
              <li><a href="/#about" className="hover:text-emerald-700 transition-colors">{t('footer.aboutMission', 'About Mission')}</a></li>
              <li><a href="/#services" className="hover:text-emerald-700 transition-colors">{t('footer.servicesPortals', 'Services & Portals')}</a></li>
              <li><a href="/#how-it-works" className="hover:text-emerald-700 transition-colors">{t('footer.howItWorks', 'How It Works')}</a></li>
              <li><Link to="/login" className="hover:text-emerald-700 transition-colors">{t('footer.signIn', 'Sign In')}</Link></li>
            </ul>
          </div>

          {/* Col 3: Portal Access */}
          <div>
            <h4 className="text-slate-900 font-bold text-xs tracking-wider uppercase mb-3.5 sm:mb-4 font-heading">
              {t('footer.portals', 'Portals')}
            </h4>
            <ul className="space-y-2.5 text-xs font-semibold text-slate-600">
              <li><Link to="/login" className="hover:text-emerald-700 transition-colors">{t('footer.citizenReporting', 'Citizen Waste Reporting')}</Link></li>
              <li><Link to="/login" className="hover:text-emerald-700 transition-colors">{t('footer.workerTasks', 'Sanitation Worker Tasks')}</Link></li>
              <li><Link to="/login" className="hover:text-emerald-700 transition-colors">{t('footer.adminGateway', 'Admin Control Gateway')}</Link></li>
              <li><Link to="/register" className="hover:text-emerald-700 transition-colors">{t('footer.createAccount', 'Create Account')}</Link></li>
            </ul>
          </div>

          {/* Col 4: Contact & Helpline */}
          <div>
            <h4 className="text-slate-900 font-bold text-xs tracking-wider uppercase mb-3.5 sm:mb-4 font-heading">
              {t('footer.helpline', 'Helpline & Support')}
            </h4>
            <ul className="space-y-3 text-xs font-medium text-slate-600">
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{t('footer.contactNo', 'Contact No: 9265761038')}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{t('footer.emailSupport', 'support@nirmalam.gov.in')}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{t('footer.municipalCentre', 'Municipal Corporation Centre, Danapith, Ahmedabad')}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="pt-6 sm:pt-8 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-xs font-semibold text-slate-500 text-center sm:text-left">
          <p>© {new Date().getFullYear()} Nirmalam (निर्मलम). {t('footer.allRights', 'All rights reserved.')}</p>
          <p className="flex items-center justify-center gap-1">
            {t('footer.cleanerTomorrow', 'Built for a cleaner, greener tomorrow')} <Recycle className="w-4 h-4 text-emerald-600 inline ml-1" />
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
