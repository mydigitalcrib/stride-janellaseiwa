// The portal without a database: for the preview in Stride OS (what the creator will see, before publishing it) and for the
// sample-data build. It turns the same snapshot that Stride OS publishes into the same shape the database gives.
import { identityOf, seriesOf } from '../../contract/contract.js';
import type { Comment, Feedback, Mark, Portal, Report, Response, Source } from '../lib/types.ts';

export interface Approved {
  snapshot: any;
  /** Report files (byb.trend-report/1) that are published, or about to be. */
  reports?: any[];
  /** Pictures by the path used in the snapshot, as addresses this page can show. */
  files?: Record<string, string>;
  feedback?: Feedback[]; comments?: Comment[]; responses?: Response[]; marks?: Mark[];
  person?: string; language?: 'en' | 'es';
}
const blank = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, null]));

export function portalFrom({ snapshot: s, reports = [], feedback = [], comments = [], responses = [], marks = [], person, language }: Approved): Portal {
  const newest = new Map<string, number>();
  for (const r of reports) newest.set(seriesOf(r), Math.max(newest.get(seriesOf(r)) || 0, r.version));
  const now = new Date().toISOString();
  return {
    me: { name: person || s.creator.greeting_name, language: language || s.creator.language, appearance: 'system', seenAt: null },
    creator: { ...blank(['handle', 'manager_note', 'manager_note_on']), profile: {}, theme: {}, ...s.creator, id: s.creator.slug, last_synced_at: s.creator.last_synced_at || now },
    brands: (s.brands || []).map((b: any) => ({ ...blank(['logo', 'category', 'first_contact_on', 'latest_activity_on', 'next_step', 'deliverables', 'budget_amount', 'budget_currency', 'timeline', 'public_note']), name_hidden: false, events: [], ...b })),
    opportunities: (s.opportunities || []).map((o: any) => ({ ...blank(['title', 'compensation_amount', 'compensation_currency', 'compensation_note', 'deliverables', 'usage_rights', 'exclusivity', 'campaign_dates', 'decide_by', 'brief', 'brief_path', 'recommendation', 'outcome']), ...o, responses: responses.filter((r) => r.opportunity_id === o.id) })),
    reports: reports.map((r) => ({
      id: identityOf(r), type: r.type, period_start: r.period.start, period_end: r.period.end, series: seriesOf(r), version: r.version, language: r.language, title: r.title, subtitle: r.subtitle || null, summary: r.summary,
      research_from: r.research?.from || null, research_to: r.research?.to || null, change_note: r.changeNote || null, pdf_path: r.pdfPath || null, status: newest.get(seriesOf(r)) === r.version ? 'published' : 'superseded', published_at: r.publishedAt || `${r.period.end}T16:00:00Z`,
    }) as Report).sort((a, b) => b.period_end.localeCompare(a.period_end)),
    items: reports.filter((r) => newest.get(seriesOf(r)) === r.version).flatMap((r) => r.items.map((i: any, n: number) => ({ series: seriesOf(r), key: i.key, position: n, kind: i.kind, nature: i.nature, name: i.name, description: i.description, platforms: i.platforms || [], category: i.category || null, pillar: i.pillar || null, maturity: i.maturity || null, confidence: i.confidence || null }))),
    feedback, marks, comments,
    goals: (s.goals || []).map((g: any) => ({ ...blank(['detail', 'metric', 'target', 'due_on']), progress: 0, status: 'open', position: 0, ...g })),
    months: (s.months || []).map((m: any) => ({ manager_reflection: null, creator_reflection: null, ...m })),
    meetings: (s.meetings || []).map((m: any) => ({ title: null, minutes: 30, status: 'proposed', agenda: [], notes: null, join_url: null, ...m })).sort((a: any, b: any) => a.starts_at.localeCompare(b.starts_at)),
    actions: (s.actions || []).map((a: any) => ({ meeting_id: null, due_on: null, done_at: null, position: 0, ...a })),
    documents: (s.documents || []).map((d: any) => ({ note: null, url: null, storage_path: null, position: 0, ...d })),
    notices: [],
  };
}

export class PreviewOnly extends Error {}

export function memorySource(mode: 'demo' | 'preview', approved: Approved): Source {
  // In the sample build marks and comments work until the page is reloaded. In the preview nothing can be changed.
  const change = async () => {
    if (mode === 'preview') throw new PreviewOnly();
  };
  return {
    mode,
    load: async () => portalFrom(approved),
    async content(series, version) {
      const found = (approved.reports || []).filter((r) => seriesOf(r) === series && (!version || r.version === version)).sort((a, b) => b.version - a.version)[0];
      if (!found) throw new Error('That report isn’t here.');
      return found;
    },
    file: async (path) => approved.files?.[path] ?? null,
    setPreferences: async () => {},
    seeNotices: async () => {},
    mark: async (_series, p) => (p.bookmarked === undefined ? undefined : change()),
    setIdea: change, comment: change, respond: change, updateGoal: change, reflect: change, tick: change,
  };
}
