import { ArrowRight, Check } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import { addDays, cityOf, dayAndYear, dayIn, hourIn, longDay, mondayOf, monthName, sentence, shortDay, timeIn } from '../lib/dates.ts';
import { figures, goalProgress, isNew, latestReport, pending, weeks, type Line } from '../lib/figures.ts';
import { usePicture, useStore } from '../lib/store.tsx';
import { Cover, Patchwork } from '../ui/cover.tsx';
import { Amounts, Empty, Section } from '../ui/kit.tsx';

/** "A, B and C" in either language, when A, B and C aren't plain text. */
function Listed({ of }: { of: ReactNode[] }) {
  const { l } = useStore();
  const parts = new Intl.ListFormat(l, { type: 'conjunction' }).formatToParts(of.map((_, i) => String(i)));
  return <>{parts.map((p, i) => <Fragment key={i}>{p.type === 'element' ? of[Number(p.value)] : p.value}</Fragment>)}</>;
}
/** Puts the names, already as links, where the sentence has its mark. */
const fill = (sentence: string, inside: ReactNode) => {
  const [a, b] = sentence.split('\u0000');
  return <>{a}{inside}{b}</>;
};
function WeekLine({ line }: { line: Line }) {
  const { w } = useStore();
  if (line.kind === 'report') return fill(w.overview.lines.report('\u0000'), <Listed of={line.reports.map((r) => <Link to={`/trends/${r.type}/${r.period_start}`}>{r.title}</Link>)} />);
  if (line.kind === 'action') return <>{w.overview.lines.action(line.actions.map((a) => a.title.replace(/[.]$/, '')).join('; '))}.</>;
  return fill(w.overview.lines[line.kind]('\u0000', line.brands.length), <Listed of={line.brands.map((b) => <Link to={`/brands/${b.id}`}>{b.brand_name}</Link>)} />);
}

export function Overview() {
  const { portal, w, l, today, source, act } = useStore();
  const { creator } = portal;
  const photo = usePicture(creator.profile.photo);
  const playful = creator.theme.base === 'playful';
  const hour = hourIn(creator.timezone);
  const hello = hour < 12 ? w.hello.morning : hour < 19 ? w.hello.afternoon : w.hello.evening;
  const f = figures(portal.brands, today);
  const month = monthName(today, l);
  const s = w.overview.story;
  const story = [f.contacted.length && s.contacted(f.contacted.length), f.followUps && s.followUps(f.followUps), f.talking.length && s.talking(f.talking.length), f.confirmed.length && s.confirmed(f.confirmed.length)].filter(Boolean) as string[];
  const todo = pending(portal);
  const done = weeks(portal, today);
  const report = latestReport(portal.reports);
  const meeting = portal.meetings.find((m) => ['proposed', 'confirmed'].includes(m.status) && Date.parse(m.starts_at) + m.minutes * 60_000 > Date.now());
  const goals = portal.goals.filter((g) => g.month.slice(0, 7) === today.slice(0, 7) && g.status !== 'moved');
  const hers = goals.filter((g) => g.owner === 'manager');
  const year = today.slice(0, 4);
  const tick = (id: string) => act((p) => ({ ...p, actions: p.actions.map((a) => (a.id === id ? { ...a, done_at: new Date().toISOString() } : a)) }), () => source.tick(id, true), w.saved);
  const row = (label: string, value: ReactNode, to?: string) => (
    <div><dt>{to ? <Link to={to}>{label}</Link> : label}</dt><dd>{value}</dd></div>
  );

  return (
    <>
      <title>{w.app}</title>
      <header className={`hero ${photo ? '' : 'hero-plain'}`}>
        {photo && <div className="hero-photo"><img src={photo} alt={creator.display_name} fetchPriority="high" /></div>}
        <div className="hero-words">
          <h1 tabIndex={-1}><span>{hello},</span> {portal.me.name}</h1>
          <p>{story.length ? <>{s.lead(month)} <Listed of={story.map((x) => <span className="whole">{x}</span>)} />.</> : s.quiet}</p>
        </div>
        {playful && <Patchwork seed={creator.slug} width={1200} height={56} smallest={24} className="strip" />}
      </header>

      <div className="overview">
        <div className="overview-main">
          <Section title={w.overview.waiting}>
            {todo.length ? (
              <ul className="todo">
                {todo.map((t) => (
                  <li key={t.id}>
                    <div>
                      <p className="strong">{t.title}</p>
                      {t.due && <p className={t.due < today ? 'late' : 'muted'}>{w.overview.by(shortDay(t.due, l))}</p>}
                    </div>
                    {t.kind === 'opportunity' ? <Link to={`/opportunities/${t.id}`} className="button">{w.overview.answer}</Link> : <button type="button" className="plain" onClick={() => tick(t.id)}><Check size={18} aria-hidden /> {w.overview.done}</button>}
                  </li>
                ))}
              </ul>
            ) : <Empty>{w.overview.nothing}</Empty>}
          </Section>

          <Section title={w.overview.work}>
            {creator.manager_note && (
              <blockquote className="note">
                <p>{creator.manager_note}</p>
                <footer>{w.manager}{creator.manager_note_on && <time dateTime={creator.manager_note_on}>, {shortDay(creator.manager_note_on, l)}</time>}</footer>
              </blockquote>
            )}
            {done.map((week) => (
              <div key={week.start} className="week">
                <h3>{week.start === mondayOf(today) ? w.overview.thisWeek : week.start === addDays(mondayOf(today), -7) ? w.overview.lastWeek : w.overview.weekOf(shortDay(week.start, l))}</h3>
                <ul>{week.lines.map((line) => <li key={line.kind}><WeekLine line={line} /></li>)}</ul>
              </div>
            ))}
            {!done.length && <Empty>{w.overview.noWork}</Empty>}
          </Section>
        </div>

        <aside className="overview-side">
          <Section title={w.overview.latest}>
            {report ? (
              <Link to={`/trends/${report.type}/${report.period_start}`} className="lead-report" viewTransition>
                <Cover report={report} lead />
                <span className="lead-report-go">{w.overview.read} <ArrowRight size={18} aria-hidden />{isNew(report, portal) && <span className="new">{w.new}</span>}</span>
              </Link>
            ) : <Empty>{w.overview.noReport}</Empty>}
          </Section>
          <Section title={w.overview.next}>
            {meeting ? (
              <Link to="/meetings" className="next-meeting">
                <span className="strong">{sentence(longDay(dayIn(meeting.starts_at, creator.timezone), l))}</span>
                <span>{w.meetings.time(timeIn(meeting.starts_at, creator.timezone, l), cityOf(creator.timezone))}{meeting.status === 'proposed' && `, ${w.meetings.proposed.toLowerCase()}`}</span>
              </Link>
            ) : <Empty>{w.overview.noMeeting}</Empty>}
          </Section>
          <Section title={w.overview.goals}>
            {goals.length ? (
              <Link to="/goals" className="goal-lines">
                {goals.filter((g) => g.owner === 'creator').slice(0, 3).map((g) => {
                  const p = goalProgress(g, portal.brands);
                  return <span key={g.id}><span>{g.title}</span><span>{g.target ? w.overview.of(p.value, p.target) : p.done && w.goals.done}</span><span className="bar" aria-hidden><i style={{ width: `${Math.min(100, (p.value / p.target) * 100)}%` }} /></span></span>;
                })}
                {hers.length > 0 && <span className="muted">{w.goals.hers}: {w.goals.summary(hers.filter((g) => goalProgress(g, portal.brands).done).length, hers.length)}</span>}
              </Link>
            ) : <Empty>{w.overview.noGoals}</Empty>}
          </Section>
        </aside>
      </div>

      <Section title={w.overview.numbers}>
        <div className="ledger">
          <div>
            <h3>{monthName(today, l)}</h3>
            <dl>
              {row(w.overview.contacted, f.contacted.length, '/brands?view=contacted')}
              {row(w.overview.followUps, f.followUps)}
              {row(w.overview.received, f.received.length, '/brands?view=received')}
              {row(w.overview.confirmedMonth, f.confirmed.length)}
            </dl>
          </div>
          <div>
            <h3>{w.overview.now}</h3>
            <dl>
              {row(w.overview.talking, f.talking.length, '/brands?view=talking')}
              {row(w.overview.negotiating, f.negotiating.length, '/brands?view=negotiating')}
              {row(w.overview.partnerships(year), f.confirmedThisYear.length, '/brands?view=confirmed')}
            </dl>
          </div>
          <div>
            <h3>{w.overview.money}</h3>
            <dl>
              {row(w.overview.confirmedMoney(year), <Amounts of={f.confirmedMoney} none={w.overview.noMoney} />)}
              {row(w.overview.potential, <Amounts of={f.potentialMoney} none={w.overview.noMoney} />)}
            </dl>
            <p className="small">{w.overview.potentialNote}</p>
          </div>
        </div>
      </Section>
      {creator.last_synced_at && <p className="synced">{w.overview.synced(dayAndYear(creator.last_synced_at, l))}</p>}
    </>
  );
}
