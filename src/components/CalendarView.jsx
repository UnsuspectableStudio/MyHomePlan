import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Lock,
  Plus,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { VisibilityFilter } from './VisibilityFilter.jsx';
import {
  formatCurrency,
  getCategoryStyle,
  getExpenseStatus,
  getTodayYMD,
  toYMD,
} from '../utils/format.js';
import { useLang } from '../context/LangContext.jsx';

function buildMonthCells(year, month) {
  const firstOfMonth = new Date(year, month - 1, 1);
  const startWeekday = (firstOfMonth.getDay() + 6) % 7; // Mon=0..Sun=6
  const daysInMonth = new Date(year, month, 0).getDate();
  const prevMonthDays = new Date(year, month - 1, 0).getDate();

  const cells = [];
  for (let i = startWeekday - 1; i >= 0; i--) {
    const dayNum = prevMonthDays - i;
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;
    cells.push({
      ymd: toYMD(prevYear, prevMonth, dayNum),
      dayNum,
      inMonth: false,
      isWeekend: false,
    });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const weekday = (startWeekday + d - 1) % 7; // 5=Sat, 6=Sun
    cells.push({
      ymd: toYMD(year, month, d),
      dayNum: d,
      inMonth: true,
      isWeekend: weekday >= 5,
    });
  }
  const remaining = (7 - (cells.length % 7)) % 7;
  for (let d = 1; d <= remaining; d++) {
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    cells.push({
      ymd: toYMD(nextYear, nextMonth, d),
      dayNum: d,
      inMonth: false,
      isWeekend: false,
    });
  }
  return cells;
}

export function CalendarView({
  year,
  month,
  expenses,
  categories = [],
  visibilityFilter = 'all',
  onVisibilityChange,
  onPrevMonth,
  onNextMonth,
  onSelectMonthYear,
  onGoToday,
  onSelectExpense,
  onNewExpense,
  onTogglePaid,
  onSeedExamples,
}) {
  const { t, months, weekdaysShort, periodicityLabel, formatDateLong } = useLang();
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

  const [selectedDay, setSelectedDay] = useState(today);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Desktop mode: '1m' | '2m' | 'year' (default '1m' for max readability)
  const [desktopMode, setDesktopMode] = useState(() => {
    try {
      const saved = localStorage.getItem('tme_cal_view_mode');
      if (saved === '1m' || saved === '2m' || saved === 'year') return saved;
      return '1m';
    } catch {
      return '1m';
    }
  });

  const [cellMode, setCellMode] = useState(() => {
    try {
      const saved = localStorage.getItem('tme_cal_cell_mode');
      return saved === 'amount' ? 'amount' : 'name';
    } catch {
      return 'name';
    }
  });

  const effectiveMode = isDesktop ? desktopMode : '1m';
  const showTwoMonths = effectiveMode === '2m';
  const showYearView = effectiveMode === 'year';

  const handleSetDesktopMode = (mode) => {
    setDesktopMode(mode);
    try {
      localStorage.setItem('tme_cal_view_mode', mode);
    } catch {
      // ignore
    }
  };

  const handleSetCellMode = (mode) => {
    setCellMode(mode);
    try {
      localStorage.setItem('tme_cal_cell_mode', mode);
    } catch {
      // ignore
    }
  };

  const handleHeaderPrev = () => {
    if (showYearView) onSelectMonthYear?.(year - 1, month);
    else onPrevMonth();
  };

  const handleHeaderNext = () => {
    if (showYearView) onSelectMonthYear?.(year + 1, month);
    else onNextMonth();
  };

  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;

  const yearOptions = useMemo(() => {
    const base = new Date().getFullYear();
    const set = new Set([base - 2, base - 1, base, base + 1, base + 2, year]);
    expenses.forEach((e) => set.add(Number(e.due_date.slice(0, 4))));
    return Array.from(set).sort((a, b) => a - b);
  }, [expenses, year]);

  const visibleMonths = useMemo(() => {
    if (showYearView) {
      return Array.from({ length: 12 }, (_, idx) => ({
        year,
        month: idx + 1,
        prefix: `${year}-${String(idx + 1).padStart(2, '0')}-`,
      }));
    }
    const list = [{ year, month, prefix: `${year}-${String(month).padStart(2, '0')}-` }];
    if (showTwoMonths) {
      list.push({
        year: nextYear,
        month: nextMonth,
        prefix: `${nextYear}-${String(nextMonth).padStart(2, '0')}-`,
      });
    }
    return list;
  }, [year, month, nextYear, nextMonth, showTwoMonths, showYearView]);

  const filteredExpenses = useMemo(() => {
    if (visibilityFilter === 'shared') return expenses.filter((e) => e.visibility !== 'private');
    if (visibilityFilter === 'private') return expenses.filter((e) => e.visibility === 'private');
    return expenses;
  }, [expenses, visibilityFilter]);

  const byDate = useMemo(() => {
    const map = new Map();
    for (const e of filteredExpenses) {
      if (!map.has(e.due_date)) map.set(e.due_date, []);
      map.get(e.due_date).push(e);
    }
    return map;
  }, [filteredExpenses]);

  const visibleTotals = useMemo(() => {
    let total = 0;
    let paid = 0;
    let unpaid = 0;
    let count = 0;
    for (const e of filteredExpenses) {
      if (e.entry_type === 'reminder') continue;
      if (visibleMonths.some((m) => e.due_date.startsWith(m.prefix))) {
        total += Number(e.amount || 0);
        count += 1;
        if (e.is_paid) paid += Number(e.amount || 0);
        else unpaid += Number(e.amount || 0);
      }
    }
    return { total, paid, unpaid, count };
  }, [filteredExpenses, visibleMonths]);

  const selectedDayExpenses = useMemo(() => {
    return filteredExpenses
      .filter((e) => e.due_date === selectedDay)
      .sort((a, b) => (a.event_time || '').localeCompare(b.event_time || '') || a.id - b.id);
  }, [filteredExpenses, selectedDay]);

  const renderMonthCard = (mYear, mMonth, mPrefix) => {
    const cells = buildMonthCells(mYear, mMonth);
    let mTotal = 0;
    let mPaid = 0;
    let mUnpaid = 0;
    for (const e of filteredExpenses) {
      if (e.entry_type === 'reminder') continue;
      if (e.due_date.startsWith(mPrefix)) {
        mTotal += Number(e.amount || 0);
        if (e.is_paid) mPaid += Number(e.amount || 0);
        else mUnpaid += Number(e.amount || 0);
      }
    }

    return (
      <div
        key={`${mYear}-${mMonth}`}
        className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col"
      >
        {/* Month card header with direct prev/next arrows */}
        <div className="px-3 sm:px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevMonth}
              className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition cursor-pointer shrink-0"
              aria-label={t('prevMonth')}
              title={t('prevMonth')}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 px-1 whitespace-nowrap">
              {months[mMonth - 1]} <span className="text-slate-400 font-semibold">{mYear}</span>
            </h3>
            <button
              type="button"
              onClick={onNextMonth}
              className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition cursor-pointer shrink-0"
              aria-label={t('nextMonth')}
              title={t('nextMonth')}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2.5 text-[11px] font-semibold tabular-nums">
            <span className="text-slate-600">
              {t('totShort')}: {formatCurrency(mTotal)}
            </span>
            <span className="text-emerald-700">
              {t('paidShort')}: {formatCurrency(mPaid)}
            </span>
            <span className="text-amber-700">
              {t('leftShort')}: {formatCurrency(mUnpaid)}
            </span>
          </div>
        </div>

        {/* Tile-based calendar grid (MyWorkPlan-inspired) */}
        <div className="p-2 sm:p-2.5">
          {/* Weekday header */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-1.5">
            {weekdaysShort.map((wd, idx) => (
              <div
                key={wd}
                className={`py-1 text-center text-[10px] sm:text-[11px] font-bold uppercase tracking-wide ${
                  idx >= 5 ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Day tiles */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {cells.map((cell) => {
              if (!cell.inMonth) {
                return (
                  <div
                    key={cell.ymd}
                    className={`${
                      showTwoMonths ? 'min-h-[48px] sm:min-h-[82px]' : 'min-h-[52px] sm:min-h-[108px]'
                    } rounded-lg p-1 select-none`}
                    aria-hidden="true"
                  >
                    <span className="text-[10px] font-medium text-slate-300 tabular-nums">
                      {cell.dayNum}
                    </span>
                  </div>
                );
              }

              const dayItems = byDate.get(cell.ymd) || [];
              const isToday = cell.ymd === today;
              const isSelected = cell.ymd === selectedDay;

              const expenseItems = dayItems.filter((i) => i.entry_type !== 'reminder');
              const reminderItems = dayItems.filter((i) => i.entry_type === 'reminder');
              const dayExpenseTotal = expenseItems.reduce((sum, i) => sum + Number(i.amount || 0), 0);

              return (
                <div
                  key={cell.ymd}
                  onClick={() => setSelectedDay(cell.ymd)}
                  onDoubleClick={() => onNewExpense(cell.ymd)}
                  className={`${
                    showTwoMonths ? 'min-h-[52px] sm:min-h-[88px]' : 'min-h-[56px] sm:min-h-[112px]'
                  } rounded-lg border p-1 sm:p-1.5 transition-all flex flex-col cursor-pointer group min-w-0 ${
                    isSelected
                      ? 'bg-teal-50/55 border-teal-400 shadow-xs'
                      : cell.isWeekend
                        ? 'bg-slate-100/75 border-slate-200/70 hover:border-teal-400'
                        : 'bg-white border-slate-200/80 hover:border-teal-400 hover:-translate-y-[1px]'
                  } ${isToday ? 'ring-2 ring-inset ring-teal-600' : ''}`}
                >
                  {/* Day number + daily total (desktop) / quick add */}
                  <div className="flex items-center justify-between gap-0.5 mb-1">
                    <span
                      className={`inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 text-[11px] sm:text-xs font-bold rounded-full tabular-nums shrink-0 ${
                        isToday
                          ? 'bg-teal-700 text-white'
                          : isSelected
                            ? 'text-teal-800'
                            : cell.isWeekend
                              ? 'text-slate-500'
                              : 'text-slate-800'
                      }`}
                    >
                      {cell.dayNum}
                    </span>

                    <div className="flex items-center gap-0.5 min-w-0">
                      {expenseItems.length >= 2 && (
                        <span
                          className="hidden sm:inline text-[9px] font-bold text-slate-500 tabular-nums truncate"
                          title={formatCurrency(dayExpenseTotal)}
                        >
                          {Math.round(dayExpenseTotal)}€
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNewExpense(cell.ymd);
                        }}
                        className="hidden sm:inline-flex opacity-0 group-hover:opacity-100 p-0.5 rounded-md text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition cursor-pointer"
                        title={t('addHereTitle')}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Desktop / Tablet inline expense pills */}
                  <div className="hidden sm:flex flex-col gap-0.5 overflow-hidden mt-auto">
                    {dayItems.slice(0, showTwoMonths ? 3 : 4).map((item) => {
                      const isRem = item.entry_type === 'reminder';
                      const isPrivate = item.visibility === 'private';
                      const cat = getCategoryStyle(item.category, categories);
                      const status = getExpenseStatus(item);
                      const useCustomCatStyle =
                        !isRem &&
                        !item.is_paid &&
                        status.key !== 'overdue' &&
                        status.key !== 'due_today' &&
                        status.key !== 'due_soon';
                      const tooltip = `${isPrivate ? `[${t('visPrivateShort')}] ` : ''}${
                        isRem
                          ? `[${t('reminderBadge')}] ${item.title}${item.event_time ? ` ${t('atTime').toLowerCase()} ${item.event_time}` : ''}`
                          : `${item.title} — ${formatCurrency(item.amount)}${
                              item.is_recurring && item.installment_current
                                ? ` (${t('installmentWord')} ${item.installment_current}/${item.installment_total})`
                                : ''
                            }`
                      }`;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          title={tooltip}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectExpense(item);
                          }}
                          style={useCustomCatStyle ? cat.badgeStyle : undefined}
                          className={`w-full text-left px-1.5 py-0.5 rounded-md border text-[10px] leading-tight transition cursor-pointer truncate ${
                            isPrivate ? 'border-dashed' : ''
                          } ${
                            item.is_paid
                              ? 'bg-emerald-50/90 border-emerald-200/80 text-emerald-800 line-through decoration-emerald-600/60 opacity-85 hover:opacity-100'
                              : isRem
                                ? 'bg-indigo-50 border-indigo-200 text-indigo-800 hover:bg-indigo-100'
                                : status.key === 'overdue'
                                  ? 'bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100'
                                  : status.key === 'due_today' || status.key === 'due_soon'
                                    ? 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                                    : 'hover:brightness-95'
                          }`}
                        >
                          {cellMode === 'amount' ? (
                            <span className="font-bold tabular-nums flex items-center justify-center gap-0.5">
                              {isPrivate && <Lock className="w-2 h-2 shrink-0 opacity-80" />}
                              <span>
                                {isRem
                                  ? item.event_time || t('reminderShort')
                                  : formatCurrency(item.amount)}
                              </span>
                            </span>
                          ) : (
                            <span className="font-semibold truncate flex items-center justify-between gap-1">
                              <span className="inline-flex items-center gap-0.5 min-w-0">
                                {isPrivate && <Lock className="w-2.5 h-2.5 shrink-0 opacity-80" />}
                                {isRem && <Bell className="w-2.5 h-2.5 shrink-0" />}
                                <span className="truncate">
                                  {item.is_recurring && item.installment_current
                                    ? `${item.title} (${item.installment_current}/${item.installment_total})`
                                    : item.title}
                                </span>
                              </span>
                              {/* In spacious 1-month desktop view, also show compact € right-aligned! */}
                              {!showTwoMonths && !isRem && (
                                <span className="font-bold tabular-nums shrink-0 opacity-85">
                                  {Math.round(item.amount)}€
                                </span>
                              )}
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {dayItems.length > (showTwoMonths ? 3 : 4) && (
                      <span className="text-[10px] font-bold text-teal-700 px-1">
                        +{dayItems.length - (showTwoMonths ? 3 : 4)}
                      </span>
                    )}
                  </div>

                  {/* Mobile clean view: dots in "Name" mode, compact daily € in "Amount" mode */}
                  <div className="flex sm:hidden flex-col items-center justify-center mt-auto pt-0.5 gap-0.5">
                    {cellMode === 'amount' && dayExpenseTotal > 0 ? (
                      <>
                        <span
                          className={`text-[9px] font-bold tabular-nums leading-none ${
                            expenseItems.every((i) => i.is_paid)
                              ? 'text-emerald-700'
                              : expenseItems.some((i) => getExpenseStatus(i).key === 'overdue')
                                ? 'text-rose-700'
                                : 'text-teal-800'
                          }`}
                        >
                          {Math.round(dayExpenseTotal)}€
                        </span>
                        {reminderItems.length > 0 && (
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        )}
                      </>
                    ) : (
                      <div className="flex items-center justify-center flex-wrap gap-0.5">
                        {dayItems.slice(0, 4).map((item) => {
                          const isRem = item.entry_type === 'reminder';
                          const status = getExpenseStatus(item);
                          const cat = getCategoryStyle(item.category, categories);
                          const dotClass = item.is_paid
                            ? 'bg-emerald-500'
                            : isRem
                              ? 'bg-indigo-500'
                              : status.key === 'overdue'
                                ? 'bg-rose-500'
                                : status.key === 'due_today' || status.key === 'due_soon'
                                  ? 'bg-amber-500'
                                  : '';
                          return (
                            <span
                              key={item.id}
                              className={`w-1.5 h-1.5 rounded-full ${dotClass}`}
                              style={!dotClass ? cat.dotStyle : undefined}
                            />
                          );
                        })}
                        {dayItems.length > 4 && (
                          <span className="text-[8px] font-bold text-slate-500 leading-none">
                            +{dayItems.length - 4}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderYearGrid = () => {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {visibleMonths.map((m) => {
          const cells = buildMonthCells(m.year, m.month);
          let mTotal = 0;
          let mPaid = 0;
          for (const e of filteredExpenses) {
            if (e.entry_type === 'reminder') continue;
            if (e.due_date.startsWith(m.prefix)) {
              mTotal += Number(e.amount || 0);
              if (e.is_paid) mPaid += Number(e.amount || 0);
            }
          }
          const paidPct = mTotal > 0 ? Math.round((mPaid / mTotal) * 100) : 0;

          return (
            <div
              key={`${m.year}-${m.month}`}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3 flex flex-col hover:border-teal-400 transition"
            >
              <button
                type="button"
                onClick={() => {
                  onSelectMonthYear?.(m.year, m.month);
                  handleSetDesktopMode('1m');
                }}
                className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100 text-left cursor-pointer group"
              >
                <span className="text-sm font-bold text-slate-900 group-hover:text-teal-700 transition">
                  {months[m.month - 1]}
                </span>
                <span className="text-[11px] font-bold tabular-nums text-slate-600">
                  {mTotal > 0 ? formatCurrency(mTotal) : '—'}
                </span>
              </button>

              {mTotal > 0 && (
                <div className="w-full h-1 rounded-full bg-amber-200 overflow-hidden mb-2">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${paidPct}%` }}
                  />
                </div>
              )}

              <div className="grid grid-cols-7 gap-0.5 text-center mb-1">
                {weekdaysShort.map((wd) => (
                  <span key={wd} className="text-[9px] font-bold text-slate-400">
                    {wd.slice(0, 1)}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-0.5">
                {cells.map((cell) => {
                  if (!cell.inMonth) {
                    return <div key={cell.ymd} className="h-6" />;
                  }
                  const dayItems = byDate.get(cell.ymd) || [];
                  const isToday = cell.ymd === today;
                  const isSelected = cell.ymd === selectedDay;

                  let dotClass = '';
                  if (dayItems.length > 0) {
                    if (dayItems.some((i) => !i.is_paid && getExpenseStatus(i).key === 'overdue')) {
                      dotClass = 'bg-rose-500';
                    } else if (dayItems.some((i) => !i.is_paid && i.entry_type === 'reminder')) {
                      dotClass = 'bg-indigo-500';
                    } else if (dayItems.some((i) => !i.is_paid && getExpenseStatus(i).key !== 'upcoming')) {
                      dotClass = 'bg-amber-500';
                    } else if (dayItems.every((i) => i.is_paid)) {
                      dotClass = 'bg-emerald-500';
                    } else {
                      dotClass = 'bg-teal-600';
                    }
                  }

                  return (
                    <button
                      key={cell.ymd}
                      type="button"
                      onClick={() => setSelectedDay(cell.ymd)}
                      className={`h-6 rounded-md text-[10px] font-semibold tabular-nums flex flex-col items-center justify-center transition cursor-pointer ${
                        isToday
                          ? 'bg-teal-700 text-white'
                          : isSelected
                            ? 'bg-teal-100 text-teal-900 ring-1 ring-teal-500'
                            : cell.isWeekend
                              ? 'text-slate-400 hover:bg-slate-100'
                              : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="leading-none">{cell.dayNum}</span>
                      {dotClass && (
                        <span
                          className={`w-1 h-1 rounded-full mt-[1px] ${
                            isToday ? 'bg-white' : dotClass
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-12 md:pb-0">
      {/* Header controls + quick jump + view switches */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Navigation & MyWorkPlan-style quick jump selects */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleHeaderPrev}
                className="p-1.5 sm:p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 transition cursor-pointer"
                aria-label={t('prevMonth')}
              >
                <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
              <button
                type="button"
                onClick={handleHeaderNext}
                className="p-1.5 sm:p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 transition cursor-pointer"
                aria-label={t('nextMonth')}
              >
                <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            {!showYearView && (
              <select
                value={month}
                onChange={(e) => onSelectMonthYear?.(year, Number(e.target.value))}
                aria-label="Month"
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-sm font-bold text-slate-900 outline-none focus:border-teal-600 cursor-pointer"
              >
                {months.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>
            )}

            <select
              value={year}
              onChange={(e) => onSelectMonthYear?.(Number(e.target.value), month)}
              aria-label="Year"
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-sm font-bold text-slate-900 tabular-nums outline-none focus:border-teal-600 cursor-pointer"
            >
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                onGoToday();
                setSelectedDay(getTodayYMD());
              }}
              className="px-3 py-1.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-xs font-bold text-teal-800 transition cursor-pointer"
            >
              {t('today')}
            </button>
          </div>

          {/* Toggle switches: Visibility + Name/Amount + Desktop 1m/2m/Year */}
          <div className="flex items-center gap-2 flex-wrap">
            {onVisibilityChange && (
              <VisibilityFilter value={visibilityFilter} onChange={onVisibilityChange} />
            )}

            {!showYearView && (
              <div
                className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/70"
                role="group"
                aria-label="Cell display mode"
              >
                <button
                  type="button"
                  onClick={() => handleSetCellMode('name')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    cellMode === 'name'
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('cellName')}
                </button>
                <button
                  type="button"
                  onClick={() => handleSetCellMode('amount')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    cellMode === 'amount'
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('cellAmount')}
                </button>
              </div>
            )}

            {/* View selector: DESKTOP ONLY (mobile is always 1 month!) */}
            <div
              className="hidden md:inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/70"
              role="group"
              aria-label="Calendar view mode"
            >
              <button
                type="button"
                onClick={() => handleSetDesktopMode('1m')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  desktopMode === '1m'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('oneMonth')}
              </button>
              <button
                type="button"
                onClick={() => handleSetDesktopMode('2m')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  desktopMode === '2m'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('twoMonths')}
              </button>
              <button
                type="button"
                onClick={() => handleSetDesktopMode('year')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  desktopMode === 'year'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('yearView')}
              </button>
            </div>
          </div>
        </div>

        {/* Period KPIs */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-3 pt-0.5">
          <div className="px-2.5 sm:px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70 min-w-0">
            <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 truncate">
              {showYearView
                ? `${t('totalYear')} ${year}`
                : showTwoMonths
                  ? t('totalTwoMonths')
                  : t('totalMonth')}
            </p>
            <p className="text-xs sm:text-base font-bold text-slate-900 tabular-nums whitespace-nowrap">
              {formatCurrency(visibleTotals.total)}
            </p>
          </div>
          <div className="px-2.5 sm:px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/70 min-w-0">
            <p className="text-[10px] sm:text-[11px] font-medium text-emerald-700 truncate">
              {t('paid')}
            </p>
            <p className="text-xs sm:text-base font-bold text-emerald-800 tabular-nums whitespace-nowrap">
              {formatCurrency(visibleTotals.paid)}
            </p>
          </div>
          <div className="px-2.5 sm:px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200/70 min-w-0">
            <p className="text-[10px] sm:text-[11px] font-medium text-amber-700 truncate">
              {t('unpaid')}
            </p>
            <p className="text-xs sm:text-base font-bold text-amber-800 tabular-nums whitespace-nowrap">
              {formatCurrency(visibleTotals.unpaid)}
            </p>
          </div>
        </div>

        {/* Compact color legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-500 pt-0.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {t('statusPaid')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            {t('dueSoonSection')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            {t('overdueTitle')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
            {t('reminderBadge')}
          </span>
          <span className="inline-flex items-center gap-1 text-violet-700">
            <Lock className="w-3 h-3" />
            {t('visPrivateShort')}
          </span>
        </div>
      </div>

      {/* Empty DB hint */}
      {expenses.length === 0 && (
        <div className="bg-gradient-to-r from-teal-50 to-emerald-50 rounded-2xl border border-teal-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-teal-900">{t('emptyTitle')}</p>
            <p className="text-xs text-teal-800/80 mt-0.5">{t('emptyDesc')}</p>
          </div>
          <button
            type="button"
            onClick={onSeedExamples}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shrink-0 transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {t('loadExamples')}
          </button>
        </div>
      )}

      {/* Calendar View Body */}
      {showYearView ? (
        renderYearGrid()
      ) : (
        <div className={showTwoMonths ? 'grid grid-cols-1 xl:grid-cols-2 gap-4' : 'block'}>
          {visibleMonths.map((m) => renderMonthCard(m.year, m.month, m.prefix))}
        </div>
      )}

      {/* Selected Day Panel — Professional Agenda-style rows */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">
              {t('selectedDay')}
            </p>
            <h3 className="text-base font-bold text-slate-900 capitalize">
              {formatDateLong(selectedDay)}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNewExpense(selectedDay)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            {t('addHereBtn')}
          </button>
        </div>

        {selectedDayExpenses.length === 0 ? (
          <p className="text-sm text-slate-500 px-4 py-6 text-center">{t('noItemsDay')}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {selectedDayExpenses.map((item) => {
              const isRem = item.entry_type === 'reminder';
              const cat = getCategoryStyle(item.category, categories);
              const status = statusInfo(item);
              const stripeColor = item.is_paid
                ? '#10b981'
                : isRem
                  ? '#6366f1'
                  : status.key === 'overdue'
                    ? '#e11d48'
                    : cat.color;

              const metaParts = [];
              if (item.visibility === 'private') metaParts.push(t('visPrivateShort'));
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
                  className={`border-l-4 px-4 py-3 flex items-center gap-3 transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-inset focus:ring-teal-500 ${
                    isRem && !item.is_paid
                      ? 'bg-indigo-50/20 hover:bg-indigo-50/50'
                      : 'hover:bg-slate-50/80'
                  }`}
                >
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

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isRem ? (
                        <Bell
                          className={`w-3.5 h-3.5 shrink-0 ${
                            item.is_paid ? 'text-slate-400' : 'text-indigo-600'
                          }`}
                        />
                      ) : (
                        <Wallet className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      )}
                      <span
                        className={`text-sm font-semibold truncate ${
                          item.is_paid ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </span>
                      {item.visibility === 'private' && (
                        <span
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-violet-700 shrink-0"
                          title={t('visPrivateHint')}
                        >
                          <Lock className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    {metaParts.length > 0 && (
                      <p className="text-xs text-slate-500 truncate mt-0.5 pl-5">
                        {metaParts.join(' · ')}
                      </p>
                    )}
                  </div>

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
        )}
      </div>

      {/* Mobile fixed month scroll bar above bottom navigation (always 1 month!) */}
      <div
        className="md:hidden fixed left-0 right-0 bottom-[60px] z-20 bg-white/95 backdrop-blur border-t border-slate-200 shadow-sm px-3 py-1.5 flex items-center justify-between gap-2"
        role="group"
        aria-label={`${t('prevMonth')} / ${t('nextMonth')}`}
      >
        <button
          type="button"
          onClick={onPrevMonth}
          className="inline-flex items-center justify-center w-9 h-8 rounded-xl border border-slate-200 bg-slate-50 active:bg-slate-200 text-slate-700 shrink-0 cursor-pointer"
          aria-label={t('prevMonth')}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold text-slate-800 truncate">
            {months[month - 1]} {year}
          </span>
          <button
            type="button"
            onClick={() => {
              onGoToday();
              setSelectedDay(getTodayYMD());
            }}
            className="px-2 py-0.5 rounded-lg border border-teal-200 bg-teal-50 text-[11px] font-bold text-teal-800 shrink-0 cursor-pointer"
          >
            {t('today')}
          </button>
        </div>

        <button
          type="button"
          onClick={onNextMonth}
          className="inline-flex items-center justify-center w-9 h-8 rounded-xl border border-slate-200 bg-slate-50 active:bg-slate-200 text-slate-700 shrink-0 cursor-pointer"
          aria-label={t('nextMonth')}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
