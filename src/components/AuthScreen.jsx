import { useEffect, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Coffee,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../context/LangContext.jsx';
import { LangSwitch } from './LangSwitch.jsx';
import { api } from '../api.js';

export function AuthScreen() {
  const { user, needsAdmin, login, register, logout, refreshAuth } = useAuth();
  const { t, lang } = useLang();
  const [resentMsg, setResentMsg] = useState('');
  const [mode, setMode] = useState(needsAdmin ? 'register' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetMsg, setResetMsg] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Handle Firebase Auth action links (?mode=verifyEmail&oobCode=... or ?mode=resetPassword&oobCode=...)
  const [actionState, setActionState] = useState({ mode: null, status: 'idle', message: '', oobCode: null });
  const [newResetPassword, setNewResetPassword] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlMode = params.get('mode');
    const oobCode = params.get('oobCode');
    if (!urlMode || !oobCode) return;

    if (urlMode === 'verifyEmail') {
      setActionState({ mode: 'verifyEmail', status: 'loading', message: '', oobCode });
      api
        .applyEmailVerificationCode(oobCode)
        .then(async () => {
          setActionState({
            mode: 'verifyEmail',
            status: 'success',
            message:
              lang === 'en'
                ? 'Email verified successfully! You can now access MyHomePlan.'
                : 'Email verificata con successo! Ora puoi accedere a MyHomePlan.',
            oobCode: null,
          });
          window.history.replaceState({}, document.title, window.location.pathname);
          await refreshAuth();
        })
        .catch(() => {
          setActionState({
            mode: 'verifyEmail',
            status: 'error',
            message:
              lang === 'en'
                ? 'The verification link is invalid or expired. Please request a new one.'
                : 'Il link di verifica non è valido o è scaduto. Richiedi una nuova email.',
            oobCode: null,
          });
        });
    } else if (urlMode === 'resetPassword') {
      setActionState({ mode: 'resetPassword', status: 'loading', message: '', oobCode });
      api
        .verifyResetCode(oobCode)
        .then(() => {
          setActionState({ mode: 'resetPassword', status: 'ready', message: '', oobCode });
        })
        .catch(() => {
          setActionState({
            mode: 'resetPassword',
            status: 'error',
            message:
              lang === 'en'
                ? 'The password reset link is invalid or expired. Please request a new one.'
                : 'Il link per reimpostare la password non è valido o è scaduto. Richiedine un altro.',
            oobCode: null,
          });
        });
    }
  }, [lang, refreshAuth]);

  // Dedicated mobile-friendly screen for in-app password reset link
  if (actionState.mode === 'resetPassword' && actionState.status === 'ready') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-50 via-slate-50 to-emerald-50 flex flex-col items-center justify-center p-4 sm:p-6 gap-4">
        <div className="w-full max-w-md flex justify-end">
          <LangSwitch />
        </div>
        <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-xl p-6 sm:p-8">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mb-4">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 text-center">
            {lang === 'en' ? 'Set a new password' : 'Imposta una nuova password'}
          </h1>
          <form
            className="mt-5 space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              setSubmitting(true);
              try {
                await api.confirmResetPassword(actionState.oobCode, newResetPassword);
                setActionState({
                  mode: 'resetPassword',
                  status: 'success',
                  message:
                    lang === 'en'
                      ? 'Password updated! You can now sign in with your new password.'
                      : 'Password aggiornata! Ora puoi accedere con la nuova password.',
                  oobCode: null,
                });
                window.history.replaceState({}, document.title, window.location.pathname);
              } catch (err) {
                setError(err.message || t('opFailed'));
              } finally {
                setSubmitting(false);
              }
            }}
          >
            <div className="relative">
              <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <label htmlFor="auth-reset-password" className="sr-only">
                {t('password')}
              </label>
              <input
                id="auth-reset-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={newResetPassword}
                onChange={(e) => setNewResetPassword(e.target.value)}
                placeholder={t('passwordPlaceholderReg')}
                className="w-full pl-11 pr-11 py-3.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 outline-none text-base"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                title={showPassword ? t('hidePassword') : t('showPassword')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-lg text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm font-medium text-rose-700">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-semibold cursor-pointer"
            >
              {submitting ? t('pleaseWait') : lang === 'en' ? 'Save new password' : 'Salva nuova password'}
            </button>
          </form>
        </div>
        <footer className="mt-2 text-center text-xs text-slate-500 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span>
            Another Unsuspectable Tool by{' '}
            <a
              href="https://unsuspectablestudio.firebaseapp.com/en/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-teal-700 hover:underline"
            >
              UnsuspectableStudio
            </a>
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <a
            href="https://ko-fi.com/unsuspectablestudio"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline"
          >
            <Coffee className="w-3.5 h-3.5" />
            Support on Ko-fi
          </a>
        </footer>
      </div>
    );
  }

  // Logged in but waiting for admin approval or blocked
  if (user && user.status !== 'approved') {
    const isPending = user.status === 'pending';
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-50 via-slate-50 to-emerald-50 flex flex-col items-center justify-center p-4 sm:p-6 gap-4">
        <div className="w-full max-w-md flex justify-end sm:fixed sm:top-4 sm:right-4 sm:w-auto z-20">
          <LangSwitch />
        </div>
        <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/50 p-6 sm:p-8 text-center">
          <div
            className={`mx-auto w-14 h-14 rounded-2xl flex items-center justify-center mb-4 ${
              isPending ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'
            }`}
          >
            {isPending ? <Clock className="w-7 h-7" /> : <ShieldAlert className="w-7 h-7" />}
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            {isPending ? t('pendingTitle') : t('blockedTitle')}
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            {isPending ? (
              <>
                {t('pendingDescPre')} <strong>{user.name}</strong>! {t('pendingDescMid')}{' '}
                <span className="font-medium text-slate-800">{user.email}</span>{' '}
                {t('pendingDescPost')}
              </>
            ) : (
              <>
                {t('blockedDescPre')} <strong>{user.email}</strong> {t('blockedDescPost')}
              </>
            )}
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            {user.emailVerified === false && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 text-left">
                {lang === 'en'
                  ? 'Please verify your email address first by clicking the link we sent to your inbox, then press Check approval status.'
                  : 'Verifica prima il tuo indirizzo email cliccando il link che ti abbiamo inviato, poi premi Controlla stato autorizzazione.'}
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await api.resendVerificationEmail();
                      setResentMsg(
                        lang === 'en' ? 'Verification email sent!' : 'Email di verifica inviata!'
                      );
                    } catch (err) {
                      setResentMsg(err.message);
                    }
                  }}
                  className="block mt-2 font-bold text-amber-900 underline cursor-pointer"
                >
                  {lang === 'en' ? 'Resend verification email' : 'Reinvia email di verifica'}
                </button>
                {resentMsg && <span className="block mt-1 font-semibold">{resentMsg}</span>}
              </div>
            )}
            {isPending && (
              <button
                type="button"
                onClick={() => refreshAuth()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                {t('checkApproval')}
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              {t('logoutSwitch')}
            </button>
          </div>
        </div>

        <footer className="mt-4 text-center text-xs text-slate-500 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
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
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      setError(err.message || t('opFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-slate-50 to-sky-50 flex flex-col items-center justify-center p-4 gap-3">
      <div className="w-full max-w-4xl flex justify-end sm:fixed sm:top-4 sm:right-4 sm:w-auto z-20">
        <LangSwitch />
      </div>
      <div className="w-full max-w-4xl grid md:grid-cols-5 bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/60 overflow-hidden">
        {/* Left brand panel */}
        <div className="md:col-span-2 bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-700 text-white p-7 md:p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center">
                <CalendarCheck2 className="w-6 h-6 text-teal-100" />
              </div>
              <span className="text-lg font-bold tracking-tight">MyHomePlan</span>
            </div>

            <p className="text-2xl font-bold leading-snug mt-6">{t('brandTagline')}</p>
            <p className="text-sm text-teal-100/90 mt-3 leading-relaxed">{t('brandDesc')}</p>
          </div>

          <div className="mt-8 space-y-2.5 text-xs text-teal-50/90">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-200 shrink-0" />
              <span>{t('brandFeat1')}</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-200 shrink-0" />
              <span>{t('brandFeat2')}</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-200 shrink-0" />
              <span>{t('brandFeat3')}</span>
            </div>
          </div>
        </div>

        {/* Right form panel */}
        <div className="md:col-span-3 p-6 sm:p-8 md:p-10 flex flex-col justify-center">
          <div className="flex gap-1 p-1 rounded-xl bg-slate-100 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setResetMsg('');
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('tabLogin')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setResetMsg('');
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('tabRegister')}
            </button>
          </div>

          {actionState.message && (
            <div
              className={`mb-4 p-3 rounded-xl border text-xs font-medium flex items-start gap-2 ${
                actionState.status === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {actionState.status === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}
              <span>{actionState.message}</span>
            </div>
          )}

          {needsAdmin && (
            <div className="mb-4 p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-800 leading-relaxed">
              <strong>{t('firstSetupTitle')}</strong> {t('firstSetupDesc')}
            </div>
          )}

          {!needsAdmin && mode === 'register' && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 leading-relaxed">
              {t('newUsersNotice')}
            </div>
          )}

          <h1 className="text-xl font-bold text-slate-900">
            {mode === 'login' ? t('welcomeBack') : t('createAccount')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {mode === 'login' ? t('loginSub') : t('registerSub')}
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t('fullName')}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('fullNamePlaceholder')}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 outline-none text-sm transition"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1.5">{t('email')}</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('emailPlaceholder')}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 outline-none text-sm transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
                  {t('password')}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    disabled={resetLoading}
                    onClick={async () => {
                      setError('');
                      setResetMsg('');
                      if (!email.trim() || !email.includes('@')) {
                        setError(t('resetEnterEmail'));
                        return;
                      }
                      setResetLoading(true);
                      try {
                        await api.resetPassword(email);
                        setResetMsg(t('resetSent'));
                      } catch (err) {
                        setError(err.message || t('opFailed'));
                      } finally {
                        setResetLoading(false);
                      }
                    }}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline cursor-pointer disabled:opacity-60"
                  >
                    {resetLoading ? t('resetSending') : t('forgotPassword')}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'register' ? t('passwordPlaceholderReg') : t('passwordPlaceholderLogin')
                  }
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 outline-none text-sm transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                  title={showPassword ? t('hidePassword') : t('showPassword')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {resetMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
                {resetMsg}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
            >
              {submitting
                ? t('pleaseWait')
                : mode === 'login'
                  ? t('btnLogin')
                  : needsAdmin
                    ? t('btnCreateAdmin')
                    : t('btnRegister')}
            </button>
          </form>
        </div>
      </div>

      <footer className="mt-4 text-center text-xs text-slate-500 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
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
    </div>
  );
}
