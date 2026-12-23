import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useSearchParams } from 'react-router';
import { monthName, shortDay } from '../lib/dates.ts';
import { goalProgress } from '../lib/figures.ts';
import { useStore } from '../lib/store.tsx';
import type { Goal } from '../lib/types.ts';
import { Empty, Paragraphs, Section, Title } from '../ui/kit.tsx';

function GoalRow({ goal }: { goal: Goal }) {
  const { portal, w, l, source, act, today } = useStore();
  const p = goalProgress(goal, portal.brands);
  const mine = goal.owner === 'creator' && goal.status !== 'moved';
  const save = (change: { progress?: number; done?: boolean }) =>
    act((x) => ({ ...x, goals: x.goals.map((g) => (g.id === goal.id ? { ...g, ...(change.progress !== undefined && { progress: change.progress }), ...(change.done !== undefined && { status: change.done ? 'done' : 'open' }) } : g)) }), () => source.updateGoal(goal.id, change));
  const step = (n: number) => save({ progress: Math.max(0, goal.progress + n), done: goal.progress + n >= p.target });
  return (
    <li className={p.done ? 'goal goal-done' : 'goal'}>
      <div className="goal-words">
        <p className="strong">{goal.title}</p>
        {goal.detail && <p className="muted">{goal.detail}</p>}
        {goal.status === 'moved' ? <p className="muted">{w.goals.moved}</p> : goal.due_on && !p.done && <p className={goal.due_on < today ? 'late' : 'muted'}>{w.goals.due(shortDay(goal.due_on, l))}</p>}
      </div>
      <div className="goal-count">
        {goal.target ? (
          <>
            <span className="goal-number">{w.overview.of(p.value, p.target)}</span>
            {mine && <span className="steps"><button type="button" className="icon" aria-label={`${w.goals.less}: ${goal.title}`} disabled={!goal.progress} onClick={() => step(-1)}><Minus size={18} aria-hidden /></button><button type="button" className="icon" aria-label={`${w.goals.more}: ${goal.title}`} onClick={() => step(1)}><Plus size={18} aria-hidden /></button></span>}
          </>
        ) : mine ? <button type="button" className="plain" aria-pressed={p.done} onClick={() => save({ done: !p.done })}>{p.done ? w.goals.done : w.goals.markDone}</button> : p.done && <span className="goal-number">{w.goals.done}</span>}
      </div>
      {goal.target && <span className="bar" aria-hidden><i style={{ width: `${Math.min(100, (p.value / p.target) * 100)}%` }} /></span>}
    </li>
  );
}

export function Goals() {
  const { portal, w, l, today, source, act } = useStore();
  const [params, setParams] = useSearchParams();
  const now = `${today.slice(0, 7)}-01`;
  const months = [...new Set([now, ...portal.goals.map((g) => g.month)])].sort();
  const month = months.find((m) => m.startsWith(params.get('month') || '-')) || now;
  const at = months.indexOf(month);
  const goals = portal.goals.filter((g) => g.month === month);
  const back = portal.months.find((m) => m.month === month);
  const [text, setText] = useState(back?.creator_reflection || '');
  const box = useId();
  useEffect(() => setText(back?.creator_reflection || ''), [month]); // eslint-disable-line
  const go = (m: string) => setParams(m === now ? {} : { month: m.slice(0, 7) });
  const save = () => act((p) => ({ ...p, months: [...p.months.filter((m) => m.month !== month), { month, manager_reflection: back?.manager_reflection ?? null, creator_reflection: text.trim() || null }] }), () => source.reflect(month, text), w.saved);
  const counted = goals.filter((g) => g.status !== 'moved');
  return (
    <>
      <Title lead={w.goals.lead} aside={
        <div className="months">
          <button type="button" className="icon" aria-label={w.goals.previous} disabled={at === 0} onClick={() => go(months[at - 1])}><ChevronLeft size={22} aria-hidden /></button>
          <span aria-live="polite">{monthName(month, l, month.slice(0, 4) !== today.slice(0, 4))}</span>
          <button type="button" className="icon" aria-label={w.goals.next} disabled={at === months.length - 1} onClick={() => go(months[at + 1])}><ChevronRight size={22} aria-hidden /></button>
        </div>
      }>{w.goals.title}</Title>
      {!goals.length ? <Empty>{w.goals.empty}</Empty> : (
        <div className="two">
          {(['creator', 'manager'] as const).map((owner) => {
            const mine = goals.filter((g) => g.owner === owner);
            const all = counted.filter((g) => g.owner === owner);
            return (
              <Section key={owner} title={owner === 'creator' ? w.goals.yours : w.goals.hers} aside={all.length > 0 && <span className="muted">{w.goals.summary(all.filter((g) => goalProgress(g, portal.brands).done).length, all.length)}</span>}>
                {mine.length ? <ul className="goals">{mine.map((g) => <GoalRow key={g.id} goal={g} />)}</ul> : <Empty>{w.goals.none}</Empty>}
              </Section>
            );
          })}
        </div>
      )}
      {goals.length > 0 && (
        <Section title={w.goals.reflections}>
          <div className="two">
            <form className="field" onSubmit={(e) => { e.preventDefault(); save(); }}>
              <label htmlFor={box}>{w.goals.reflect}</label>
              <textarea id={box} rows={4} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
              <button type="submit" className="button" disabled={text.trim() === (back?.creator_reflection || '')}>{w.goals.save}</button>
            </form>
            {back?.manager_reflection && <blockquote className="note"><Paragraphs text={back.manager_reflection} /><footer>{w.manager}</footer></blockquote>}
          </div>
        </Section>
      )}
      <p className="small">{w.goals.promise}</p>
    </>
  );
}
