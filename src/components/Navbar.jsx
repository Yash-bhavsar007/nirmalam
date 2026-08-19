import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSelector from './LanguageSelector';
import AdminLoginModal from './AdminLoginModal';
import { Menu, X, LogIn, LogOut } from 'lucide-react';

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
      <header className="bg-dark text-white sticky top-0 z-50 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            
            {/* Logo Brand with Hidden 5-Click Admin Trigger */}
            <Link
              to="/"
              onClick={handleLogoInteraction}
              className="flex items-center gap-3 group select-none touch-manipulation cursor-pointer"
              title="Nirmalam"
            >
              <div className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center p-1.5 transition-transform group-hover:scale-105">
                <img src="/logo.svg" alt="Nirmalam Logo" className="w-full h-full object-contain pointer-events-none" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-xl leading-tight block text-white tracking-wide">Nirmalam</span>
                  <span className="text-xs text-emerald-400 font-semibold bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-500/30">निर्मलम</span>
                </div>
                <span className="text-xs text-slate-300 font-medium block">Clean City Initiative</span>
              </div>
            </Link>

            {/* Desktop Nav Links */}
            <nav className="hidden md:flex items-center space-x-8">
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
                  className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white px-4 py-2 rounded-md font-medium text-xs transition-all cursor-pointer"
                  title={t('nav.logout', 'Logout')}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t('nav.logout', 'Logout')}</span>
                </button>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 bg-[#168A45] hover:bg-[#127339] text-white px-5 py-2 rounded-md font-semibold text-xs transition-all shadow-sm"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {t('nav.login', 'Login')}
                </Link>
              )}
            </div>

            {/* Mobile Hamburger Button + Language Selector */}
            <div className="flex items-center gap-2 md:hidden">
              <LanguageSelector variant="dark" />
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-md text-slate-300 hover:text-white hover:bg-white/10 focus:outline-none cursor-pointer"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#09252A] border-t border-white/10 px-4 pt-3 pb-6 space-y-3">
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
                className="block px-3 py-2.5 rounded-md text-base font-medium text-slate-200 hover:text-white hover:bg-white/5"
              >
                {item.name}
              </a>
            ))}
            <div className="pt-4 border-t border-white/10 flex flex-col gap-2">
              {user ? (
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="flex items-center justify-center gap-2 bg-white/10 text-white py-3 rounded-md font-medium cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  {t('nav.logout', 'Logout')}
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-2 bg-[#168A45] text-white py-3 rounded-md font-medium text-center"
                >
                  <LogIn className="w-4 h-4" />
                  Login to Portal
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
