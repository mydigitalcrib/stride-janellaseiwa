// The frame around every page: the menu, the news, the settings.
import { Bell, Handshake, House, Menu, Settings2, Sparkles, Target } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigationType } from 'react-router';
import { shortDay } from '../lib/dates.ts';
import { pending } from '../lib/figures.ts';
import { useStore } from '../lib/store.tsx';
import type { Appearance, Language } from '../lib/types.ts';
import { Choices, Dialog, Empty, Title } from './kit.tsx';

export function Settings() {
  const { w, l, appearance, prefer, source } = useStore();
  return (
    <div className="settings">
      <div><p className="strong">{w.settings.language}</p><Choices<Language> label={w.settings.language} value={l} onChange={(language) => prefer({ language })} options={[{ value: 'en', label: 'English' }, { value: 'es', label: 'Español' }]} /></div>
      <div><p className="strong">{w.settings.appearance}</p><Choices<Appearance> label={w.settings.appearance} value={appearance} onChange={(a) => prefer({ appearance: a })} options={[{ value: 'system', label: w.settings.system }, { value: 'light', label: w.settings.light }, { value: 'dark', label: w.settings.dark }]} /></div>
      {source.signOut && <button type="button" className="plain" onClick={() => source.signOut!()}>{w.signOut}</button>}
    </div>
  );
}

export function News({ onGo }: { onGo?: () => void }) {
  const { portal, w, l } = useStore();
  return portal.notices.length ? (
    <ul className="news">{portal.notices.map((n) => <li key={n.id}><Link to={n.link} onClick={onGo}><span>{w.notices[n.kind](n.title)}</span><time dateTime={n.created_at}>{shortDay(n.created_at, l)}</time></Link></li>)}</ul>
  ) : <Empty>{w.notices.empty}</Empty>;
}

export function More() {
  const { w, portal } = useStore();
  const waiting = portal.opportunities.filter((o) => o.status === 'open' && !o.responses.length).length;
  return (
    <>
      <Title>{w.nav.more}</Title>
      <ul className="more-links">
        <li><Link to="/opportunities">{w.nav.opportunities}{waiting > 0 && <span className="dot-count">{waiting}</span>}</Link></li>
        <li><Link to="/meetings">{w.nav.meetings}</Link></li>
        <li><Link to="/resources">{w.nav.resources}</Link></li>
      </ul>
      <h2 className="more-title">{w.settings.title}</h2>
      <Settings />
    </>
  );
}

export function Shell() {
  const { portal, w, source, act, toast } = useStore();
  const [open, setOpen] = useState<'news' | 'settings' | null>(null);
  const { pathname } = useLocation();
  const how = useNavigationType();
  const main = useRef<HTMLElement>(null);
  const before = useRef(pathname);
  const fresh = portal.notices.some((n) => !portal.me.seenAt || n.created_at > portal.me.seenAt);
  const waiting = pending(portal).filter((p) => p.kind === 'opportunity').length;

  // On a new page, a screen reader starts at its heading.
  useEffect(() => {
    if (before.current === pathname) return;
    before.current = pathname;
    if (how !== 'POP') main.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [pathname, how]);

  const showNews = () => {
    setOpen('news');
    if (fresh) act((p) => ({ ...p, me: { ...p.me, seenAt: new Date().toISOString() } }), () => source.seeNotices());
  };
  const items = [['/', w.nav.overview], ['/brands', w.nav.brands], ['/opportunities', w.nav.opportunities], ['/trends', w.nav.trends], ['/goals', w.nav.goals], ['/meetings', w.nav.meetings], ['/resources', w.nav.resources]] as const;
  const tabs = [['/', w.nav.overview, House], ['/brands', w.nav.brands, Handshake], ['/trends', w.nav.trends, Sparkles], ['/goals', w.nav.goals, Target], ['/more', w.nav.more, Menu]] as const;
  return (
    <>
      <a href="#content" className="skip" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>{w.nav.skip}</a>
      {source.mode !== 'live' && <p className="ribbon">{source.mode === 'preview' ? w.previewBar : w.sample}</p>}
      {source.mode === 'live' && import.meta.env.VITE_LOCAL_ACCOUNTS && <p className="ribbon">{w.sample}</p>}
      <header className="top">
        <Link to="/" className="mark">{w.app}</Link>
        <nav aria-label={w.app} className="menu">
          {items.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}{to === '/opportunities' && waiting > 0 && <span className="dot-count">{waiting}</span>}</NavLink>)}
        </nav>
        <div className="top-buttons">
          {source.mode !== 'preview' && <button type="button" className="icon" aria-label={fresh ? `${w.notices.title}: ${w.new}` : w.notices.title} onClick={showNews}><Bell size={20} aria-hidden />{fresh && <i className="dot" />}</button>}
          <button type="button" className="icon settings-button" aria-label={w.settings.title} onClick={() => setOpen('settings')}><Settings2 size={20} aria-hidden /></button>
        </div>
      </header>
      <main id="content" ref={main} tabIndex={-1} key={pathname} className="page"><Outlet /></main>
      <nav aria-label={w.nav.more} className="tabs">
        {tabs.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive || (to === '/more' && ['/opportunities', '/meetings', '/resources'].some((p) => pathname.startsWith(p))) ? 'active' : '')}><Icon size={22} aria-hidden /><span>{label}</span>{to === '/more' && waiting > 0 && <i className="dot" />}</NavLink>)}
      </nav>
      {open === 'news' && <Dialog title={w.notices.title} onClose={() => setOpen(null)}><News onGo={() => setOpen(null)} /></Dialog>}
      {open === 'settings' && <Dialog title={w.settings.title} onClose={() => setOpen(null)}><Settings /></Dialog>}
      <div role="status" className={`toast ${toast ? 'toast-on' : ''}`}>{toast}</div>
      <ScrollRestoration />
    </>
  );
}
