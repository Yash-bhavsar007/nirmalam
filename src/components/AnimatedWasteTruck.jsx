import React from 'react';

const AnimatedWasteTruck = () => {
  return (
    <div className="w-full max-w-lg mx-auto select-none">
      <style>{`
        /* 1. Road Dash Lines Scrolling Backward to give Forward Moving Truck illusion */
        @keyframes roadScroll {
          0% {
            stroke-dashoffset: 0;
          }
          100% {
            stroke-dashoffset: -130;
          }
        }

        /* 2. Wheel Rotation */
        @keyframes wheelRotate {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }

        /* 3. Truck Suspension Bounce & Micro-vibration */
        @keyframes truckSuspension {
          0%, 100% {
            transform: translateY(0px) rotate(0deg);
          }
          25% {
            transform: translateY(-2.5px) rotate(-0.25deg);
          }
          50% {
            transform: translateY(1.2px) rotate(0.15deg);
          }
          75% {
            transform: translateY(-1.5px) rotate(0deg);
          }
        }

        /* 4. Background City & Trees Parallax Drift */
        @keyframes bgParallax {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-40px);
          }
        }

        /* 5. Exhaust Smoke Drift */
        @keyframes exhaustPuff {
          0% {
            transform: translate(0, 0) scale(0.5);
            opacity: 0.8;
          }
          50% {
            transform: translate(-35px, -15px) scale(1.1);
            opacity: 0.4;
          }
          100% {
            transform: translate(-70px, -30px) scale(1.7);
            opacity: 0;
          }
        }

        /* 6. Amber Warning Beacon Flash */
        @keyframes beaconFlash {
          0%, 100% {
            fill: #F59E0B;
            filter: drop-shadow(0 0 2px #F59E0B);
          }
          50% {
            fill: #FEF08A;
            filter: drop-shadow(0 0 8px #FBBF24);
          }
        }

        /* 7. Headlight Projection Glow */
        @keyframes headlightBeamPulse {
          0%, 100% {
            opacity: 0.5;
          }
          50% {
            opacity: 0.8;
          }
        }

        .anim-road-stripes {
          animation: roadScroll 0.65s linear infinite;
        }
        .anim-wheel-spin {
          animation: wheelRotate 0.75s linear infinite;
          transform-origin: center;
          transform-box: fill-box;
        }
        .anim-truck-body {
          animation: truckSuspension 1.1s ease-in-out infinite;
          transform-origin: bottom center;
        }
        .anim-smoke-1 {
          animation: exhaustPuff 1.3s ease-out infinite;
          transform-box: fill-box;
        }
        .anim-smoke-2 {
          animation: exhaustPuff 1.3s ease-out infinite 0.45s;
          transform-box: fill-box;
        }
        .anim-smoke-3 {
          animation: exhaustPuff 1.3s ease-out infinite 0.9s;
          transform-box: fill-box;
        }
        .anim-beacon-light {
          animation: beaconFlash 0.8s ease-in-out infinite;
        }
        .anim-headlight-beam {
          animation: headlightBeamPulse 2s ease-in-out infinite;
        }
      `}</style>

      <div className="relative overflow-hidden rounded-[16px] bg-gradient-to-b from-[#EAF7EE] to-[#E2E8F0]/40 p-2 border border-slate-100 shadow-soft">
        <svg
          viewBox="0 0 600 480"
          className="w-full h-auto drop-shadow-xs"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="headlightGlow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.75" />
              <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
            </linearGradient>

            <linearGradient id="roadAsphalt" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
          </defs>

          {/* Sky background glow (Exact from original design) */}
          <circle cx="350" cy="240" r="210" fill="#EAF7EE" />

          {/* City Skyline & Trees (Exact from original design with subtle parallax) */}
          <g opacity="0.8">
            <path d="M50 320 H100 V180 H150 V240 H190 V150 H240 V320" fill="#D3EBD9" opacity="0.6" />
            <path d="M380 320 H430 V190 H480 V230 H530 V320" fill="#D3EBD9" opacity="0.6" />
            <circle cx="490" cy="180" r="45" fill="#58C282" opacity="0.3" />
            <circle cx="515" cy="210" r="35" fill="#42B06D" opacity="0.4" />
          </g>

          {/* Ground Grass Line */}
          <rect x="0" y="405" width="600" height="15" fill="#A7F3D0" />
          <line x1="0" y1="418" x2="600" y2="418" stroke="#10B981" strokeWidth="3" />

          {/* Road / Asphalt Ground (Exact location y=420) */}
          <rect x="0" y="420" width="600" height="60" fill="url(#roadAsphalt)" />
          <path d="M0 420 Q300 417 600 420" stroke="#CBD5E1" strokeWidth="2.5" fill="none" />
          <line x1="0" y1="478" x2="600" y2="478" stroke="#64748B" strokeWidth="2" />

          {/* Animated Center Road Markings (Fast yellow dashes moving left) */}
          <line
            x1="0"
            y1="452"
            x2="600"
            y2="452"
            stroke="#FDE047"
            strokeWidth="4"
            strokeDasharray="45 25"
            className="anim-road-stripes"
          />

          {/* Moving Road Surface Texture */}
          <line
            x1="0"
            y1="470"
            x2="600"
            y2="470"
            stroke="#475569"
            strokeWidth="1.5"
            strokeDasharray="20 40"
            className="anim-road-stripes"
            opacity="0.6"
          />

          {/* Forward Headlight Projection onto Road */}
          <polygon
            points="507,345 600,320 600,450 507,365"
            fill="url(#headlightGlow)"
            className="anim-headlight-beam"
          />

          {/* Exhaust Smoke Puffs */}
          <g id="exhaust-smoke-puffs">
            <circle cx="105" cy="385" r="7" fill="#94A3B8" className="anim-smoke-1" />
            <circle cx="105" cy="385" r="9" fill="#CBD5E1" className="anim-smoke-2" />
            <circle cx="105" cy="385" r="12" fill="#E2E8F0" className="anim-smoke-3" />
          </g>

          {/* ======================================================== */}
          {/* ANIMATED TRUCK BODY (EXACT ORIGINAL DESIGN WITH VIBRATION) */}
          {/* ======================================================== */}
          <g id="garbage-truck-body" className="anim-truck-body">
            
            {/* Truck Chassis Shadow */}
            <ellipse cx="310" cy="422" rx="200" ry="10" fill="#0F172A" opacity="0.35" />

            {/* Back Body (Container) - Exact Paths from truck-illustration.svg */}
            <path d="M120 200 H360 L380 230 V390 H120 V200 Z" fill="#2E9E5B" />
            <path d="M140 220 H340 V370 H140 V220 Z" fill="#25864C" />
            
            {/* Container rib lines */}
            <line x1="180" y1="220" x2="180" y2="370" stroke="#1F7341" strokeWidth="4" strokeLinecap="round" />
            <line x1="230" y1="220" x2="230" y2="370" stroke="#1F7341" strokeWidth="4" strokeLinecap="round" />
            <line x1="280" y1="220" x2="280" y2="370" stroke="#1F7341" strokeWidth="4" strokeLinecap="round" />

            {/* Recycling Emblem Badge on Container */}
            <g transform="translate(255, 295) scale(1.15)">
              <circle cx="0" cy="0" r="16" fill="#FFFFFF" opacity="0.95" />
              <path
                d="M-4 -9 L0 -14 L4 -9 H1.5 C1.5 -4 5 -2 7 0 L5 2 C3 0 0 -2 0 -6 H-2.5 Z"
                fill="#168A45"
              />
              <path
                d="M7 0 L12 2 L9 6 L7 4 C5 7 2 8 0 10 L-2 8 C0 6 3 5 6 2 L4 3 Z"
                fill="#168A45"
              />
              <path
                d="M-7 3 L-5 8 L-10 9 L-8 7 C-10 4 -9 1 -9 -1 L-7 0 C-7 2 -8 4 -5 6 L-4 4 Z"
                fill="#168A45"
              />
            </g>

            {/* Truck Cabin - Exact Paths from truck-illustration.svg */}
            <path d="M380 230 H470 C485 230 495 240 498 255 L510 320 V390 H380 V230 Z" fill="#38B369" />
            
            {/* Amber Warning Beacon on Cabin Top */}
            <rect x="425" y="218" width="16" height="12" rx="3" fill="#F59E0B" className="anim-beacon-light" />
            <rect x="428" y="214" width="10" height="4" rx="1.5" fill="#FEF08A" className="anim-beacon-light" />

            {/* Windshield */}
            <path d="M395 245 H460 L470 300 H395 V245 Z" fill="#E2F2EB" stroke="#1B773E" strokeWidth="2" />
            
            {/* Driver Seat silhouette in window */}
            <circle cx="420" cy="275" r="10" fill="#1E293B" opacity="0.8" />
            <path d="M410 298 C410 286 430 286 430 298 Z" fill="#168A45" />

            {/* Side mirror */}
            <rect x="475" y="270" width="8" height="22" rx="3" fill="#1E293B" />
            <line x1="468" y1="278" x2="475" y2="278" stroke="#1E293B" strokeWidth="2" />

            {/* Headlight & Grille */}
            <rect x="495" y="340" width="12" height="15" rx="3" fill="#FEF08A" stroke="#EAB308" strokeWidth="1" />
            <rect x="420" y="345" width="70" height="25" rx="3" fill="#1E293B" />
            <line x1="430" y1="353" x2="480" y2="353" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
            <line x1="430" y1="361" x2="480" y2="361" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />

            {/* Mudguards */}
            <path d="M150 390 C150 365 210 365 210 390 Z" fill="#0F172A" />
            <path d="M220 390 C220 365 280 365 280 390 Z" fill="#0F172A" />
            <path d="M420 390 C420 365 480 365 480 390 Z" fill="#0F172A" />
          </g>

          {/* ======================================================== */}
          {/* SPINNING WHEELS (EXACT CENTERS: 450, 180, 250 at y=415)   */}
          {/* ======================================================== */}
          
          {/* Front Wheel (Center cx=450, cy=415) */}
          <g transform="translate(450, 415)">
            <g className="anim-wheel-spin">
              {/* Outer Rubber Tire */}
              <circle cx="0" cy="0" r="28" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
              {/* Tire Tread Pattern */}
              <circle cx="0" cy="0" r="25" stroke="#334155" strokeWidth="2" strokeDasharray="6 4" fill="none" />
              {/* Metal Rim */}
              <circle cx="0" cy="0" r="14" fill="#64748B" />
              <circle cx="0" cy="0" r="11" fill="#94A3B8" />
              {/* Rotating Spokes */}
              <line x1="-12" y1="0" x2="12" y2="0" stroke="#1E293B" strokeWidth="2.5" />
              <line x1="0" y1="-12" x2="0" y2="12" stroke="#1E293B" strokeWidth="2.5" />
              {/* Center Hubcap */}
              <circle cx="0" cy="0" r="5" fill="#CBD5E1" />
              <circle cx="0" cy="0" r="2" fill="#168A45" />
            </g>
          </g>

          {/* Rear Wheel 1 (Center cx=180, cy=415) */}
          <g transform="translate(180, 415)">
            <g className="anim-wheel-spin">
              {/* Outer Rubber Tire */}
              <circle cx="0" cy="0" r="28" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
              {/* Tire Tread Pattern */}
              <circle cx="0" cy="0" r="25" stroke="#334155" strokeWidth="2" strokeDasharray="6 4" fill="none" />
              {/* Metal Rim */}
              <circle cx="0" cy="0" r="14" fill="#64748B" />
              <circle cx="0" cy="0" r="11" fill="#94A3B8" />
              {/* Rotating Spokes */}
              <line x1="-12" y1="0" x2="12" y2="0" stroke="#1E293B" strokeWidth="2.5" />
              <line x1="0" y1="-12" x2="0" y2="12" stroke="#1E293B" strokeWidth="2.5" />
              {/* Center Hubcap */}
              <circle cx="0" cy="0" r="5" fill="#CBD5E1" />
              <circle cx="0" cy="0" r="2" fill="#168A45" />
            </g>
          </g>

          {/* Rear Wheel 2 (Center cx=250, cy=415) */}
          <g transform="translate(250, 415)">
            <g className="anim-wheel-spin">
              {/* Outer Rubber Tire */}
              <circle cx="0" cy="0" r="28" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
              {/* Tire Tread Pattern */}
              <circle cx="0" cy="0" r="25" stroke="#334155" strokeWidth="2" strokeDasharray="6 4" fill="none" />
              {/* Metal Rim */}
              <circle cx="0" cy="0" r="14" fill="#64748B" />
              <circle cx="0" cy="0" r="11" fill="#94A3B8" />
              {/* Rotating Spokes */}
              <line x1="-12" y1="0" x2="12" y2="0" stroke="#1E293B" strokeWidth="2.5" />
              <line x1="0" y1="-12" x2="0" y2="12" stroke="#1E293B" strokeWidth="2.5" />
              {/* Center Hubcap */}
              <circle cx="0" cy="0" r="5" fill="#CBD5E1" />
              <circle cx="0" cy="0" r="2" fill="#168A45" />
            </g>
          </g>

        </svg>
      </div>
    </div>
  );
};

export default AnimatedWasteTruck;
