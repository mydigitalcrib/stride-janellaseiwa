// Every number a creator sees, worked out from the records they can open, so the figure and the list always agree.
// - A prepared pitch isn't a sent one: only a "pitched" event counts as contacting a brand.
// - A pitch nobody answered isn't a conversation.
// - Potential money is never added to confirmed money, and currencies are never mixed.
import { IN_NEGOTIATION, TALKING, WON } from '../../contract/contract.js';
import { addDays, mondayOf } from './dates.ts';
import type { Action, Brand, EventKind, Goal, Portal, Report } from './types.ts';

export interface Money { currency: string; amount: number }
export const isTalking = (b: Brand) => TALKING.includes(b.status);
export const isNegotiating = (b: Brand) => IN_NEGOTIATION.includes(b.status);
export const isWon = (b: Brand) => WON.includes(b.status);
const within = (day: string, from: string, to: string) => day >= from && day <= to;
const has = (b: Brand, kind: EventKind, from: string, to: string) => b.events.some((e) => e.kind === kind && within(e.happened_on, from, to));

export function totals(brands: Brand[]): Money[] {
  const sums = new Map<string, number>();
  for (const b of brands) if (b.budget_amount !== null && b.budget_currency) sums.set(b.budget_currency, (sums.get(b.budget_currency) || 0) + b.budget_amount);
  return [...sums].map(([currency, amount]) => ({ currency, amount })).sort((a, b) => b.amount - a.amount);
}

/** month: any day of it. */
export function figures(brands: Brand[], month: string) {
  const [from, to] = [`${month.slice(0, 7)}-01`, `${month.slice(0, 7)}-31`];
  const year = month.slice(0, 4);
  const confirmedThisYear = brands.filter((b) => isWon(b) && has(b, 'confirmed', `${year}-01-01`, `${year}-12-31`));
  return {
    contacted: brands.filter((b) => has(b, 'pitched', from, to)),
    followUps: brands.flatMap((b) => b.events.filter((e) => e.kind === 'follow_up' && within(e.happened_on, from, to))).length,
    received: brands.filter((b) => has(b, 'inbound', from, to)),
    confirmed: brands.filter((b) => has(b, 'confirmed', from, to) && isWon(b)),
    talking: brands.filter(isTalking),
    negotiating: brands.filter(isNegotiating),
    confirmedThisYear,
    confirmedMoney: totals(confirmedThisYear),
    potentialMoney: totals(brands.filter(isTalking)),
  };
}

export type Line = { kind: EventKind; brands: Brand[] } | { kind: 'report'; reports: Report[] } | { kind: 'action'; actions: Action[] };
const ORDER: EventKind[] = ['confirmed', 'negotiating', 'awaiting_approval', 'interested', 'replied', 'inbound', 'pitched', 'follow_up', 'in_progress', 'completed', 'declined'];
export interface Week { start: string; end: string; lines: Line[] }

/** What really happened each week, newest first, from the dates in the records. Weeks without anything are left out. */
export function weeks(portal: Pick<Portal, 'brands' | 'reports' | 'actions'>, today: string, limit = 2): Week[] {
  const out: Week[] = [];
  for (let start = mondayOf(today), i = 0; i < 6 && out.length < limit; start = addDays(start, -7), i++) {
    const end = addDays(start, 6);
    const lines: Line[] = ORDER.flatMap((kind) => {
      const brands = portal.brands.filter((b) => has(b, kind, start, end));
      return brands.length ? [{ kind, brands }] : [];
    });
    const reports = portal.reports.filter((r) => r.status === 'published' && within(r.published_at.slice(0, 10), start, end));
    if (reports.length) lines.push({ kind: 'report', reports });
    const actions = portal.actions.filter((a) => a.owner === 'manager' && a.done_at && within(a.done_at.slice(0, 10), start, end));
    if (actions.length) lines.push({ kind: 'action', actions });
    if (lines.length) out.push({ start, end, lines });
  }
  return out;
}

/** How far a goal is. The manager's counted goals come from the records, so nobody types them. */
export function goalProgress(goal: Goal, brands: Brand[]): { value: number; target: number; done: boolean } {
  const f = goal.metric && figures(brands, goal.month);
  const counted = f && { brands_contacted: f.contacted.length, follow_ups: f.followUps, opportunities: f.received.length, negotiations: brands.filter((b) => has(b, 'negotiating', goal.month, `${goal.month.slice(0, 7)}-31`)).length }[goal.metric!];
  const target = goal.target || 1;
  const value = typeof counted === 'number' ? counted : goal.status === 'done' && goal.progress < target ? target : goal.progress;
  return { value, target, done: goal.status === 'done' || value >= target };
}

export const GROUPS = ['talking', 'confirmed', 'pitched', 'preparing', 'closed'] as const;
export type Group = (typeof GROUPS)[number];
export const groupOf = (b: Brand): Group => (isTalking(b) ? 'talking' : b.status === 'confirmed' || b.status === 'in_progress' ? 'confirmed' : ['pitched', 'follow_up_sent', 'awaiting_response'].includes(b.status) ? 'pitched' : ['researching', 'preparing'].includes(b.status) ? 'preparing' : 'closed');

/** What's waiting for the creator, the most urgent first. */
export function pending(portal: Portal) {
  const open = portal.opportunities.filter((o) => o.status === 'open' && !o.responses.length).map((o) => ({ kind: 'opportunity' as const, id: o.id, title: o.brand_name, due: o.decide_by }));
  const actions = portal.actions.filter((a) => a.owner === 'creator' && !a.done_at).map((a) => ({ kind: 'action' as const, id: a.id, title: a.title, due: a.due_on }));
  return [...open, ...actions].sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
}
/** The newest weekly report leads; without one, the newest of any kind. */
export const latestReport = (reports: Report[]) => {
  const live = reports.filter((r) => r.status === 'published').sort((a, b) => b.period_end.localeCompare(a.period_end));
  return live.find((r) => r.type === 'weekly') || live[0];
};
export const isNew = (r: Report, portal: Portal) => (portal.marks.find((m) => m.series === r.series)?.read_version ?? 0) < r.version;
