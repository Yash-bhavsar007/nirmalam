import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, ShieldCheck, RefreshCw, X, AlertCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const WhatsAppOtpModal = ({
  isOpen,
  onClose,
  phone,
  title = 'WhatsApp Verification',
  subtitle = 'Enter the 6-digit verification code sent to your WhatsApp number',
  onVerify,
  onResend,
  loading = false,
  error = ''
}) => {
  const { t } = useLanguage();
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(60);
  const [localError, setLocalError] = useState('');
  const inputsRef = useRef([]);

  useEffect(() => {
    let interval;
    if (isOpen) {
      setTimer(60);
      setOtp(['', '', '', '', '', '']);
      setLocalError('');
      setTimeout(() => {
        inputsRef.current[0]?.focus();
      }, 100);

      interval = setInterval(() => {
        setTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isOpen]);

  useEffect(() => {
    if (error) {
      setLocalError(error);
    }
  }, [error]);

  if (!isOpen) return null;

  const handleChange = (index, value) => {
    // Handle full OTP paste (e.g., 6 digits pasted into one input)
    if (value.length > 1) {
      const pastedDigits = value.replace(/\D/g, '').slice(0, 6).split('');
      if (pastedDigits.length > 0) {
        const nextOtp = [...otp];
        pastedDigits.forEach((digit, i) => {
          if (index + i < 6) nextOtp[index + i] = digit;
        });
        setOtp(nextOtp);
        const nextFocusIndex = Math.min(index + pastedDigits.length, 5);
        inputsRef.current[nextFocusIndex]?.focus();
        setLocalError('');
        if (nextOtp.every((d) => d !== '')) {
          onVerify(nextOtp.join(''));
        }
        return;
      }
    }

    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    setLocalError('');

    // Auto-advance to next box
    if (value && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }

    // Auto-submit if all 6 digits entered
    if (value && index === 5) {
      const full = newOtp.join('');
      if (full.length === 6) {
        onVerify(full);
      }
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (!otp[index] && index > 0) {
        inputsRef.current[index - 1]?.focus();
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const fullOtp = otp.join('');
    if (fullOtp.length !== 6) {
      setLocalError(t('auth.enterAllDigits', 'Please enter all 6 digits of your verification code'));
      return;
    }
    onVerify(fullOtp);
  };

  const handleResend = () => {
    if (timer === 0) {
      setTimer(60);
      setOtp(['', '', '', '', '', '']);
      setLocalError('');
      if (onResend) onResend();
      setTimeout(() => inputsRef.current[0]?.focus(), 100);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div
        className="relative bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-sm sm:max-w-md overflow-hidden z-10 p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition-colors"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#168A45] border border-emerald-200/80 flex items-center justify-center mx-auto mb-3.5 shadow-2xs">
            <MessageSquare className="w-7 h-7" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight font-heading">
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-normal">
            {subtitle}
          </p>
          {phone && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50/80 border border-emerald-200/60 rounded-full text-xs font-semibold text-[#168A45] mt-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>+{phone.replace(/\D/g, '')}</span>
            </div>
          )}
        </div>

        {localError && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-xs text-red-700 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{localError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex justify-center gap-2 sm:gap-2.5">
            {otp.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => (inputsRef.current[idx] = el)}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                disabled={loading}
                className={`w-11 h-13 sm:w-12 sm:h-14 text-center text-xl sm:text-2xl font-bold rounded-xl border ${
                  digit
                    ? 'border-[#168A45] bg-emerald-50/30 text-slate-900 shadow-xs'
                    : 'border-slate-200 bg-slate-50/50 text-slate-900'
                } focus:border-[#168A45] focus:bg-white focus:ring-3 focus:ring-emerald-500/20 outline-none transition-all`}
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={otp.join('').length !== 6 || loading}
            className="w-full bg-[#168A45] hover:bg-[#127038] active:bg-[#0e5c2e] text-white text-sm sm:text-base font-semibold py-3 sm:py-3.5 rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <RefreshCw className="w-5 h-5 animate-spin" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
            <span>{loading ? t('common.verifying', 'Verifying...') : t('auth.verifyAndProceed', 'Verify & Proceed')}</span>
          </button>
        </form>

        <div className="text-center mt-5">
          {timer > 0 ? (
            <p className="text-xs text-slate-400">
              {t('auth.resendIn', 'Resend code in')} <span className="font-semibold text-slate-600">{timer}s</span>
            </p>
          ) : (
            <button
              type="button"
              onClick={handleResend}
              disabled={loading}
              className="text-xs font-semibold text-[#168A45] hover:text-[#127038] hover:underline cursor-pointer inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{t('auth.resendOtp', 'Resend OTP to WhatsApp')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default WhatsAppOtpModal;
