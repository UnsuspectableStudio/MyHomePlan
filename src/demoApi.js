import { addPeriodClient, getTodayYMD } from './utils/format.js';

const STORAGE_KEY = 'myhomeplan_demo_v1';

const DEMO_USER = {
  id: 'demo-user',
  name: 'Famiglia Demo',
  email: 'demo@myhomeplan.local',
  role: 'admin',
  status: 'approved',
  emailVerified: true,
  created_at: '2026-01-01T09:00:00.000Z',
};

const DEFAULT_CATEGORIES = [
  { id: 'cat-casa', name: 'Casa / Condominio', color: '#0f766e', is_default: true },
  { id: 'cat-tasse', name: 'Tasse / Tributi', color: '#7c3aed', is_default: true },
  { id: 'cat-utenze', name: 'Utenze', color: '#0284c7', is_default: true },
  { id: 'cat-auto', name: 'Auto / Trasporti', color: '#ea580c', is_default: true },
  { id: 'cat-salute', name: 'Salute', color: '#dc2626', is_default: true },
  { id: 'cat-assicurazioni', name: 'Assicurazioni', color: '#2563eb', is_default: true },
  { id: 'cat-scuola', name: 'Scuola / Figli', color: '#d97706', is_default: true },
  { id: 'cat-altro', name: 'Altro', color: '#475569', is_default: true },
];

function makeId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function diffDays(targetYMD, baseYMD) {
  const [ty, tm, td] = targetYMD.split('-').map(Number);
  const [by, bm, bd] = baseYMD.split('-').map(Number);
  const tUtc = Date.UTC(ty, tm - 1, td);
  const bUtc = Date.UTC(by, bm - 1, bd);
  return Math.round((tUtc - bUtc) / 86400000);
}

function escapeCsvCell(value) {
  const s = String(value ?? '');
  if (s.includes(';') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function triggerDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function createInitialSeed() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (yr, mo, day) => {
    const last = new Date(yr, mo, 0).getDate();
    return `${yr}-${pad(mo)}-${pad(Math.min(day, last))}`;
  };
  const offsetDate = (days) => {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  };
  const nowIso = now.toISOString();

  const items = [];
  const pushItem = (raw) => {
    items.push({
      id: makeId('item'),
      entry_type: raw.entry_type || 'expense',
      title: raw.title,
      category: raw.category || 'Altro',
      amount: Number(raw.amount || 0),
      due_date: raw.due_date,
      event_time: raw.event_time || '',
      note: raw.note || '',
      is_paid: Boolean(raw.is_paid),
      paid_at: raw.is_paid ? nowIso : null,
      reminder_days: raw.reminder_days ?? 7,
      is_recurring: Boolean(raw.is_recurring),
      series_id: raw.series_id || null,
      installment_current: raw.installment_current ?? null,
      installment_total: raw.installment_total ?? null,
      repeat_count: raw.repeat_count ?? null,
      periodicity: raw.periodicity || null,
      visibility: raw.visibility || 'shared',
      created_by: DEMO_USER.id,
      created_by_name: DEMO_USER.name,
      created_at: nowIso,
      updated_at: nowIso,
    });
  };

  // Monthly recurring rent/condo & internet for current quarter
  const serCondo = makeId('ser');
  const serFibra = makeId('ser');
  const serMutuo = makeId('ser');
  for (let i = 0; i < 4; i++) {
    const baseDate = addPeriodClient(ymd(y, Math.max(1, m - 1), 15), 'mensile', i);
    pushItem({
      title: 'Condominio Via Roma',
      category: 'Casa / Condominio',
      amount: 185,
      due_date: baseDate,
      note: 'Quota ordinaria condominiale',
      is_paid: i === 0,
      is_recurring: true,
      series_id: serCondo,
      installment_current: i + 1,
      installment_total: 4,
      repeat_count: 4,
      periodicity: 'mensile',
      visibility: 'shared',
    });

    const fibraDate = addPeriodClient(ymd(y, Math.max(1, m - 1), 5), 'mensile', i);
    pushItem({
      title: 'Internet Fibra Casa',
      category: 'Utenze',
      amount: 29.9,
      due_date: fibraDate,
      note: 'Addebito SEPA mensile',
      is_paid: i === 0 || (i === 1 && fibraDate < getTodayYMD()),
      is_recurring: true,
      series_id: serFibra,
      installment_current: i + 1,
      installment_total: 12,
      repeat_count: 4,
      periodicity: 'mensile',
      visibility: 'shared',
    });

    const mutuoDate = addPeriodClient(ymd(y, Math.max(1, m - 1), 27), 'mensile', i);
    pushItem({
      title: 'Rata Mutuo Casa',
      category: 'Casa / Condominio',
      amount: 740,
      due_date: mutuoDate,
      note: 'Rata tasso fisso',
      is_paid: i === 0,
      is_recurring: true,
      series_id: serMutuo,
      installment_current: i + 1,
      installment_total: 12,
      repeat_count: 4,
      periodicity: 'mensile',
      visibility: 'shared',
    });
  }

  // Utilities & taxes
  pushItem({
    title: 'TARI Rifiuti',
    category: 'Tasse / Tributi',
    amount: 245.5,
    due_date: offsetDate(3),
    note: 'Pagamento tramite PagoPA',
    reminder_days: 7,
    visibility: 'shared',
  });

  const serLuce = makeId('ser');
  pushItem({
    title: 'Bolletta Luce Enel',
    category: 'Utenze',
    amount: 118.4,
    due_date: offsetDate(-2),
    note: 'Bollettino bimestrale',
    is_paid: false,
    reminder_days: 5,
    is_recurring: true,
    series_id: serLuce,
    installment_current: 5,
    installment_total: 6,
    repeat_count: 2,
    periodicity: 'bimestrale',
    visibility: 'shared',
  });
  pushItem({
    title: 'Bolletta Luce Enel',
    category: 'Utenze',
    amount: 118.4,
    due_date: addPeriodClient(offsetDate(-2), 'bimestrale', 1),
    note: 'Bollettino bimestrale',
    is_paid: false,
    reminder_days: 5,
    is_recurring: true,
    series_id: serLuce,
    installment_current: 6,
    installment_total: 6,
    repeat_count: 2,
    periodicity: 'bimestrale',
    visibility: 'shared',
  });

  pushItem({
    title: 'Bolletta Gas Domestico',
    category: 'Utenze',
    amount: 89.5,
    due_date: ymd(y, m, 10),
    note: 'Autolettura inviata',
    is_paid: true,
    visibility: 'shared',
  });

  pushItem({
    title: 'Assicurazione Auto',
    category: 'Assicurazioni',
    amount: 420,
    due_date: ymd(y, Math.max(1, m - 2), 18),
    note: 'Rinnovo polizza semestrale',
    is_paid: true,
    visibility: 'shared',
  });

  pushItem({
    title: 'Mensa Scuola',
    category: 'Scuola / Figli',
    amount: 64,
    due_date: offsetDate(6),
    note: 'Ricarica buoni pasto mensili',
    is_paid: false,
    visibility: 'shared',
  });

  // Personal reminders (do not affect € totals)
  pushItem({
    entry_type: 'reminder',
    title: 'Visita oculistica',
    category: 'Salute',
    amount: 0,
    due_date: offsetDate(2),
    event_time: '10:30',
    note: 'Portare esami precedenti',
    reminder_days: 7,
    visibility: 'private',
  });

  pushItem({
    entry_type: 'reminder',
    title: 'Tagliando Auto',
    category: 'Auto / Trasporti',
    amount: 0,
    due_date: offsetDate(9),
    event_time: '09:00',
    note: 'Officina autorizzata',
    reminder_days: 7,
    visibility: 'private',
  });

  pushItem({
    entry_type: 'reminder',
    title: 'Prenotazione dentista',
    category: 'Salute',
    amount: 0,
    due_date: ymd(y, m, 22),
    event_time: '16:15',
    note: 'Controllo annuale',
    reminder_days: 5,
    visibility: 'private',
  });

  return {
    items,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    users: [{ ...DEMO_USER }],
    notificationConfig: {
      provider: 'none',
      adminEmail: DEMO_USER.email,
      emailjsServiceId: '',
      emailjsTemplateId: '',
      emailjsPublicKey: '',
      formspreeEndpoint: '',
      webhookUrl: '',
    },
  };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.items) && Array.isArray(parsed.categories)) {
        return parsed;
      }
    }
  } catch {
    // ignore storage read errors
  }
  const seeded = createInitialSeed();
  saveStore(seeded);
  return seeded;
}

function saveStore(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage write errors
  }
}

function filterItems(items, visibility = 'all') {
  const sorted = [...items].sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''));
  if (visibility === 'shared') return sorted.filter((i) => i.visibility !== 'private');
  if (visibility === 'private') return sorted.filter((i) => i.visibility === 'private');
  return sorted;
}

export const demoApi = {
  isFirebase: false,
  isDemo: true,

  getSetupStatus: async () => ({ needsAdmin: false, userCount: 1 }),

  me: async () => ({ user: { ...DEMO_USER }, pendingCount: 0 }),

  login: async () => ({ user: { ...DEMO_USER } }),
  register: async () => ({ user: { ...DEMO_USER } }),
  resendVerificationEmail: async () => ({ ok: true }),
  applyEmailVerificationCode: async () => ({ ok: true }),
  verifyResetCode: async () => DEMO_USER.email,
  confirmResetPassword: async () => ({ ok: true }),
  resetPassword: async () => ({ ok: true }),
  logout: async () => ({ ok: true }),

  listExpenses: async (params = {}) => {
    const store = loadStore();
    return { expenses: filterItems(store.items, params.visibility || 'all') };
  },

  createExpense: async (payload) => {
    const store = loadStore();
    const nowIso = new Date().toISOString();
    const isPrivate = payload.visibility === 'private';
    const isRecurring = Boolean(payload.is_recurring);
    const seriesId = isRecurring ? makeId('ser') : null;
    const created = [];

    if (isRecurring) {
      const periodicity = payload.periodicity || 'mensile';
      const startNum = Math.max(1, Math.floor(Number(payload.installment_current || 1)));
      const totalNum = Math.max(startNum, Math.floor(Number(payload.installment_total || startNum)));
      const repeatCount = Math.max(
        1,
        Math.min(120, Math.floor(Number(payload.repeat_count || totalNum - startNum + 1)))
      );
      for (let i = 0; i < repeatCount; i++) {
        const occ = {
          id: makeId('item'),
          entry_type: payload.entry_type || 'expense',
          title: String(payload.title || '').trim(),
          category: payload.category || 'Altro',
          amount: Number(payload.amount || 0),
          due_date: i === 0 ? payload.due_date : addPeriodClient(payload.due_date, periodicity, i),
          event_time: payload.event_time || '',
          note: payload.note || '',
          is_paid: i === 0 ? Boolean(payload.is_paid) : false,
          paid_at: i === 0 && payload.is_paid ? nowIso : null,
          reminder_days: Number(payload.reminder_days ?? 7),
          is_recurring: true,
          series_id: seriesId,
          installment_current: startNum + i,
          installment_total: Math.max(totalNum, startNum + i),
          repeat_count: repeatCount,
          periodicity,
          visibility: isPrivate ? 'private' : 'shared',
          created_by: DEMO_USER.id,
          created_by_name: DEMO_USER.name,
          created_at: nowIso,
          updated_at: nowIso,
        };
        store.items.push(occ);
        created.push(occ);
      }
    } else {
      const item = {
        id: makeId('item'),
        entry_type: payload.entry_type || 'expense',
        title: String(payload.title || '').trim(),
        category: payload.category || 'Altro',
        amount: Number(payload.amount || 0),
        due_date: payload.due_date,
        event_time: payload.event_time || '',
        note: payload.note || '',
        is_paid: Boolean(payload.is_paid),
        paid_at: payload.is_paid ? nowIso : null,
        reminder_days: Number(payload.reminder_days ?? 7),
        is_recurring: false,
        series_id: null,
        installment_current: null,
        installment_total: null,
        repeat_count: null,
        periodicity: null,
        visibility: isPrivate ? 'private' : 'shared',
        created_by: DEMO_USER.id,
        created_by_name: DEMO_USER.name,
        created_at: nowIso,
        updated_at: nowIso,
      };
      store.items.push(item);
      created.push(item);
    }

    saveStore(store);
    return { expenses: created, count: created.length };
  },

  updateExpense: async (id, payload) => {
    const store = loadStore();
    const idx = store.items.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error('Voce non trovata.');
    const existing = store.items[idx];
    const scope = payload.scope || 'single';
    const nowIso = new Date().toISOString();

    if (existing.series_id && (scope === 'future' || scope === 'all')) {
      const dateChanged = payload.due_date && payload.due_date !== existing.due_date;
      const targets = store.items
        .filter((row) => row.series_id === existing.series_id && (scope === 'all' || row.due_date >= existing.due_date))
        .sort((a, b) => a.due_date.localeCompare(b.due_date));

      targets.forEach((row, i) => {
        let newDate = row.due_date;
        if (dateChanged) {
          if (scope === 'future') {
            newDate = i === 0 ? payload.due_date : addPeriodClient(payload.due_date, existing.periodicity || 'mensile', i);
          } else {
            const delta = diffDays(payload.due_date, existing.due_date);
            const [yr, mo, da] = row.due_date.split('-').map(Number);
            const dt = new Date(Date.UTC(yr, mo - 1, da + delta));
            newDate = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
          }
        }
        Object.assign(row, {
          entry_type: payload.entry_type ?? row.entry_type,
          event_time: payload.event_time !== undefined ? payload.event_time : row.event_time,
          title: payload.title ?? row.title,
          category: payload.category ?? row.category,
          amount: payload.amount ?? row.amount,
          due_date: newDate,
          note: payload.note ?? row.note,
          reminder_days: payload.reminder_days ?? row.reminder_days,
          is_paid: row.id === id && payload.is_paid !== undefined ? payload.is_paid : row.is_paid,
          visibility: payload.visibility ?? row.visibility,
          updated_at: nowIso,
        });
      });
      saveStore(store);
      return { expense: store.items[idx] };
    }

    store.items[idx] = {
      ...existing,
      ...payload,
      id,
      updated_at: nowIso,
    };
    saveStore(store);
    return { expense: store.items[idx] };
  },

  togglePaid: async (id, is_paid) => {
    const store = loadStore();
    const item = store.items.find((i) => i.id === id);
    if (!item) throw new Error('Voce non trovata.');
    const nextPaid = is_paid !== undefined ? Boolean(is_paid) : !item.is_paid;
    item.is_paid = nextPaid;
    item.paid_at = nextPaid ? new Date().toISOString() : null;
    item.updated_at = new Date().toISOString();
    saveStore(store);
    return { expense: item };
  },

  deleteExpense: async (id, scope = 'single') => {
    const store = loadStore();
    const existing = store.items.find((i) => i.id === id);
    if (!existing) throw new Error('Voce non trovata.');
    const before = store.items.length;
    if (existing.series_id && (scope === 'future' || scope === 'all')) {
      store.items = store.items.filter(
        (row) => row.series_id !== existing.series_id || (scope === 'future' && row.due_date < existing.due_date)
      );
    } else {
      store.items = store.items.filter((row) => row.id !== id);
    }
    saveStore(store);
    return { ok: true, deleted: before - store.items.length };
  },

  seedExamples: async () => {
    const fresh = createInitialSeed();
    saveStore(fresh);
    return { ok: true };
  },

  getSummary: async (year, visibility = 'all') => {
    const store = loadStore();
    const yr = Number(year) || new Date().getFullYear();
    const allItems = filterItems(store.items, visibility);
    const rows = allItems.filter((i) => i.entry_type !== 'reminder' && i.due_date.startsWith(`${yr}-`));
    const today = getTodayYMD();

    const months = Array.from({ length: 12 }, (_, idx) => ({
      month: idx + 1,
      total: 0,
      paid: 0,
      unpaid: 0,
      overdue: 0,
      count: 0,
      paidCount: 0,
    }));

    const categoriesMap = new Map();
    let yearTotal = 0;
    let yearPaid = 0;
    let yearUnpaid = 0;
    let yearOverdue = 0;
    let yearCount = 0;
    let yearPaidCount = 0;

    for (const row of rows) {
      const amt = Number(row.amount || 0);
      const m = months[Number(row.due_date.slice(5, 7)) - 1];
      const isOverdue = !row.is_paid && row.due_date < today;
      if (m) {
        m.total += amt;
        m.count += 1;
        if (row.is_paid) {
          m.paid += amt;
          m.paidCount += 1;
        } else {
          m.unpaid += amt;
          if (isOverdue) m.overdue += amt;
        }
      }
      yearTotal += amt;
      yearCount += 1;
      if (row.is_paid) {
        yearPaid += amt;
        yearPaidCount += 1;
      } else {
        yearUnpaid += amt;
        if (isOverdue) yearOverdue += amt;
      }
      const cat = row.category || 'Altro';
      if (!categoriesMap.has(cat)) {
        categoriesMap.set(cat, { category: cat, total: 0, paid: 0, unpaid: 0, count: 0 });
      }
      const c = categoriesMap.get(cat);
      c.total += amt;
      c.count += 1;
      if (row.is_paid) c.paid += amt;
      else c.unpaid += amt;
    }

    const yearsSet = new Set([
      new Date().getFullYear(),
      yr,
      ...allItems.map((i) => Number(i.due_date.slice(0, 4))),
    ]);

    return {
      year: yr,
      years: Array.from(yearsSet).sort((a, b) => a - b),
      totals: {
        total: Number(yearTotal.toFixed(2)),
        paid: Number(yearPaid.toFixed(2)),
        unpaid: Number(yearUnpaid.toFixed(2)),
        overdue: Number(yearOverdue.toFixed(2)),
        count: yearCount,
        paidCount: yearPaidCount,
      },
      months: months.map((m) => ({
        ...m,
        total: Number(m.total.toFixed(2)),
        paid: Number(m.paid.toFixed(2)),
        unpaid: Number(m.unpaid.toFixed(2)),
        overdue: Number(m.overdue.toFixed(2)),
      })),
      categories: Array.from(categoriesMap.values())
        .map((c) => ({
          ...c,
          total: Number(c.total.toFixed(2)),
          paid: Number(c.paid.toFixed(2)),
          unpaid: Number(c.unpaid.toFixed(2)),
        }))
        .sort((a, b) => b.total - a.total),
    };
  },

  getReminders: async () => {
    const store = loadStore();
    const today = getTodayYMD();
    const overdue = [];
    const dueSoon = [];
    for (const row of filterItems(store.items, 'all')) {
      if (row.is_paid) continue;
      const daysLeft = diffDays(row.due_date, today);
      const threshold = Number(row.reminder_days ?? 7);
      const enriched = { ...row, days_left: daysLeft };
      if (daysLeft < 0) overdue.push(enriched);
      else if (daysLeft <= threshold) dueSoon.push(enriched);
    }
    return { today, overdue, dueSoon, totalAlerts: overdue.length + dueSoon.length };
  },

  listCategories: async () => {
    const store = loadStore();
    return {
      categories: [...store.categories].sort(
        (a, b) => (b.is_default ? 1 : 0) - (a.is_default ? 1 : 0) || a.name.localeCompare(b.name)
      ),
    };
  },

  createCategory: async ({ name, color }) => {
    const store = loadStore();
    const clean = String(name || '').trim();
    if (clean.length < 2) throw new Error('Inserisci un nome categoria valido.');
    const cat = {
      id: makeId('cat'),
      name: clean.slice(0, 60),
      color: /^#[0-9a-fA-F]{6}$/.test(color) ? color.toLowerCase() : '#475569',
      is_default: false,
    };
    store.categories.push(cat);
    saveStore(store);
    return { category: cat };
  },

  updateCategory: async (id, { name, color }) => {
    const store = loadStore();
    const cat = store.categories.find((c) => c.id === id);
    if (!cat) throw new Error('Categoria non trovata.');
    const oldName = cat.name;
    cat.name = String(name || oldName).trim().slice(0, 60);
    if (/^#[0-9a-fA-F]{6}$/.test(color)) cat.color = color.toLowerCase();
    if (cat.name !== oldName) {
      store.items.forEach((i) => {
        if (i.category === oldName) i.category = cat.name;
      });
    }
    saveStore(store);
    return { category: cat };
  },

  deleteCategory: async (id) => {
    const store = loadStore();
    const cat = store.categories.find((c) => c.id === id);
    if (!cat) throw new Error('Categoria non trovata.');
    if (cat.name === 'Altro') throw new Error('La categoria "Altro" non può essere eliminata.');
    store.items.forEach((i) => {
      if (i.category === cat.name) i.category = 'Altro';
    });
    store.categories = store.categories.filter((c) => c.id !== id);
    saveStore(store);
    return { ok: true };
  },

  adminListUsers: async () => ({ users: [...loadStore().users] }),
  adminUpdateUser: async (id, payload) => ({ user: { ...DEMO_USER, ...payload, id } }),
  adminDeleteUser: async () => ({ ok: true }),

  adminDbInfo: async () => {
    const store = loadStore();
    return {
      filename: 'myhomeplan-demo-localstorage.json',
      sizeBytes: JSON.stringify(store).length,
      expensesCount: store.items.length,
      usersCount: store.users.length,
      categoriesCount: store.categories.length,
    };
  },

  downloadExportCsv: async (year = null, visibility = 'all') => {
    const store = loadStore();
    const items = filterItems(store.items, visibility);
    const filtered = year && /^\d{4}$/.test(String(year))
      ? items.filter((i) => i.due_date.startsWith(`${year}-`))
      : items;
    const header = ['Tipo', 'Visibilità', 'Data scadenza', 'Ora', 'Voce', 'Categoria', 'Importo (EUR)', 'Stato', 'Rata', 'Periodicità', 'Promemoria (giorni)', 'Note'];
    const lines = [header.join(';')];
    for (const r of filtered) {
      const isRem = r.entry_type === 'reminder';
      const [y, m, d] = r.due_date.split('-');
      const amountIt = isRem && !r.amount ? '' : Number(r.amount || 0).toFixed(2).replace('.', ',');
      const status = r.is_paid ? (isRem ? 'Completato' : 'Pagata') : (isRem ? 'Da fare' : 'Da pagare');
      const rata = r.is_recurring && r.installment_current ? `${r.installment_current}/${r.installment_total}` : '';
      lines.push([isRem ? 'Promemoria' : 'Spesa', r.visibility === 'private' ? 'Personale' : 'Comune', `${d}/${m}/${y}`, r.event_time || '', r.title, r.category, amountIt, status, rata, r.periodicity || '', r.reminder_days ?? 7, r.note || ''].map(escapeCsvCell).join(';'));
    }
    triggerDownload(`\uFEFF${lines.join('\r\n')}`, `MyHomePlan-demo-${year || getTodayYMD()}.csv`, 'text/csv;charset=utf-8');
  },

  downloadJsonBackup: async () => {
    const store = loadStore();
    triggerDownload(
      JSON.stringify({ exportedAt: new Date().toISOString(), demo: true, ...store }, null, 2),
      `MyHomePlan-demo-backup-${getTodayYMD()}.json`,
      'application/json'
    );
  },

  getExportCsvUrl: () => '#',
  getBackupUrl: () => '#',

  getNotificationConfig: async () => ({ ...loadStore().notificationConfig }),
  saveNotificationConfig: async (cfg) => {
    const store = loadStore();
    store.notificationConfig = { ...store.notificationConfig, ...cfg };
    saveStore(store);
    return store.notificationConfig;
  },
  testNotificationConfig: async () => ({ ok: true, demo: true }),
};
