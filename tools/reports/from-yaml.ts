// Turns an issue of the weekly report sites (src/content/issues/*.yaml) into a report file. It only moves what's written there:
// nothing is added, and what the issue doesn't say stays out.
import { parse } from 'yaml';

export const slugOf = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '');
const plain = (text: unknown) => String(text ?? '').replace(/\*([^*]+)\*/g, '$1').trim();
const heading = (lines: string[]) => plain(lines.join(' ')).replace(/\s+/g, ' ');
const unquote = (text: string) => plain(text).replace(/^[“"]([^“”"]*)[”"]\.?$/, '$1');
const list = (text?: string) => plain(text).split(/\s*[,;]\s*/).filter(Boolean).map((x) => x[0].toUpperCase() + x.slice(1));
const day = (value: unknown) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value));
const PLATFORMS: [RegExp, string][] = [[/instagram\.com/, 'Instagram'], [/tiktok\.com/, 'TikTok'], [/youtube\.com|youtu\.be/, 'YouTube'], [/pinterest\./, 'Pinterest'], [/facebook\.com/, 'Facebook']];
const platformsOf = (links: { url: string }[] = []) => [...new Set(links.flatMap((l) => PLATFORMS.filter(([p]) => p.test(l.url)).map(([, name]) => name)))];
const tidy = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length))) as T;

export function reportFromYaml(text: string, { creator, language = 'en' }: { creator: string; language?: string }) {
  const d = parse(text);
  if (!d?.five?.items || !d?.ideas?.items) throw new Error('This doesn’t look like an issue of a weekly report site.');
  if (d.draft) throw new Error('This issue is still a draft. Finish it first (draft: false).');
  const used = new Set<string>();
  const key = (name: string) => {
    const base = slugOf(name) || 'item';
    let k = base;
    for (let n = 2; used.has(k); n++) k = `${base}-${n}`;
    used.add(k);
    return k;
  };
  const source = (l: any) => ({ label: plain(l.label), url: String(l.url).replace(/^http:/, 'https:') });
  const pillars = Object.fromEntries(d.ideas.segments.map((s: any) => [s.id, plain(s.label)]));
  const trends = d.five.items.map((t: any) => tidy({
    key: key(t.title), kind: t.links?.length ? 'trend' : 'idea', nature: t.links?.length ? 'observed' : 'suggestion', name: plain(t.title), description: plain(t.what),
    platforms: platformsOf(t.links), category: plain(d.topic), whyItMatters: plain(t.more), adaptation: plain(t.makeItYours), hook: unquote(t.hook), execution: t.ways.map(plain), caution: plain(t.careful),
    brandCategories: list(t.brands), sources: (t.links || []).map(source),
  }));
  const ideas = d.ideas.items.map((i: any) => tidy({
    key: key(i.title), kind: 'idea', nature: 'suggestion', name: plain(i.title), description: i.stage ? `${plain(i.format)}. ${plain(i.stage)}.` : plain(i.format), category: plain(d.topic), pillar: pillars[i.segment],
    hook: unquote(i.hook), execution: i.shots.map(plain), caption: plain(i.caption), format: plain(i.format), effort: plain(i.level), brandCategories: list(i.brands),
  }));
  const c = d.challenge;
  const s = d.sound;
  return tidy({
    schema: 'byb.trend-report/1', creator, type: 'weekly', language, title: heading(d.headline).replace(/\.$/, ''), subtitle: plain(d.homeLine).slice(0, 200), summary: plain(d.lede),
    period: { start: day(d.start), end: day(d.end) }, version: 1, createdBy: 'claude', figuresChecked: d.figuresChecked === true,
    highlights: d.week.items.map((x: any) => ({ title: plain(x.title), body: plain(x.body) })), items: [...trends, ...ideas],
    audience: d.talking.questions.map((q: any) => tidy({ text: plain(q.text), source: q.link && source(q.link) })),
    sections: [
      c && tidy({ title: heading(c.headline), paragraphs: [plain(c.body), plain(c.closer)].filter(Boolean), steps: c.steps?.map(plain) }),
      s && tidy({ title: heading(s.headline), paragraphs: [plain(s.lead), ...(s.instead || []).map(plain)].filter(Boolean) }),
    ].filter(Boolean),
    limits: d.originals.notes.map(plain), sources: d.originals.groups.flatMap((g: any) => g.links.map(source)),
  });
}
