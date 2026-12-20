export const PERIODICITIES = {
  settimanale: { label: 'Settimanale', type: 'days', step: 7 },
  mensile: { label: 'Mensile', type: 'months', step: 1 },
  bimestrale: { label: 'Bimestrale', type: 'months', step: 2 },
  trimestrale: { label: 'Trimestrale', type: 'months', step: 3 },
  semestrale: { label: 'Semestrale', type: 'months', step: 6 },
  annuale: { label: 'Annuale', type: 'months', step: 12 },
};

function parseYMD(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { y, m, d };
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function daysInMonth(year, month1Based) {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

export function addPeriod(dateStr, periodicity, multiplier) {
  const config = PERIODICITIES[periodicity] || PERIODICITIES.mensile;
  const { y, m, d } = parseYMD(dateStr);

  if (config.type === 'days') {
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + config.step * multiplier);
    return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
  }

  const totalMonths = (m - 1) + config.step * multiplier;
  const targetYear = y + Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const maxDay = daysInMonth(targetYear, targetMonth);
  const targetDay = Math.min(d, maxDay);

  return `${targetYear}-${pad2(targetMonth)}-${pad2(targetDay)}`;
}

export function diffDays(dateStrA, dateStrB) {
  const a = parseYMD(dateStrA);
  const b = parseYMD(dateStrB);
  const utcA = Date.UTC(a.y, a.m - 1, a.d);
  const utcB = Date.UTC(b.y, b.m - 1, b.d);
  return Math.round((utcA - utcB) / 86400000);
}
