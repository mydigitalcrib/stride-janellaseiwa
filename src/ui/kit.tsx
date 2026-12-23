// Small pieces every page uses.
import { ArrowLeft, Bookmark, Check, Copy, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { money, shortDay } from '../lib/dates.ts';
import type { Money } from '../lib/figures.ts';
import { useStore } from '../lib/store.tsx';
import type { BrandStatus, Subject } from '../lib/types.ts';

/** Sets the tab's title and moves the reader to the new page's heading. */
export function Title({ children, lead, back, aside }: { children: string; lead?: string; back?: { to: string; label: string }; aside?: ReactNode }) {
  const { w } = useStore();
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${children} · ${w.app}`;
  }, [children, w]);
  return (
    <header className="title">
      {back && <Link to={back.to} className="back"><ArrowLeft size={18} aria-hidden /> {back.label}</Link>}
      <div className="title-row">
        <h1 ref={ref} tabIndex={-1}>{children}</h1>
        {aside}
      </div>
      {lead && <p className="lead">{lead}</p>}
    </header>
  );
}

export function Section({ title, aside, children, id }: { title: string; aside?: ReactNode; children: ReactNode; id?: string }) {
  const made = useId();
  return (
    <section aria-labelledby={id || made} className="section">
      <div className="section-head"><h2 id={id || made}>{title}</h2>{aside}</div>
      {children}
    </section>
  );
}

const TONE: Partial<Record<BrandStatus, string>> = { interested: 'talk', negotiating: 'talk', awaiting_approval: 'you', confirmed: 'won', in_progress: 'won', completed: 'won', declined: 'off', on_hold: 'off' };
export const Status = ({ status }: { status: BrandStatus }) => {
  const { w } = useStore();
  return <span className={`status status-${TONE[status] || 'wait'}`}>{w.status[status]}</span>;
};
export const Day = ({ on }: { on: string }) => {
  const { l } = useStore();
  return <time dateTime={on.slice(0, 10)}>{shortDay(on, l)}</time>;
};
export const Amounts = ({ of, none }: { of: Money[]; none: string }) => {
  const { l } = useStore();
  return of.length ? <>{of.map((m) => <span key={m.currency} className="amount">{money(m.amount, m.currency, l)}</span>)}</> : <span className="muted">{none}</span>;
};
export const Paragraphs = ({ text }: { text: string }) => <>{text.split(/\n{2,}/).map((p, i) => <p key={i}>{p.split('\n').map((line, n) => <span key={n}>{n > 0 && <br />}{line}</span>)}</p>)}</>;
export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;

/** One choice out of a few. */
export function Choices<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="choices">
      {options.map((o) => <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  );
}
export function Pick({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <label className="pick"><span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
    </label>
  );
}

export function CopyText({ text }: { text: string }) {
  const { w } = useStore();
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="quiet" onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); }, () => {})}>
      {done ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} {done ? w.trends.copied : w.trends.copy}
    </button>
  );
}

export function BookmarkButton({ series, small }: { series: string; small?: boolean }) {
  const { w, portal, source, act } = useStore();
  const on = portal.marks.find((m) => m.series === series)?.bookmarked ?? false;
  const flip = () => act((p) => ({ ...p, marks: [...p.marks.filter((m) => m.series !== series), { series, read_version: null, ...p.marks.find((m) => m.series === series), bookmarked: !on }] }), () => source.mark(series, { bookmarked: !on }));
  return (
    <button type="button" className={small ? 'icon' : 'plain'} aria-pressed={on} aria-label={small ? w.trends.bookmark : undefined} onClick={flip}>
      <Bookmark size={small ? 20 : 18} aria-hidden fill={on ? 'currentColor' : 'none'} /> {!small && (on ? w.trends.bookmarked : w.trends.bookmark)}
    </button>
  );
}

/** What both have written about one thing, and a box to add more. */
export function Conversation({ subject, id, label, open }: { subject: Subject; id: string; label: string; open?: boolean }) {
  const { w, l, portal, source, act } = useStore();
  const [text, setText] = useState('');
  const field = useId();
  const list = portal.comments.filter((c) => c.subject === subject && c.subject_id === id);
  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    const mine = { id: crypto.randomUUID(), subject, subject_id: id, body, author: 'creator' as const, author_name: portal.me.name, created_at: new Date().toISOString() };
    if (!(await act((p) => ({ ...p, comments: [...p.comments, mine] }), () => source.comment(subject, id, body)))) setText(body);
  };
  return (
    <div className="conversation">
      {list.length > 0 && (
        <ul>
          {list.map((c) => (
            <li key={c.id} className={c.author === 'manager' ? 'from-manager' : ''}>
              <p className="who">{c.author === 'manager' ? c.author_name || w.manager : c.author_name === portal.me.name ? w.comments.you : c.author_name} <time dateTime={c.created_at}>{shortDay(c.created_at, l)}</time></p>
              <Paragraphs text={c.body} />
            </li>
          ))}
        </ul>
      )}
      {open !== false && (
        <form onSubmit={(e) => { e.preventDefault(); send(); }}>
          <label htmlFor={field}>{label}</label>
          <div className="write">
            <textarea id={field} rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="button" disabled={!text.trim()}>{w.send}</button>
          </div>
        </form>
      )}
    </div>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { w } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const before = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => before?.focus?.();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="dialog">
        <div className="dialog-head"><h2>{title}</h2><button type="button" className="icon" aria-label={w.close} onClick={onClose}><X size={20} aria-hidden /></button></div>
        {children}
      </div>
    </dialog>
  );
}
