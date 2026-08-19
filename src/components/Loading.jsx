import React from 'react';

const Loading = ({ text = 'Loading data...', fullScreen = false }) => {
  if (fullScreen) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-bgLight p-6">
        <div className="w-12 h-12 border-4 border-emerald-100 border-t-primary rounded-full animate-spin"></div>
        <p className="mt-4 text-sm font-medium text-slate-600 animate-pulse">{text}</p>
      </div>
    );
  }

  return (
    <div className="py-12 flex flex-col items-center justify-center">
      <div className="w-8 h-8 border-3 border-emerald-100 border-t-primary rounded-full animate-spin"></div>
      <p className="mt-3 text-xs font-medium text-slate-500">{text}</p>
    </div>
  );
};

export default Loading;
