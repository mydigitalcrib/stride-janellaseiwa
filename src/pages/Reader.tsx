import { ArrowUpRight, Download, FileText } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { dayAndYear, listOf, periodName, range, shortDay } from '../lib/dates.ts';
import { useStore } from '../lib/store.tsx';
import type { IdeaState, ItemDetail, Report, ReportContent, SourceLink } from '../lib/types.ts';
import { Cover } from '../ui/cover.tsx';
import { BookmarkButton, Conversation, CopyText, Paragraphs, Title } from '../ui/kit.tsx';
import { NotHere } from './NotHere.tsx';

const STATES: IdeaState[] = ['interested', 'saved', 'planning', 'filmed', 'published', 'not_for_me'];

function Sources({ list }: { list: SourceLink[] }) {
  const { w, l } = useStore();
  return (
    <ul className="sources">
      {list.map((s, i) => <li key={i}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.label} <ArrowUpRight size={15} aria-hidden /></a>{s.checkedOn && <span className="muted">{w.trends.checked(shortDay(s.checkedOn, l))}</span>}{s.evidence && <span className="muted source-note">{s.evidence}</span>}</li>)}
    </ul>
  );
}

/** Interested, planning to film, published… and a note to Michelle. */
function MyPlan({ report, item }: { report: Report; item: ItemDetail }) {
  const { portal, w, source, act, l } = useStore();
  const mine = portal.feedback.find((f) => f.series === report.series && f.item_key === item.key);
  const [link, setLink] = useState(mine?.content_url || '');
  const [writing, setWriting] = useState(false);
  const box = useId();
  const id = `${report.series}#${item.key}`;
  const comments = portal.comments.filter((c) => c.subject === 'idea' && c.subject_id === id).length;
  const save = (state: IdeaState | null, url?: string) => act((p) => ({
    ...p,
    feedback: [...p.feedback.filter((f) => !(f.series === report.series && f.item_key === item.key)), ...(state ? [{ series: report.series, item_key: item.key, item_name: item.name, state, content_url: state === 'published' ? url || mine?.content_url || null : null, updated_at: new Date().toISOString() }] : [])],
  }), () => source.setIdea(report.series, item.key, state, url));
  const good = /^https:\/\/\S+\.\S+/.test(link.trim());
  return (
    <div className="plan" lang={l}>
      <div role="group" aria-label={`${w.trends.mark} ${item.name}`} className="plan-states">
        {STATES.map((s) => <button key={s} type="button" aria-pressed={mine?.state === s} onClick={() => save(mine?.state === s ? null : s)}>{w.trends.states[s]}</button>)}
      </div>
      <button type="button" className="quiet" aria-expanded={writing} onClick={() => setWriting(!writing)}>{w.trends.comments(comments)}</button>
      {mine?.state === 'published' && (mine.content_url
        ? <p><a href={mine.content_url} target="_blank" rel="noopener noreferrer">{mine.content_url.replace(/^https:\/\/(www\.)?/, '')} <ArrowUpRight size={15} aria-hidden /></a></p>
        : <form className="field field-line" onSubmit={(e) => { e.preventDefault(); if (good) save('published', link.trim()); }}><label htmlFor={box}>{w.trends.link}</label><input id={box} type="url" inputMode="url" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} /><button type="submit" className="button" disabled={!good}>{w.trends.addLink}</button></form>)}
      {(writing || comments > 0) && <Conversation subject="idea" id={id} label={w.trends.comment} open={writing} />}
    </div>
  );
}

function Piece({ item, report }: { item: ItemDetail; report: Report }) {
  const { w, l } = useStore();
  const [open, setOpen] = useState(item.kind === 'trend');
  const own = { lang: l };
  const facts = [
    item.maturity && w.trends.maturity[item.maturity as 'peak'],
    item.platforms?.length && listOf(item.platforms, l),
    item.format, item.effort,
    (item.window?.from || item.window?.to) && w.trends.window(item.window.from ? shortDay(item.window.from, l) : '', item.window.to ? shortDay(item.window.to, l) : ''),
  ].filter(Boolean);
  const part = (title: string, text?: string) => text && <div className="part"><h4 {...own}>{title}</h4><p>{text}</p></div>;
  return (
    <article id={item.key} className={`piece piece-${item.kind}`}>
      <h3>{item.name}</h3>
      <p className="piece-facts" {...own}>
        <span className={`nature nature-${item.nature}`} title={item.nature === 'suggestion' ? undefined : w.trends.natureNote[item.nature]}>{w.trends.nature[item.nature]}{item.nature === 'prediction' && item.confidence && `, ${w.trends.confidence[item.confidence as 'low']}`}</span>
        {facts.length > 0 && `${facts.join('. ')}.`}
      </p>
      <p className="piece-text">{item.description}</p>
      {item.hook && <div className="hook"><p>“{item.hook}”</p><CopyText text={item.hook} /></div>}
      {open ? (
        <div className="piece-more">
          {part(w.trends.matters, item.whyItMatters)}
          {part(w.trends.fits, item.whyItFits)}
          {item.execution && <div className="part"><h4 {...own}>{w.trends.how}</h4><ol>{item.execution.map((s, i) => <li key={i}>{s}</li>)}</ol></div>}
          {part(w.trends.yours, item.adaptation)}
          {item.caption && <div className="part"><h4 {...own}>{w.trends.caption}</h4><p>{item.caption} <CopyText text={item.caption} /></p></div>}
          {part(w.trends.careful, item.caution)}
          {(item.commercial || item.brandCategories) && <div className="part"><h4 {...own}>{w.trends.commercial}</h4><p>{item.commercial} {item.brandCategories && <span className="muted"><span {...own}>{w.trends.kinds}</span>: {item.brandCategories.join(', ')}.</span>}</p></div>}
          {item.window?.note && part(w.trends.post, item.window.note)}
          {item.sources && item.sources.length > 0 && <div className="part"><h4 {...own}>{w.trends.sources}</h4><Sources list={item.sources} /></div>}
        </div>
      ) : <button type="button" className="quiet more" {...own} onClick={() => setOpen(true)}>{w.trends.details}</button>}
      <MyPlan report={report} item={item} />
    </article>
  );
}

export function useReport() {
  const { portal } = useStore();
  const { type, start } = useParams();
  const [params] = useSearchParams();
  const all = portal.reports.filter((r) => r.type === type && r.period_start === start).sort((a, b) => b.version - a.version);
  const wanted = Number(params.get('version')) || 0;
  return { all, report: all.find((r) => r.version === wanted) || all[0] };
}

export function Reader() {
  const { portal, w, l, source, act } = useStore();
  const { all, report } = useReport();
  const [content, setContent] = useState<ReportContent | null>(null);
  const [failed, setFailed] = useState(0);
  const { hash } = useLocation();
  const jumped = useRef('');
  const current = report?.status === 'published';

  useEffect(() => {
    if (!report) return;
    let on = true;
    setContent(null);
    source.content(report.series, report.version).then((c) => on && setContent(c), () => on && setFailed((n) => (n > 0 ? n : 1)));
    return () => { on = false; };
  }, [report?.id, source, failed === 2]); // eslint-disable-line
  // Read once it's on screen: from then on it isn't new any more.
  useEffect(() => {
    if (!content || !current || portal.marks.find((m) => m.series === report.series)?.read_version === report.version) return;
    const t = setTimeout(() => {
      const mark = portal.marks.find((m) => m.series === report.series);
      act((p) => ({ ...p, marks: [...p.marks.filter((m) => m.series !== report.series), { series: report.series, bookmarked: mark?.bookmarked ?? false, read_version: report.version }] }), () => source.mark(report.series, { read: true }));
    }, 2500);
    return () => clearTimeout(t);
  }, [content, current, report?.id]); // eslint-disable-line
  useEffect(() => {
    const target = decodeURIComponent(hash.slice(1));
    if (!content || !target || jumped.current === target) return;
    jumped.current = target;
    document.getElementById(target)?.scrollIntoView();
  }, [content, hash]);

  if (!report) return <NotHere to="/trends" label={w.trends.title} />;
  const trends = content?.items.filter((i) => i.kind === 'trend') || [];
  const ideas = content?.items.filter((i) => i.kind === 'idea') || [];
  const parts = content ? [
    trends.length && ['trends', w.trends.trendsTitle, trends],
    ideas.length && ['ideas', w.trends.ideasTitle, ideas],
  ].filter(Boolean) as [string, string, ItemDetail[]][] : [];
  const at = `/trends/${report.type}/${report.period_start}`;
  return (
    <div className="reader">
      <Title back={{ to: '/trends', label: w.trends.title }}>{report.title}</Title>
      <div className="reader-top">
        <Cover report={report} lead={portal.reports.find((r) => r.status === 'published' && r.type === 'weekly') === report} bare />
        <div>
          {report.subtitle && <p className="lead" lang={report.language}>{report.subtitle}</p>}
          <p className="reader-summary" lang={report.language}>{report.summary}</p>
          <p className="muted">
            <span className="only-phone">{w.trends.types[report.type]}, {periodName(report, l, w.to)}. </span>{w.trends.published(dayAndYear(report.published_at, l))}.
            {report.research_from && report.research_to && ` ${w.trends.researched(range(report.research_from, report.research_to, l, w.to))}.`}
            {report.language !== l && ` ${w.trends.writtenIn[report.language]}.`}
          </p>
          <div className="row">
            {current && <BookmarkButton series={report.series} />}
            {report.pdf_path && <Link to={`${at}/pdf${current ? '' : `?version=${report.version}`}`} className="plain"><FileText size={18} aria-hidden /> {w.trends.pdf}</Link>}
          </div>
          {!current && <p className="old">{w.trends.oldVersion} <Link to={at}>{w.trends.latestVersion}</Link></p>}
          {current && report.change_note && <p className="muted"><strong>{w.trends.changed}:</strong> <span lang={report.language}>{report.change_note}</span></p>}
        </div>
      </div>

      {!content ? (failed ? <p role="alert">{w.failed} <button type="button" className="plain" onClick={() => setFailed(failed === 2 ? 1 : 2)}>{w.retry}</button></p> : <div className="wait" aria-busy="true"><span className="hidden-text">{w.loading}</span></div>) : (
        <div className="reader-body">
          <nav aria-label={w.trends.inThis} className="toc">
            <h2>{w.trends.inThis}</h2>
            {parts.map(([id, title, list]) => <div key={id}><p>{title}</p><ul lang={report.language}>{list.map((i) => <li key={i.key}><a href={`#${i.key}`} onClick={(e) => { e.preventDefault(); document.getElementById(i.key)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }}>{i.name}</a></li>)}</ul></div>)}
          </nav>
          <div lang={report.language}>
            {content.highlights && content.highlights.length > 0 && <section className="section"><h2 lang={l}>{w.trends.highlights}</h2><ul className="highlights">{content.highlights.map((h, i) => <li key={i}><h3>{h.title}</h3><p>{h.body}</p></li>)}</ul></section>}
            {parts.map(([id, title, list]) => <section key={id} className="section"><h2 lang={l}>{title}</h2>{list.map((i) => <Piece key={i.key} item={i} report={report} />)}</section>)}
            {content.sections?.map((s, i) => <section key={i} className="section prose"><h2>{s.title}</h2>{s.paragraphs.map((p, n) => <Paragraphs key={n} text={p} />)}{s.steps && <ol>{s.steps.map((x, n) => <li key={n}>{x}</li>)}</ol>}</section>)}
            {content.audience && content.audience.length > 0 && <section className="section"><h2 lang={l}>{w.trends.audience}</h2><ul className="audience">{content.audience.map((a, i) => <li key={i}>“{a.text}”{a.source && <Sources list={[a.source]} />}</li>)}</ul></section>}
            {content.limits && content.limits.length > 0 && <section className="section"><h2 lang={l}>{w.trends.limits}</h2><ul className="plain-list">{content.limits.map((x, i) => <li key={i}>{x}</li>)}</ul></section>}
            {content.sources && content.sources.length > 0 && <section className="section"><h2 lang={l}>{w.trends.sources}</h2><Sources list={content.sources} /></section>}
            {all.length > 1 && <section className="section" lang={l}><h2>{w.trends.versions}</h2><ul className="plain-list">{all.filter((r) => r !== report).map((r) => <li key={r.id}><Link to={r.status === 'published' ? at : `${at}?version=${r.version}`}>{w.trends.version(r.version)}</Link>, {w.trends.published(dayAndYear(r.published_at, l)).toLowerCase()}</li>)}</ul></section>}
          </div>
        </div>
      )}
    </div>
  );
}

/** The PDF, page by page, inside the portal. The link behind it lasts five minutes. */
export function PdfPage() {
  const { w, source } = useStore();
  const { report } = useReport();
  const pages = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [total, setTotal] = useState(0);
  const path = report?.pdf_path;
  useEffect(() => {
    if (!path) return;
    let stop = false;
    let end = () => {};
    (async () => {
      const address = await source.file(path);
      if (!address) throw new Error();
      const { openPdf } = await import('../lib/pdf.ts');
      if (stop) return;
      end = await openPdf(address, pages.current!, (n) => { if (!stop) { setTotal(n); setState('ready'); } }, w.trends.page);
      if (stop) end();
    })().catch(() => !stop && setState('failed'));
    return () => { stop = true; end(); };
  }, [path, source]); // eslint-disable-line
  if (!report || !path) return <NotHere to="/trends" label={w.trends.title} />;
  const back = { to: `/trends/${report.type}/${report.period_start}`, label: w.trends.read };
  const download = async () => {
    const address = await source.file(path, `${report.title}.pdf`).catch(() => null);
    if (address) window.location.href = address;
    else setState('failed');
  };
  return (
    <>
      <Title back={back} aside={<button type="button" className="button" onClick={download}><Download size={18} aria-hidden /> {w.trends.download}</button>}>{report.title}</Title>
      {state === 'failed' && <p role="alert">{w.trends.pdfFailed}</p>}
      {state === 'loading' && <div className="wait" aria-busy="true"><span className="hidden-text">{w.loading}</span></div>}
      <div ref={pages} className="pdf" data-pages={total} />
    </>
  );
}
