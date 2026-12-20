import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  MONTHS,
  MONTHS_SHORT,
  PERIODICITY_LABELS,
  TRANSLATIONS,
  WEEKDAYS_SHORT,
} from '../i18n/translations.js';

const LangContext = createContext(null);

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem('tme_lang');
      return saved === 'en' ? 'en' : 'it';
    } catch {
      return 'it';
    }
  });

  const setLang = useCallback((nextLang) => {
    const normalized = nextLang === 'en' ? 'en' : 'it';
    setLangState(normalized);
    try {
      localStorage.setItem('tme_lang', normalized);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = TRANSLATIONS[lang].appTitle;
  }, [lang]);

  const t = useCallback(
    (key, vars = null) => {
      let str = TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.it[key] ?? key;
      if (vars) {
        Object.entries(vars).forEach(([k, v]) => {
          str = str.replaceAll(`{${k}}`, String(v));
        });
      }
      return str;
    },
    [lang]
  );

  const months = MONTHS[lang];
  const monthsShort = MONTHS_SHORT[lang];
  const weekdaysShort = WEEKDAYS_SHORT[lang];
  const periodicityLabel = useCallback(
    (value) => PERIODICITY_LABELS[lang]?.[value] || value || '',
    [lang]
  );

  const formatDateLong = useCallback(
    (ymd) => {
      if (!ymd) return '';
      const [y, m, d] = ymd.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      return dt.toLocaleDateString(lang === 'en' ? 'en-GB' : 'it-IT', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    },
    [lang]
  );

  return (
    <LangContext.Provider
      value={{
        lang,
        setLang,
        t,
        months,
        monthsShort,
        weekdaysShort,
        periodicityLabel,
        formatDateLong,
      }}
    >
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used within LangProvider');
  return ctx;
}
