import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'success', duration = 3500) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Toast Notification Container */}
      <div className="fixed top-5 right-5 z-[9999] flex flex-col gap-2 pointer-events-none max-w-sm w-full">
        {toasts.map((toast) => {
          let bgClass = 'bg-white border-slate-200 text-slate-800';
          let icon = <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />;

          if (toast.type === 'success') {
            bgClass = 'bg-[#168A45] text-white border-[#116d36]';
            icon = <CheckCircle2 className="w-5 h-5 text-white shrink-0" />;
          } else if (toast.type === 'error') {
            bgClass = 'bg-rose-600 text-white border-rose-700';
            icon = <AlertCircle className="w-5 h-5 text-white shrink-0" />;
          } else if (toast.type === 'warning') {
            bgClass = 'bg-amber-500 text-white border-amber-600';
            icon = <AlertTriangle className="w-5 h-5 text-white shrink-0" />;
          } else if (toast.type === 'info') {
            bgClass = 'bg-sky-600 text-white border-sky-700';
            icon = <Info className="w-5 h-5 text-white shrink-0" />;
          }

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-center justify-between p-4 rounded-custom shadow-lg border transition-all transform duration-300 translate-y-0 opacity-100 ${bgClass}`}
            >
              <div className="flex items-center gap-3">
                {icon}
                <span className="text-sm font-medium">{toast.message}</span>
              </div>
              <button
                onClick={() => removeToast(toast.id)}
                className="p-1 rounded-full hover:bg-black/10 transition-colors ml-2"
                aria-label="Close notification"
              >
                <X className="w-4 h-4 opacity-80 hover:opacity-100" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
