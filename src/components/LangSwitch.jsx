import { useLang } from '../context/LangContext.jsx';

export function LangSwitch({ compact = false }) {
  const { lang, setLang } = useLang();

  return (
    <div
      className={`inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 ${
        compact ? 'text-[10px]' : 'text-[11px]'
      } font-bold shrink-0`}
      role="group"
      aria-label="Language"
    >
      <button
        type="button"
        onClick={() => setLang('it')}
        title="Italiano"
        className={`${
          compact ? 'px-2 py-1' : 'px-2.5 py-1'
        } rounded-lg transition cursor-pointer ${
          lang === 'it'
            ? 'bg-teal-700 text-white shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        IT
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        title="English"
        className={`${
          compact ? 'px-2 py-1' : 'px-2.5 py-1'
        } rounded-lg transition cursor-pointer ${
          lang === 'en'
            ? 'bg-teal-700 text-white shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        ENG
      </button>
    </div>
  );
}
