import { ChevronRight, Search } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router';
import { money, monthName, shortDay } from '../lib/dates.ts';
import { figures, groupOf, GROUPS, isTalking } from '../lib/figures.ts';
import { usePicture, useStore } from '../lib/store.tsx';
import type { Brand } from '../lib/types.ts';
import { Choices, Conversation, Day, Empty, Paragraphs, Pick, Section, Status, Title } from '../ui/kit.tsx';
import { NotHere } from './NotHere.tsx';

export const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
function Logo({ path }: { path: string }) {
  const address = usePicture(path);
  return address && <img src={address} alt="" className="logo" />;
}

export function Brands() {
  const { portal, w, l, today } = useStore();
  const [params, setParams] = useSearchParams();
  const get = (key: string) => params.get(key) || '';
  const set = (key: string, value: string) => setParams((p) => { if (value) p.set(key, value); else p.delete(key); return p; }, { replace: true });
  const f = figures(portal.brands, today);
  const views: Record<string, Brand[]> = { contacted: f.contacted, received: f.received, talking: f.talking, negotiating: f.negotiating, confirmed: f.confirmedThisYear };
  const view = get('view') as keyof typeof w.brands.views;
  const q = plain(get('q'));
  const list = (views[view] || portal.brands)
    .filter((b) => !get('category') || b.category === get('category'))
    .filter((b) => !q || plain(`${b.brand_name} ${b.category || ''} ${w.status[b.status]} ${b.public_note || ''}`).includes(q))
    .sort((a, b) => (b.latest_activity_on || '').localeCompare(a.latest_activity_on || ''));
  const categories = [...new Set(portal.brands.map((b) => b.category).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, l));
  const events = list.flatMap((b) => b.events.map((e) => ({ ...e, brand: b }))).sort((a, b) => b.happened_on.localeCompare(a.happened_on));
  const months = [...new Set(events.map((e) => e.happened_on.slice(0, 7)))];
  const byDate = get('by') === 'date';

  if (!portal.brands.length) return <><Title lead={w.brands.lead}>{w.brands.title}</Title><Empty>{w.brands.empty}</Empty></>;
  return (
    <>
      <Title lead={w.brands.lead}>{w.brands.title}</Title>
      <div className="tools">
        <label className="find"><Search size={18} aria-hidden /><span className="hidden-text">{w.brands.find}</span><input type="search" placeholder={w.brands.find} value={get('q')} onChange={(e) => set('q', e.target.value)} /></label>
        {categories.length > 1 && <Pick label={w.brands.facts.category} value={get('category')} onChange={(v) => set('category', v)} options={[{ value: '', label: w.all }, ...categories.map((c) => ({ value: c, label: c }))]} />}
        <Choices label={w.brands.history} value={byDate ? 'date' : 'brand'} onChange={(v) => set('by', v === 'date' ? 'date' : '')} options={[{ value: 'brand', label: w.brands.byBrand }, { value: 'date', label: w.brands.byDate }]} />
      </div>
      {views[view] && <p className="showing"><strong>{w.brands.views[view]}</strong> <button type="button" className="quiet" onClick={() => set('view', '')}>{w.clear}</button></p>}
      {!list.length && <Empty>{w.brands.none}</Empty>}

      {byDate
        ? months.map((m) => (
            <Section key={m} title={monthName(`${m}-01`, l, m.slice(0, 4) !== today.slice(0, 4))}>
              <ol className="days">
                {events.filter((e) => e.happened_on.startsWith(m)).map((e, i) => (
                  <li key={i}><Day on={e.happened_on} /><p><Link to={`/brands/${e.brand.id}`}>{e.brand.brand_name}</Link> <span>{w.events[e.kind]}</span>{e.note && <span className="muted event-note">{e.note}</span>}</p></li>
                ))}
              </ol>
            </Section>
          ))
        : GROUPS.map((group) => {
            const mine = list.filter((b) => groupOf(b) === group);
            return mine.length > 0 && (
              <Section key={group} title={w.brands.groups[group]} aside={<span className="count">{mine.length}</span>}>
                <ul className="brands">
                  {mine.map((b) => (
                    <li key={b.id}>
                      <Link to={`/brands/${b.id}`}>
                        {b.logo && <Logo path={b.logo} />}
                        <span className="brand-name">{b.brand_name}{b.category && !(b.name_hidden) && <span className="muted">{b.category}</span>}</span>
                        <span className="brand-next">{b.next_step || (b.latest_activity_on && w.brands.updated(shortDay(b.latest_activity_on, l)))}</span>
                        <Status status={b.status} />
                        <ChevronRight size={20} aria-hidden className="go" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            );
          })}
    </>
  );
}

export function BrandPage() {
  const { id } = useParams();
  const { portal, w, l } = useStore();
  const b = portal.brands.find((x) => x.id === id);
  if (!b) return <NotHere to="/brands" label={w.brands.title} />;
  const opportunity = portal.opportunities.find((o) => o.brand_name === b.brand_name && o.status === 'open');
  const facts = [
    [w.brands.facts.deliverables, b.deliverables],
    [w.brands.facts.budget, b.budget_amount !== null && <>{money(b.budget_amount, b.budget_currency!, l)}{isTalking(b) && <span className="muted"> ({w.brands.possible})</span>}</>],
    [w.brands.facts.timeline, b.timeline],
    [w.brands.facts.source, w.source[b.source as keyof typeof w.source]],
    [w.brands.facts.category, b.category],
  ].filter(([, value]) => value);
  return (
    <>
      <Title back={{ to: '/brands', label: w.brands.title }} aside={<Status status={b.status} />}>{b.brand_name}</Title>
      <div className="split">
        <div>
          {b.next_step && <div className="next-step"><h2>{w.brands.next}</h2><p>{b.next_step}</p>{opportunity && <Link to={`/opportunities/${opportunity.id}`} className="button">{w.brands.seeOpportunity}</Link>}</div>}
          {b.public_note && <div className="prose"><Paragraphs text={b.public_note} /></div>}
          <Section title={w.brands.history}>
            {b.events.length ? (
              <ol className="history">
                {[...b.events].reverse().map((e, i) => <li key={i} className={i === 0 ? 'last' : ''}><Day on={e.happened_on} /><div><p className="strong">{w.events[e.kind]}</p>{e.note && <p>{e.note}</p>}</div></li>)}
              </ol>
            ) : <Empty>{w.brands.noHistory}</Empty>}
          </Section>
        </div>
        <div>
          <dl className="facts">{facts.map(([label, value]) => <div key={String(label)}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <Conversation subject="brand" id={b.id} label={w.brands.say} />
        </div>
      </div>
    </>
  );
}
