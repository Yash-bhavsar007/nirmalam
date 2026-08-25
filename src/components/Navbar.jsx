import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSelector from './LanguageSelector';
import AdminLoginModal from './AdminLoginModal';
import { Menu, X, LogIn, LogOut, Sparkles } from 'lucide-react';

const REQUIRED_ADMIN_CLICKS = 5;
const GESTURE_TIMEOUT_MS = 2000;

const Navbar = () => {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  
  const clickCountRef = useRef(0);
  const resetTimerRef = useRef(null);
  const lastInteractionTimeRef = useRef(0);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleLogoInteraction = (e) => {
    const now = Date.now();

    // Deduplicate rapid touch/mouse duplicate triggers within 60ms
    if (now - lastInteractionTimeRef.current < 60) {
      return;
    }
    lastInteractionTimeRef.current = now;

    // Reset sequence timer on interaction
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
    }

    resetTimerRef.current = setTimeout(() => {
      clickCountRef.current = 0;
    }, GESTURE_TIMEOUT_MS);

    clickCountRef.current += 1;

    // When 5 consecutive clicks are reached within the timeout window
    if (clickCountRef.current >= REQUIRED_ADMIN_CLICKS) {
      if (e && typeof e.preventDefault === 'function') {
        e.preventDefault();
        e.stopPropagation();
      }
      clickCountRef.current = 0;
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
      setAdminModalOpen(true);
    }
    // Clicks 1-4 execute normal Link navigation to "/"
  };

  const navLinks = [
    { name: t('nav.home', 'Home'), href: '/' },
    { name: t('nav.about', 'About'), href: '/#about' },
    { name: t('nav.services', 'Services'), href: '/#services' },
    { name: t('nav.howItWorks', 'How It Works'), href: '/#how-it-works' },
    { name: t('nav.contact', 'Contact'), href: '/#contact' }
  ];

  const handleNavClick = (href) => {
    setMobileMenuOpen(false);
    if (href.startsWith('/#')) {
      if (location.pathname !== '/') {
        navigate(href);
      } else {
        const id = href.replace('/#', '');
        const elem = document.getElementById(id);
        if (elem) {
          elem.scrollIntoView({ behavior: 'smooth' });
        }
      }
    }
  };

  return (
    <>
      <header className="bg-[#0B1E23] text-white sticky top-0 z-50 transition-all border-b border-[#14333B] shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20 sm:h-22">
            
            {/* Logo Brand with Hidden 5-Click Admin Trigger */}
            <Link
              to="/"
              onClick={handleLogoInteraction}
              className="flex items-center gap-3.5 group select-none touch-manipulation cursor-pointer"
              title="Smart Waste Management System"
            >
              <div className="w-12 h-12 flex items-center justify-center transition-all duration-200 group-hover:scale-105">
                <img src="/assets/nirmalam_logo.png" alt="Smart Waste Logo" className="w-full h-full object-contain pointer-events-none drop-shadow-sm" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-base sm:text-lg leading-tight block text-white tracking-tight font-heading">Smart Waste</span>
                  <span className="text-[9px] text-emerald-300 font-semibold bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-500/30">निर्मलम</span>
                </div>
                <span className="text-[11px] text-slate-300 font-normal block">Management System</span>
              </div>
            </Link>

            {/* Desktop Nav Links */}
            <nav className="hidden md:flex items-center space-x-7">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    if (item.href.startsWith('/#')) {
                      e.preventDefault();
                      handleNavClick(item.href);
                    }
                  }}
                  className="text-sm font-medium text-slate-200 hover:text-white transition-colors cursor-pointer py-1"
                >
                  {item.name}
                </a>
              ))}
            </nav>

            {/* Action / Auth Button + Language Selector */}
            <div className="hidden md:flex items-center gap-3">
              <LanguageSelector variant="dark" />
              
              {user ? (
                <button
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium text-sm transition-colors cursor-pointer"
                  title={t('nav.logout', 'Logout')}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t('nav.logout', 'Logout')}</span>
                </button>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 bg-[#168A45] hover:bg-[#127339] text-white px-5 py-2 rounded-lg font-semibold text-sm transition-all shadow-xs hover:shadow-md active:scale-[0.99]"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t('nav.login', 'Login')}</span>
                </Link>
              )}
            </div>

            {/* Mobile Hamburger Button + Language Selector */}
            <div className="flex items-center gap-2 md:hidden">
              <LanguageSelector variant="dark" />
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg text-slate-200 hover:bg-white/10 focus:outline-none cursor-pointer"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white/95 backdrop-blur-md rounded-b-3xl border-b border-slate-200 px-5 pt-3 pb-6 space-y-2 absolute w-full left-0 shadow-dropdown">
            {navLinks.map((item) => (
              <a
                key={item.name}
                href={item.href}
                onClick={(e) => {
                  if (item.href.startsWith('/#')) {
                    e.preventDefault();
                    handleNavClick(item.href);
                  }
                }}
                className="block px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/60 transition-colors"
              >
                {item.name}
              </a>
            ))}
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              {user ? (
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-xl font-bold text-xs text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  {t('nav.logout', 'Logout')}
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-2 bg-[#168A45] hover:bg-[#127339] text-white py-3 rounded-xl font-bold text-xs text-center shadow-xs transition-all"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{t('nav.login', 'Login to Portal')}</span>
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hidden Admin Login Modal */}
      <AdminLoginModal
        isOpen={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
      />
    </>
  );
};

export default Navbar;
