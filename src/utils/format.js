export const CATEGORIES = [
  { name: 'Casa / Condominio', color: '#0f766e', bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200', dot: 'bg-teal-600' },
  { name: 'Tasse / Tributi', color: '#7c3aed', bg: 'bg-violet-50', text: 'text-violet-700', border: 'border-violet-200', dot: 'bg-violet-600' },
  { name: 'Utenze', color: '#0284c7', bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200', dot: 'bg-sky-600' },
  { name: 'Auto / Trasporti', color: '#ea580c', bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', dot: 'bg-orange-600' },
  { name: 'Assicurazioni', color: '#4f46e5', bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', dot: 'bg-indigo-600' },
  { name: 'Salute', color: '#e11d48', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', dot: 'bg-rose-600' },
  { name: 'Scuola / Famiglia', color: '#d97706', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', dot: 'bg-amber-600' },
  { name: 'Altro', color: '#475569', bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200', dot: 'bg-slate-500' },
];

export const PERIODICITY_OPTIONS = [
  { value: 'settimanale', label: 'Settimanale', short: 'sett.' },
  { value: 'mensile', label: 'Mensile', short: 'mens.' },
  { value: 'bimestrale', label: 'Bimestrale', short: 'bim.' },
  { value: 'trimestrale', label: 'Trimestrale', short: 'trim.' },
  { value: 'semestrale', label: 'Semestrale', short: 'sem.' },
  { value: 'annuale', label: 'Annuale', short: 'ann.' },
];

export const MONTHS_IT = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
];

export const MONTHS_SHORT_IT = [
  'Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu',
  'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic',
];

export const WEEKDAYS_SHORT_IT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

export const COLOR_PRESETS = [
  '#0f766e', '#7c3aed', '#0284c7', '#ea580c',
  '#4f46e5', '#e11d48', '#d97706', '#16a34a',
  '#db2777', '#0891b2', '#65a30d', '#475569',
];

export function getCategoryStyle(categoryName, customCategories = null) {
  if (Array.isArray(customCategories) && customCategories.length > 0) {
    const found = customCategories.find((c) => c.name === categoryName);
    if (found && found.color) {
      return {
        name: found.name,
        color: found.color,
        badgeStyle: {
          backgroundColor: `${found.color}14`,
          borderColor: `${found.color}40`,
          color: found.color,
        },
        dotStyle: {
          backgroundColor: found.color,
        },
      };
    }
  }
  const preset = CATEGORIES.find((c) => c.name === categoryName) || CATEGORIES[CATEGORIES.length - 1];
  return {
    name: preset.name,
    color: preset.color,
    badgeStyle: {
      backgroundColor: `${preset.color}14`,
      borderColor: `${preset.color}40`,
      color: preset.color,
    },
    dotStyle: {
      backgroundColor: preset.color,
    },
  };
}

export function formatBytes(bytes) {
  const b = Number(bytes || 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

export function getPeriodicityLabel(value) {
  return PERIODICITY_OPTIONS.find((p) => p.value === value)?.label || value || '';
}

export function formatCurrency(value) {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
  }).format(Number(value || 0));
}

export function formatCurrencyCompact(value) {
  const num = Number(value || 0);
  if (num >= 1000 && Number.isInteger(num)) {
    return `${(num / 1000).toFixed(1).replace('.0', '')}k €`;
  }
  return `${Math.round(num)} €`;
}

export function getTodayYMD() {
  const now = new Date();
  return toYMD(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function toYMD(year, month1Based, day) {
  return `${year}-${String(month1Based).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatDateIT(ymd) {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

export function formatDateLongIT(ymd) {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function diffDaysFromToday(ymd) {
  const today = getTodayYMD();
  const [ya, ma, da] = ymd.split('-').map(Number);
  const [yb, mb, db] = today.split('-').map(Number);
  return Math.round((Date.UTC(ya, ma - 1, da) - Date.UTC(yb, mb - 1, db)) / 86400000);
}

export function addPeriodClient(dateStr, periodicity, multiplier) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const stepMap = {
    settimanale: { type: 'days', step: 7 },
    mensile: { type: 'months', step: 1 },
    bimestrale: { type: 'months', step: 2 },
    trimestrale: { type: 'months', step: 3 },
    semestrale: { type: 'months', step: 6 },
    annuale: { type: 'months', step: 12 },
  };
  const cfg = stepMap[periodicity] || stepMap.mensile;
  if (cfg.type === 'days') {
    const dt = new Date(Date.UTC(y, m - 1, d + cfg.step * multiplier));
    return toYMD(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  const totalMonths = (m - 1) + cfg.step * multiplier;
  const targetYear = y + Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const maxDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  return toYMD(targetYear, targetMonth, Math.min(d, maxDay));
}

export function getExpenseStatus(expense) {
  const isReminder = expense.entry_type === 'reminder';
  if (expense.is_paid) {
    return {
      key: 'paid',
      label: isReminder ? 'Completato' : 'Pagata',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  const daysLeft = diffDaysFromToday(expense.due_date);
  if (daysLeft < 0) {
    return { key: 'overdue', label: `Scaduta da ${Math.abs(daysLeft)}g`, badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' };
  }
  if (daysLeft === 0) {
    return { key: 'due_today', label: 'Oggi', badgeClass: 'bg-amber-50 text-amber-800 border-amber-300' };
  }
  if (daysLeft <= Number(expense.reminder_days ?? 7)) {
    return { key: 'due_soon', label: `Tra ${daysLeft}g`, badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' };
  }
  return {
    key: 'upcoming',
    label: isReminder ? 'Da fare' : 'Da pagare',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  };
}
