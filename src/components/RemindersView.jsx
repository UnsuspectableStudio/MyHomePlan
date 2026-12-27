import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  Lock,
  Repeat,
} from 'lucide-react';
import {
  formatCurrency,
  formatDateIT,
  getCategoryStyle,
} from '../utils/format.js';
import { useLang } from '../context/LangContext.jsx';

export function RemindersView({
  reminders,
  categories = [],
  notificationPermission,
  onRequestNotifications,
  onTogglePaid,
  onSelectExpense,
}) {
  const { t } = useLang();
  const overdue = reminders?.overdue || [];
  const dueSoon = reminders?.dueSoon || [];

  const renderCard = (item, isOverdue) => {
    const isRem = item.entry_type === 'reminder';
    const cat = getCategoryStyle(item.category, categories);
    const absDays = Math.abs(item.days_left);
    const unit = absDays === 1 ? t('daySingle') : t('dayPlural');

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
        className={`p-4 rounded-2xl border transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 focus:outline-none focus:ring-2 focus:ring-teal-500 ${
          isOverdue
            ? 'bg-rose-50/50 border-rose-200 hover:border-rose-300'
            : isRem
              ? 'bg-indigo-50/40 border-indigo-200 hover:border-indigo-300'
              : 'bg-amber-50/40 border-amber-200 hover:border-amber-300'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            {isRem && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                <Bell className="w-2.5 h-2.5" />
                {t('reminderBadge')}
              </span>
            )}
            <span className="text-sm font-bold text-slate-900">{item.title}</span>
            {item.visibility === 'private' && (
              <span
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-violet-50 text-violet-700 border border-violet-200 text-[10px] font-semibold"
                title={t('visPrivateHint')}
              >
                <Lock className="w-2.5 h-2.5" />
                {t('visPrivateShort')}
              </span>
            )}
            {item.is_recurring && item.installment_current && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700">
                <Repeat className="w-2.5 h-2.5" />
                {item.installment_current}/{item.installment_total}
              </span>
            )}
            <span
              className="px-1.5 py-0.5 rounded-md border text-[10px] font-semibold"
              style={cat.badgeStyle}
            >
              {item.category}
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1 tabular-nums">
            {t('dateLabel')}: <strong>{formatDateIT(item.due_date)}</strong>
            {isRem && item.event_time ? ` · ${t('atTime')} ${item.event_time}` : ''} ·{' '}
            <span className={isOverdue ? 'text-rose-700 font-semibold' : 'text-amber-800 font-semibold'}>
              {isOverdue
                ? t('overdueAgo', { n: absDays, unit })
                : item.days_left === 0
                  ? `${t('statusToday')}!`
                  : t('inTime', { n: item.days_left, unit })}
            </span>
          </p>
          {item.note && <p className="text-xs text-slate-500 mt-0.5 truncate">{item.note}</p>}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          {!isRem && (
            <span className="text-base font-bold text-slate-900 tabular-nums">
              {formatCurrency(item.amount)}
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePaid(item);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {isRem ? t('btnCompleted') : t('btnMarkPaid')}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header + Browser Notifications card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{t('remindersTitle')}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{t('remindersSub')}</p>
        </div>

        {notificationPermission !== 'unsupported' && (
          <button
            type="button"
            onClick={onRequestNotifications}
            disabled={notificationPermission === 'granted'}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer shrink-0 ${
              notificationPermission === 'granted'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                : 'bg-teal-700 hover:bg-teal-800 text-white'
            }`}
          >
            {notificationPermission === 'granted' ? (
              <>
                <BellRing className="w-4 h-4" />
                {t('notifActive')}
              </>
            ) : (
              <>
                <Bell className="w-4 h-4" />
                {t('notifEnable')}
              </>
            )}
          </button>
        )}
      </div>

      {overdue.length === 0 && dueSoon.length === 0 && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-10 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">{t('allClearTitle')}</h3>
          <p className="text-xs text-slate-500 mt-1">{t('allClearDesc')}</p>
        </div>
      )}

      {/* Overdue */}
      {overdue.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-rose-700 flex items-center gap-1.5 px-1">
            <AlertTriangle className="w-4 h-4" />
            {t('overdueSection')} ({overdue.length})
          </h3>
          {overdue.map((item) => renderCard(item, true))}
        </div>
      )}

      {/* Due soon */}
      {dueSoon.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-amber-700 flex items-center gap-1.5 px-1">
            <Clock className="w-4 h-4" />
            {t('dueSoonSection')} ({dueSoon.length})
          </h3>
          {dueSoon.map((item) => renderCard(item, false))}
        </div>
      )}
    </div>
  );
}
