import { useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Calendar,
  ChevronDown,
  ChevronUp,
  FileText,
  Globe,
  Heart,
  Info,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useLang } from '../context/LangContext.jsx';

export const APP_INFO = Object.freeze({
  appName: 'MyHomePlan — Family Bills, Deadlines & Reminders',
  shortName: 'MyHomePlan',
  version: '1.0.0',
  releaseDate: '2026-12-20',
  developer: 'Paolo Scalia — UnsuspectableStudio',
  contactEmail: 'unsuspectablestudio@gmail.com',
  websiteUrl: 'https://unsuspectablestudio.firebaseapp.com/en/',
  supportUrl: 'https://ko-fi.com/unsuspectablestudio',
  license: 'Proprietaria Freeware (All Rights Reserved)',
  copyright:
    'Copyright (C) 2026 Paolo Scalia (UnsuspectableStudio) — Tutti i diritti riservati. Distribuzione gratuita (Freeware) con supporto volontario.',
  descriptionIt:
    'Web app responsive (desktop e smartphone, PWA) per gestire spese e scadenze della famiglia (condominio, IMU, TARI, bollette, assicurazioni, rate) insieme ai promemoria personali (visite, appuntamenti, vaccini). Include viste Calendario (1 mese, 2 mesi, Anno), Agenda cronologica, Riepilogo mensile e annuale, ripetizioni/rateizzazioni automatiche, categorie personalizzate, esportazione CSV/PDF, backup JSON, supporto bilingue IT/ENG e isolamento sicuro tra voci comuni e personali.',
  descriptionEn:
    'Responsive web app (desktop and smartphone, PWA) to manage family expenses and bills (condo fees, property taxes, utilities, insurance, installments) together with personal reminders (doctor visits, appointments, vaccines). Includes Calendar views (1 month, 2 months, Year), chronological Agenda, monthly and annual Summary, automatic recurring installments, custom categories, CSV/PDF export, JSON backup, bilingual IT/ENG interface, and strict privacy isolation between shared and personal entries.',
  referencesIt:
    'Basato su React, Vite, Tailwind CSS, Lucide Icons, Firebase Authentication e Cloud Firestore (piano Spark). Da un\'idea di Paolo Scalia — UnsuspectableStudio.',
  referencesEn:
    'Built with React, Vite, Tailwind CSS, Lucide Icons, Firebase Authentication, and Cloud Firestore (Spark plan). Based on an idea by Paolo Scalia — UnsuspectableStudio.',
  releaseNotesIt:
    'Versione 1.0.0 — Descrizione del programma\n\nMyHomePlan permette di:\n• Inserire e gestire spese familiari (condominio, tasse, bollette, assicurazioni) e promemoria personali (visite, appuntamenti, vaccini) con orario opzionale.\n• Creare scadenze ricorrenti o rateizzate indicando rata attuale, numero totale, numero di ripetizioni e periodicità (es. 1/4 mensile ripetuta 4 volte), con modifica/eliminazione singola o sull\'intera serie.\n• Separare le voci Comuni (visibili a tutta la famiglia approvata) da quelle Personali (private e visibili esclusivamente al proprio account).\n• Visualizzare gli impegni tramite Calendario (1 mese fisso su smartphone; 1 mese, 2 mesi e Anno su desktop), Agenda cronologica con filtri avanzati e Riepilogo mensile/annuale (Totale, Pagato, Da pagare, grafico e categorie).\n• Ricevere promemoria automatici e notifiche browser che si fermano immediatamente quando una spesa viene segnata come pagata (o un promemoria come completato).\n• Gestire più account con email/password verificata e approvazione dell\'amministratore sullo stesso database condiviso, con notifiche configurabili in-app.\n• Personalizzare le categorie, esportare i dati in CSV (Excel) o PDF stampabile ed effettuare il backup JSON completo.',
  releaseNotesEn:
    'Version 1.0.0 — Program Description\n\nMyHomePlan allows you to:\n• Add and manage family expenses (condo fees, taxes, utilities, insurance) and personal reminders (doctor visits, appointments, vaccines) with an optional time.\n• Create recurring or installment entries by specifying current installment, total installments, number of repeats, and frequency (e.g. 1/4 monthly repeated 4 times), with single or series edit/delete.\n• Separate Shared items (visible to all approved family members) from Personal items (strictly private to your own account).\n• Track everything via Calendar (single month on smartphone; 1 month, 2 months, and Year on desktop), chronological Agenda with filters, and monthly/annual Summary (Total, Paid, Unpaid, chart, and categories).\n• Receive automatic reminders and browser notifications that stop immediately once an expense is marked as paid (or a reminder as completed).\n• Manage multiple accounts with verified email/password and administrator approval on the same shared database, with configurable in-app admin notifications.\n• Customize categories, export data to CSV (Excel) or printable PDF, and download a full JSON backup.',
});

export function InfoView() {
  const { lang } = useLang();
  const isEn = lang === 'en';
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <div className="space-y-4 max-w-4xl">
      {/* Header card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-xs shrink-0">
            <Info className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
              {APP_INFO.appName}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEn
                ? 'Version info, contacts, license, release notes, and user guide'
                : 'Informazioni di versione, contatti, licenza, release note e guida utente'}
            </p>
          </div>
        </div>
      </div>

      {/* Metadata grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-1 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Info className="h-4 w-4 text-teal-700" />
            {isEn ? 'Version' : 'Versione'}
          </div>
          <div className="text-base font-bold text-slate-900 tabular-nums">
            v{APP_INFO.version}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-1 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Calendar className="h-4 w-4 text-teal-700" />
            {isEn ? 'Release Date' : 'Data di Uscita'}
          </div>
          <div className="text-base font-bold text-slate-900 tabular-nums">
            {APP_INFO.releaseDate}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-1 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <User className="h-4 w-4 text-teal-700" />
            {isEn ? 'Developer' : 'Sviluppatore'}
          </div>
          <div className="text-sm font-semibold text-slate-900">{APP_INFO.developer}</div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-1 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Mail className="h-4 w-4 text-teal-700" />
            {isEn ? 'Contact Email' : 'Email di Contatto'}
          </div>
          <a
            href={`mailto:${APP_INFO.contactEmail}`}
            className="text-sm font-semibold text-teal-700 hover:underline break-all"
          >
            {APP_INFO.contactEmail}
          </a>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-1 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Globe className="h-4 w-4 text-teal-700" />
            {isEn ? 'Official Website' : 'Sito Web Ufficiale'}
          </div>
          <a
            href={APP_INFO.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-semibold text-teal-700 hover:underline break-all"
          >
            {APP_INFO.websiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}
          </a>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-1 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <BookOpen className="h-4 w-4 text-teal-700" />
            {isEn ? 'User Guide' : 'Guida Utente'}
          </div>
          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline cursor-pointer"
          >
            {isEn ? 'Open User Guide (EN)' : 'Apri Guida Utente (IT)'}
            {guideOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        <div className="sm:col-span-2 rounded-2xl border border-rose-200 bg-rose-50/40 p-4 space-y-1 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-rose-700">
            <Heart className="h-4 w-4 text-rose-600" />
            {isEn ? 'Support the Program' : 'Sostieni il Programma'}
          </div>
          <a
            href={APP_INFO.supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-700 hover:underline break-all"
          >
            Support on Ko-fi ({APP_INFO.supportUrl.replace(/^https?:\/\//, '')})
          </a>
        </div>
      </div>

      {/* Built-in bilingual User Guide (collapsible) */}
      {guideOpen && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/40 p-5 space-y-3 text-xs leading-relaxed text-slate-700">
          <div className="flex items-center gap-2 text-sm font-bold text-teal-900">
            <BookOpen className="h-4 w-4 text-teal-700" />
            {isEn ? 'MyHomePlan — Quick User Guide' : 'MyHomePlan — Guida Rapida Utente'}
          </div>
          {isEn ? (
            <div className="space-y-2.5">
              <p><strong>1. Access & Family Users:</strong> Sign up with email and password, click the verification link sent to your inbox, and wait for the administrator to approve your account in the <em>Users</em> tab.</p>
              <p><strong>2. Expenses vs Personal Reminders:</strong> When pressing <em>New entry</em>, pick <em>Expense / Bill</em> (with amount) or <em>Personal reminder</em> (visit, appointment, vaccine, optional time). Personal reminders alert you without affecting € financial totals.</p>
              <p><strong>3. Shared vs Personal Visibility:</strong> Choose <em>Visible to everyone</em> for family bills or <em>Only me (personal)</em> for private items. Private items are strictly isolated on Firebase — not even the administrator can read them.</p>
              <p><strong>4. Recurring Installments:</strong> Enable <em>Recurring / installment entry</em> to set current #, total #, repeats, and frequency (e.g. 1/4 monthly repeated 4 times). You can edit or delete a single occurrence, following ones, or the entire series.</p>
              <p><strong>5. Calendar, Agenda & Summary:</strong> Smartphones show 1 month with a fixed scroll bar at the bottom; desktop offers <em>1 month</em>, <em>2 months</em>, and <em>Year</em> views. Toggle between <em>Item name</em> and <em>Amount €</em>, and filter by <em>All / Shared / Personal</em>.</p>
              <p><strong>6. Reminders & Mark as Paid:</strong> Configure alert days per entry and optionally enable browser notifications. Once you mark an entry as <em>Paid</em> (or <em>Completed</em>), all alerts stop immediately.</p>
              <p><strong>7. Export, Categories & Backup:</strong> Under <em>Settings</em>, customize shared categories, export to CSV (Excel) or printable PDF, and (admin) download a JSON backup or configure new-user email notifications (EmailJS / Formspree / Webhook).</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p><strong>1. Accesso e Utenti Famiglia:</strong> Registrati con email e password, clicca il link nella mail di verifica e attendi l&apos;approvazione dell&apos;amministratore dalla sezione <em>Utenti</em>.</p>
              <p><strong>2. Spese vs Promemoria personali:</strong> Premendo <em>Nuova spesa</em> puoi scegliere tra <em>Spesa / Scadenza</em> (con importo €) oppure <em>Promemoria personale</em> (visita, appuntamento, vaccino con orario opzionale). I promemoria non alterano i totali economici.</p>
              <p><strong>3. Voci Comuni vs Personali:</strong> Scegli <em>Visibile a tutti</em> per le spese di famiglia oppure <em>Solo a me (personale)</em> per le tue voci private. Le voci personali sono isolate lato server: nemmeno l&apos;amministratore può leggerle.</p>
              <p><strong>4. Ripetizioni e Rateizzazioni:</strong> Attiva <em>Spesa ricorrente / rateizzata</em> per impostare numero attuale, numero totale, ripetizioni e periodicità (es. 1/4 mensile ripetuta 4 volte). Puoi modificare o eliminare la singola rata, le successive o l&apos;intera serie.</p>
              <p><strong>5. Calendario, Agenda e Riepilogo:</strong> Su smartphone il calendario mostra sempre 1 mese con la barra fissa di scorrimento in basso; su desktop puoi passare tra <em>1 mese</em>, <em>2 mesi</em> e <em>Anno</em>. Puoi scegliere tra <em>Nome spesa</em> e <em>Importo €</em> e filtrare per <em>Tutti / Comuni / Personali</em>.</p>
              <p><strong>6. Promemoria e Pagamento:</strong> Imposta i giorni di preavviso su ogni voce e attiva le notifiche browser dalla scheda <em>Promemoria</em>. Appena segni una voce come <em>Pagata</em> (o <em>Completato</em>), i reminder si fermano subito.</p>
              <p><strong>7. Categorie, Export e Backup:</strong> In <em>Impostazioni</em> puoi personalizzare le categorie, esportare in CSV (Excel) o PDF stampabile e (come admin) scaricare il backup JSON o configurare le email di avviso nuovi utenti (EmailJS / Formspree / Webhook).</p>
            </div>
          )}
        </div>
      )}

      {/* Program description */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-2 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <FileText className="h-4 w-4 text-teal-700" />
          {isEn ? 'Program Description' : 'Descrizione del Programma'}
        </div>
        <p className="text-xs leading-relaxed text-slate-600">
          {isEn ? APP_INFO.descriptionEn : APP_INFO.descriptionIt}
        </p>
      </div>

      {/* References & Credits */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-2 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <Bookmark className="h-4 w-4 text-teal-700" />
          {isEn ? 'Credits & References' : 'Riferimenti & Reference'}
        </div>
        <p className="text-xs leading-relaxed text-slate-600">
          {isEn ? APP_INFO.referencesEn : APP_INFO.referencesIt}
        </p>
      </div>

      {/* Copyright & License */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          {isEn ? 'Copyright & License' : 'Copyright & Licenza'} ({APP_INFO.license})
        </div>
        <p className="text-xs leading-relaxed text-emerald-900">{APP_INFO.copyright}</p>
        <p className="text-[11px] leading-relaxed text-emerald-800/90">
          {isEn
            ? 'Privacy: data is stored securely on Firebase Cloud Firestore (EU). Personal entries (/users/{uid}/privateItems) are accessible exclusively to their owner and never visible to other accounts or the administrator.'
            : 'Privacy: i dati sono salvati in sicurezza su Firebase Cloud Firestore. Le voci personali (/users/{uid}/privateItems) sono accessibili esclusivamente al proprio account e mai visibili agli altri utenti né all\'amministratore.'}
        </p>
      </div>

      {/* Release Notes (description of what the program does only, as requested) */}
      <div className="rounded-2xl border border-teal-200 bg-teal-50/40 p-5 space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-teal-900">
          <FileText className="h-4 w-4 text-teal-700" />
          {isEn ? 'Release Notes' : 'Note di Rilascio (Release Notes)'}
        </div>
        <pre className="text-xs leading-relaxed text-slate-700 whitespace-pre-wrap font-sans">
          {isEn ? APP_INFO.releaseNotesEn : APP_INFO.releaseNotesIt}
        </pre>
      </div>
    </div>
  );
}
