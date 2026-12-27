import { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Circle,
  Clock,
  FileSpreadsheet,
  FileText,
  Filter,
  Lock,
  Plus,
  Repeat,
  Search,
  Wallet,
} from 'lucide-react';
import { VisibilityFilter } from './VisibilityFilter.jsx';
import { api } from '../api.js';
import { openPrintableReport } from '../utils/pdfReport.js';
import {
  CATEGORIES,
  formatCurrency,
  getCategoryStyle,
  getExpenseStatus,
  getTodayYMD,
} from '../utils/format.js';
import { useLang } from '../context/LangContext.jsx';

export function AgendaView({
  expenses,
  categories = [],
  visibilityFilter = 'all',
  onVisibilityChange,
  onSelectExpense,
  onTogglePaid,
  onNewExpense,
}) {
  const { t, lang, months, weekdaysShort, periodicityLabel } = useLang();
  const categoryOptions = categories.length > 0 ? categories : CATEGORIES;
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all'); // all | expense | reminder
  const [statusFilter, setStatusFilter] = useState('all'); // all | unpaid | paid | overdue
  const [categoryFilter, setCategoryFilter] = useState('all');
  const today = getTodayYMD();

  const statusInfo = (item) => {
    const isRem = item.entry_type === 'reminder';
    const st = getExpenseStatus(item);
    if (st.key === 'paid') {
      return {
        ...st,
        label: isRem ? t('statusDone') : t('statusPaid'),
        textClass: 'text-emerald-700',
      };
    }
    if (st.key === 'due_today') {
      return { ...st, label: t('statusToday'), textClass: 'text-amber-700 font-semibold' };
    }
    if (st.key === 'overdue') {
      const m = st.label.match(/\d+/);
      return {
        ...st,
        label: t('statusOverdueDays', { n: m ? m[0] : 0 }),
        textClass: 'text-rose-700 font-semibold',
      };
    }
    if (st.key === 'due_soon') {
      const m = st.label.match(/\d+/);
      return {
        ...st,
        label: t('statusInDays', { n: m ? m[0] : 0 }),
        textClass: 'text-amber-700 font-medium',
      };
    }
    return {
      ...st,
      label: isRem ? t('statusToDo') : t('statusToPay'),
      textClass: 'text-slate-500',
    };
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => {
        if (visibilityFilter === 'shared' && e.visibility === 'private') return false;
        if (visibilityFilter === 'private' && e.visibility !== 'private') return false;
        if (typeFilter === 'expense' && e.entry_type === 'reminder') return false;
        if (typeFilter === 'reminder' && e.entry_type !== 'reminder') return false;
        if (statusFilter === 'paid' && !e.is_paid) return false;
        if (statusFilter === 'unpaid' && e.is_paid) return false;
        if (statusFilter === 'overdue' && (e.is_paid || e.due_date >= today)) return false;
        if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
        if (q) {
          const hay = `${e.title} ${e.note || ''} ${e.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.due_date.localeCompare(b.due_date) || (a.event_time || '').localeCompare(b.event_time || '') || a.id - b.id);
  }, [expenses, search, visibilityFilter, typeFilter, statusFilter, categoryFilter, today]);

  // Group by Month -> then by Day so date column is shown once per day
  const grouped = useMemo(() => {
    const monthMap = new Map();
    for (const item of filtered) {
      const ym = item.due_date.slice(0, 7);
      if (!monthMap.has(ym)) {
        const [y, m] = ym.split('-').map(Number);
        monthMap.set(ym, {
          ym,
          label: `${months[m - 1]} ${y}`,
          daysMap: new Map(),
          total: 0,
          paid: 0,
          unpaid: 0,
          reminderCount: 0,
        });
      }
      const grp = monthMap.get(ym);
      if (!grp.daysMap.has(item.due_date)) {
        const [y, m, d] = item.due_date.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        const weekdayIdx = (dt.getDay() + 6) % 7; // Mon=0..Sun=6
        grp.daysMap.set(item.due_date, {
          ymd: item.due_date,
          dayNum: d,
          weekday: weekdaysShort[weekdayIdx] || '',
          isToday: item.due_date === today,
          items: [],
        });
      }
      grp.daysMap.get(item.due_date).items.push(item);

      if (item.entry_type === 'reminder') {
        grp.reminderCount += 1;
      } else {
        grp.total += Number(item.amount || 0);
        if (item.is_paid) grp.paid += Number(item.amount || 0);
        else grp.unpaid += Number(item.amount || 0);
      }
    }
    return Array.from(monthMap.values()).map((g) => ({
      ...g,
      days: Array.from(g.daysMap.values()),
    }));
  }, [filtered, months, weekdaysShort, today]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t('agendaTitle')}</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {filtered.length}{' '}
              {filtered.length === 1 ? t('agendaItemSingle') : t('agendaItemPlural')}{' '}
              {t('agendaInOrder')}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {onVisibilityChange && (
              <VisibilityFilter value={visibilityFilter} onChange={onVisibilityChange} />
            )}
            <button
              type="button"
              onClick={() => api.downloadExportCsv(null, visibilityFilter)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
              title={t('exportCsvTitle')}
            >
              <FileSpreadsheet className="w-4 h-4 text-teal-700" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => openPrintableReport(filtered, t('filteredAgenda'), lang)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
              title={t('exportPdfTitle')}
            >
              <FileText className="w-4 h-4 text-rose-600" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => onNewExpense()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t('newExpense')}
            </button>
          </div>
        </div>

        {/* Search + Type filter + Status + Category */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              aria-label={t('searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 outline-none text-sm"
            />
          </div>

          {/* Icon-based type switcher */}
          <div className="lg:col-span-3 flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`flex-1 whitespace-nowrap px-2 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                typeFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('filterAll')}
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('expense')}
              className={`flex-1 inline-flex items-center justify-center gap-1 whitespace-nowrap px-2 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                typeFilter === 'expense'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              {t('expensesShort')}
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('reminder')}
              className={`flex-1 inline-flex items-center justify-center gap-1 whitespace-nowrap px-2 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                typeFilter === 'reminder'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              {t('remindersShort')}
            </button>
          </div>

          <div className="lg:col-span-3 flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {[
              { id: 'all', label: t('statusAll') },
              { id: 'unpaid', label: t('statusUnpaid') },
              { id: 'overdue', label: t('statusOverdue') },
              { id: 'paid', label: t('statusPaidPlural') },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`flex-1 whitespace-nowrap px-2 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="lg:col-span-2 relative">
            <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <select
              aria-label={t('allCategories')}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-slate-300 bg-white focus:border-teal-600 outline-none text-xs font-medium"
            >
              <option value="all">{t('allCategories')}</option>
              {categoryOptions.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Grouped Agenda List */}
      {grouped.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center">
          <p className="text-sm font-semibold text-slate-700">{t('noExpensesFound')}</p>
          <p className="text-xs text-slate-500 mt-1">{t('noExpensesFoundDesc')}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map((group) => (
            <div
              key={group.ym}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden"
            >
              {/* Month Header */}
              <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-sm font-bold text-slate-900">{group.label}</h3>
                  {group.reminderCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700">
                      <Bell className="w-3 h-3" />
                      {group.reminderCount === 1
                        ? t('reminderCountSingle', { n: group.reminderCount })
                        : t('reminderCountPlural', { n: group.reminderCount })}
                    </span>
                  )}
                </div>

                {group.total > 0 && (
                  <div className="flex items-center gap-3 text-xs tabular-nums">
                    <span className="text-slate-600">
                      {t('totShort')}:{' '}
                      <strong className="text-slate-900">{formatCurrency(group.total)}</strong>
                    </span>
                    <span className="text-emerald-700">
                      {t('paid')}: <strong>{formatCurrency(group.paid)}</strong>
                    </span>
                    <span className="text-amber-700">
                      {t('leftShort')}: <strong>{formatCurrency(group.unpaid)}</strong>
                    </span>
                  </div>
                )}
              </div>

              {/* Day Groups */}
              <div className="divide-y divide-slate-100">
                {group.days.map((day) => (
                  <div key={day.ymd} className="flex">
                    {/* Calendar-style Date Column (shown once per day) */}
                    <div className="w-14 sm:w-16 shrink-0 py-3 px-2 flex flex-col items-center justify-start border-r border-slate-100/80 bg-slate-50/30">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          day.isToday ? 'text-teal-700' : 'text-slate-400'
                        }`}
                      >
                        {day.weekday}
                      </span>
                      <span
                        className={`mt-0.5 inline-flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold tabular-nums ${
                          day.isToday
                            ? 'bg-teal-700 text-white shadow-xs'
                            : 'text-slate-800'
                        }`}
                      >
                        {day.dayNum}
                      </span>
                    </div>

                    {/* Items for this day */}
                    <div className="flex-1 min-w-0 divide-y divide-slate-100/90">
                      {day.items.map((item) => {
                        const isRem = item.entry_type === 'reminder';
                        const isPrivate = item.visibility === 'private';
                        const cat = getCategoryStyle(item.category, categories);
                        const status = statusInfo(item);

                        // Left accent stripe color
                        const stripeColor = item.is_paid
                          ? '#10b981' // emerald
                          : isRem
                            ? '#6366f1' // indigo
                            : status.key === 'overdue'
                              ? '#e11d48' // rose
                              : cat.color;

                        // Clean dot-separated secondary metadata line
                        const metaParts = [];
                        if (isPrivate) metaParts.push(t('visPrivateShort'));
                        if (item.category) metaParts.push(item.category);
                        if (item.is_recurring && item.installment_current) {
                          const per = item.periodicity ? ` ${periodicityLabel(item.periodicity)}` : '';
                          metaParts.push(
                            `${t('installmentWord')} ${item.installment_current}/${item.installment_total}${per}`
                          );
                        }
                        if (item.note) metaParts.push(item.note);

                        return (
                          <div
                            key={item.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => onSelectExpense(item)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelectExpense(item);
                              }
                            }}
                            style={{ borderLeftColor: stripeColor }}
                            className={`border-l-4 px-3 sm:px-4 py-3 flex items-center gap-2.5 sm:gap-3 transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-inset focus:ring-teal-500 ${
                              isRem && !item.is_paid
                                ? 'bg-indigo-50/20 hover:bg-indigo-50/50'
                                : 'hover:bg-slate-50/80'
                            }`}
                          >
                            {/* Check button (Indigo for reminder, Emerald for expense) */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onTogglePaid(item);
                              }}
                              className={`shrink-0 transition cursor-pointer ${
                                item.is_paid
                                  ? 'text-emerald-600'
                                  : isRem
                                    ? 'text-indigo-300 hover:text-indigo-600'
                                    : 'text-slate-300 hover:text-emerald-600'
                              }`}
                              title={item.is_paid ? t('markUnpaidTitle') : t('markPaidTitle')}
                            >
                              {item.is_paid ? (
                                <CheckCircle2 className="w-5 h-5" />
                              ) : (
                                <Circle className="w-5 h-5" />
                              )}
                            </button>

                            {/* 2-line clean title + metadata */}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                {isRem ? (
                                  <Bell
                                    className={`w-3.5 h-3.5 shrink-0 ${
                                      item.is_paid ? 'text-slate-400' : 'text-indigo-600'
                                    }`}
                                  />
                                ) : (
                                  <Wallet
                                    className={`w-3.5 h-3.5 shrink-0 ${
                                      item.is_paid ? 'text-slate-400' : 'text-slate-400'
                                    }`}
                                  />
                                )}
                                <span
                                  className={`text-sm font-semibold truncate ${
                                    item.is_paid
                                      ? 'line-through text-slate-400'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {item.title}
                                </span>
                                {isPrivate && (
                                  <span
                                    className="inline-flex items-center text-violet-600 shrink-0"
                                    title={t('visPrivateHint')}
                                  >
                                    <Lock className="w-3 h-3" />
                                  </span>
                                )}
                                {item.is_recurring && item.installment_current && (
                                  <Repeat className="w-3 h-3 text-teal-600 shrink-0 hidden sm:inline" />
                                )}
                              </div>
                              {metaParts.length > 0 && (
                                <p className="text-xs text-slate-500 truncate mt-0.5 pl-5">
                                  {metaParts.join(' · ')}
                                </p>
                              )}
                            </div>

                            {/* Meaningful right column (Amount OR Time / All day) */}
                            <div className="text-right shrink-0 pl-1">
                              {isRem ? (
                                <p
                                  className={`text-xs font-semibold tabular-nums inline-flex items-center gap-1 ${
                                    item.is_paid ? 'text-slate-400' : 'text-indigo-700'
                                  }`}
                                >
                                  {item.event_time ? (
                                    <>
                                      <Clock className="w-3 h-3" />
                                      {item.event_time}
                                    </>
                                  ) : (
                                    t('allDay')
                                  )}
                                </p>
                              ) : (
                                <p
                                  className={`text-sm font-bold tabular-nums ${
                                    item.is_paid ? 'text-emerald-700' : 'text-slate-900'
                                  }`}
                                >
                                  {formatCurrency(item.amount)}
                                </p>
                              )}
                              <p className={`text-[11px] leading-tight mt-0.5 ${status.textClass}`}>
                                {status.label}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
