import { createContext, use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { en, type Words } from '../i18n/en.ts';
import { es } from '../i18n/es.ts';
import { PreviewOnly } from '../sources/memory.ts';
import { todayIn } from './dates.ts';
import type { Appearance, Language, Portal, Source } from './types.ts';

export const wordsIn = (language: Language): Words => (language === 'es' ? es : en);
/** For the pages before signing in: the language of the device. */
export const deviceLanguage = (): Language => (navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en');

interface Store {
  portal: Portal; source: Source; l: Language; w: Words; today: string; appearance: Appearance;
  /** Shows the change at once, saves it, and puts things back with a message if it couldn't be saved. */
  act(change: (p: Portal) => Portal, save: () => Promise<void>, said?: string): Promise<boolean>;
  prefer(p: { language?: Language; appearance?: Appearance }): void;
  toast: string;
}
const Context = createContext<Store | null>(null);
export const useStore = () => use(Context)!;

const THEMES = ['editorial', 'playful', 'house'];
const HEX = /^#[0-9a-f]{6}$/i;
export function applyLook(portal: Portal | null, appearance: Appearance) {
  const root = document.documentElement;
  const theme: Portal['creator']['theme'] = portal ? portal.creator.theme || {} : (__SITE__.theme as Portal['creator']['theme']);
  root.dataset.theme = THEMES.includes(theme.base!) ? theme.base! : 'house';
  const dark = appearance === 'dark' || (appearance === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.mode = dark ? 'dark' : 'light';
  // A creator's own colours are data, not code. They only apply to the light version, where they were chosen.
  for (const name of ['accent', 'paper', 'ink'] as const) {
    if (!dark && HEX.test(theme[name] || '')) root.style.setProperty(`--${name}`, theme[name]!);
    else root.style.removeProperty(`--${name}`);
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--paper').trim());
}

export function StoreProvider({ source, first, children }: { source: Source; first: Portal; children: ReactNode }) {
  const [portal, setPortal] = useState(first);
  const [toast, setToast] = useState('');
  const timer = useRef(0);
  const latest = useRef(portal);
  latest.current = portal;
  const l = portal.me.language || portal.creator.language;
  const w = wordsIn(l);
  const appearance = portal.me.appearance;
  const say = useCallback((text: string) => {
    clearTimeout(timer.current);
    setToast(text);
    timer.current = window.setTimeout(() => setToast(''), 3500);
  }, []);

  // Before the first picture is drawn, so nobody sees a flash of another look.
  useLayoutEffect(() => {
    document.documentElement.lang = l;
  }, [l]);
  useLayoutEffect(() => {
    const look = () => applyLook(latest.current, appearance);
    look();
    const media = matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', look);
    return () => media.removeEventListener('change', look);
  }, [appearance, portal.creator]);
  // Coming back to the tab after a while: read again, so nobody looks at yesterday's news.
  useEffect(() => {
    if (source.mode !== 'live') return;
    let at = Date.now();
    const again = () => {
      if (document.visibilityState !== 'visible' || Date.now() - at < 5 * 60_000) return;
      at = Date.now();
      source.load().then(setPortal, () => {});
    };
    document.addEventListener('visibilitychange', again);
    return () => document.removeEventListener('visibilitychange', again);
  }, [source]);

  const act = useCallback<Store['act']>(async (change, save, said) => {
    const before = latest.current;
    setPortal(change);
    try {
      await save();
      if (said) say(said);
      return true;
    } catch (error) {
      setPortal(before);
      const words = wordsIn(before.me.language || before.creator.language);
      say(error instanceof PreviewOnly ? words.previewOnly : `${words.failed} ${words.retry}.`);
      return false;
    }
  }, [say]);
  const prefer = useCallback<Store['prefer']>((p) => void act((x) => ({ ...x, me: { ...x.me, ...p } }), () => source.setPreferences(p)), [act, source]);

  const value = useMemo(() => ({ portal, source, l, w, appearance, act, prefer, toast, today: todayIn(portal.creator.timezone) }), [portal, source, l, w, appearance, act, prefer, toast]);
  return <Context value={value}>{children}</Context>;
}

/** The address of a picture: one that comes with the site, or a private one with a link that expires. */
export function usePicture(path?: string | null) {
  const { source } = useStore();
  const [address, setAddress] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    setAddress(null);
    if (path?.startsWith('/creators/')) setAddress(import.meta.env.BASE_URL.replace(/\/$/, '') + path);
    else if (path) source.file(path.replace(/^storage:/, '')).then((a) => on && setAddress(a), () => {});
    return () => {
      on = false;
    };
  }, [path, source]);
  return address;
}
