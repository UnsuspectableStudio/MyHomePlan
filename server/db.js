import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR || join(__dirname, '..', 'data');
mkdirSync(dataDir, { recursive: true });

const dbPath = join(dataDir, 'trackmyexpenses.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'blocked')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    series_id TEXT,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Casa / Condominio',
    amount REAL NOT NULL DEFAULT 0,
    due_date TEXT NOT NULL,
    note TEXT DEFAULT '',
    is_paid INTEGER NOT NULL DEFAULT 0,
    paid_at TEXT,
    reminder_days INTEGER NOT NULL DEFAULT 7,
    is_recurring INTEGER NOT NULL DEFAULT 0,
    installment_current INTEGER,
    installment_total INTEGER,
    repeat_count INTEGER,
    periodicity TEXT,
    created_by INTEGER,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    color TEXT NOT NULL DEFAULT '#475569',
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_expenses_due_date ON expenses(due_date);
  CREATE INDEX IF NOT EXISTS idx_expenses_series_id ON expenses(series_id);
  CREATE INDEX IF NOT EXISTS idx_expenses_paid ON expenses(is_paid);
`);

const DEFAULT_CATEGORIES = [
  ['Casa / Condominio', '#0f766e'],
  ['Tasse / Tributi', '#7c3aed'],
  ['Utenze', '#0284c7'],
  ['Auto / Trasporti', '#ea580c'],
  ['Assicurazioni', '#4f46e5'],
  ['Salute', '#e11d48'],
  ['Scuola / Famiglia', '#d97706'],
  ['Altro', '#475569'],
];

// Safe additive migrations for existing databases
const expenseCols = db.prepare('PRAGMA table_info(expenses)').all().map((c) => c.name);
if (!expenseCols.includes('entry_type')) {
  db.exec("ALTER TABLE expenses ADD COLUMN entry_type TEXT NOT NULL DEFAULT 'expense';");
}
if (!expenseCols.includes('event_time')) {
  db.exec('ALTER TABLE expenses ADD COLUMN event_time TEXT;');
}
if (!expenseCols.includes('visibility')) {
  db.exec("ALTER TABLE expenses ADD COLUMN visibility TEXT NOT NULL DEFAULT 'shared';");
}
db.exec('CREATE INDEX IF NOT EXISTS idx_expenses_visibility ON expenses(visibility, created_by);');

const catCount = db.prepare('SELECT COUNT(*) as cnt FROM categories').get().cnt;
if (catCount === 0) {
  const insCat = db.prepare(
    'INSERT OR IGNORE INTO categories (name, color, is_default) VALUES (?, ?, 1)'
  );
  for (const [name, color] of DEFAULT_CATEGORIES) {
    insCat.run(name, color);
  }
}

export function getDbPath() {
  return dbPath;
}
