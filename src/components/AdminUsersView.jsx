import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Shield,
  ShieldBan,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../context/LangContext.jsx';

export function AdminUsersView() {
  const { user: currentUser, refreshAuth } = useAuth();
  const { t } = useLang();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.adminListUsers();
      setUsers(res.users || []);
    } catch (err) {
      setError(err.message || t('toastLoadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleStatusChange = async (userId, status) => {
    try {
      await api.adminUpdateUser(userId, { status });
      await loadUsers();
      await refreshAuth();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (userId, email) => {
    if (!window.confirm(t('confirmDeleteUser', { email }))) return;
    try {
      await api.adminDeleteUser(userId);
      await loadUsers();
      await refreshAuth();
    } catch (err) {
      setError(err.message);
    }
  };

  const statusBadge = (status) => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
          <CheckCircle2 className="w-3 h-3" />
          {t('userApproved')}
        </span>
      );
    }
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
          <Clock className="w-3 h-3" />
          {t('userPending')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">
        <ShieldBan className="w-3 h-3" />
        {t('userBlocked')}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t('usersTitle')}</h1>
            <p className="text-xs text-slate-500">{t('usersSub')}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">{t('loadingUsers')}</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {users.map((u) => {
              const isSelf = u.id === currentUser?.id;
              return (
                <div
                  key={u.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-900">{u.name}</span>
                      {u.role === 'admin' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold">
                          <Shield className="w-3 h-3" />
                          Admin
                        </span>
                      )}
                      {statusBadge(u.status)}
                      {isSelf && <span className="text-[11px] text-slate-400">{t('youLabel')}</span>}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{u.email}</p>
                  </div>

                  {!isSelf && (
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {u.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(u.id, 'approved')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
                        >
                          {t('btnAuthorize')}
                        </button>
                      )}
                      {u.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(u.id, 'blocked')}
                          className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold transition cursor-pointer"
                        >
                          {t('btnRevoke')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(u.id, u.email)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        title={t('deleteUserTitle')}
                        aria-label={t('deleteUserTitle')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
