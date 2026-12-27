import { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Mail,
  Save,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../api.js';
import { useLang } from '../context/LangContext.jsx';
import { DEFAULT_NOTIFICATION_CONFIG } from '../services/notifyAdmin.js';

export function AdminNotificationsCard({ onNotify }) {
  const { lang } = useLang();
  const isEn = lang === 'en';

  const [cfg, setCfg] = useState(DEFAULT_NOTIFICATION_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'ok'|'err', text }

  useEffect(() => {
    let active = true;
    api
      .getNotificationConfig()
      .then((res) => {
        if (active && res) setCfg(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      await api.saveNotificationConfig(cfg);
      const msg = isEn
        ? 'Notification settings saved!'
        : 'Impostazioni notifiche salvate!';
      setFeedback({ type: 'ok', text: msg });
      onNotify?.(msg);
    } catch (err) {
      setFeedback({ type: 'err', text: err.message || 'Errore salvataggio.' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setFeedback(null);
    setTesting(true);
    try {
      await api.testNotificationConfig(cfg);
      setFeedback({
        type: 'ok',
        text: isEn
          ? 'Test notification sent! Check your inbox.'
          : 'Notifica di test inviata! Controlla la tua email (anche Spam).',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message || 'Errore test.' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {isEn
                ? 'New user approval email (Admin)'
                : 'Email di avviso nuovo utente (Admin)'}
            </h3>
            <p className="text-xs text-slate-500">
              {isEn
                ? 'Automatically notified after a new user verifies their email address.'
                : 'Invia una mail automatica dopo che un nuovo utente ha confermato il proprio indirizzo email.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setGuideOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <BookOpen className="w-3.5 h-3.5" />
          {isEn ? 'Setup guide' : 'Guida configurazione'}
          {guideOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Collapsible Setup Guide */}
      {guideOpen && (
        <div className="rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4 text-xs text-slate-700 space-y-3 leading-relaxed">
          <p className="font-bold text-teal-900 text-sm">
            {isEn ? 'How to configure notifications (free Spark plan)' : 'Come configurare le notifiche (gratis su piano Spark)'}
          </p>

          <div className="space-y-1.5">
            <p className="font-bold text-slate-900">1. EmailJS (consigliato — 200 email/mese gratis, nessuna carta)</p>
            <ol className="list-decimal list-inside space-y-1 text-slate-600">
              <li>
                {isEn
                  ? 'Sign up free at emailjs.com and go to Email Services → Add New Service → connect Gmail.'
                  : 'Registrati gratis su emailjs.com e vai su Email Services → Add New Service → collega Gmail.'}
              </li>
              <li>
                {isEn
                  ? 'Copy the Service ID (e.g. service_xxxxxxx) into the field below.'
                  : 'Copia il Service ID (es. service_xxxxxxx) nel campo qui sotto.'}
              </li>
              <li>
                {isEn
                  ? 'Go to Email Templates → Create New Template. You can use these variables:'
                  : 'Vai su Email Templates → Create New Template. Puoi usare queste variabili:'}
                <div className="mt-1 p-2 rounded-lg bg-white border border-slate-200 font-mono text-[11px] text-teal-900 break-all">
                  To: {'{{to_email}}'} | Subject: {'{{subject}}'}<br />
                  Body: {'{{message}}'} — {'{{user_name}}'} ({'{{user_email}}'}) — {'{{app_url}}'}
                </div>
              </li>
              <li>
                {isEn
                  ? 'Copy the Template ID (template_xxxxxxx) and go to Account → General → copy the Public Key.'
                  : 'Copia il Template ID (template_xxxxxxx) e da Account → General copia la Public Key.'}
              </li>
              <li>
                {isEn
                  ? 'Paste all 3 values below, press Save, then press Send test.'
                  : 'Incolla i 3 valori qui sotto, premi Salva e poi Invia test.'}
              </li>
            </ol>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-slate-900">2. Formspree (50 email/mese gratis)</p>
            <p className="text-slate-600">
              {isEn
                ? 'Create a free form at formspree.io pointing to your admin email, copy the endpoint URL (https://formspree.io/f/xxxxxx) and paste it below.'
                : 'Crea un form gratuito su formspree.io collegato alla tua email admin, copia l\'URL endpoint (https://formspree.io/f/xxxxxx) e incollalo qui sotto.'}
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-slate-900">3. Webhook JSON (Make / Zapier / n8n / server proprio)</p>
            <p className="text-slate-600">
              {isEn
                ? 'Paste an HTTPS webhook URL that accepts a JSON POST with event, to_email, user_name, user_email, verified_at, app_url, subject, message.'
                : 'Incolla un URL Webhook HTTPS che accetta una richiesta POST JSON con: event, to_email, user_name, user_email, verified_at, app_url, subject, message.'}
            </p>
          </div>
        </div>
      )}

      {/* Security note */}
      <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-start gap-2 text-xs text-amber-900">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
        <span>
          {isEn
            ? 'Security note: only enter browser-safe public keys (e.g. EmailJS Public Key or Formspree endpoint). Never enter SMTP passwords or secret API keys here.'
            : 'Nota sicurezza: inserisci solo chiavi pubbliche pensate per il browser (es. Public Key di EmailJS o endpoint Formspree). Non inserire mai password SMTP o chiavi API segrete.'}
        </span>
      </div>

      {loading ? (
        <p className="text-xs text-slate-400 py-2">
          {isEn ? 'Loading settings...' : 'Caricamento impostazioni...'}
        </p>
      ) : (
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="notif-provider" className="block text-xs font-semibold text-slate-700 mb-1">Provider</label>
              <select
                id="notif-provider"
                value={cfg.provider}
                onChange={(e) => setCfg((c) => ({ ...c, provider: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm outline-none focus:border-teal-600"
              >
                <option value="none">{isEn ? 'Disabled (in-app badge only)' : 'Disattivato (solo badge in-app)'}</option>
                <option value="emailjs">EmailJS</option>
                <option value="formspree">Formspree</option>
                <option value="webhook">Webhook JSON (Make / Zapier / altro)</option>
              </select>
            </div>

            <div>
              <label htmlFor="notif-admin-email" className="block text-xs font-semibold text-slate-700 mb-1">
                {isEn ? 'Admin recipient email' : 'Email destinatario admin'}
              </label>
              <input
                id="notif-admin-email"
                type="email"
                value={cfg.adminEmail}
                onChange={(e) => setCfg((c) => ({ ...c, adminEmail: e.target.value }))}
                placeholder="paolo.scalia@gmail.com"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:border-teal-600"
              />
            </div>
          </div>

          {cfg.provider === 'emailjs' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div>
                <label htmlFor="notif-emailjs-service" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Service ID
                </label>
                <input
                  id="notif-emailjs-service"
                  type="text"
                  value={cfg.emailjsServiceId}
                  onChange={(e) => setCfg((c) => ({ ...c, emailjsServiceId: e.target.value }))}
                  placeholder="service_xxxxxxx"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                />
              </div>
              <div>
                <label htmlFor="notif-emailjs-template" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Template ID
                </label>
                <input
                  id="notif-emailjs-template"
                  type="text"
                  value={cfg.emailjsTemplateId}
                  onChange={(e) => setCfg((c) => ({ ...c, emailjsTemplateId: e.target.value }))}
                  placeholder="template_xxxxxxx"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                />
              </div>
              <div>
                <label htmlFor="notif-emailjs-key" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Public Key
                </label>
                <input
                  id="notif-emailjs-key"
                  type="text"
                  value={cfg.emailjsPublicKey}
                  onChange={(e) => setCfg((c) => ({ ...c, emailjsPublicKey: e.target.value }))}
                  placeholder="Public key"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                />
              </div>
            </div>
          )}

          {cfg.provider === 'formspree' && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <label htmlFor="notif-formspree" className="block text-[11px] font-semibold text-slate-700 mb-1">
                Formspree Endpoint URL
              </label>
              <input
                id="notif-formspree"
                type="url"
                value={cfg.formspreeEndpoint}
                onChange={(e) => setCfg((c) => ({ ...c, formspreeEndpoint: e.target.value }))}
                placeholder="https://formspree.io/f/xxxxxxxx"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
              />
            </div>
          )}

          {cfg.provider === 'webhook' && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <label htmlFor="notif-webhook" className="block text-[11px] font-semibold text-slate-700 mb-1">
                Webhook URL (HTTPS)
              </label>
              <input
                id="notif-webhook"
                type="url"
                value={cfg.webhookUrl}
                onChange={(e) => setCfg((c) => ({ ...c, webhookUrl: e.target.value }))}
                placeholder="https://hook.eu1.make.com/..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
              />
            </div>
          )}

          {feedback && (
            <div
              className={`p-2.5 rounded-xl border text-xs font-medium ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? (isEn ? 'Saving...' : 'Salvataggio...') : (isEn ? 'Save settings' : 'Salva impostazioni')}
            </button>

            {cfg.provider !== 'none' && (
              <button
                type="button"
                disabled={testing}
                onClick={handleTest}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-teal-700" />
                {testing ? (isEn ? 'Sending...' : 'Invio...') : (isEn ? 'Send test' : 'Invia test')}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
