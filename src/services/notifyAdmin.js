// Provider-agnostic admin notification adapter (Spark-friendly, zero extra deps)
// Supports: 'none' | 'emailjs' | 'formspree' | 'webhook'

export const DEFAULT_NOTIFICATION_CONFIG = {
  provider: 'none',
  adminEmail: 'paolo.scalia@gmail.com',
  emailjsServiceId: '',
  emailjsTemplateId: '',
  emailjsPublicKey: '',
  formspreeEndpoint: '',
  webhookUrl: '',
};

export function buildNotificationPayload({ userName, userEmail, verifiedAt, appUrl, adminEmail, isTest = false }) {
  return {
    event: isTest ? 'test_notification' : 'user_verified_pending_approval',
    to_email: adminEmail || 'paolo.scalia@gmail.com',
    user_name: userName || '',
    user_email: userEmail || '',
    verified_at: verifiedAt || new Date().toISOString(),
    app_url: appUrl || (typeof window !== 'undefined' ? window.location.origin : ''),
    subject: isTest
      ? '[MyHomePlan] Test notifiche amministratore'
      : `[MyHomePlan] Nuova richiesta di approvazione: ${userName || userEmail}`,
    message: isTest
      ? `Questo è un messaggio di test inviato da MyHomePlan per verificare la configurazione delle notifiche.`
      : `L'utente ${userName} (${userEmail}) ha verificato la propria email ed è in attesa di approvazione nella sezione Utenti di MyHomePlan.`,
  };
}

export async function dispatchNotification(config, data) {
  const cfg = { ...DEFAULT_NOTIFICATION_CONFIG, ...(config || {}) };
  if (!cfg.provider || cfg.provider === 'none') {
    return { skipped: true };
  }

  const payload = buildNotificationPayload({
    ...data,
    adminEmail: cfg.adminEmail,
  });

  if (cfg.provider === 'emailjs') {
    if (!cfg.emailjsServiceId || !cfg.emailjsTemplateId || !cfg.emailjsPublicKey) {
      throw new Error('Compila Service ID, Template ID e Public Key di EmailJS.');
    }
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: cfg.emailjsServiceId.trim(),
        template_id: cfg.emailjsTemplateId.trim(),
        user_id: cfg.emailjsPublicKey.trim(),
        template_params: {
          to_email: payload.to_email,
          user_name: payload.user_name,
          user_email: payload.user_email,
          verified_at: payload.verified_at,
          app_url: payload.app_url,
          subject: payload.subject,
          message: payload.message,
        },
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`EmailJS error (${res.status}): ${txt || 'Controlla i parametri.'}`);
    }
    return { ok: true, provider: 'emailjs' };
  }

  if (cfg.provider === 'formspree') {
    const endpoint = String(cfg.formspreeEndpoint || '').trim();
    if (!endpoint.startsWith('https://')) {
      throw new Error('Inserisci un endpoint Formspree valido (https://formspree.io/f/...).');
    }
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`Formspree error (${res.status}). Verifica l'endpoint.`);
    }
    return { ok: true, provider: 'formspree' };
  }

  if (cfg.provider === 'webhook') {
    const url = String(cfg.webhookUrl || '').trim();
    if (!url.startsWith('https://')) {
      throw new Error('Inserisci un URL Webhook HTTPS valido.');
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`Webhook error (${res.status}). Verifica l'URL.`);
    }
    return { ok: true, provider: 'webhook' };
  }

  return { skipped: true };
}

// Best-effort helper used after a new user verifies their email (never blocks signup)
export async function notifyAdminNewUser(config, data) {
  try {
    return await dispatchNotification(config, { ...data, isTest: false });
  } catch (err) {
    console.warn('Admin notification skipped/failed:', err);
    return { skipped: true, error: err?.message };
  }
}
