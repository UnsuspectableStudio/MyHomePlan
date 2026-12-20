import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { useAuth } from './context/AuthContext.jsx';
import { useLang } from './context/LangContext.jsx';
import { AuthScreen } from './components/AuthScreen.jsx';
import { Layout } from './components/Layout.jsx';
import { CalendarView } from './components/CalendarView.jsx';
import { AgendaView } from './components/AgendaView.jsx';
import { SummaryView } from './components/SummaryView.jsx';
import { RemindersView } from './components/RemindersView.jsx';
import { AdminUsersView } from './components/AdminUsersView.jsx';
import { SettingsView } from './components/SettingsView.jsx';
import { InfoView } from './components/InfoView.jsx';
import { ExpenseModal } from './components/ExpenseModal.jsx';
import { formatCurrency, formatDateIT, getTodayYMD } from './utils/format.js';

export default function App() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLang();
  const now = new Date();

  const [activeTab, setActiveTab] = useState('calendar');
  const [visibilityFilter, setVisibilityFilter] = useState('all'); // all | shared | private
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reminders, setReminders] = useState({ overdue: [], dueSoon: [], totalAlerts: 0 });
  const [refreshTick, setRefreshTick] = useState(0);
  const [toast, setToast] = useState(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [newExpenseDate, setNewExpenseDate] = useState(null);

  // Browser notification permission
  const [notifPerm, setNotifPerm] = useState(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone });
    window.clearTimeout(window.__tmeToastTimer);
    window.__tmeToastTimer = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadData = useCallback(async () => {
    if (!user || user.status !== 'approved') return;
    try {
      const [expRes, remRes, catRes] = await Promise.all([
        api.listExpenses(),
        api.getReminders(),
        api.listCategories(),
      ]);
      setExpenses(expRes.expenses || []);
      setReminders(remRes || { overdue: [], dueSoon: [], totalAlerts: 0 });
      setCategories(catRes.categories || []);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      showToast(err.message || t('toastLoadError'), 'error');
    }
  }, [user, showToast, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Trigger browser notifications once per day for unpaid alerts
  useEffect(() => {
    if (notifPerm !== 'granted' || typeof window === 'undefined' || !('Notification' in window)) {
      return;
    }
    const alerts = [...(reminders.overdue || []), ...(reminders.dueSoon || [])];
    if (alerts.length === 0) return;

    const today = getTodayYMD();
    const storageKey = `tme_notified_${today}`;
    let alreadyNotified = [];
    try {
      alreadyNotified = JSON.parse(localStorage.getItem(storageKey) || '[]');
    } catch {
      alreadyNotified = [];
    }

    const newlyNotified = [...alreadyNotified];
    for (const item of alerts.slice(0, 3)) {
      if (alreadyNotified.includes(item.id)) continue;
      try {
        new Notification(`MyHomePlan: ${item.title}`, {
          body: `${formatCurrency(item.amount)} · Scadenza ${formatDateIT(item.due_date)}`,
          icon: '/icon.svg',
        });
        newlyNotified.push(item.id);
      } catch {
        // ignore notification errors in restricted contexts
      }
    }
    if (newlyNotified.length !== alreadyNotified.length) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(newlyNotified));
      } catch {
        // ignore
      }
    }
  }, [notifPerm, reminders]);

  const handleRequestNotifications = async () => {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      showToast(t('toastNotifOn'));
    } else if (perm === 'denied') {
      showToast(t('toastNotifDenied'), 'error');
    }
  };

  const handleOpenNew = (dateStr = null) => {
    setEditingExpense(null);
    setNewExpenseDate(dateStr || getTodayYMD());
    setModalOpen(true);
  };

  const handleSelectExpense = (expense) => {
    setEditingExpense(expense);
    setNewExpenseDate(null);
    setModalOpen(true);
  };

  const handleSaveExpense = async (payload, id) => {
    if (id) {
      await api.updateExpense(id, payload);
      showToast(t('toastUpdated'));
    } else {
      const res = await api.createExpense(payload);
      showToast(
        res.count > 1
          ? t('toastCreatedMulti', { n: res.count })
          : t('toastCreatedOne')
      );
    }
    await loadData();
  };

  const handleDeleteExpense = async (id, scope) => {
    const res = await api.deleteExpense(id, scope);
    showToast(
      res.deleted > 1 ? t('toastDeletedMulti', { n: res.deleted }) : t('toastDeletedOne')
    );
    await loadData();
  };

  const handleTogglePaid = async (expense) => {
    const nextPaid = !expense.is_paid;
    await api.togglePaid(expense.id, nextPaid);
    showToast(
      nextPaid
        ? t('toastMarkedPaid', { title: expense.title })
        : t('toastReopened', { title: expense.title })
    );
    await loadData();
  };

  const handleSeedExamples = async () => {
    await api.seedExamples();
    showToast(t('toastSeeded'));
    await loadData();
  };

  const handlePrevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const today = new Date();
    setYear(today.getFullYear());
    setMonth(today.getMonth() + 1);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-semibold text-teal-700 animate-pulse">
          {t('loadingApp')}
        </div>
      </div>
    );
  }

  if (!user || user.status !== 'approved') {
    return <AuthScreen />;
  }

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onNewExpense={handleOpenNew}
      alertCount={reminders.totalAlerts || 0}
    >
      {/* Reminder alert banner on Calendar/Agenda if there are unpaid alerts */}
      {(activeTab === 'calendar' || activeTab === 'agenda') && reminders.totalAlerts > 0 && (
        <button
          type="button"
          onClick={() => setActiveTab('reminders')}
          className="w-full mb-4 px-4 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100/80 border border-amber-200 flex items-center justify-between gap-2 text-left transition cursor-pointer"
        >
          <span className="text-xs sm:text-sm font-semibold text-amber-900">
            {t('youHave')} <strong>{reminders.totalAlerts}</strong>{' '}
            {reminders.totalAlerts === 1 ? t('activeAlertSingle') : t('activeAlertPlural')}
            {reminders.overdue.length > 0 && (
              <span className="text-rose-700">
                {' '}
                ({reminders.overdue.length}{' '}
                {reminders.overdue.length === 1
                  ? t('overdueWordSingle')
                  : t('overdueWordPlural')}
                )
              </span>
            )}
          </span>
          <span className="text-xs font-bold text-amber-800 shrink-0 underline">
            {t('seeAll')}
          </span>
        </button>
      )}

      {activeTab === 'calendar' && (
        <CalendarView
          year={year}
          month={month}
          expenses={expenses}
          categories={categories}
          visibilityFilter={visibilityFilter}
          onVisibilityChange={setVisibilityFilter}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onSelectMonthYear={(y, m) => {
            setYear(y);
            setMonth(m);
          }}
          onGoToday={handleGoToday}
          onSelectExpense={handleSelectExpense}
          onNewExpense={handleOpenNew}
          onTogglePaid={handleTogglePaid}
          onSeedExamples={handleSeedExamples}
        />
      )}

      {activeTab === 'agenda' && (
        <AgendaView
          expenses={expenses}
          categories={categories}
          visibilityFilter={visibilityFilter}
          onVisibilityChange={setVisibilityFilter}
          onSelectExpense={handleSelectExpense}
          onTogglePaid={handleTogglePaid}
          onNewExpense={handleOpenNew}
        />
      )}

      {activeTab === 'summary' && (
        <SummaryView
          initialYear={year}
          initialMonth={month}
          categories={categories}
          visibilityFilter={visibilityFilter}
          onVisibilityChange={setVisibilityFilter}
          refreshTick={refreshTick}
        />
      )}

      {activeTab === 'reminders' && (
        <RemindersView
          reminders={reminders}
          categories={categories}
          notificationPermission={notifPerm}
          onRequestNotifications={handleRequestNotifications}
          onTogglePaid={handleTogglePaid}
          onSelectExpense={handleSelectExpense}
        />
      )}

      {activeTab === 'users' && user.role === 'admin' && <AdminUsersView />}

      {activeTab === 'settings' && (
        <SettingsView
          categories={categories}
          expenses={expenses}
          currentYear={year}
          onCategoriesChanged={loadData}
          onNotify={(msg) => showToast(msg)}
        />
      )}

      {activeTab === 'info' && <InfoView />}

      <ExpenseModal
        open={modalOpen}
        expense={editingExpense}
        categories={categories}
        initialDate={newExpenseDate}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveExpense}
        onDelete={handleDeleteExpense}
      />

      {/* Toast notification */}
      {toast && (
        <div
          className={`fixed bottom-20 md:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-semibold border transition ${
            toast.tone === 'error'
              ? 'bg-rose-600 text-white border-rose-700'
              : 'bg-slate-900 text-white border-slate-800'
          }`}
        >
          {toast.message}
        </div>
      )}
    </Layout>
  );
}
