import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Lock,
  Repeat,
  Save,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  addPeriodClient,
  CATEGORIES,
  formatCurrency,
  formatDateIT,
  getTodayYMD,
  PERIODICITY_OPTIONS,
} from '../utils/format.js';
import { useLang } from '../context/LangContext.jsx';

export function ExpenseModal({
  open,
  expense,
  categories = [],
  initialDate,
  onClose,
  onSave,
  onDelete,
}) {
  const { t, periodicityLabel } = useLang();
  const categoryOptions = categories.length > 0 ? categories : CATEGORIES;
  const isEditing = Boolean(expense?.id);
  const isPartOfSeries = Boolean(expense?.series_id);

  const [entryType, setEntryType] = useState('expense'); // 'expense' | 'reminder'
  const [visibility, setVisibility] = useState('shared'); // 'shared' | 'private'
  const [eventTime, setEventTime] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0].name);
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(getTodayYMD());
  const [note, setNote] = useState('');
  const [reminderDays, setReminderDays] = useState(7);
  const [isPaid, setIsPaid] = useState(false);

  // Recurrence fields
  const [isRecurring, setIsRecurring] = useState(false);
  const [installmentCurrent, setInstallmentCurrent] = useState(1);
  const [installmentTotal, setInstallmentTotal] = useState(4);
  const [repeatCount, setRepeatCount] = useState(4);
  const [periodicity, setPeriodicity] = useState('mensile');

  // Edit/Delete scope for recurring series
  const [scope, setScope] = useState('single');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setConfirmDelete(false);
    setScope('single');

    if (expense?.id) {
      setEntryType(expense.entry_type === 'reminder' ? 'reminder' : 'expense');
      setVisibility(expense.visibility === 'private' ? 'private' : 'shared');
      setEventTime(expense.event_time || '');
      setTitle(expense.title || '');
      setCategory(expense.category || CATEGORIES[0].name);
      setAmount(expense.amount ? String(expense.amount) : '');
      setDueDate(expense.due_date || getTodayYMD());
      setNote(expense.note || '');
      setReminderDays(Number(expense.reminder_days ?? 7));
      setIsPaid(Boolean(expense.is_paid));
      setIsRecurring(Boolean(expense.is_recurring));
      setInstallmentCurrent(Number(expense.installment_current || 1));
      setInstallmentTotal(Number(expense.installment_total || 1));
      setRepeatCount(Number(expense.repeat_count || 1));
      setPeriodicity(expense.periodicity || 'mensile');
    } else {
      setEntryType('expense');
      setVisibility('shared');
      setEventTime('');
      setTitle('');
      setCategory(CATEGORIES[0].name);
      setAmount('');
      setDueDate(initialDate || getTodayYMD());
      setNote('');
      setReminderDays(7);
      setIsPaid(false);
      setIsRecurring(false);
      setInstallmentCurrent(1);
      setInstallmentTotal(4);
      setRepeatCount(4);
      setPeriodicity('mensile');
    }
  }, [open, expense, initialDate]);

  const recurrencePreview = useMemo(() => {
    if (isEditing || !isRecurring || !dueDate) return [];
    const cur = Math.max(1, Number(installmentCurrent) || 1);
    const tot = Math.max(cur, Number(installmentTotal) || cur);
    const count = Math.max(1, Math.min(12, Number(repeatCount) || 1));
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({
        label: `${cur + i}/${Math.max(tot, cur + i)}`,
        date: i === 0 ? dueDate : addPeriodClient(dueDate, periodicity, i),
      });
    }
    return list;
  }, [isEditing, isRecurring, dueDate, installmentCurrent, installmentTotal, repeatCount, periodicity]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isReminder = entryType === 'reminder';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const rawAmount = String(amount).trim().replace(',', '.');
    const parsedAmount = isReminder && !rawAmount ? 0 : Number(rawAmount);
    if (!title.trim()) {
      setError(isReminder ? t('errTitleReminder') : t('errTitleExpense'));
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setError(t('errAmount'));
      return;
    }
    if (!dueDate) {
      setError(t('errDate'));
      return;
    }

    setSaving(true);
    try {
      const payload = {
        entry_type: entryType,
        visibility,
        event_time: isReminder ? eventTime : null,
        title: title.trim(),
        category,
        amount: parsedAmount,
        due_date: dueDate,
        note: note.trim(),
        reminder_days: Number(reminderDays),
        is_paid: isPaid,
        is_recurring: isRecurring,
        installment_current: isRecurring ? Math.max(1, Number(installmentCurrent) || 1) : null,
        installment_total: isRecurring
          ? Math.max(Number(installmentCurrent) || 1, Number(installmentTotal) || 1)
          : null,
        repeat_count: isRecurring ? Math.max(1, Number(repeatCount) || 1) : null,
        periodicity: isRecurring ? periodicity : null,
        ...(isEditing && isPartOfSeries ? { scope } : {}),
      };
      await onSave(payload, expense?.id);
      onClose();
    } catch (err) {
      setError(err.message || t('errSave'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    setError('');
    try {
      await onDelete(expense.id, isPartOfSeries ? scope : 'single');
      onClose();
    } catch (err) {
      setError(err.message || t('errDelete'));
    } finally {
      setSaving(false);
    }
  };

  const totalPlanned =
    !isEditing && isRecurring
      ? (Number(String(amount).replace(',', '.')) || 0) * Math.max(1, Number(repeatCount) || 1)
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-modal-title"
        className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 id="expense-modal-title" className="text-lg font-bold text-slate-900">
              {isEditing
                ? isReminder
                  ? t('modalEditReminder')
                  : t('modalEditExpense')
                : isReminder
                  ? t('modalNewReminder')
                  : t('modalNewExpense')}
            </h2>
            {isEditing && isPartOfSeries && (
              <p className="text-xs text-teal-700 font-medium mt-0.5 flex items-center gap-1">
                <Repeat className="w-3.5 h-3.5" />
                {t('installmentWord')} {expense.installment_current}/{expense.installment_total} •{' '}
                {periodicityLabel(expense.periodicity)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            aria-label="Chiudi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Type switch: Spesa | Promemoria personale */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
            <button
              type="button"
              onClick={() => setEntryType('expense')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                !isReminder
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Wallet className="w-4 h-4" />
              {t('typeExpense')}
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryType('reminder');
                if (!isEditing && category === 'Casa / Condominio') {
                  const salute = categoryOptions.find((c) => c.name === 'Salute');
                  if (salute) setCategory('Salute');
                }
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                isReminder
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bell className="w-4 h-4" />
              {t('typeReminder')}
            </button>
          </div>

          {/* Visibility switch: Visibile a tutti | Solo a me */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-50 border border-slate-200/80">
            <button
              type="button"
              onClick={() => setVisibility('shared')}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                visibility === 'shared'
                  ? 'bg-white text-teal-800 shadow-xs border border-teal-100'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              {t('visSharedLabel')}
            </button>
            <button
              type="button"
              onClick={() => setVisibility('private')}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                visibility === 'private'
                  ? 'bg-white text-violet-800 shadow-xs border border-violet-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              {t('visPrivateLabel')}
            </button>
          </div>

          {/* Quick paid/done toggle when editing */}
          {isEditing && (
            <button
              type="button"
              onClick={() => setIsPaid((v) => !v)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition cursor-pointer ${
                isPaid
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold">
                {isPaid ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-400" />
                )}
                {isPaid
                  ? isReminder
                    ? t('doneAlertOff')
                    : t('paidAlertOff')
                  : isReminder
                    ? t('markDone')
                    : t('markPaid')}
              </span>
              <span className="text-xs font-medium opacity-75">
                {isPaid ? t('tapUndo') : t('stopReminder')}
              </span>
            </button>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isReminder ? t('fieldTitleReminder') : t('fieldTitleExpense')}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isReminder ? t('placeholderReminder') : t('placeholderExpense')
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 outline-none text-sm"
            />
          </div>

          {/* Amount (or Time for reminder) & Due Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {isReminder ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('fieldTime')}
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="time"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 outline-none text-sm tabular-nums"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('fieldAmount')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 outline-none text-sm tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isReminder ? t('fieldDateReminder') : t('fieldDateExpense')}
              </label>
              <div className="relative">
                <CalendarDays className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 outline-none text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Category & Reminder */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('fieldCategory')}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 outline-none text-sm"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat.name} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Bell className="w-3.5 h-3.5 text-teal-600" />
                {t('fieldReminderBefore')}
              </label>
              <select
                value={reminderDays}
                onChange={(e) => setReminderDays(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 outline-none text-sm"
              >
                <option value={0}>{t('remDay0')}</option>
                <option value={1}>{t('remDay1')}</option>
                <option value={3}>{t('remDayN', { n: 3 })}</option>
                <option value={7}>{t('remDayN', { n: 7 })}</option>
                <option value={14}>{t('remDayN', { n: 14 })}</option>
                <option value={30}>{t('remDayN', { n: 30 })}</option>
              </select>
            </div>
          </div>

          {/* Recurrence / Rateizzazione */}
          {!isEditing ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Repeat className="w-4 h-4 text-teal-700" />
                  {t('recurringToggle')}
                </span>
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="w-4 h-4 accent-teal-700 rounded cursor-pointer"
                />
              </label>

              {isRecurring && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {t('numCurrent')}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="120"
                        value={installmentCurrent}
                        onChange={(e) => {
                          const v = Math.max(1, Number(e.target.value) || 1);
                          setInstallmentCurrent(v);
                          if (installmentTotal < v) setInstallmentTotal(v);
                        }}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm tabular-nums focus:border-teal-600 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {t('numTotal')}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="120"
                        value={installmentTotal}
                        onChange={(e) => {
                          const v = Math.max(1, Number(e.target.value) || 1);
                          setInstallmentTotal(v);
                        }}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm tabular-nums focus:border-teal-600 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {t('numRepeats')}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="120"
                        value={repeatCount}
                        onChange={(e) => setRepeatCount(Math.max(1, Math.min(120, Number(e.target.value) || 1)))}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm tabular-nums focus:border-teal-600 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {t('periodicityLabel')}
                      </label>
                      <select
                        value={periodicity}
                        onChange={(e) => setPeriodicity(e.target.value)}
                        className="w-full px-2 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:border-teal-600 outline-none"
                      >
                        {PERIODICITY_OPTIONS.map((p) => (
                          <option key={p.value} value={p.value}>
                            {periodicityLabel(p.value)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Preview */}
                  {recurrencePreview.length > 0 && (
                    <div className="bg-white rounded-xl border border-slate-200 p-2.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 mb-1.5">
                        <span>
                          {t('previewLabel', {
                            count: repeatCount,
                            unit: Number(repeatCount) === 1 ? t('occurrenceSingle') : t('occurrencePlural'),
                            per: periodicityLabel(periodicity).toLowerCase(),
                          })}
                        </span>
                        {totalPlanned > 0 && (
                          <span className="text-teal-700 tabular-nums">
                            {t('totalLabel')}: {formatCurrency(totalPlanned)}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {recurrencePreview.map((item) => (
                          <span
                            key={`${item.label}-${item.date}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 border border-teal-100 text-[11px] text-teal-800 tabular-nums"
                          >
                            <strong>{item.label}</strong> · {formatDateIT(item.date)}
                          </span>
                        ))}
                        {Number(repeatCount) > 12 && (
                          <span className="text-[11px] text-slate-500 self-center">
                            {t('moreOthers', { n: Number(repeatCount) - 12 })}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            isPartOfSeries && (
              <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-teal-900">{t('scopePrompt')}</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'single', label: t('scopeSingle') },
                    { id: 'future', label: t('scopeFuture') },
                    { id: 'all', label: t('scopeAll') },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setScope(opt.id)}
                      className={`px-2.5 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        scope === opt.id
                          ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {t('installmentNum')}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={installmentCurrent}
                      onChange={(e) => setInstallmentCurrent(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {t('installmentTot')}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={installmentTotal}
                      onChange={(e) => setInstallmentTotal(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {t('periodicityLabel')}
                    </label>
                    <select
                      value={periodicity}
                      onChange={(e) => setPeriodicity(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      {PERIODICITY_OPTIONS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {periodicityLabel(p.value)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )
          )}

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t('fieldNotes')}
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('notesPlaceholder')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 outline-none text-sm resize-none"
            />
          </div>

          {!isEditing && (
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isPaid}
                onChange={(e) => setIsPaid(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
              />
              <span>{t('markFirstPaid')}</span>
            </label>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {/* Footer buttons */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 pb-safe">
            {isEditing ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDelete}
                    className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition cursor-pointer"
                  >
                    {t('confirmDelete')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-2 rounded-xl text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    {t('btnCancel')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-semibold transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  {t('btnDelete')}
                </button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium transition cursor-pointer"
              >
                {t('btnCancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving
                  ? t('saving')
                  : isEditing
                    ? t('saveChanges')
                    : isReminder
                      ? t('saveReminder')
                      : t('saveExpense')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
