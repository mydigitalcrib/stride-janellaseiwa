import type { Language } from './types.ts';

const LOCALE = { en: 'en-GB', es: 'es' } as const;
const asDate = (day: string) => new Date(`${day.slice(0, 10)}T12:00:00Z`);
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** Today where the creator lives, as YYYY-MM-DD. */
export const todayIn = (timezone: string, now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
export const hourIn = (timezone: string, now = new Date()) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', hourCycle: 'h23' }).format(now));
export const mondayOf = (day: string) => addDays(day, -((asDate(day).getUTCDay() + 6) % 7));

export const shortDay = (day: string, l: Language) => new Intl.DateTimeFormat(LOCALE[l], { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(asDate(day));
export const longDay = (day: string, l: Language) => new Intl.DateTimeFormat(LOCALE[l], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(asDate(day));
export const dayAndYear = (day: string, l: Language) => new Intl.DateTimeFormat(LOCALE[l], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(asDate(day));
export const monthName = (day: string, l: Language, year = false) => {
  const text = new Intl.DateTimeFormat(LOCALE[l], { month: 'long', ...(year && { year: 'numeric' }), timeZone: 'UTC' }).format(asDate(day));
  return text[0].toUpperCase() + text.slice(1);
};
/** "11 to 17 December", or across two months "27 Nov to 3 Dec". */
export function range(a: string, b: string, l: Language, to: string) {
  if (a.slice(0, 7) !== b.slice(0, 7)) return `${shortDay(a, l)} ${to} ${shortDay(b, l)}`;
  const end = new Intl.DateTimeFormat(LOCALE[l], { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(asDate(b));
  return `${asDate(a).getUTCDate()} ${to} ${end}`;
}
/** How a report's period is called: "January", "2027", or its dates. */
export function periodName(r: { type: string; period_start: string; period_end: string }, l: Language, to: string) {
  if (r.type === 'annual') return r.period_start.slice(0, 4);
  if (r.type === 'monthly' && r.period_start.slice(0, 7) === r.period_end.slice(0, 7)) return monthName(r.period_start, l);
  return range(r.period_start, r.period_end, l, to);
}
export const timeIn = (at: string, timezone: string, l: Language) => new Intl.DateTimeFormat(l === 'es' ? 'es-CO' : 'en-US', { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(new Date(at));
/** "America/Vancouver" is "Vancouver": people know their city better than GMT-7. */
export const cityOf = (timezone: string) => timezone.split('/').at(-1)!.replaceAll('_', ' ');
/** For the start of a sentence: Spanish days and months are written in small letters. */
export const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);
export const dayIn = (at: string, timezone: string) => todayIn(timezone, new Date(at));
export const money = (amount: number, currency: string, l: Language) => new Intl.NumberFormat(l === 'es' ? 'es-CO' : 'en-GB', { style: 'currency', currency, currencyDisplay: 'code', maximumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);
export const listOf = (names: string[], l: Language) => new Intl.ListFormat(l, { type: 'conjunction' }).format(names);
