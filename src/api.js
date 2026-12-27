import {
  applyActionCode,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ADMIN_EMAIL, auth, db } from './firebase.js';
import { addPeriodClient, getTodayYMD } from './utils/format.js';
import {
  DEFAULT_NOTIFICATION_CONFIG,
  dispatchNotification,
  notifyAdminNewUser,
} from './services/notifyAdmin.js';
import { demoApi } from './demoApi.js';

const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

const SHARED_ITEMS_PATH = ['families', 'main', 'items'];
const SHARED_CATS_PATH = ['families', 'main', 'categories'];

const DEFAULT_CATEGORIES = [
  { id: 'cat-casa', name: 'Casa / Condominio', color: '#0f766e', is_default: true },
  { id: 'cat-tasse', name: 'Tasse / Tributi', color: '#7c3aed', is_default: true },
  { id: 'cat-utenze', name: 'Utenze', color: '#0284c7', is_default: true },
  { id: 'cat-auto', name: 'Auto / Trasporti', color: '#ea580c', is_default: true },
  { id: 'cat-assicurazioni', name: 'Assicurazioni', color: '#4f46e5', is_default: true },
  { id: 'cat-salute', name: 'Salute', color: '#e11d48', is_default: true },
  { id: 'cat-scuola', name: 'Scuola / Famiglia', color: '#d97706', is_default: true },
  { id: 'cat-altro', name: 'Altro', color: '#475569', is_default: true },
];

function diffDays(ymdA, ymdB) {
  const [ya, ma, da] = ymdA.split('-').map(Number);
  const [yb, mb, dbDay] = ymdB.split('-').map(Number);
  return Math.round((Date.UTC(ya, ma - 1, da) - Date.UTC(yb, mb - 1, dbDay)) / 86400000);
}

function makeId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function getUserRef(uid) {
  return doc(db, 'users', uid);
}

function getSharedItemsCol() {
  return collection(db, ...SHARED_ITEMS_PATH);
}

function getPrivateItemsCol(uid) {
  return collection(db, 'users', uid, 'privateItems');
}

function getSharedCatsCol() {
  return collection(db, ...SHARED_CATS_PATH);
}

function isAdminEmail(email) {
  return String(email || '').trim().toLowerCase() === ADMIN_EMAIL;
}

function toTs(val) {
  if (!val) return Timestamp.now();
  if (val instanceof Timestamp) return val;
  if (typeof val?.toDate === 'function') return Timestamp.fromDate(val.toDate());
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? Timestamp.now() : Timestamp.fromDate(d);
}

function toIso(val) {
  if (!val) return null;
  if (typeof val?.toDate === 'function') return val.toDate().toISOString();
  return String(val);
}

function sanitizeItem(id, data, fallbackVisibility) {
  return {
    id,
    series_id: data.series_id ?? null,
    entry_type: data.entry_type === 'reminder' ? 'reminder' : 'expense',
    visibility: data.visibility === 'private' ? 'private' : (fallbackVisibility || 'shared'),
    event_time: data.event_time || '',
    title: data.title || '',
    category: data.category || 'Altro',
    amount: Number(data.amount || 0),
    due_date: data.due_date || getTodayYMD(),
    note: data.note || '',
    is_paid: Boolean(data.is_paid),
    paid_at: toIso(data.paid_at),
    reminder_days: Number(data.reminder_days ?? 7),
    is_recurring: Boolean(data.is_recurring),
    installment_current: data.installment_current ?? null,
    installment_total: data.installment_total ?? null,
    repeat_count: data.repeat_count ?? null,
    periodicity: data.periodicity ?? null,
    created_by: data.created_by ?? null,
    created_by_name: data.created_by_name ?? '',
    created_at: toIso(data.created_at),
    updated_at: toIso(data.updated_at),
  };
}

async function syncVerifiedToken(fbUser) {
  await fbUser.reload().catch(() => {});
  if (fbUser.emailVerified) {
    const tokenRes = await fbUser.getIdTokenResult().catch(() => null);
    if (!tokenRes?.claims?.email_verified) {
      await fbUser.getIdToken(true).catch(() => {});
    }
  }
}

function requireCurrentUser() {
  const u = auth.currentUser;
  if (!u) throw new Error('Accesso richiesto. Effettua il login.');
  return u;
}

function buildItemPayload({
  series_id = null,
  entry_type = 'expense',
  visibility = 'shared',
  event_time = null,
  title,
  category,
  amount,
  due_date,
  note = '',
  is_paid = false,
  paid_at = null,
  reminder_days = 7,
  is_recurring = false,
  installment_current = null,
  installment_total = null,
  repeat_count = null,
  periodicity = null,
  created_by,
  created_by_name = '',
  created_at,
  updated_at,
}) {
  const nowTs = Timestamp.now();
  return {
    series_id: series_id ?? null,
    entry_type: entry_type === 'reminder' ? 'reminder' : 'expense',
    visibility: visibility === 'private' ? 'private' : 'shared',
    event_time: event_time && /^\d{2}:\d{2}$/.test(event_time) ? event_time : null,
    title: String(title || '').trim().slice(0, 160),
    category: String(category || 'Altro').trim().slice(0, 80) || 'Altro',
    amount: Math.max(0, Math.min(10000000, Number(amount || 0))),
    due_date: String(due_date || getTodayYMD()),
    note: String(note || '').trim().slice(0, 2000),
    is_paid: Boolean(is_paid),
    paid_at: paid_at ? toTs(paid_at) : (is_paid ? nowTs : null),
    reminder_days: Math.max(0, Math.min(365, Math.floor(Number(reminder_days ?? 7)))),
    is_recurring: Boolean(is_recurring),
    installment_current: installment_current != null ? Math.max(1, Math.floor(Number(installment_current))) : null,
    installment_total: installment_total != null ? Math.max(1, Math.floor(Number(installment_total))) : null,
    repeat_count: repeat_count != null ? Math.max(1, Math.floor(Number(repeat_count))) : null,
    periodicity: periodicity ?? null,
    created_by,
    created_by_name: String(created_by_name || '').slice(0, 100),
    created_at: created_at ? toTs(created_at) : nowTs,
    updated_at: updated_at ? toTs(updated_at) : nowTs,
  };
}

function mapFirebaseAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Email o password non corretti.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Questa email è già registrata.';
  }
  if (code === 'auth/weak-password') {
    return 'La password deve avere almeno 6 caratteri.';
  }
  if (code === 'auth/invalid-email') {
    return 'Indirizzo email non valido.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Troppi tentativi. Riprova tra qualche minuto.';
  }
  return err?.message || 'Errore di autenticazione.';
}

async function ensureDefaultCategories() {
  const snap = await getDocs(getSharedCatsCol());
  if (!snap.empty) return;
  const batch = writeBatch(db);
  const nowTs = Timestamp.now();
  for (const cat of DEFAULT_CATEGORIES) {
    batch.set(doc(db, ...SHARED_CATS_PATH, cat.id), {
      name: cat.name,
      color: cat.color,
      is_default: true,
      created_at: nowTs,
    });
  }
  await batch.commit();
}

async function fetchAllAccessibleItems(uid, visibilityFilter = 'all') {
  const items = [];
  if (visibilityFilter === 'all' || visibilityFilter === 'shared') {
    const sharedSnap = await getDocs(getSharedItemsCol());
    sharedSnap.forEach((d) => items.push(sanitizeItem(d.id, d.data(), 'shared')));
  }
  if (visibilityFilter === 'all' || visibilityFilter === 'private') {
    const privSnap = await getDocs(getPrivateItemsCol(uid));
    privSnap.forEach((d) => items.push(sanitizeItem(d.id, d.data(), 'private')));
  }
  items.sort((a, b) => a.due_date.localeCompare(b.due_date) || String(a.id).localeCompare(String(b.id)));
  return items;
}

async function locateItem(uid, id) {
  const sharedRef = doc(db, ...SHARED_ITEMS_PATH, id);
  const sharedSnap = await getDoc(sharedRef);
  if (sharedSnap.exists()) {
    return { ref: sharedRef, data: sanitizeItem(sharedSnap.id, sharedSnap.data(), 'shared'), isPrivate: false };
  }
  const privRef = doc(db, 'users', uid, 'privateItems', id);
  const privSnap = await getDoc(privRef);
  if (privSnap.exists()) {
    return { ref: privRef, data: sanitizeItem(privSnap.id, privSnap.data(), 'private'), isPrivate: true };
  }
  return null;
}

async function getUserProfileDoc(fbUser) {
  const uRef = getUserRef(fbUser.uid);
  const snap = await getDoc(uRef);
  const admin = isAdminEmail(fbUser.email) && fbUser.emailVerified;

  if (snap.exists()) {
    const d = snap.data();
    // Auto-promote the verified admin's Firestore profile doc once email is verified
    if (admin && (d.role !== 'admin' || d.status !== 'approved')) {
      try {
        await updateDoc(uRef, { role: 'admin', status: 'approved' });
      } catch {
        // ignore if token hasn't refreshed yet
      }
    }
    return {
      id: fbUser.uid,
      name: d.name || fbUser.displayName || fbUser.email,
      email: d.email || fbUser.email,
      role: admin ? 'admin' : (d.role || 'member'),
      status: admin ? 'approved' : (d.status || 'pending'),
      emailVerified: fbUser.emailVerified,
      created_at: toIso(d.created_at),
    };
  }

  // Create profile document ONLY AFTER the user has verified their email!
  if (!fbUser.emailVerified) {
    return {
      id: fbUser.uid,
      name: (fbUser.displayName || fbUser.email?.split('@')[0] || 'Utente').slice(0, 100),
      email: fbUser.email,
      role: 'member',
      status: 'pending',
      emailVerified: false,
      created_at: null,
    };
  }

  const newProfile = {
    name: (fbUser.displayName || fbUser.email?.split('@')[0] || 'Utente').slice(0, 100),
    email: fbUser.email,
    role: admin ? 'admin' : 'member',
    status: admin ? 'approved' : 'pending',
    created_at: Timestamp.now(),
  };
  try {
    await setDoc(uRef, newProfile);
    // Notify admin ONCE when a new non-admin user verifies their email and creates their profile
    if (!admin) {
      const cfgSnap = await getDoc(doc(db, 'config', 'notifications')).catch(() => null);
      if (cfgSnap?.exists()) {
        await notifyAdminNewUser(cfgSnap.data(), {
          userName: newProfile.name,
          userEmail: newProfile.email,
          verifiedAt: new Date().toISOString(),
        });
      }
    }
  } catch {
    // Fallback if token hasn't refreshed yet
  }
  return {
    id: fbUser.uid,
    ...newProfile,
    created_at: toIso(newProfile.created_at),
    emailVerified: fbUser.emailVerified,
  };
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (s.includes(';') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replaceAll('"', '""')}"`;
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

const firebaseApi = {
  isFirebase: true,

  getSetupStatus: async () => ({ needsAdmin: false, userCount: 1 }),

  me: async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) throw new Error('Non autenticato');
    await syncVerifiedToken(fbUser);
    const user = await getUserProfileDoc(fbUser);
    let pendingCount = 0;
    if (user.role === 'admin' && user.status === 'approved' && fbUser.emailVerified) {
      try {
        const snap = await getDocs(query(collection(db, 'users'), where('status', '==', 'pending')));
        pendingCount = snap.size;
      } catch {
        pendingCount = 0;
      }
    }
    return { user, pendingCount };
  },

  login: async ({ email, password }) => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const user = await getUserProfileDoc(cred.user);
      return { user };
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  },

  register: async ({ name, email, password }) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
      const actionSettings = {
        url: `${window.location.origin}/`,
        handleCodeInApp: false,
      };
      await sendEmailVerification(cred.user, actionSettings).catch(() =>
        sendEmailVerification(cred.user).catch(() => {})
      );

      // Do NOT create /users/{uid} yet — wait until the user verifies their email
      // so unverified/spam signups never clutter the admin approval queue.
      return {
        user: {
          id: cred.user.uid,
          name: name.trim().slice(0, 100),
          email: cred.user.email,
          role: 'member',
          status: 'pending',
          created_at: null,
          emailVerified: cred.user.emailVerified,
        },
      };
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  },

  resendVerificationEmail: async () => {
    const fbUser = requireCurrentUser();
    const actionSettings = {
      url: `${window.location.origin}/`,
      handleCodeInApp: false,
    };
    try {
      await sendEmailVerification(fbUser, actionSettings);
    } catch {
      await sendEmailVerification(fbUser);
    }
    return { ok: true };
  },

  applyEmailVerificationCode: async (oobCode) => {
    await applyActionCode(auth, oobCode);
    if (auth.currentUser) {
      await auth.currentUser.reload().catch(() => {});
    }
    return { ok: true };
  },

  verifyResetCode: async (oobCode) => {
    return verifyPasswordResetCode(auth, oobCode);
  },

  confirmResetPassword: async (oobCode, newPassword) => {
    await confirmPasswordReset(auth, oobCode, newPassword);
    return { ok: true };
  },

  resetPassword: async (email) => {
    const clean = String(email || '').trim();
    if (!clean || !clean.includes('@')) {
      throw new Error('Inserisci prima la tua email nel campo sopra.');
    }
    try {
      const actionSettings = {
        url: `${window.location.origin}/`,
        handleCodeInApp: false,
      };
      try {
        await sendPasswordResetEmail(auth, clean, actionSettings);
      } catch {
        await sendPasswordResetEmail(auth, clean);
      }
      return { ok: true };
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  },

  logout: async () => {
    await signOut(auth);
    return { ok: true };
  },

  // =========================================================================
  // EXPENSES & REMINDERS
  // =========================================================================

  listExpenses: async (params = {}) => {
    const fbUser = requireCurrentUser();
    const visibility = params.visibility || 'all';
    const items = await fetchAllAccessibleItems(fbUser.uid, visibility);
    return { expenses: items };
  },

  createExpense: async (payload) => {
    const fbUser = requireCurrentUser();
    await syncVerifiedToken(fbUser);
    const isPrivate = payload.visibility === 'private';
    const targetPath = isPrivate ? ['users', fbUser.uid, 'privateItems'] : SHARED_ITEMS_PATH;
    const isRecurring = Boolean(payload.is_recurring);
    const seriesId = isRecurring ? makeId('ser') : null;
    const batch = writeBatch(db);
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
        const occId = makeId('item');
        const occDate = i === 0 ? payload.due_date : addPeriodClient(payload.due_date, periodicity, i);
        const currentInstallment = startNum + i;
        const effectiveTotal = Math.max(totalNum, currentInstallment);
        const occPaid = i === 0 ? Boolean(payload.is_paid) : false;

        const docData = buildItemPayload({
          ...payload,
          series_id: seriesId,
          due_date: occDate,
          is_paid: occPaid,
          is_recurring: true,
          installment_current: currentInstallment,
          installment_total: effectiveTotal,
          repeat_count: repeatCount,
          periodicity,
          visibility: isPrivate ? 'private' : 'shared',
          created_by: fbUser.uid,
          created_by_name: fbUser.displayName || fbUser.email || '',
        });
        batch.set(doc(db, ...targetPath, occId), docData);
        created.push({ id: occId, ...docData });
      }
    } else {
      const itemId = makeId('item');
      const docData = buildItemPayload({
        ...payload,
        series_id: null,
        is_recurring: false,
        visibility: isPrivate ? 'private' : 'shared',
        created_by: fbUser.uid,
        created_by_name: fbUser.displayName || fbUser.email || '',
      });
      batch.set(doc(db, ...targetPath, itemId), docData);
      created.push({ id: itemId, ...docData });
    }

    await batch.commit();
    return { expenses: created, count: created.length };
  },

  updateExpense: async (id, payload) => {
    const fbUser = requireCurrentUser();
    await syncVerifiedToken(fbUser);
    const found = await locateItem(fbUser.uid, id);
    if (!found) throw new Error('Voce non trovata.');

    const existing = found.data;
    const scope = payload.scope || 'single';
    const nextVis =
      payload.visibility === 'private' || payload.visibility === 'shared'
        ? payload.visibility
        : existing.visibility;
    const nowIso = new Date().toISOString();

    // Moving between shared <-> private collections
    if (nextVis !== existing.visibility) {
      const targetPath = nextVis === 'private' ? ['users', fbUser.uid, 'privateItems'] : SHARED_ITEMS_PATH;
      const newDocData = buildItemPayload({
        ...existing,
        ...payload,
        visibility: nextVis,
        created_by: existing.created_by || fbUser.uid,
        created_at: existing.created_at || nowIso,
        updated_at: nowIso,
      });
      const batch = writeBatch(db);
      batch.set(doc(db, ...targetPath, id), newDocData);
      batch.delete(found.ref);
      await batch.commit();
      return { expense: { id, ...newDocData } };
    }

    const colPath = existing.visibility === 'private' ? ['users', fbUser.uid, 'privateItems'] : SHARED_ITEMS_PATH;

    if (existing.series_id && (scope === 'future' || scope === 'all')) {
      const snap = await getDocs(
        query(collection(db, ...colPath), where('series_id', '==', existing.series_id))
      );
      const targets = snap.docs
        .map((d) => sanitizeItem(d.id, d.data(), existing.visibility))
        .filter((row) => (scope === 'all' ? true : row.due_date >= existing.due_date))
        .sort((a, b) => a.due_date.localeCompare(b.due_date));

      const dateChanged = payload.due_date && payload.due_date !== existing.due_date;
      const batch = writeBatch(db);

      targets.forEach((row, idx) => {
        let newDate = row.due_date;
        if (dateChanged) {
          if (scope === 'future') {
            newDate =
              idx === 0
                ? payload.due_date
                : addPeriodClient(payload.due_date, existing.periodicity || 'mensile', idx);
          } else {
            const delta = diffDays(payload.due_date, existing.due_date);
            const [y, m, d] = row.due_date.split('-').map(Number);
            const dt = new Date(Date.UTC(y, m - 1, d + delta));
            newDate = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
          }
        }
        const updated = buildItemPayload({
          ...row,
          entry_type: payload.entry_type ?? row.entry_type,
          event_time: payload.event_time !== undefined ? payload.event_time : row.event_time,
          title: payload.title ?? row.title,
          category: payload.category ?? row.category,
          amount: payload.amount ?? row.amount,
          due_date: newDate,
          note: payload.note ?? row.note,
          reminder_days: payload.reminder_days ?? row.reminder_days,
          is_paid: row.id === id && payload.is_paid !== undefined ? payload.is_paid : row.is_paid,
          installment_current:
            row.id === id && payload.installment_current !== undefined
              ? payload.installment_current
              : row.installment_current,
          installment_total:
            row.id === id && payload.installment_total !== undefined
              ? payload.installment_total
              : row.installment_total,
          periodicity:
            row.id === id && payload.periodicity !== undefined
              ? payload.periodicity
              : row.periodicity,
          visibility: row.visibility,
          created_by: row.created_by,
          created_at: row.created_at,
          updated_at: nowIso,
        });
        batch.set(doc(db, ...colPath, row.id), updated);
      });
      await batch.commit();
      return { expense: { ...existing, ...payload, id } };
    }

    const updated = buildItemPayload({
      ...existing,
      ...payload,
      visibility: existing.visibility,
      created_by: existing.created_by || fbUser.uid,
      created_at: existing.created_at || nowIso,
      updated_at: nowIso,
    });
    await setDoc(found.ref, updated);
    return { expense: { id, ...updated } };
  },

  togglePaid: async (id, is_paid) => {
    const fbUser = requireCurrentUser();
    const found = await locateItem(fbUser.uid, id);
    if (!found) throw new Error('Voce non trovata.');
    const nextPaid = is_paid !== undefined ? Boolean(is_paid) : !found.data.is_paid;
    const paidAt = nextPaid ? Timestamp.now() : null;
    await updateDoc(found.ref, {
      is_paid: nextPaid,
      paid_at: paidAt,
      updated_at: Timestamp.now(),
    });
    return { expense: { ...found.data, is_paid: nextPaid, paid_at: toIso(paidAt) } };
  },

  deleteExpense: async (id, scope = 'single') => {
    const fbUser = requireCurrentUser();
    const found = await locateItem(fbUser.uid, id);
    if (!found) throw new Error('Voce non trovata.');
    const existing = found.data;
    const colPath = existing.visibility === 'private' ? ['users', fbUser.uid, 'privateItems'] : SHARED_ITEMS_PATH;

    if (existing.series_id && (scope === 'future' || scope === 'all')) {
      const snap = await getDocs(
        query(collection(db, ...colPath), where('series_id', '==', existing.series_id))
      );
      const targets = snap.docs.filter((d) =>
        scope === 'all' ? true : (d.data().due_date || '') >= existing.due_date
      );
      const batch = writeBatch(db);
      targets.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      return { ok: true, deleted: targets.length };
    }

    await deleteDoc(found.ref);
    return { ok: true, deleted: 1 };
  },

  seedExamples: async () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const pad = (n) => String(n).padStart(2, '0');
    const offsetDate = (days) => {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
      return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    };

    await api.createExpense({
      title: 'Condominio Via Roma',
      category: 'Casa / Condominio',
      amount: 185,
      due_date: `${y}-${pad(Math.max(1, m - 1))}-15`,
      note: 'Quota ordinaria condominiale',
      is_paid: true,
      reminder_days: 7,
      is_recurring: true,
      installment_current: 1,
      installment_total: 4,
      repeat_count: 4,
      periodicity: 'mensile',
      visibility: 'shared',
    });

    await api.createExpense({
      title: 'TARI Rifiuti',
      category: 'Tasse / Tributi',
      amount: 245.5,
      due_date: offsetDate(3),
      note: 'Pagamento tramite PagoPA',
      reminder_days: 7,
      visibility: 'shared',
    });

    await api.createExpense({
      title: 'Bolletta Luce Enel',
      category: 'Utenze',
      amount: 118.4,
      due_date: offsetDate(-2),
      note: 'Addebito diretto o bollettino',
      reminder_days: 5,
      is_recurring: true,
      installment_current: 1,
      installment_total: 6,
      repeat_count: 2,
      periodicity: 'bimestrale',
      visibility: 'shared',
    });

    await api.createExpense({
      entry_type: 'reminder',
      title: 'Visita oculistica',
      category: 'Salute',
      amount: 0,
      due_date: offsetDate(4),
      event_time: '10:30',
      note: 'Portare esami precedenti',
      reminder_days: 7,
      visibility: 'private',
    });

    return { ok: true };
  },

  // =========================================================================
  // SUMMARY & REMINDERS
  // =========================================================================

  getSummary: async (year, visibility = 'all') => {
    const fbUser = requireCurrentUser();
    const yr = Number(year) || new Date().getFullYear();
    const allItems = await fetchAllAccessibleItems(fbUser.uid, visibility);
    const rows = allItems.filter(
      (i) => i.entry_type !== 'reminder' && i.due_date.startsWith(`${yr}-`)
    );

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
      const mIdx = Number(row.due_date.slice(5, 7)) - 1;
      const m = months[mIdx];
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
    const fbUser = requireCurrentUser();
    const today = getTodayYMD();
    const items = await fetchAllAccessibleItems(fbUser.uid, 'all');
    const overdue = [];
    const dueSoon = [];

    for (const row of items) {
      if (row.is_paid) continue;
      const daysLeft = diffDays(row.due_date, today);
      const threshold = Number(row.reminder_days ?? 7);
      const enriched = { ...row, days_left: daysLeft };
      if (daysLeft < 0) overdue.push(enriched);
      else if (daysLeft <= threshold) dueSoon.push(enriched);
    }

    return {
      today,
      overdue,
      dueSoon,
      totalAlerts: overdue.length + dueSoon.length,
    };
  },

  // =========================================================================
  // CATEGORIES
  // =========================================================================

  listCategories: async () => {
    await ensureDefaultCategories();
    const snap = await getDocs(getSharedCatsCol());
    const categories = snap.docs
      .map((d) => ({
        id: d.id,
        name: d.data().name,
        color: d.data().color || '#475569',
        is_default: Boolean(d.data().is_default),
      }))
      .sort((a, b) => (b.is_default ? 1 : 0) - (a.is_default ? 1 : 0) || a.name.localeCompare(b.name));
    return { categories };
  },

  createCategory: async ({ name, color }) => {
    const clean = String(name || '').trim();
    if (clean.length < 2) throw new Error('Inserisci un nome categoria valido.');
    const id = makeId('cat');
    const data = {
      name: clean.slice(0, 60),
      color: /^#[0-9a-fA-F]{6}$/.test(color) ? color.toLowerCase() : '#475569',
      is_default: false,
      created_at: Timestamp.now(),
    };
    await setDoc(doc(db, ...SHARED_CATS_PATH, id), data);
    return { category: { id, ...data } };
  },

  updateCategory: async (id, { name, color }) => {
    const ref = doc(db, ...SHARED_CATS_PATH, id);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Categoria non trovata.');
    const oldName = snap.data().name;
    const nextName = String(name || oldName).trim().slice(0, 60);
    const nextColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color.toLowerCase() : snap.data().color;

    await updateDoc(ref, { name: nextName, color: nextColor });

    if (nextName !== oldName) {
      const itemsSnap = await getDocs(query(getSharedItemsCol(), where('category', '==', oldName)));
      if (!itemsSnap.empty) {
        const batch = writeBatch(db);
        itemsSnap.forEach((d) => batch.update(d.ref, { category: nextName }));
        await batch.commit();
      }
    }
    return { category: { id, name: nextName, color: nextColor, is_default: Boolean(snap.data().is_default) } };
  },

  deleteCategory: async (id) => {
    const ref = doc(db, ...SHARED_CATS_PATH, id);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Categoria non trovata.');
    const oldName = snap.data().name;
    if (oldName === 'Altro') throw new Error('La categoria "Altro" non può essere eliminata.');

    const itemsSnap = await getDocs(query(getSharedItemsCol(), where('category', '==', oldName)));
    const batch = writeBatch(db);
    itemsSnap.forEach((d) => batch.update(d.ref, { category: 'Altro' }));
    batch.delete(ref);
    await batch.commit();
    return { ok: true };
  },

  // =========================================================================
  // ADMIN USERS & BACKUP
  // =========================================================================

  adminListUsers: async () => {
    const snap = await getDocs(collection(db, 'users'));
    const users = snap.docs
      .map((d) => ({
        id: d.id,
        name: d.data().name || d.data().email,
        email: d.data().email || '',
        role: d.data().role || 'member',
        status: d.data().status || 'pending',
        created_at: toIso(d.data().created_at),
      }))
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    return { users };
  },

  adminUpdateUser: async (id, payload) => {
    const ref = doc(db, 'users', id);
    const update = {};
    if (payload.status) update.status = payload.status;
    if (payload.role) update.role = payload.role;
    await updateDoc(ref, update);
    const snap = await getDoc(ref);
    return { user: { id: snap.id, ...snap.data() } };
  },

  adminDeleteUser: async (id) => {
    await deleteDoc(doc(db, 'users', id));
    return { ok: true };
  },

  adminDbInfo: async () => {
    const fbUser = requireCurrentUser();
    const items = await fetchAllAccessibleItems(fbUser.uid, 'all');
    const cats = await getDocs(getSharedCatsCol());
    const users = await getDocs(collection(db, 'users'));
    const jsonSize = JSON.stringify(items).length;
    return {
      filename: 'firestore-cloud-backup.json',
      sizeBytes: jsonSize,
      expensesCount: items.length,
      usersCount: users.size,
      categoriesCount: cats.size,
    };
  },

  // Client-side downloads (Spark-friendly!)
  downloadExportCsv: async (year = null, visibility = 'all') => {
    const fbUser = requireCurrentUser();
    const items = await fetchAllAccessibleItems(fbUser.uid, visibility);
    const filtered =
      year && /^\d{4}$/.test(String(year))
        ? items.filter((i) => i.due_date.startsWith(`${year}-`))
        : items;

    const header = [
      'Tipo',
      'Visibilità',
      'Data scadenza',
      'Ora',
      'Voce',
      'Categoria',
      'Importo (EUR)',
      'Stato',
      'Rata',
      'Periodicità',
      'Promemoria (giorni)',
      'Note',
    ];
    const lines = [header.join(';')];
    for (const r of filtered) {
      const isRem = r.entry_type === 'reminder';
      const [y, m, d] = r.due_date.split('-');
      const amountIt = isRem && !r.amount ? '' : Number(r.amount || 0).toFixed(2).replace('.', ',');
      const status = r.is_paid ? (isRem ? 'Completato' : 'Pagata') : (isRem ? 'Da fare' : 'Da pagare');
      const rata = r.is_recurring && r.installment_current ? `${r.installment_current}/${r.installment_total}` : '';
      lines.push(
        [
          isRem ? 'Promemoria' : 'Spesa',
          r.visibility === 'private' ? 'Personale' : 'Comune',
          `${d}/${m}/${y}`,
          r.event_time || '',
          r.title,
          r.category,
          amountIt,
          status,
          rata,
          r.periodicity || '',
          r.reminder_days ?? 7,
          r.note || '',
        ]
          .map(escapeCsvCell)
          .join(';')
      );
    }
    const filename =
      year && /^\d{4}$/.test(String(year))
        ? `MyHomePlan-${year}.csv`
        : `MyHomePlan-${getTodayYMD()}.csv`;
    triggerDownload(`\uFEFF${lines.join('\r\n')}`, filename, 'text/csv;charset=utf-8');
  },

  downloadJsonBackup: async () => {
    const fbUser = requireCurrentUser();
    const [items, catsSnap, usersSnap] = await Promise.all([
      fetchAllAccessibleItems(fbUser.uid, 'all'),
      getDocs(getSharedCatsCol()),
      getDocs(collection(db, 'users')),
    ]);
    const payload = {
      exportedAt: new Date().toISOString(),
      project: 'trackmyexpenses-ps',
      items,
      categories: catsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      users: usersSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    };
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `MyHomePlan-backup-${getTodayYMD()}.json`,
      'application/json'
    );
  },

  getExportCsvUrl: () => '#',
  getBackupUrl: () => '#',

  // =========================================================================
  // ADMIN NOTIFICATION SETTINGS (/config/notifications)
  // =========================================================================

  getNotificationConfig: async () => {
    const snap = await getDoc(doc(db, 'config', 'notifications'));
    if (!snap.exists()) return { ...DEFAULT_NOTIFICATION_CONFIG };
    const d = snap.data();
    return {
      provider: d.provider || 'none',
      adminEmail: d.adminEmail || ADMIN_EMAIL,
      emailjsServiceId: d.emailjsServiceId || '',
      emailjsTemplateId: d.emailjsTemplateId || '',
      emailjsPublicKey: d.emailjsPublicKey || '',
      formspreeEndpoint: d.formspreeEndpoint || '',
      webhookUrl: d.webhookUrl || '',
    };
  },

  saveNotificationConfig: async (cfg) => {
    const payload = {
      provider: ['none', 'emailjs', 'formspree', 'webhook'].includes(cfg.provider)
        ? cfg.provider
        : 'none',
      adminEmail: String(cfg.adminEmail || '').trim().slice(0, 254),
      emailjsServiceId: String(cfg.emailjsServiceId || '').trim().slice(0, 128),
      emailjsTemplateId: String(cfg.emailjsTemplateId || '').trim().slice(0, 128),
      emailjsPublicKey: String(cfg.emailjsPublicKey || '').trim().slice(0, 128),
      formspreeEndpoint: String(cfg.formspreeEndpoint || '').trim().slice(0, 500),
      webhookUrl: String(cfg.webhookUrl || '').trim().slice(0, 500),
      updated_at: Timestamp.now(),
    };
    await setDoc(doc(db, 'config', 'notifications'), payload);
    return payload;
  },

  testNotificationConfig: async (cfg) => {
    const fbUser = requireCurrentUser();
    return dispatchNotification(cfg, {
      userName: fbUser.displayName || 'Admin Test',
      userEmail: fbUser.email || cfg.adminEmail || ADMIN_EMAIL,
      verifiedAt: new Date().toISOString(),
      isTest: true,
    });
  },
};

export const api = IS_DEMO_MODE ? demoApi : firebaseApi;
