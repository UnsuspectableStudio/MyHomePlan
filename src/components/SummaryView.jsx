import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Wallet,
} from 'lucide-react';
import { api } from '../api.js';
import { formatCurrency, getCategoryStyle } from '../utils/format.js';
import { useLang } from '../context/LangContext.jsx';
import { VisibilityFilter } from './VisibilityFilter.jsx';

export function SummaryView({
  initialYear,
  initialMonth,
  categories = [],
  visibilityFilter = 'all',
  onVisibilityChange,
  refreshTick,
}) {
  const { t, months, monthsShort } = useLang();
  const [year, setYear] = useState(initialYear);
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getSummary(year, visibilityFilter)
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year, visibilityFilter, refreshTick]);

  const monthStats = data?.months?.[selectedMonth - 1] || {
    month: selectedMonth,
    total: 0,
    paid: 0,
    unpaid: 0,
    overdue: 0,
    count: 0,
    paidCount: 0,
  };

  const yearTotals = data?.totals || {
    total: 0,
    paid: 0,
    unpaid: 0,
    overdue: 0,
    count: 0,
    paidCount: 0,
  };

  const yearPct = yearTotals.total > 0 ? Math.round((yearTotals.paid / yearTotals.total) * 100) : 0;
  const maxMonthTotal = Math.max(1, ...(data?.months || []).map((m) => m.total));

  return (
    <div className="space-y-4">
      {/* Year selector */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{t('summaryTitle')}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{t('summarySub')}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onVisibilityChange && (
            <VisibilityFilter value={visibilityFilter} onChange={onVisibilityChange} />
          )}
          <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setYear((y) => y - 1)}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
            aria-label={t('prevYear')}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-4 py-1.5 rounded-xl bg-slate-100 text-sm font-bold text-slate-900 tabular-nums">
            {year}
          </span>
          <button
            type="button"
            onClick={() => setYear((y) => y + 1)}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
            aria-label={t('nextYear')}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          </div>
        </div>
      </div>

      {/* Annual KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              {t('totalYear')} {year}
            </span>
            <Wallet className="w-4 h-4 text-teal-700" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-2">
            {formatCurrency(yearTotals.total)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {yearTotals.paidCount}/{yearTotals.count} {t('paidCountSuffix')} ({yearPct}%)
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700">
              {t('paidYear')} ({year})
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-emerald-800 tabular-nums mt-2">
            {formatCurrency(yearTotals.paid)}
          </p>
          <div className="w-full h-1.5 rounded-full bg-emerald-100 mt-2 overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all"
              style={{ width: `${yearPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200/80 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700">
              {t('unpaidYear')} ({year})
            </span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-amber-800 tabular-nums mt-2">
            {formatCurrency(yearTotals.unpaid)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {yearTotals.count - yearTotals.paidCount} {t('openItems')}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-rose-200/80 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700">{t('overdueTitle')}</span>
            <AlertCircle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-rose-800 tabular-nums mt-2">
            {formatCurrency(yearTotals.overdue)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{t('overdueSub')}</p>
        </div>
      </div>

      {/* Monthly Focus Card + Interactive Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Interactive 12-month bar chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-bold text-slate-900">
              {t('monthlyTrend')} {year}
            </h3>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                {t('legendPaid')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
                {t('legendUnpaid')}
              </span>
            </div>
          </div>

          {loading ? (
            <div className="h-52 flex items-center justify-center text-sm text-slate-400">
              {t('loadingData')}
            </div>
          ) : (
            <div className="grid grid-cols-12 gap-1 sm:gap-2.5 items-end h-52 pt-4">
              {(data?.months || []).map((m) => {
                const paidHeight = (m.paid / maxMonthTotal) * 100;
                const unpaidHeight = (m.unpaid / maxMonthTotal) * 100;
                const isSelected = m.month === selectedMonth;
                return (
                  <button
                    key={m.month}
                    type="button"
                    onClick={() => setSelectedMonth(m.month)}
                    className={`h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer rounded-lg p-0.5 transition ${
                      isSelected ? 'bg-teal-50/70 ring-1 ring-teal-300' : 'hover:bg-slate-50'
                    }`}
                    title={`${months[m.month - 1]}: ${formatCurrency(m.total)} (${t('paid')} ${formatCurrency(m.paid)}, ${t('unpaid')} ${formatCurrency(m.unpaid)})`}
                  >
                    <div className="w-full max-w-[30px] flex-1 flex flex-col justify-end overflow-hidden rounded-t-md">
                      {m.unpaid > 0 && (
                        <div
                          className="w-full bg-amber-400 group-hover:bg-amber-500 transition-all"
                          style={{ height: `${Math.max(unpaidHeight, 2)}%` }}
                        />
                      )}
                      {m.paid > 0 && (
                        <div
                          className="w-full bg-emerald-500 group-hover:bg-emerald-600 transition-all"
                          style={{ height: `${Math.max(paidHeight, 2)}%` }}
                        />
                      )}
                    </div>
                    <span
                      className={`text-[9px] sm:text-[11px] font-semibold ${
                        isSelected ? 'text-teal-800' : 'text-slate-500'
                      }`}
                    >
                      {monthsShort[m.month - 1]}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Month Detail */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                  {t('focusMonth')}
                </p>
                <h3 className="text-lg font-bold text-slate-900">
                  {months[selectedMonth - 1]} {year}
                </h3>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => (m === 1 ? 12 : m - 1))}
                  aria-label={t('prevMonth')}
                  title={t('prevMonth')}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => (m === 12 ? 1 : m + 1))}
                  aria-label={t('nextMonth')}
                  title={t('nextMonth')}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2.5 mt-4">
              <div className="p-3 rounded-xl bg-slate-50 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">{t('totalMonth')}</span>
                <span className="text-base font-bold text-slate-900 tabular-nums">
                  {formatCurrency(monthStats.total)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-700">{t('legendPaid')}</span>
                <span className="text-base font-bold text-emerald-800 tabular-nums">
                  {formatCurrency(monthStats.paid)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 flex items-center justify-between">
                <span className="text-xs font-medium text-amber-700">{t('stillToPay')}</span>
                <span className="text-base font-bold text-amber-800 tabular-nums">
                  {formatCurrency(monthStats.unpaid)}
                </span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 mt-4">
            {t('focusHint', { paid: monthStats.paidCount, total: monthStats.count })}
          </p>
        </div>
      </div>

      {/* Category breakdown + Full 12-month table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Categories */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            {t('byCategory')} ({year})
          </h3>
          {!data?.categories?.length ? (
            <p className="text-xs text-slate-500 py-4">{t('noExpensesYear', { year })}</p>
          ) : (
            <div className="space-y-3">
              {data.categories.map((c) => {
                const cat = getCategoryStyle(c.category, categories);
                const pct = yearTotals.total > 0 ? Math.round((c.total / yearTotals.total) * 100) : 0;
                return (
                  <div key={c.category}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full" style={cat.dotStyle} />
                        {c.category}
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {formatCurrency(c.total)}{' '}
                        <span className="text-slate-400 font-medium">({pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Monthly breakdown table */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
            <h3 className="text-sm font-bold text-slate-900">
              {t('monthlyDetail')} {year}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 uppercase">
                  <th className="text-left px-4 py-2.5">{t('colMonth')}</th>
                  <th className="text-right px-3 py-2.5">{t('colTotal')}</th>
                  <th className="text-right px-3 py-2.5 text-emerald-700">{t('colPaid')}</th>
                  <th className="text-right px-3 py-2.5 text-amber-700">{t('colUnpaid')}</th>
                  <th className="text-right px-4 py-2.5 hidden sm:table-cell">{t('colItems')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.months || []).map((m) => (
                  <tr
                    key={m.month}
                    onClick={() => setSelectedMonth(m.month)}
                    className={`cursor-pointer transition ${
                      m.month === selectedMonth ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-4 py-2.5 font-semibold text-slate-800">
                      {months[m.month - 1]}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(m.total)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-emerald-700">
                      {formatCurrency(m.paid)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-amber-700">
                      {formatCurrency(m.unpaid)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs text-slate-500 tabular-nums hidden sm:table-cell">
                      {m.paidCount}/{m.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
