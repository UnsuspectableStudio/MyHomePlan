import {
  BarChart3,
  Bell,
  CalendarCheck2,
  CalendarDays,
  Coffee,
  Info,
  ListTodo,
  LogOut,
  Plus,
  Settings,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../context/LangContext.jsx';
import { LangSwitch } from './LangSwitch.jsx';

export function Layout({
  activeTab,
  onTabChange,
  onNewExpense,
  alertCount,
  children,
}) {
  const { user, pendingCount, logout } = useAuth();
  const { t } = useLang();
  const isAdmin = user?.role === 'admin';

  const navItems = [
    { id: 'calendar', label: t('navCalendar'), icon: CalendarDays },
    { id: 'agenda', label: t('navAgenda'), icon: ListTodo },
    { id: 'summary', label: t('navSummary'), icon: BarChart3 },
    { id: 'reminders', label: t('navReminders'), icon: Bell, badge: alertCount },
    ...(isAdmin
      ? [{ id: 'users', label: t('navUsers'), icon: Users, badge: pendingCount }]
      : []),
    { id: 'settings', label: t('navSettings'), icon: Settings },
    { id: 'info', label: t('navInfo'), icon: Info },
  ];

  const mobileBottomItems = navItems.filter((i) => i.id !== 'settings' && i.id !== 'info');

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 bg-white border-r border-slate-200/80 sticky top-0 h-screen shrink-0">
        <div className="p-5 flex items-center gap-2.5 border-b border-slate-100">
          <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-xs">
            <CalendarCheck2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-sm font-bold text-slate-900 truncate">MyHomePlan</span>
            <p className="text-[11px] text-slate-500 truncate">{t('appSubtitle')}</p>
          </div>
        </div>

        <div className="p-3 space-y-2.5">
          <button
            type="button"
            onClick={() => onNewExpense()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t('newExpense')}
          </button>
          <div className="flex items-center justify-center">
            <LangSwitch />
          </div>
        </div>

        <nav className="flex-1 px-3 py-1 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4.5 h-4.5 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                      item.id === 'reminders'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2 px-2 py-2 rounded-xl bg-slate-50">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">{user?.name}</p>
              <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              title={t('logout')}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2 max-w-full overflow-hidden">
        <div className="flex items-center gap-2 min-w-0 shrink">
          <div className="w-7.5 h-7.5 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
            <CalendarCheck2 className="w-4 h-4" />
          </div>
          <span className="text-sm font-bold text-slate-900 truncate">MyHomePlan</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <LangSwitch compact />
          <button
            type="button"
            onClick={() => onNewExpense()}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-teal-700 hover:bg-teal-800 text-white cursor-pointer shrink-0"
            title={t('newExpense')}
            aria-label={t('newExpense')}
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onTabChange('info')}
            className={`inline-flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer shrink-0 ${
              activeTab === 'info'
                ? 'bg-teal-50 text-teal-700'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
            title={t('navInfo')}
            aria-label={t('navInfo')}
          >
            <Info className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onTabChange('settings')}
            className={`inline-flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer shrink-0 ${
              activeTab === 'settings'
                ? 'bg-teal-50 text-teal-700'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
            title={t('navSettings')}
            aria-label={t('navSettings')}
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
            title={t('logout')}
            aria-label={t('logout')}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 min-w-0 px-3 sm:px-6 py-4 sm:py-6 pb-28 md:pb-8 max-w-7xl w-full mx-auto flex flex-col">
        <div className="flex-1">{children}</div>
        <footer className="mt-8 pt-4 pb-2 border-t border-slate-200/70 text-center text-xs text-slate-500 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span>
            Another Unsuspectable Tool by{' '}
            <a
              href="https://unsuspectablestudio.firebaseapp.com/en/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-teal-700 hover:text-teal-800 hover:underline transition"
            >
              UnsuspectableStudio
            </a>
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <a
            href="https://ko-fi.com/unsuspectablestudio"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:text-amber-800 hover:underline transition"
          >
            <Coffee className="w-3.5 h-3.5" />
            Support on Ko-fi
          </a>
        </footer>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 px-2 pt-1.5 pb-safe">
        <div className="flex items-center justify-around">
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl min-w-[58px] transition cursor-pointer ${
                  active ? 'text-teal-700' : 'text-slate-500'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.badge > 0 && (
                    <span
                      className={`absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center text-white ${
                        item.id === 'reminders' ? 'bg-rose-600' : 'bg-amber-500'
                      }`}
                    >
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </div>
                <span className={`text-[10px] ${active ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
