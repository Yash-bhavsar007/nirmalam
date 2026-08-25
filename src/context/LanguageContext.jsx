import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import en from '../i18n/locales/en.json';
import gu from '../i18n/locales/gu.json';
import hi from '../i18n/locales/hi.json';

const translations = {
  en,
  gu,
  hi
};

export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇬🇧' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', flag: '🇮🇳' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳' }
];

const LANGUAGE_KEY = 'smart_waste_language';

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_KEY);
      if (saved && ['en', 'gu', 'hi'].includes(saved)) {
        return saved;
      }
    } catch {
      // Storage unavailable fallback
    }
    return 'en';
  });

  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_KEY, language);
      document.documentElement.lang = language;
    } catch {
      // ignore storage errors
    }
  }, [language]);

  const changeLanguage = (code) => {
    if (['en', 'gu', 'hi'].includes(code)) {
      setLanguageState(code);
    }
  };

  /**
   * Helper function to resolve dot-notated key e.g. 'nav.home' with optional parameter interpolation
   */
  const t = useCallback((path, fallback = '', params = null) => {
    if (!path) return typeof fallback === 'string' ? fallback : '';
    
    // If fallback is an object (params), shift arguments
    let effectiveFallback = fallback;
    let effectiveParams = params;
    if (typeof fallback === 'object' && fallback !== null && params === null) {
      effectiveParams = fallback;
      effectiveFallback = '';
    }

    const currentDict = translations[language] || translations.en;
    const fallbackDict = translations.en;

    const resolve = (dict, keyPath) => {
      if (!dict || typeof dict !== 'object') return undefined;
      const keys = keyPath.split('.');
      let val = dict;
      for (const k of keys) {
        if (val && typeof val === 'object' && k in val) {
          val = val[k];
        } else {
          return undefined;
        }
      }
      return val;
    };

    let result = resolve(currentDict, path);
    if (result === undefined) {
      result = resolve(fallbackDict, path);
    }
    if (result === undefined) {
      result = effectiveFallback || path;
    }

    // Interpolate params if provided: {name} -> params.name
    if (effectiveParams && typeof effectiveParams === 'object' && typeof result === 'string') {
      Object.keys(effectiveParams).forEach((k) => {
        result = result.replace(new RegExp(`\\{${k}\\}`, 'g'), effectiveParams[k]);
      });
    }

    return typeof result === 'string' ? result : (effectiveFallback || path);
  }, [language]);

  const currentLanguageMeta = SUPPORTED_LANGUAGES.find(l => l.code === language) || SUPPORTED_LANGUAGES[0];

  return (
    <LanguageContext.Provider
      value={{
        language,
        changeLanguage,
        t,
        supportedLanguages: SUPPORTED_LANGUAGES,
        currentLanguageMeta
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

export default LanguageContext;
