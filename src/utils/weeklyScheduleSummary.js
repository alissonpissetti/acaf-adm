import { WEEKDAY_ORDER } from './weeklySchedule.js';

const DAY_ABBR = { mon: 'seg', tue: 'ter', wed: 'qua', thu: 'qui', fri: 'sex', sat: 'sáb', sun: 'dom' };

function dayRangeLabel(row) {
  if (!row || row.closed) return 'fechado';
  if (!row.open || !row.close) return '—';
  return row.open + '–' + row.close;
}

/** Ex.: "Seg–sex 05:30–22:00 · sáb 08:00–14:00 · dom fechado". */
export function formatCompactWeeklySummary(schedule) {
  if (!schedule) return '—';
  const groups = [];
  for (const day of WEEKDAY_ORDER) {
    const label = dayRangeLabel(schedule[day]);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.days.push(day);
    else groups.push({ label, days: [day] });
  }
  const text = groups
    .map((g) => {
      const first = DAY_ABBR[g.days[0]];
      const lastDay = DAY_ABBR[g.days[g.days.length - 1]];
      const span = g.days.length === 1 ? first : g.days.length === 2 ? first + ' e ' + lastDay : first + '–' + lastDay;
      return span + ' ' + g.label;
    })
    .join(' · ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
