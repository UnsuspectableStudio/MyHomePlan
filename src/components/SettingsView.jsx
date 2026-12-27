import { useEffect, useState } from 'react';
import {
  Check,
  Coffee,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../context/LangContext.jsx';
import { COLOR_PRESETS, formatBytes } from '../utils/format.js';
import { openPrintableReport } from '../utils/pdfReport.js';
import { AdminNotificationsCard } from './AdminNotificationsCard.jsx';

export function SettingsView({
  categories,
  expenses,
  currentYear,
  onCategoriesChanged,
  onNotify,
}) {
  const { user } = useAuth();
  const { t, lang } = useLang();
  const isAdmin = user?.role === 'admin';

  // Export filter
  const [exportYear, setExportYear] = useState(String(currentYear));
  const years = Array.from(
    new Set([currentYear, ...expenses.map((e) => Number(e.due_date.slice(0, 4)))])
  ).sort((a, b) => a - b);

  // DB info (admin)
  const [dbInfo, setDbInfo] = useState(null);

  // Custom category creation
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(COLOR_PRESETS[0]);
  const [catError, setCatError] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  // Inline category editing
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(COLOR_PRESETS[0]);

  useEffect(() => {
    if (!isAdmin) return;
    api.adminDbInfo().then(setDbInfo).catch(() => {});
  }, [isAdmin, expenses.length, categories.length]);

  const handleAddCategory = async (e) => {
    e.preventDefault();
    setCatError('');
    if (!newName.trim()) return;
    setSavingCat(true);
    try {
      await api.createCategory({ name: newName.trim(), color: newColor });
      setNewName('');
      await onCategoriesChanged();
      onNotify?.(t('catCreated'));
    } catch (err) {
      setCatError(err.message || t('opFailed'));
    } finally {
      setSavingCat(false);
    }
  };

  const startEdit = (cat) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
    setCatError('');
  };

  const handleSaveEdit = async (id) => {
    setCatError('');
    try {
      await api.updateCategory(id, { name: editName.trim(), color: editColor });
      setEditingId(null);
      await onCategoriesChanged();
      onNotify?.(t('catUpdated'));
    } catch (err) {
      setCatError(err.message || t('opFailed'));
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!window.confirm(t('confirmDeleteCat', { name: cat.name }))) {
      return;
    }
    setCatError('');
    try {
      await api.deleteCategory(cat.id);
      await onCategoriesChanged();
      onNotify?.(t('catDeleted', { name: cat.name }));
    } catch (err) {
      setCatError(err.message || t('opFailed'));
    }
  };

  const handleExportCsv = async () => {
    try {
      await api.downloadExportCsv(exportYear === 'all' ? null : exportYear);
      onNotify?.(t('csvStarted'));
    } catch (err) {
      onNotify?.(err.message || t('opFailed'));
    }
  };

  const handleExportPdf = () => {
    openPrintableReport(expenses, exportYear === 'all' ? t('allExpenses') : exportYear, lang);
  };

  const handleDownloadBackup = async () => {
    try {
      await api.downloadJsonBackup();
      onNotify?.(t('backupStarted'));
    } catch (err) {
      onNotify?.(err.message || t('opFailed'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
        <h1 className="text-xl font-bold text-slate-900">{t('settingsTitle')}</h1>
        <p className="text-xs text-slate-500 mt-0.5">{t('settingsSub')}</p>
      </div>

      {/* Export & Backup row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Export CSV / PDF */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{t('exportTitle')}</h3>
              <p className="text-xs text-slate-500">{t('exportDesc')}</p>
            </div>
          </div>

          <div>
            <label htmlFor="export-period" className="block text-xs font-semibold text-slate-700 mb-1">
              {t('periodLabel')}
            </label>
            <select
              id="export-period"
              value={exportYear}
              onChange={(e) => setExportYear(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm outline-none focus:border-teal-600"
            >
              <option value="all">{t('allExpenses')}</option>
              {years.map((yr) => (
                <option key={yr} value={String(yr)}>
                  {t('yearOption', { year: yr })}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              {t('btnExportCsv')}
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition cursor-pointer"
            >
              <FileText className="w-4 h-4 text-rose-600" />
              {t('btnExportPdf')}
            </button>
          </div>
        </div>

        {/* Backup Database (Admin only) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{t('backupTitle')}</h3>
              <p className="text-xs text-slate-500">{t('backupDesc')}</p>
            </div>
          </div>

          {isAdmin ? (
            <>
              {dbInfo && (
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-medium text-slate-500">{t('dbSize')}</p>
                    <p className="text-xs font-bold text-slate-900 tabular-nums">
                      {formatBytes(dbInfo.sizeBytes)}
                    </p>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-medium text-slate-500">{t('dbExpenses')}</p>
                    <p className="text-xs font-bold text-slate-900 tabular-nums">
                      {dbInfo.expensesCount}
                    </p>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-medium text-slate-500">{t('dbUsers')}</p>
                    <p className="text-xs font-bold text-slate-900 tabular-nums">
                      {dbInfo.usersCount}
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleDownloadBackup}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {t('btnDownloadBackup').replace('.db', '.json')}
              </button>
            </>
          ) : (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              {t('backupAdminOnly')}
            </div>
          )}
        </div>
      </div>

      {/* Admin Notification Settings (provider-agnostic with built-in guide) */}
      {isAdmin && <AdminNotificationsCard onNotify={onNotify} />}

      {/* Custom Categories */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center">
            <Tag className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">{t('customCatsTitle')}</h3>
            <p className="text-xs text-slate-500">{t('customCatsDesc')}</p>
          </div>
        </div>

        {/* Add form */}
        <form onSubmit={handleAddCategory} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            aria-label={t('newCatPlaceholder')}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t('newCatPlaceholder')}
            className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 outline-none text-sm"
          />
          <div className="flex items-center gap-1.5 flex-wrap">
            {COLOR_PRESETS.slice(0, 8).map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setNewColor(color)}
                className={`w-6 h-6 rounded-full transition cursor-pointer ${
                  newColor === color ? 'ring-2 ring-offset-2 ring-slate-700 scale-110' : ''
                }`}
                style={{ backgroundColor: color }}
                aria-label={color}
              />
            ))}
          </div>
          <button
            type="submit"
            disabled={savingCat || !newName.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t('btnAdd')}
          </button>
        </form>

        {catError && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {catError}
          </div>
        )}

        {/* Categories list */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {categories.map((cat) => {
            const isEditing = editingId === cat.id;
            return (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-slate-200/80 bg-slate-50/50"
              >
                {isEditing ? (
                  <div className="flex-1 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="flex-1 min-w-[120px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                    <input
                      type="color"
                      value={editColor}
                      onChange={(e) => setEditColor(e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(cat.id)}
                      className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                      title={t('btnSave')}
                      aria-label={t('btnSave')}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
                      title={t('btnCancel')}
                      aria-label={t('btnCancel')}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-sm font-semibold text-slate-800 truncate">
                        {cat.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(cat)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-white cursor-pointer"
                        title={t('btnEdit')}
                        aria-label={`${t('btnEdit')} ${cat.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {cat.name !== 'Altro' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white cursor-pointer"
                          title={t('btnDelete')}
                          aria-label={`${t('btnDelete')} ${cat.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Support on Ko-fi card (identical text in IT/ENG) */}
      <div className="bg-gradient-to-r from-amber-50/80 to-orange-50/60 rounded-2xl border border-amber-200/80 shadow-xs p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Coffee className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Support on Ko-fi</h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Another Unsuspectable Tool by UnsuspectableStudio — free to use, supported by coffee.
            </p>
          </div>
        </div>
        <a
          href="https://ko-fi.com/unsuspectablestudio"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition shrink-0"
        >
          <Coffee className="w-4 h-4" />
          Support on Ko-fi
        </a>
      </div>
    </div>
  );
}
