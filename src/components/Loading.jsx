import React from 'react';

const Loading = ({ text = 'Loading data...', fullScreen = false }) => {
  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0B1E23] flex flex-col items-center justify-center p-6 select-none animate-fadeIn">
        <div className="w-full max-w-[360px] rounded-2xl overflow-hidden bg-white/5 border border-white/10 shadow-2xl flex items-center justify-center">
          <video
            src="/preloader.mp4"
            autoPlay
            loop
            muted
            playsInline
            onLoadedMetadata={(e) => { e.target.playbackRate = 2.25; }}
            onPlay={(e) => { e.target.playbackRate = 2.25; }}
            className="w-full h-auto object-cover aspect-video"
          />
        </div>
        <div className="mt-4 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_10px_#10B981] animate-pulse"></div>
          <p className="text-xs font-bold text-slate-200 tracking-wider font-heading">{text}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="py-12 flex flex-col items-center justify-center">
      <div className="w-9 h-9 border-3 border-emerald-100 border-t-[#168A45] rounded-full animate-spin"></div>
      <p className="mt-3.5 text-xs font-bold text-slate-500">{text}</p>
    </div>
  );
};

export default Loading;
