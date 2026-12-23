import { Search } from 'lucide-react';
import { useDeferredValue } from 'react';
import { Link, useSearchParams } from 'react-router';
import { addDays, dayAndYear } from '../lib/dates.ts';
import { isNew, latestReport } from '../lib/figures.ts';
import { useStore } from '../lib/store.tsx';
import { REPORT_TYPES } from '../../contract/contract.js';
import type { Report, ReportType } from '../lib/types.ts';
import { Cover } from '../ui/cover.tsx';
import { BookmarkButton, Choices, Empty, Pick, Section, Title } from '../ui/kit.tsx';
import { plain } from './Brands.tsx';

const linkTo = (r: Report) => `/trends/${r.type}/${r.period_start}`;
const STATES = ['interested', 'saved', 'planning', 'filmed', 'published', 'not_for_me'] as const;

export function Trends() {
  const { portal, w, l, today } = useStore();
  const [params, setParams] = useSearchParams();
  const get = (key: string) => params.get(key) || '';
  const set = (key: string, value: string) => setParams((p) => { if (value) p.set(key, value); else p.delete(key); return p; }, { replace: true });
  const q = useDeferredValue(plain(get('q')));
  const live = portal.reports.filter((r) => r.status === 'published');
  const lead = latestReport(portal.reports);
  const showIdeas = get('show') === 'ideas';
  const saved = get('show') === 'bookmarks';
  const type = get('type') as ReportType | '';
  const types = REPORT_TYPES.filter((t) => live.some((r) => r.type === t)) as ReportType[];
  const marked = new Set(portal.marks.filter((m) => m.bookmarked).map((m) => m.series));
  const reports = live.filter((r) => (saved ? marked.has(r.series) : true) && (!type || r.type === type));
  const oldest = get('when') ? addDays(today, -30 * Number(get('when'))) : '';
  const bySeries = new Map(live.map((r) => [r.series, r]));
  const choice = (key: 'category' | 'pillar', label: string) => {
    const list = [...new Set(portal.items.map((i) => i[key]).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, l));
    return list.length > 1 && <Pick label={label} value={get(key)} onChange={(v) => set(key, v)} options={[{ value: '', label: w.trends.any }, ...list.map((v) => ({ value: v, label: v }))]} />;
  };
  const platforms = [...new Set(portal.items.flatMap((i) => i.platforms))].sort();
  const stateOf = (series: string, key: string) => portal.feedback.find((f) => f.series === series && f.item_key === key)?.state;
  const items = !showIdeas ? [] : portal.items
    .filter((i) => {
      const r = bySeries.get(i.series);
      return r && (!get('platform') || i.platforms.includes(get('platform'))) && (!get('category') || i.category === get('category')) && (!get('pillar') || i.pillar === get('pillar')) && (!type || r.type === type)
        && (!get('state') || stateOf(i.series, i.key) === get('state')) && (!oldest || r.period_end >= oldest) && (!q || plain(`${i.name} ${i.description} ${i.category || ''} ${i.pillar || ''} ${r.title}`).includes(q));
    })
    .sort((a, b) => bySeries.get(b.series)!.period_end.localeCompare(bySeries.get(a.series)!.period_end) || a.position - b.position);

  if (!live.length) return <><Title lead={w.trends.lead}>{w.trends.title}</Title><Empty>{w.trends.empty}</Empty></>;
  const rest = type || saved ? reports : reports.filter((r) => r !== lead);
  return (
    <>
      <Title lead={w.trends.lead} aside={<Choices label={w.trends.title} value={showIdeas ? 'ideas' : saved ? 'bookmarks' : ''} onChange={(v) => setParams(v ? { show: v } : {})} options={[{ value: '', label: w.trends.reports }, { value: 'ideas', label: w.trends.ideas }, { value: 'bookmarks', label: w.trends.onlyBookmarked }]} />}>{w.trends.title}</Title>
      {showIdeas ? (
        <>
          <div className="tools tools-many">
            <label className="find"><Search size={18} aria-hidden /><span className="hidden-text">{w.trends.find}</span><input type="search" placeholder={w.trends.find} value={get('q')} onChange={(e) => set('q', e.target.value)} /></label>
            {platforms.length > 1 && <Pick label={w.trends.platform} value={get('platform')} onChange={(v) => set('platform', v)} options={[{ value: '', label: w.trends.any }, ...platforms.map((p) => ({ value: p, label: p }))]} />}
            {choice('category', w.trends.category)}
            {choice('pillar', w.trends.pillar)}
            <Pick label={w.trends.state} value={get('state')} onChange={(v) => set('state', v)} options={[{ value: '', label: w.trends.any }, ...STATES.map((s) => ({ value: s, label: w.trends.states[s] }))]} />
            <Pick label={w.trends.when} value={get('when')} onChange={(v) => set('when', v)} options={[{ value: '', label: w.trends.any }, ...[1, 3, 6, 12].map((m) => ({ value: String(m), label: w.trends.months(m) }))]} />
          </div>
          <p className="muted" role="status">{items.length ? w.trends.count(items.length) : w.trends.none}</p>
          <ul className="found">
            {items.map((i) => {
              const r = bySeries.get(i.series)!;
              const state = stateOf(i.series, i.key);
              return (
                <li key={`${i.series}#${i.key}`}>
                  <Link to={`${linkTo(r)}#${i.key}`} lang={r.language}>
                    <span className="brand-name">{i.name}</span>
                    <span className="found-text">{i.description}</span>
                    <span className="muted" lang={l}>{w.trends.nature[i.nature]}{i.platforms.length > 0 && `, ${i.platforms.join(', ')}`}. {w.trends.inReport(r.title)}.{state && <strong> {w.trends.states[state]}</strong>}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <>
          {lead && !type && !saved && (
            <article className="featured">
              <Link to={linkTo(lead)} viewTransition tabIndex={-1} aria-hidden><Cover report={lead} lead bare /></Link>
              <div lang={lead.language}>
                <h2><Link to={linkTo(lead)} viewTransition>{lead.title}</Link>{isNew(lead, portal) && <span className="new" lang={l}>{w.new}</span>}</h2>
                {lead.subtitle && <p className="lead">{lead.subtitle}</p>}
                <p>{lead.summary}</p>
                <p className="muted" lang={l}>{w.trends.published(dayAndYear(lead.published_at, l))}.</p>
                <div className="row"><Link to={linkTo(lead)} className="button" viewTransition lang={l}>{w.overview.read}</Link><BookmarkButton series={lead.series} /></div>
              </div>
            </article>
          )}
          <Section title={saved ? w.trends.onlyBookmarked : type ? w.trends.reports : w.trends.past} aside={types.length > 1 && !saved && <Choices label={w.trends.reports} value={type} onChange={(v) => set('type', v)} options={[{ value: '', label: w.trends.allTypes }, ...types.map((t) => ({ value: t, label: w.trends.types[t] }))]} />}>
            {rest.length ? (
              <ul className="shelf">
                {rest.map((r) => (
                  <li key={r.id}>
                    <Link to={linkTo(r)} viewTransition><Cover report={r} /></Link>
                    <div className="row"><BookmarkButton series={r.series} small />{isNew(r, portal) && <span className="new">{w.new}</span>}</div>
                  </li>
                ))}
              </ul>
            ) : <Empty>{w.trends.none}</Empty>}
          </Section>
        </>
      )}
    </>
  );
}
