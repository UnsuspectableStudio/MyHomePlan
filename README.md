# MyHomePlan

**Spese, Scadenze e Promemoria di Famiglia — Family Bills, Deadlines & Reminders**

Another Unsuspectable Tool by [UnsuspectableStudio](https://unsuspectablestudio.firebaseapp.com/en/) · [Support on Ko-fi](https://ko-fi.com/unsuspectablestudio)

- **Live demo (Firebase Spark):** https://trackmyexpenses-ps.web.app
- **Version:** `1.0.0`
- **License:** Proprietary Freeware (All Rights Reserved) — see [LICENSE](./LICENSE)

---

## Italiano

**MyHomePlan** è una web app responsive (desktop e smartphone, PWA) per gestire spese e scadenze della famiglia (*condominio, IMU, TARI, bollette, assicurazioni, rate*) insieme ai promemoria personali (*visite, appuntamenti, vaccini*).

### Funzionalità principali
- **Spese e Promemoria personali** (con orario opzionale; i promemoria non alterano i totali €).
- **Ripetizioni e rateizzazioni**: rata attuale, numero totale, ripetizioni e periodicità (`settimanale`, `mensile`, `bimestrale`, `trimestrale`, `semestrale`, `annuale`) con modifica/eliminazione singola, successive o intera serie.
- **Spese Comuni vs Personali**: isolamento reale lato server su Firestore (`/users/{uid}/privateItems` accessibile **solo** al proprietario, nemmeno l'admin può leggerle).
- **Calendario ottimizzato**: `1 mese` fisso su smartphone con barra fissa di scorrimento in basso; `1 mese`, `2 mesi` e `Anno` (12 mini-mesi) su desktop. Toggle **`Nome spesa | Importo €`**.
- **Agenda cronologica**, **Riepilogo mensile/annuale**, **Promemoria** (notifiche browser stoppate appena paghi/completi), **Categorie personalizzate**, **Export CSV / PDF** e **Backup JSON**.
- **Multi-utente con verifica email obbligatoria e approvazione Admin**, più pannello in-app per **email di avviso nuovi utenti** (`EmailJS`, `Formspree` o `Webhook JSON`) con guida integrata.
- **Bilingue IT / ENG** con pulsante rapido.

---

## English

**MyHomePlan** is a responsive web app (desktop & smartphone, PWA) for tracking household bills and due dates (*condo/HOA fees, taxes, utilities, insurance, installments*) alongside personal reminders (*doctor visits, appointments, vaccines*).

### Key features
- **Expenses & Personal Reminders** (optional time; reminders never affect financial € totals).
- **Recurring Installments**: current #, total #, repeats, and frequency with single, future, or entire-series edit/delete.
- **Shared vs Personal Visibility**: strict server-side privacy isolation in Firestore (`/users/{uid}/privateItems` is strictly owner-only — even admins cannot read another user's private items).
- **Optimized Calendar**: single-month view on smartphones with a fixed bottom scroll bar; `1 month`, `2 months`, and `Year` views on desktop, plus `Item name | Amount €` toggle.
- **Chronological Agenda**, **Monthly & Annual Summary**, **Automatic Reminders** (stopped immediately once marked paid/completed), **Custom Categories**, **CSV / PDF Export**, and **JSON Backup**.
- **Multi-user Auth** with mandatory email verification, admin approval queue, and configurable in-app admin notifications (`EmailJS`, `Formspree`, or `Webhook JSON`).
- **Bilingual IT / ENG** interface.

---

## Self-Hosting / Setup

### Option A — Firebase Spark (0 €/month, no card required)
```bash
npm install
npm run build
npx firebase-tools login
npx firebase-tools deploy --only hosting,auth,firestore
```
Update `src/firebase.js` (and `ADMIN_EMAIL`) plus `firestore.rules` with your own Firebase project ID and admin email.

### Option B — Local Node.js + SQLite
```bash
npm install
npm run build
npm run server
```
Runs at `http://localhost:3001` (override with `PORT=3002`).

---

## License & Support

Copyright (C) 2026 **Paolo Scalia — UnsuspectableStudio**.  
Distributed as **Freeware** for personal and family use. See [LICENSE](./LICENSE).

- Website: https://unsuspectablestudio.firebaseapp.com/en/
- Contact: `unsuspectablestudio@gmail.com`
- Support on Ko-fi: https://ko-fi.com/unsuspectablestudio
