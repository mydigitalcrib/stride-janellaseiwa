// Demo dates are counted from today, so the demo always looks like a normal week.
const today = new Date();
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const TODAY = iso(new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())));
export const day = (offset: number, from = TODAY) => iso(new Date(Date.parse(`${from}T00:00:00Z`) + offset * 86_400_000));
/** A day of this month: 0 is the 1st. Never later than today. */
export const thisMonth = (n: number) => { const d = day(n, `${TODAY.slice(0, 7)}-01`); return d > TODAY ? TODAY : d; };
export const monthStart = (offset = 0) => iso(new Date(Date.UTC(today.getFullYear(), today.getMonth() + offset, 1)));
export const monthEnd = (offset = 0) => iso(new Date(Date.UTC(today.getFullYear(), today.getMonth() + offset + 1, 0)));
/** Reports go from Friday to Thursday. 0 is the last finished week. */
export const week = (back = 0) => {
  const weekday = new Date(`${TODAY}T00:00:00Z`).getUTCDay();
  const thursday = day(-((weekday - 4 + 7) % 7 || 7) - back * 7);
  return { start: day(-6, thursday), end: thursday };
};
