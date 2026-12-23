import { ChevronRight, FileText } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { longDay, money, shortDay } from '../lib/dates.ts';
import { useStore } from '../lib/store.tsx';
import type { Answer, Opportunity } from '../lib/types.ts';
import { Conversation, Empty, Paragraphs, Section, Title } from '../ui/kit.tsx';
import { NotHere } from './NotHere.tsx';

const last = (o: Opportunity) => o.responses.at(-1);
export function Opportunities() {
  const { portal, w, l } = useStore();
  const groups = [
    [w.opportunities.open, portal.opportunities.filter((o) => o.status === 'open' && !last(o))],
    [w.opportunities.answered, portal.opportunities.filter((o) => o.status === 'open' && last(o))],
    [w.opportunities.closed, portal.opportunities.filter((o) => o.status === 'closed')],
  ] as const;
  return (
    <>
      <Title lead={w.opportunities.lead}>{w.opportunities.title}</Title>
      {!portal.opportunities.length && <Empty>{w.opportunities.empty}</Empty>}
      {groups.map(([title, list]) => list.length > 0 && (
        <Section key={title} title={title}>
          <ul className="offers">
            {list.map((o) => (
              <li key={o.id}>
                <Link to={`/opportunities/${o.id}`}>
                  <span className="brand-name">{o.brand_name}{o.title && <span className="muted">{o.title}</span>}</span>
                  <span className="brand-next">{o.outcome || (last(o) ? `${last(o)!.author_name} ${w.opportunities.said[last(o)!.answer]}` : o.overview)}</span>
                  <span className="offer-fee">{o.compensation_amount !== null && money(o.compensation_amount, o.compensation_currency!, l)}{o.status === 'open' && !last(o) && o.decide_by && <span className="muted">{w.opportunities.by(shortDay(o.decide_by, l))}</span>}</span>
                  <ChevronRight size={20} aria-hidden className="go" />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </>
  );
}

const ANSWERS: Answer[] = ['interested', 'different_rate', 'more_info', 'not_interested'];
function AnswerForm({ o }: { o: Opportunity }) {
  const { portal, w, source, act } = useStore();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [comment, setComment] = useState('');
  const [rate, setRate] = useState('');
  const [again, setAgain] = useState(false);
  const [wrong, setWrong] = useState('');
  const [box, rateBox] = [useId(), useId()];
  const currency = o.compensation_currency || 'USD';
  const sent = last(o);
  if (sent && !again)
    return (
      <div className="answer">
        <ul className="answers-sent">{o.responses.map((r) => <li key={r.id}><strong>{r.author_name}</strong> {w.opportunities.said[r.answer]}{r.suggested_amount !== null && <>: {r.suggested_currency} {r.suggested_amount.toLocaleString()}</>}.{r.comment && <span className="muted event-note">{r.comment}</span>}</li>)}</ul>
        <p className="small">{w.opportunities.sent} {w.opportunities.promise}</p>
        <button type="button" className="plain" onClick={() => setAgain(true)}>{w.opportunities.change}</button>
      </div>
    );
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!answer) return;
    const amount = Number(rate.replace(/[^\d.]/g, ''));
    if (answer === 'different_rate' && !(amount > 0)) return setWrong(w.opportunities.invalid);
    if (answer === 'more_info' && !comment.trim()) return setWrong(w.comments.empty);
    setWrong('');
    const extra = { ...(answer === 'different_rate' && { amount, currency }), ...(comment.trim() && { comment: comment.trim() }) };
    const mine = { id: crypto.randomUUID(), opportunity_id: o.id, author_name: portal.me.name, answer, suggested_amount: extra.amount ?? null, suggested_currency: extra.currency ?? null, comment: extra.comment ?? null, created_at: new Date().toISOString() };
    setAgain(false);
    act((p) => ({ ...p, opportunities: p.opportunities.map((x) => (x.id === o.id ? { ...x, responses: [...x.responses, mine] } : x)) }), () => source.respond(o.id, answer, extra));
  };
  return (
    <form className="answer" onSubmit={send}>
      <h2>{w.opportunities.question}</h2>
      <div className="answer-choices">
        {ANSWERS.map((a) => <button key={a} type="button" aria-pressed={answer === a} onClick={() => { setAnswer(a); setWrong(''); }}>{w.opportunities.answers[a]}</button>)}
      </div>
      {answer && (
        <>
          {answer === 'different_rate' && <div className="field"><label htmlFor={rateBox}>{w.opportunities.rate} ({currency})</label><input id={rateBox} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></div>}
          <div className="field"><label htmlFor={box}>{answer === 'more_info' ? w.opportunities.ask : w.opportunities.comment}</label><textarea id={box} rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} /></div>
          {wrong && <p role="alert" className="late">{wrong}</p>}
          <button type="submit" className="button">{w.send}</button>
        </>
      )}
      <p className="small">{w.opportunities.promise}</p>
    </form>
  );
}

export function OpportunityPage() {
  const { id } = useParams();
  const { portal, w, l, source } = useStore();
  const o = portal.opportunities.find((x) => x.id === id);
  if (!o) return <NotHere to="/opportunities" label={w.opportunities.title} />;
  const parts = [[w.opportunities.deliverables, o.deliverables], [w.opportunities.dates, o.campaign_dates], [w.opportunities.rights, o.usage_rights], [w.opportunities.exclusivity, o.exclusivity]].filter(([, v]) => v) as [string, string][];
  const openBrief = async () => {
    const tab = window.open('', '_blank');
    const address = await source.file(o.brief_path!);
    if (address && tab) { tab.opener = null; tab.location.href = address; } else tab?.close();
  };
  return (
    <>
      <Title back={{ to: '/opportunities', label: w.opportunities.title }} lead={o.title || undefined}>{o.brand_name}</Title>
      <div className="split">
        <div>
          <div className="prose"><Paragraphs text={o.overview} /></div>
          {o.recommendation && <blockquote className="note"><h2>{w.opportunities.recommends}</h2><Paragraphs text={o.recommendation} /></blockquote>}
          {o.brief && <Section title={w.opportunities.brief}><div className="prose"><Paragraphs text={o.brief} /></div></Section>}
          {o.brief_path && <button type="button" className="plain" onClick={openBrief}><FileText size={18} aria-hidden /> {w.opportunities.briefFile}</button>}
        </div>
        <div>
          {o.compensation_amount !== null && <p className="fee">{money(o.compensation_amount, o.compensation_currency!, l)}{o.compensation_note && <span>{o.compensation_note}</span>}</p>}
          <dl className="facts">{parts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd><Paragraphs text={value} /></dd></div>)}</dl>
          {o.status === 'closed' ? <div className="answer"><h2>{w.opportunities.outcome}</h2><p>{o.outcome || w.opportunities.closed}</p></div> : <>{o.decide_by && !last(o) && <p className="strong decide">{w.opportunities.by(longDay(o.decide_by, l))}</p>}<AnswerForm key={o.id} o={o} /></>}
        </div>
        <div className="after"><Conversation subject="opportunity" id={o.id} label={w.comments.write} open={o.status === 'open'} /></div>
      </div>
    </>
  );
}
