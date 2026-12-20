import { Lock, Users } from 'lucide-react';
import { useLang } from '../context/LangContext.jsx';

export function VisibilityFilter({ value, onChange }) {
  const { t } = useLang();

  return (
    <div
      className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/70 shrink-0"
      role="group"
      aria-label="Visibility filter"
    >
      <button
        type="button"
        onClick={() => onChange('all')}
        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
          value === 'all'
            ? 'bg-white text-slate-900 shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        {t('visAll')}
      </button>
      <button
        type="button"
        onClick={() => onChange('shared')}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
          value === 'shared'
            ? 'bg-white text-teal-800 shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        <Users className="w-3 h-3" />
        {t('visShared')}
      </button>
      <button
        type="button"
        onClick={() => onChange('private')}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
          value === 'private'
            ? 'bg-white text-violet-800 shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        <Lock className="w-3 h-3" />
        {t('visPrivate')}
      </button>
    </div>
  );
}
