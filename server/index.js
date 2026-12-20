import express from 'express';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, statSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, getDbPath } from './db.js';
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  getTokenFromRequest,
  getUserFromRequest,
  hashPassword,
  requireAdmin,
  requireApproved,
  requireAuth,
  setSessionCookie,
  verifyPassword,
} from './auth.js';
import { addPeriod, diffDays, PERIODICITIES } from './recurrence.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(express.json({ limit: '1mb' }));

function isValidDateStr(str) {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

function getTodayYMD() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function sanitizeExpenseRow(row) {
  if (!row) return null;
  return {
    ...row,
    entry_type: row.entry_type === 'reminder' ? 'reminder' : 'expense',
    visibility: row.visibility === 'private' ? 'private' : 'shared',
    event_time: row.event_time || '',
    amount: Number(row.amount || 0),
    is_paid: Boolean(row.is_paid),
    is_recurring: Boolean(row.is_recurring),
    reminder_days: Number(row.reminder_days ?? 7),
  };
}

function buildVisibilityCondition(userId, filter, alias = '') {
  const colVis = alias ? `${alias}.visibility` : 'visibility';
  const colOwner = alias ? `${alias}.created_by` : 'created_by';
  if (filter === 'shared') {
    return { sql: `COALESCE(${colVis}, 'shared') = 'shared'`, params: [] };
  }
  if (filter === 'private') {
    return { sql: `(${colVis} = 'private' AND ${colOwner} = ?)`, params: [userId] };
  }
  return {
    sql: `(COALESCE(${colVis}, 'shared') = 'shared' OR ${colOwner} = ?)`,
    params: [userId],
  };
}

function canAccessExpense(row, userId) {
  if (!row) return false;
  return (row.visibility || 'shared') === 'shared' || row.created_by === userId;
}

// =============================================================================
// AUTH ROUTES
// =============================================================================

app.get('/api/auth/setup-status', (_req, res) => {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM users').get();
  res.json({ needsAdmin: countRow.cnt === 0, userCount: countRow.cnt });
});

app.post('/api/auth/register', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password || '');

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Inserisci un nome valido (almeno 2 caratteri).' });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Inserisci un indirizzo email valido.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'La password deve avere almeno 6 caratteri.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'Questa email è già registrata.' });
  }

  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM users').get();
  const isFirstUser = countRow.cnt === 0;
  const role = isFirstUser ? 'admin' : 'member';
  const status = isFirstUser ? 'approved' : 'pending';
  const passwordHash = hashPassword(password);

  const result = db
    .prepare(
      'INSERT INTO users (name, email, password_hash, role, status) VALUES (?, ?, ?, ?, ?)'
    )
    .run(name, email, passwordHash, role, status);

  const userId = Number(result.lastInsertRowid);
  const { rawToken } = createSession(userId);
  setSessionCookie(res, rawToken);

  const user = db
    .prepare('SELECT id, name, email, role, status, created_at FROM users WHERE id = ?')
    .get(userId);

  res.status(201).json({
    user,
    token: rawToken,
    message: isFirstUser
      ? 'Account amministratore creato con successo!'
      : 'Registrazione completata. In attesa di autorizzazione dall\'amministratore.',
  });
});

app.post('/api/auth/login', (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Inserisci email e password.' });
  }

  const userRow = db
    .prepare(
      'SELECT id, name, email, password_hash, role, status, created_at FROM users WHERE email = ?'
    )
    .get(email);

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    return res.status(401).json({ error: 'Email o password non corretti.' });
  }

  const { rawToken } = createSession(userRow.id);
  setSessionCookie(res, rawToken);

  const user = {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    role: userRow.role,
    status: userRow.status,
    created_at: userRow.created_at,
  };

  res.json({ user, token: rawToken });
});

app.post('/api/auth/logout', (req, res) => {
  const rawToken = getTokenFromRequest(req);
  deleteSession(rawToken);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) {
    return res.status(401).json({ error: 'Non autenticato' });
  }
  const pendingCount =
    user.role === 'admin' && user.status === 'approved'
      ? db.prepare("SELECT COUNT(*) as cnt FROM users WHERE status = 'pending'").get().cnt
      : 0;
  res.json({ user, pendingCount });
});

// =============================================================================
// CATEGORIES ROUTES
// =============================================================================

app.get('/api/categories', requireApproved, (_req, res) => {
  const categories = db
    .prepare('SELECT id, name, color, is_default, created_at FROM categories ORDER BY is_default DESC, name ASC')
    .all()
    .map((c) => ({ ...c, is_default: Boolean(c.is_default) }));
  res.json({ categories });
});

app.post('/api/categories', requireApproved, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const color = /^#[0-9a-fA-F]{6}$/.test(String(req.body?.color || ''))
    ? String(req.body.color).toLowerCase()
    : '#475569';

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Inserisci un nome categoria valido (almeno 2 caratteri).' });
  }
  const existing = db.prepare('SELECT id FROM categories WHERE lower(name) = lower(?)').get(name);
  if (existing) {
    return res.status(409).json({ error: 'Esiste già una categoria con questo nome.' });
  }

  const r = db
    .prepare('INSERT INTO categories (name, color, is_default) VALUES (?, ?, 0)')
    .run(name, color);
  const category = db
    .prepare('SELECT id, name, color, is_default, created_at FROM categories WHERE id = ?')
    .get(Number(r.lastInsertRowid));
  res.status(201).json({ category: { ...category, is_default: Boolean(category.is_default) } });
});

app.put('/api/categories/:id', requireApproved, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Categoria non trovata.' });
  }

  const name = req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
  const color =
    req.body?.color !== undefined && /^#[0-9a-fA-F]{6}$/.test(String(req.body.color))
      ? String(req.body.color).toLowerCase()
      : existing.color;

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Nome categoria non valido.' });
  }
  const dup = db
    .prepare('SELECT id FROM categories WHERE lower(name) = lower(?) AND id != ?')
    .get(name, id);
  if (dup) {
    return res.status(409).json({ error: 'Esiste già un\'altra categoria con questo nome.' });
  }

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE categories SET name = ?, color = ? WHERE id = ?').run(name, color, id);
    if (name !== existing.name) {
      db.prepare('UPDATE expenses SET category = ? WHERE category = ?').run(name, existing.name);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const updated = db
    .prepare('SELECT id, name, color, is_default, created_at FROM categories WHERE id = ?')
    .get(id);
  res.json({ category: { ...updated, is_default: Boolean(updated.is_default) } });
});

app.delete('/api/categories/:id', requireApproved, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Categoria non trovata.' });
  }
  if (existing.name === 'Altro') {
    return res.status(400).json({ error: 'La categoria "Altro" non può essere eliminata.' });
  }

  db.exec('BEGIN');
  try {
    db.prepare("UPDATE expenses SET category = 'Altro' WHERE category = ?").run(existing.name);
    db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.json({ ok: true });
});

// =============================================================================
// EXPORT CSV
// =============================================================================

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (s.includes(';') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

app.get('/api/expenses/export-csv', requireApproved, (req, res) => {
  const year = String(req.query.year || '').trim();
  const hasYear = /^\d{4}$/.test(year);
  const vis = buildVisibilityCondition(req.user.id, req.query.visibility);
  const conditions = [vis.sql];
  const params = [...vis.params];
  if (hasYear) {
    conditions.push('due_date LIKE ?');
    params.push(`${year}-%`);
  }
  const rows = db
    .prepare(`SELECT * FROM expenses WHERE ${conditions.join(' AND ')} ORDER BY due_date ASC, id ASC`)
    .all(...params);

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
  for (const r of rows) {
    const isRem = r.entry_type === 'reminder';
    const [y, m, d] = r.due_date.split('-');
    const dateIt = `${d}/${m}/${y}`;
    const amountIt = isRem && !r.amount ? '' : Number(r.amount || 0).toFixed(2).replace('.', ',');
    const status = r.is_paid ? (isRem ? 'Completato' : 'Pagata') : (isRem ? 'Da fare' : 'Da pagare');
    const rata = r.is_recurring && r.installment_current ? `${r.installment_current}/${r.installment_total}` : '';
    const periodicity = r.periodicity || '';
    lines.push(
      [
        isRem ? 'Promemoria' : 'Spesa',
        r.visibility === 'private' ? 'Personale' : 'Comune',
        dateIt,
        r.event_time || '',
        r.title,
        r.category,
        amountIt,
        status,
        rata,
        periodicity,
        r.reminder_days ?? 7,
        r.note || '',
      ]
        .map(escapeCsvCell)
        .join(';')
    );
  }

  const filename = hasYear
    ? `TrackMyExpenses-${year}.csv`
    : `TrackMyExpenses-tutte-${getTodayYMD()}.csv`;

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  // UTF-8 BOM for proper accent handling in Excel
  res.send(`\uFEFF${lines.join('\r\n')}`);
});

// =============================================================================
// EXPENSES ROUTES (ALL APPROVED USERS SHARE THE FAMILY DATABASE)
// =============================================================================

app.get('/api/expenses', requireApproved, (req, res) => {
  const { year, month, status, category, search, type, visibility } = req.query;
  const vis = buildVisibilityCondition(req.user.id, visibility, 'e');
  const conditions = [vis.sql];
  const params = [...vis.params];

  if (type === 'expense' || type === 'reminder') {
    conditions.push('e.entry_type = ?');
    params.push(type);
  }

  if (year && /^\d{4}$/.test(String(year))) {
    if (month && /^\d{1,2}$/.test(String(month))) {
      const m = String(month).padStart(2, '0');
      conditions.push('due_date LIKE ?');
      params.push(`${year}-${m}-%`);
    } else {
      conditions.push('due_date LIKE ?');
      params.push(`${year}-%`);
    }
  }

  if (status === 'paid') {
    conditions.push('is_paid = 1');
  } else if (status === 'unpaid') {
    conditions.push('is_paid = 0');
  } else if (status === 'overdue') {
    conditions.push('is_paid = 0 AND due_date < ?');
    params.push(getTodayYMD());
  }

  if (category && category !== 'all') {
    conditions.push('category = ?');
    params.push(String(category));
  }

  if (search && String(search).trim()) {
    const q = `%${String(search).trim()}%`;
    conditions.push('(title LIKE ? OR note LIKE ? OR category LIKE ?)');
    params.push(q, q, q);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT e.*, u.name as created_by_name
       FROM expenses e
       LEFT JOIN users u ON u.id = e.created_by
       ${where}
       ORDER BY e.due_date ASC, e.id ASC`
    )
    .all(...params);

  res.json({ expenses: rows.map(sanitizeExpenseRow) });
});

app.post('/api/expenses', requireApproved, (req, res) => {
  const entryType = req.body?.entry_type === 'reminder' ? 'reminder' : 'expense';
  const visibility = req.body?.visibility === 'private' ? 'private' : 'shared';
  const eventTime =
    typeof req.body?.event_time === 'string' && /^\d{2}:\d{2}$/.test(req.body.event_time.trim())
      ? req.body.event_time.trim()
      : null;
  const title = String(req.body?.title || '').trim();
  const category =
    String(req.body?.category || (entryType === 'reminder' ? 'Salute' : 'Casa / Condominio')).trim() ||
    'Altro';
  const amount = entryType === 'reminder' && (req.body?.amount === '' || req.body?.amount == null)
    ? 0
    : Number(req.body?.amount);
  const dueDate = String(req.body?.due_date || '').trim();
  const note = String(req.body?.note || '').trim();
  const isPaid = req.body?.is_paid ? 1 : 0;
  const reminderDays = Math.max(0, Math.min(365, Number(req.body?.reminder_days ?? 7)));
  const isRecurring = Boolean(req.body?.is_recurring);

  if (!title) {
    return res.status(400).json({
      error: entryType === 'reminder'
        ? 'Inserisci il titolo del promemoria.'
        : 'Inserisci la descrizione/voce della spesa.',
    });
  }
  if (!Number.isFinite(amount) || amount < 0) {
    return res.status(400).json({ error: 'Inserisci un importo valido (>= 0).' });
  }
  if (!isValidDateStr(dueDate)) {
    return res.status(400).json({ error: 'Inserisci una data di scadenza valida (YYYY-MM-DD).' });
  }

  const insertStmt = db.prepare(`
    INSERT INTO expenses (
      series_id, entry_type, visibility, event_time, title, category, amount, due_date, note, is_paid, paid_at,
      reminder_days, is_recurring, installment_current, installment_total,
      repeat_count, periodicity, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const createdIds = [];

  if (isRecurring) {
    const periodicity = PERIODICITIES[req.body?.periodicity] ? req.body.periodicity : 'mensile';
    const startNum = Math.max(1, Math.floor(Number(req.body?.installment_current || 1)));
    const totalNum = Math.max(startNum, Math.floor(Number(req.body?.installment_total || startNum)));
    const repeatCount = Math.max(
      1,
      Math.min(120, Math.floor(Number(req.body?.repeat_count || totalNum - startNum + 1)))
    );
    const seriesId = randomUUID();

    db.exec('BEGIN');
    try {
      for (let i = 0; i < repeatCount; i++) {
        const occDate = i === 0 ? dueDate : addPeriod(dueDate, periodicity, i);
        const currentInstallment = startNum + i;
        const effectiveTotal = Math.max(totalNum, currentInstallment);
        const occPaid = i === 0 ? isPaid : 0;
        const occPaidAt = occPaid ? new Date().toISOString() : null;

        const r = insertStmt.run(
          seriesId,
          entryType,
          visibility,
          eventTime,
          title,
          category,
          amount,
          occDate,
          note,
          occPaid,
          occPaidAt,
          reminderDays,
          1,
          currentInstallment,
          effectiveTotal,
          repeatCount,
          periodicity,
          req.user.id
        );
        createdIds.push(Number(r.lastInsertRowid));
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  } else {
    const paidAt = isPaid ? new Date().toISOString() : null;
    const r = insertStmt.run(
      null,
      entryType,
      visibility,
      eventTime,
      title,
      category,
      amount,
      dueDate,
      note,
      isPaid,
      paidAt,
      reminderDays,
      0,
      null,
      null,
      null,
      null,
      req.user.id
    );
    createdIds.push(Number(r.lastInsertRowid));
  }

  const placeholders = createdIds.map(() => '?').join(',');
  const createdRows = db
    .prepare(`SELECT * FROM expenses WHERE id IN (${placeholders}) ORDER BY due_date ASC, id ASC`)
    .all(...createdIds);

  res.status(201).json({
    expenses: createdRows.map(sanitizeExpenseRow),
    count: createdRows.length,
  });
});

app.put('/api/expenses/:id', requireApproved, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Spesa non trovata.' });
  }
  if (!canAccessExpense(existing, req.user.id)) {
    return res.status(403).json({ error: 'Voce personale di un altro utente.' });
  }

  const scope = req.body?.scope || 'single'; // 'single' | 'future' | 'all'
  const visibility =
    req.body?.visibility === 'private' || req.body?.visibility === 'shared'
      ? req.body.visibility
      : (existing.visibility || 'shared');
  const entryType =
    req.body?.entry_type === 'reminder' || req.body?.entry_type === 'expense'
      ? req.body.entry_type
      : (existing.entry_type || 'expense');
  const eventTime =
    req.body?.event_time !== undefined
      ? (typeof req.body.event_time === 'string' && /^\d{2}:\d{2}$/.test(req.body.event_time.trim())
          ? req.body.event_time.trim()
          : null)
      : existing.event_time;
  const title = req.body?.title !== undefined ? String(req.body.title).trim() : existing.title;
  const category = req.body?.category !== undefined ? String(req.body.category).trim() : existing.category;
  const amount = req.body?.amount !== undefined ? Number(req.body.amount) : Number(existing.amount);
  const dueDate = req.body?.due_date !== undefined ? String(req.body.due_date).trim() : existing.due_date;
  const note = req.body?.note !== undefined ? String(req.body.note).trim() : existing.note;
  const reminderDays =
    req.body?.reminder_days !== undefined
      ? Math.max(0, Math.min(365, Number(req.body.reminder_days)))
      : Number(existing.reminder_days);
  const isPaid = req.body?.is_paid !== undefined ? (req.body.is_paid ? 1 : 0) : existing.is_paid;
  const installmentCurrent =
    req.body?.installment_current !== undefined && req.body.installment_current !== null
      ? Math.max(1, Math.floor(Number(req.body.installment_current)))
      : existing.installment_current;
  const installmentTotal =
    req.body?.installment_total !== undefined && req.body.installment_total !== null
      ? Math.max(1, Math.floor(Number(req.body.installment_total)))
      : existing.installment_total;
  const periodicity =
    req.body?.periodicity !== undefined ? req.body.periodicity : existing.periodicity;

  if (!title) {
    return res.status(400).json({ error: 'Inserisci la descrizione/voce della spesa.' });
  }
  if (!Number.isFinite(amount) || amount < 0) {
    return res.status(400).json({ error: 'Importo non valido.' });
  }
  if (!isValidDateStr(dueDate)) {
    return res.status(400).json({ error: 'Data di scadenza non valida.' });
  }

  const paidAt = isPaid ? (existing.paid_at || new Date().toISOString()) : null;

  db.exec('BEGIN');
  try {
    if (existing.series_id && (scope === 'future' || scope === 'all')) {
      const targetRows =
        scope === 'all'
          ? db
              .prepare('SELECT * FROM expenses WHERE series_id = ? ORDER BY due_date ASC, id ASC')
              .all(existing.series_id)
          : db
              .prepare(
                'SELECT * FROM expenses WHERE series_id = ? AND due_date >= ? ORDER BY due_date ASC, id ASC'
              )
              .all(existing.series_id, existing.due_date);

      const dateChanged = dueDate !== existing.due_date;
      const updateSeriesStmt = db.prepare(`
        UPDATE expenses
        SET entry_type = ?, visibility = ?, event_time = ?, title = ?, category = ?, amount = ?, due_date = ?, note = ?,
            reminder_days = ?, updated_at = datetime('now')
        WHERE id = ?
      `);

      targetRows.forEach((row, idx) => {
        if (!canAccessExpense(row, req.user.id)) return;
        let newDate = row.due_date;
        if (dateChanged) {
          if (scope === 'future') {
            newDate =
              idx === 0 ? dueDate : addPeriod(dueDate, existing.periodicity || 'mensile', idx);
          } else if (scope === 'all') {
            const deltaDays = diffDays(dueDate, existing.due_date);
            const [y, m, d] = row.due_date.split('-').map(Number);
            const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
            newDate = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
          }
        }
        updateSeriesStmt.run(entryType, visibility, eventTime, title, category, amount, newDate, note, reminderDays, row.id);
      });

      // Always update paid status & installment metadata for the selected occurrence
      db.prepare(`
        UPDATE expenses
        SET is_paid = ?, paid_at = ?, installment_current = ?, installment_total = ?,
            periodicity = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(isPaid, paidAt, installmentCurrent, installmentTotal, periodicity, id);
    } else {
      db.prepare(`
        UPDATE expenses
        SET entry_type = ?, visibility = ?, event_time = ?, title = ?, category = ?, amount = ?, due_date = ?, note = ?,
            is_paid = ?, paid_at = ?, reminder_days = ?,
            installment_current = ?, installment_total = ?, periodicity = ?,
            updated_at = datetime('now')
        WHERE id = ?
      `).run(
        entryType,
        visibility,
        eventTime,
        title,
        category,
        amount,
        dueDate,
        note,
        isPaid,
        paidAt,
        reminderDays,
        installmentCurrent,
        installmentTotal,
        periodicity,
        id
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const updated = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
  res.json({ expense: sanitizeExpenseRow(updated) });
});

app.patch('/api/expenses/:id/toggle-paid', requireApproved, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Spesa non trovata.' });
  }
  if (!canAccessExpense(existing, req.user.id)) {
    return res.status(403).json({ error: 'Voce personale di un altro utente.' });
  }

  const nextPaid =
    req.body?.is_paid !== undefined ? (req.body.is_paid ? 1 : 0) : existing.is_paid ? 0 : 1;
  const paidAt = nextPaid ? new Date().toISOString() : null;

  db.prepare(
    "UPDATE expenses SET is_paid = ?, paid_at = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(nextPaid, paidAt, id);

  const updated = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
  res.json({ expense: sanitizeExpenseRow(updated) });
});

app.delete('/api/expenses/:id', requireApproved, (req, res) => {
  const id = Number(req.params.id);
  const scope = req.query.scope || 'single'; // 'single' | 'future' | 'all'
  const existing = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Spesa non trovata.' });
  }
  if (!canAccessExpense(existing, req.user.id)) {
    return res.status(403).json({ error: 'Voce personale di un altro utente.' });
  }

  let deleted = 0;
  if (existing.series_id && scope === 'all') {
    const r = db.prepare('DELETE FROM expenses WHERE series_id = ?').run(existing.series_id);
    deleted = r.changes;
  } else if (existing.series_id && scope === 'future') {
    const r = db
      .prepare('DELETE FROM expenses WHERE series_id = ? AND due_date >= ?')
      .run(existing.series_id, existing.due_date);
    deleted = r.changes;
  } else {
    const r = db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
    deleted = r.changes;
  }

  res.json({ ok: true, deleted });
});

// =============================================================================
// SUMMARY & REMINDERS
// =============================================================================

app.get('/api/summary', requireApproved, (req, res) => {
  const nowYear = new Date().getFullYear();
  const year = /^\d{4}$/.test(String(req.query.year || '')) ? Number(req.query.year) : nowYear;
  const vis = buildVisibilityCondition(req.user.id, req.query.visibility);

  const rows = db
    .prepare(
      `SELECT * FROM expenses
       WHERE due_date LIKE ?
         AND COALESCE(entry_type, 'expense') = 'expense'
         AND ${vis.sql}
       ORDER BY due_date ASC`
    )
    .all(`${year}-%`, ...vis.params);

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
    const amount = Number(row.amount || 0);
    const monthIdx = Number(row.due_date.slice(5, 7)) - 1;
    const m = months[monthIdx];
    const isPaid = Boolean(row.is_paid);
    const isOverdue = !isPaid && row.due_date < today;

    if (m) {
      m.total += amount;
      m.count += 1;
      if (isPaid) {
        m.paid += amount;
        m.paidCount += 1;
      } else {
        m.unpaid += amount;
        if (isOverdue) m.overdue += amount;
      }
    }

    yearTotal += amount;
    yearCount += 1;
    if (isPaid) {
      yearPaid += amount;
      yearPaidCount += 1;
    } else {
      yearUnpaid += amount;
      if (isOverdue) yearOverdue += amount;
    }

    const cat = row.category || 'Altro';
    if (!categoriesMap.has(cat)) {
      categoriesMap.set(cat, { category: cat, total: 0, paid: 0, unpaid: 0, count: 0 });
    }
    const c = categoriesMap.get(cat);
    c.total += amount;
    c.count += 1;
    if (isPaid) c.paid += amount;
    else c.unpaid += amount;
  }

  const availableYearsRows = db
    .prepare(
      `SELECT DISTINCT substr(due_date, 1, 4) as yr FROM expenses WHERE ${vis.sql} ORDER BY yr ASC`
    )
    .all(...vis.params);
  const yearsSet = new Set([nowYear, year, ...availableYearsRows.map((r) => Number(r.yr))]);

  res.json({
    year,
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
  });
});

app.get('/api/reminders', requireApproved, (req, res) => {
  const today = getTodayYMD();
  const vis = buildVisibilityCondition(req.user.id, req.query.visibility);
  const rows = db
    .prepare(`SELECT * FROM expenses WHERE is_paid = 0 AND ${vis.sql} ORDER BY due_date ASC, id ASC`)
    .all(...vis.params);

  const dueSoon = [];
  const overdue = [];

  for (const row of rows) {
    const daysLeft = diffDays(row.due_date, today);
    const threshold = Number(row.reminder_days ?? 7);
    const item = {
      ...sanitizeExpenseRow(row),
      days_left: daysLeft,
    };
    if (daysLeft < 0) {
      overdue.push(item);
    } else if (daysLeft <= threshold) {
      dueSoon.push(item);
    }
  }

  res.json({
    today,
    overdue,
    dueSoon,
    totalAlerts: overdue.length + dueSoon.length,
  });
});

// =============================================================================
// SAMPLE DATA SEED (ON-DEMAND)
// =============================================================================

app.post('/api/expenses/seed-examples', requireApproved, (req, res) => {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const pad = (n) => String(n).padStart(2, '0');
  const todayDate = (dayOffset) => {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  };

  const insertStmt = db.prepare(`
    INSERT INTO expenses (
      series_id, title, category, amount, due_date, note, is_paid, paid_at,
      reminder_days, is_recurring, installment_current, installment_total,
      repeat_count, periodicity, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    // Condominio 1/4 .. 4/4 mensile
    const condoSeries = randomUUID();
    const condoStart = `${y}-${pad(Math.max(1, m - 1))}-15`;
    for (let i = 0; i < 4; i++) {
      const due = addPeriod(condoStart, 'mensile', i);
      const paid = i === 0 ? 1 : 0;
      insertStmt.run(
        condoSeries,
        'Condominio Via Roma',
        'Casa / Condominio',
        185.0,
        due,
        'Quota ordinaria condominiale',
        paid,
        paid ? new Date().toISOString() : null,
        7,
        1,
        i + 1,
        4,
        4,
        'mensile',
        req.user.id
      );
    }

    // IMU Acconto & Saldo
    const imuSeries = randomUUID();
    insertStmt.run(
      imuSeries,
      'IMU Seconda Casa',
      'Tasse / Tributi',
      420.0,
      `${y}-06-16`,
      'Acconto IMU tramite F24',
      m > 6 ? 1 : 0,
      m > 6 ? new Date().toISOString() : null,
      14,
      1,
      1,
      2,
      2,
      'semestrale',
      req.user.id
    );
    insertStmt.run(
      imuSeries,
      'IMU Seconda Casa',
      'Tasse / Tributi',
      420.0,
      `${y}-12-16`,
      'Saldo IMU tramite F24',
      0,
      null,
      14,
      1,
      2,
      2,
      2,
      'semestrale',
      req.user.id
    );

    // TARI scadenza vicina per testare i reminder
    insertStmt.run(
      null,
      'TARI Rifiuti',
      'Tasse / Tributi',
      245.5,
      todayDate(3),
      'Pagamento tramite PagoPA',
      0,
      null,
      7,
      0,
      null,
      null,
      null,
      null,
      req.user.id
    );

    // Bolletta Luce bimestrale
    const luceSeries = randomUUID();
    insertStmt.run(
      luceSeries,
      'Bolletta Luce Enel',
      'Utenze',
      118.4,
      todayDate(-2),
      'Addebito diretto o bollettino',
      0,
      null,
      5,
      1,
      1,
      6,
      3,
      'bimestrale',
      req.user.id
    );
    insertStmt.run(
      luceSeries,
      'Bolletta Luce Enel',
      'Utenze',
      118.4,
      addPeriod(todayDate(-2), 'bimestrale', 1),
      'Addebito diretto o bollettino',
      0,
      null,
      5,
      1,
      2,
      6,
      3,
      'bimestrale',
      req.user.id
    );

    // Assicurazione Auto
    insertStmt.run(
      null,
      'Assicurazione Auto',
      'Auto / Trasporti',
      380.0,
      todayDate(12),
      'Rinnovo polizza RC Auto semestrale',
      0,
      null,
      14,
      0,
      null,
      null,
      null,
      null,
      req.user.id
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.status(201).json({ ok: true });
});

// =============================================================================
// ADMIN USER MANAGEMENT ROUTES
// =============================================================================

app.get('/api/admin/users', requireApproved, requireAdmin, (_req, res) => {
  const users = db
    .prepare(
      'SELECT id, name, email, role, status, created_at FROM users ORDER BY created_at DESC'
    )
    .all();
  res.json({ users });
});

app.patch('/api/admin/users/:id', requireApproved, requireAdmin, (req, res) => {
  const targetId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
  if (!existing) {
    return res.status(404).json({ error: 'Utente non trovato.' });
  }

  const nextStatus = req.body?.status;
  const nextRole = req.body?.role;

  if (targetId === req.user.id && nextStatus && nextStatus !== 'approved') {
    return res.status(400).json({ error: 'Non puoi revocare l\'accesso a te stesso.' });
  }
  if (targetId === req.user.id && nextRole && nextRole !== 'admin') {
    return res.status(400).json({ error: 'Non puoi rimuovere il ruolo admin da te stesso.' });
  }

  const validStatuses = ['pending', 'approved', 'blocked'];
  const validRoles = ['admin', 'member'];

  const statusToSave = validStatuses.includes(nextStatus) ? nextStatus : existing.status;
  const roleToSave = validRoles.includes(nextRole) ? nextRole : existing.role;

  db.prepare('UPDATE users SET status = ?, role = ? WHERE id = ?').run(
    statusToSave,
    roleToSave,
    targetId
  );

  const updated = db
    .prepare('SELECT id, name, email, role, status, created_at FROM users WHERE id = ?')
    .get(targetId);
  res.json({ user: updated });
});

app.delete('/api/admin/users/:id', requireApproved, requireAdmin, (req, res) => {
  const targetId = Number(req.params.id);
  if (targetId === req.user.id) {
    return res.status(400).json({ error: 'Non puoi eliminare il tuo account amministratore.' });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
  res.json({ ok: true });
});

app.get('/api/admin/db-info', requireApproved, requireAdmin, (_req, res) => {
  const dbPath = getDbPath();
  const stats = existsSync(dbPath) ? statSync(dbPath) : null;
  const expensesCount = db.prepare('SELECT COUNT(*) as cnt FROM expenses').get().cnt;
  const usersCount = db.prepare('SELECT COUNT(*) as cnt FROM users').get().cnt;
  const categoriesCount = db.prepare('SELECT COUNT(*) as cnt FROM categories').get().cnt;
  res.json({
    filename: 'trackmyexpenses.db',
    sizeBytes: stats ? stats.size : 0,
    modifiedAt: stats ? stats.mtime.toISOString() : null,
    expensesCount,
    usersCount,
    categoriesCount,
  });
});

app.get('/api/admin/backup', requireApproved, requireAdmin, (_req, res) => {
  const tempFile = join(tmpdir(), `tme-backup-${randomUUID()}.db`);
  try {
    const escapedPath = tempFile.replaceAll("'", "''");
    db.exec(`VACUUM INTO '${escapedPath}'`);
    const buffer = readFileSync(tempFile);
    const filename = `TrackMyExpenses-backup-${getTodayYMD()}.db`;
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.send(buffer);
  } finally {
    if (existsSync(tempFile)) {
      try {
        unlinkSync(tempFile);
      } catch {
        // ignore cleanup error
      }
    }
  }
});

// =============================================================================
// SERVE BUILT FRONTEND IN PRODUCTION
// =============================================================================

const distDir = join(__dirname, '..', 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
    res.sendFile('index.html', { root: distDir });
  });
}

app.use((err, _req, res, _next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Errore interno del server.' });
});

app.listen(PORT, () => {
  console.log(`TrackMyExpenses API attiva su http://localhost:${PORT}`);
});
