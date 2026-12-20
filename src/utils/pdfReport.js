import { formatCurrency, formatDateIT, getPeriodicityLabel } from './format.js';
import { PERIODICITY_LABELS, TRANSLATIONS } from '../i18n/translations.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function openPrintableReport(expenses, yearLabel = 'Tutte le spese', lang = 'it') {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.it;
  const perMap = PERIODICITY_LABELS[lang] || PERIODICITY_LABELS.it;
  const fmt = (key, vars = {}) => {
    let s = dict[key] || key;
    Object.entries(vars).forEach(([k, v]) => {
      s = s.replaceAll(`{${k}}`, String(v));
    });
    return s;
  };
  const filtered =
    yearLabel && /^\d{4}$/.test(String(yearLabel))
      ? expenses.filter((e) => e.due_date.startsWith(`${yearLabel}-`))
      : [...expenses];

  filtered.sort((a, b) => a.due_date.localeCompare(b.due_date) || a.id - b.id);

  let total = 0;
  let paid = 0;
  let unpaid = 0;
  for (const e of filtered) {
    if (e.entry_type === 'reminder') continue;
    const amt = Number(e.amount || 0);
    total += amt;
    if (e.is_paid) paid += amt;
    else unpaid += amt;
  }

  const rowsHtml = filtered
    .map((e) => {
      const isRem = e.entry_type === 'reminder';
      const rata =
        e.is_recurring && e.installment_current
          ? `${e.installment_current}/${e.installment_total}${e.periodicity ? ` (${perMap[e.periodicity] || getPeriodicityLabel(e.periodicity)})` : ''}`
          : '—';
      const statusBadge = e.is_paid
        ? `<span class="badge paid">${isRem ? dict.statusDone : dict.statusPaid}</span>`
        : `<span class="badge unpaid">${isRem ? dict.statusToDo : dict.statusToPay}</span>`;
      const amountCell = isRem
        ? (e.event_time ? `${dict.atTime} ${escapeHtml(e.event_time)}` : dict.reminderBadge)
        : escapeHtml(formatCurrency(e.amount));
      return `
        <tr>
          <td class="nowrap">${escapeHtml(formatDateIT(e.due_date))}</td>
          <td><strong>${isRem ? `[${dict.reminderBadge}] ` : ''}${escapeHtml(e.title)}</strong>${e.note ? `<div class="note">${escapeHtml(e.note)}</div>` : ''}</td>
          <td>${escapeHtml(e.category)}</td>
          <td class="nowrap">${escapeHtml(rata)}</td>
          <td class="num">${amountCell}</td>
          <td class="center">${statusBadge}</td>
        </tr>
      `;
    })
    .join('');

  const generatedAt = new Date().toLocaleString(lang === 'en' ? 'en-GB' : 'it-IT');
  const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>MyHomePlan — Report ${escapeHtml(yearLabel)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; color: #0f172a; margin: 24px; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0f766e; padding-bottom: 12px; margin-bottom: 20px; }
    h1 { margin: 0; font-size: 22px; color: #0f766e; }
    .sub { font-size: 12px; color: #475569; margin-top: 4px; }
    .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; background: #f8fafc; }
    .kpi .label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em; }
    .kpi .val { font-size: 18px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .kpi.paid .val { color: #047857; }
    .kpi.unpaid .val { color: #b45309; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; background: #f1f5f9; border-bottom: 1px solid #cbd5e1; padding: 8px; font-size: 11px; text-transform: uppercase; color: #475569; }
    td { padding: 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .num { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .nowrap { white-space: nowrap; }
    .center { text-align: center; }
    .note { font-size: 11px; color: #64748b; margin-top: 2px; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 700; }
    .badge.paid { background: #d1fae5; color: #065f46; }
    .badge.unpaid { background: #fef3c7; color: #92400e; }
    @media print {
      body { margin: 12px; }
      button.no-print { display: none; }
    }
    .no-print { margin-bottom: 16px; padding: 8px 14px; background: #0f766e; color: #fff; border: 0; border-radius: 8px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <button class="no-print" onclick="window.print()">${escapeHtml(dict.pdfBtn)}</button>
  <div class="header">
    <div>
      <h1>${escapeHtml(fmt('pdfHeading', { label: yearLabel }))}</h1>
      <div class="sub">${escapeHtml(fmt('pdfSub', { date: generatedAt, count: filtered.length }))}</div>
    </div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="label">${escapeHtml(dict.colTotal)}</div><div class="val">${escapeHtml(formatCurrency(total))}</div></div>
    <div class="kpi paid"><div class="label">${escapeHtml(dict.colPaid)}</div><div class="val">${escapeHtml(formatCurrency(paid))}</div></div>
    <div class="kpi unpaid"><div class="label">${escapeHtml(dict.colUnpaid)}</div><div class="val">${escapeHtml(formatCurrency(unpaid))}</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>${escapeHtml(dict.pdfColDate)}</th>
        <th>${escapeHtml(dict.pdfColTitle)}</th>
        <th>${escapeHtml(dict.pdfColCat)}</th>
        <th>${escapeHtml(dict.pdfColInst)}</th>
        <th style="text-align:right">${escapeHtml(dict.pdfColAmount)}</th>
        <th style="text-align:center">${escapeHtml(dict.pdfColStatus)}</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:20px">${escapeHtml(dict.pdfEmpty)}</td></tr>`}
    </tbody>
  </table>
  <script>window.addEventListener('load', () => setTimeout(() => window.print(), 250));</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=980,height=720');
  if (!win) {
    window.alert(dict.pdfPopupAlert);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
