import { Check, Video } from 'lucide-react';
import { cityOf, dayAndYear, dayIn, longDay, sentence, shortDay, timeIn } from '../lib/dates.ts';
import { useStore } from '../lib/store.tsx';
import type { Action, Meeting } from '../lib/types.ts';
import { Conversation, Empty, Paragraphs, Section, Title } from '../ui/kit.tsx';

export function Actions({ list }: { list: Action[] }) {
  const { portal, w, l, today, source, act } = useStore();
  const tick = (a: Action) => act((p) => ({ ...p, actions: p.actions.map((x) => (x.id === a.id ? { ...x, done_at: a.done_at ? null : new Date().toISOString() } : x)) }), () => source.tick(a.id, !a.done_at));
  return (
    <ul className="actions">
      {list.map((a) => {
        const words = <><span className="strong">{a.title}</span><span className={!a.done_at && a.due_on && a.due_on < today ? 'late' : 'muted'}>{a.owner === 'manager' ? w.manager : portal.creator.greeting_name}{!a.done_at && a.due_on && `, ${w.overview.by(shortDay(a.due_on, l))}`}</span></>;
        return (
          <li key={a.id} className={a.done_at ? 'is-done' : ''}>
            {a.owner === 'creator'
              ? <label><input type="checkbox" checked={Boolean(a.done_at)} onChange={() => tick(a)} /><span>{words}</span></label>
              : <div><span className="tick" aria-hidden>{a.done_at && <Check size={16} />}</span><span>{words}{a.done_at && <span className="hidden-text">{w.overview.done}</span>}</span></div>}
          </li>
        );
      })}
    </ul>
  );
}

const Agenda = ({ meeting }: { meeting: Meeting }) => meeting.agenda.length > 0 && <ol className="agenda">{meeting.agenda.map((a, i) => <li key={i}>{a}</li>)}</ol>;

export function Meetings() {
  const { portal, w, l } = useStore();
  const zone = portal.creator.timezone;
  const over = (m: Meeting) => m.status === 'done' || Date.parse(m.starts_at) + m.minutes * 60_000 < Date.now();
  const next = portal.meetings.find((m) => m.status !== 'cancelled' && !over(m));
  const past = portal.meetings.filter((m) => m.status !== 'cancelled' && over(m)).reverse();
  const open = portal.actions.filter((a) => !a.done_at || a.meeting_id === past[0]?.id);
  return (
    <>
      <Title lead={w.meetings.lead}>{w.meetings.title}</Title>
      <div className="split">
        <Section title={w.meetings.next}>
          {next ? (
            <>
              <p className="when">{sentence(longDay(dayIn(next.starts_at, zone), l))}</p>
              <p>{w.meetings.time(timeIn(next.starts_at, zone, l), cityOf(zone))}. {sentence(w.meetings.minutes(next.minutes))}.</p>
              {next.status === 'proposed' && <p className="muted">{w.meetings.proposed}</p>}
              {next.join_url && <a href={next.join_url} target="_blank" rel="noopener noreferrer" className="button"><Video size={18} aria-hidden /> {w.meetings.join}</a>}
              {next.agenda.length > 0 && <h3>{w.meetings.agenda}</h3>}
              <Agenda meeting={next} />
              <Conversation subject="meeting" id={next.id} label={w.meetings.ask} />
            </>
          ) : <Empty>{w.meetings.none}</Empty>}
        </Section>
        {open.length > 0 && <Section title={w.meetings.actions}><Actions list={open} /></Section>}
      </div>
      <Section title={w.meetings.past}>
        {past.length ? past.map((m, i) => (
          <details key={m.id} className="past" open={i === 0}>
            <summary>{dayAndYear(dayIn(m.starts_at, zone), l)}{m.title && <span className="muted">{m.title}</span>}</summary>
            <div className="past-body">
              <div>{m.notes ? <div className="prose"><Paragraphs text={m.notes} /></div> : <Agenda meeting={m} />}</div>
              <Conversation subject="meeting" id={m.id} label={w.meetings.ask} open={false} />
            </div>
          </details>
        )) : <Empty>{w.meetings.noPast}</Empty>}
      </Section>
    </>
  );
}
