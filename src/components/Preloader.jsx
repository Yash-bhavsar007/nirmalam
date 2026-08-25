import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';

const Preloader = ({ onFinish, maxDuration = 12000 }) => {
  const [fading, setFading] = useState(false);
  const [mounted, setMounted] = useState(true);
  const videoRef = useRef(null);

  const dismiss = () => {
    if (fading) return;
    setFading(true);
    setTimeout(() => {
      setMounted(false);
      if (onFinish) onFinish();
    }, 400);
  };

  useEffect(() => {
    // Attempt playback immediately
    if (videoRef.current) {
      videoRef.current.play().catch(() => {
        // Autoplay blocked by browser policy
      });
    }

    // Safety timeout in case video loading fails completely
    const timer = setTimeout(() => {
      dismiss();
    }, maxDuration);

    return () => clearTimeout(timer);
  }, [maxDuration]);

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-[9999] bg-[#07171B] flex flex-col items-center justify-center p-4 select-none transition-opacity duration-400 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="Loading Nirmalam"
    >
      {/* Centered Video Card */}
      <div className="relative w-full max-w-[360px] sm:max-w-[440px] rounded-3xl overflow-hidden bg-white/5 border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.5)] flex flex-col items-center p-3.5 sm:p-4">
        <div className="w-full rounded-2xl overflow-hidden bg-black/50 aspect-video flex items-center justify-center relative shadow-inner">
          <video
            ref={videoRef}
            src="/preloader.mp4"
            autoPlay
            muted
            playsInline
            preload="auto"
            onEnded={dismiss}
            onError={dismiss}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Branding & Progress Indicator */}
        <div className="w-full mt-3 flex items-center justify-between px-1.5">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_#34D399] animate-pulse" />
            <span className="text-xs font-bold text-white tracking-wide font-heading">
              Nirmalam <span className="text-emerald-400 font-normal">| Smart Waste AI</span>
            </span>
          </div>

          <button
            onClick={dismiss}
            type="button"
            className="text-[11px] font-semibold text-slate-400 hover:text-emerald-400 transition-colors flex items-center gap-1 cursor-pointer px-2 py-1 rounded-lg hover:bg-white/5"
          >
            <span>Skip</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Preloader;
