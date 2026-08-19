import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Recycle } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="bg-[#09252A] text-slate-300 pt-14 pb-8 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-slate-800">
          
          {/* Col 1: Brand & Bio */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center p-1.5 shrink-0">
                <img src="/logo.svg" alt="Nirmalam Logo" className="w-full h-full object-contain" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-xl text-white block">Nirmalam</span>
                  <span className="text-xs text-emerald-400 font-semibold bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-500/30">निर्मलम</span>
                </div>
                <span className="text-xs text-slate-400 font-medium block">Clean City Initiative</span>
              </div>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Connecting citizens, municipal administrators, and field sanitation workers for faster waste reporting and cleaner communities.
            </p>
          </div>

          {/* Col 2: Quick Links */}
          <div>
            <h4 className="text-white font-semibold text-sm tracking-wider uppercase mb-4">Quick Links</h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/" className="hover:text-white transition-colors">Home Page</Link></li>
              <li><a href="/#about" className="hover:text-white transition-colors">About Mission</a></li>
              <li><a href="/#services" className="hover:text-white transition-colors">Services & Portals</a></li>
              <li><a href="/#how-it-works" className="hover:text-white transition-colors">How It Works</a></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Sign In</Link></li>
            </ul>
          </div>

          {/* Col 3: Portal Access */}
          <div>
            <h4 className="text-white font-semibold text-sm tracking-wider uppercase mb-4">Portals</h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/login" className="hover:text-white transition-colors">Citizen Waste Reporting</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Sanitation Worker Tasks</Link></li>
              <li><Link to="/register" className="hover:text-white transition-colors">Create Account</Link></li>
            </ul>
          </div>

          {/* Col 4: Contact & Helpline */}
          <div>
            <h4 className="text-white font-semibold text-sm tracking-wider uppercase mb-4">Helpline & Support</h4>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Contact No: 9265761038</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>support@nirmalam.gov.in</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Municipal Corporation Centre</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} Nirmalam (निर्मलम). All rights reserved.</p>
          <p className="flex items-center gap-1">
            Built for a cleaner, greener tomorrow <Recycle className="w-4 h-4 text-emerald-400 inline ml-1" />
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
