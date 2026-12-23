// The real site: who's signed in, and what they can open.
import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { applyLook, deviceLanguage, StoreProvider, wordsIn } from '../lib/store.tsx';
import type { Portal, Source } from '../lib/types.ts';
import { routes } from '../routes.tsx';
import { configured, liveSource, myAccess, NotThisSite, supabase } from '../sources/live.ts';
import { SignIn, Stop, Welcome } from './Door.tsx';

type State = { is: 'loading' } | { is: 'door' } | { is: 'paused' | 'none' | 'failed' } | { is: 'open'; source: Source; portal: Portal };
let router: ReturnType<typeof createBrowserRouter> | null = null;

export function Live() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [state, setState] = useState<State>({ is: 'loading' });
  const [welcome, setWelcome] = useState(() => location.pathname === '/welcome');
  const w = wordsIn(deviceLanguage());
  const user = session?.user.id;

  useEffect(() => {
    applyLook(null, 'system');
    document.documentElement.lang = deviceLanguage();
    if (!configured) return setSession(null);
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const open = useCallback(async () => {
    setState({ is: 'loading' });
    try {
      const access = await myAccess();
      if (access !== 'active') return setState({ is: access });
      const source = liveSource();
      setState({ is: 'open', source, portal: await source.load() });
    } catch (err) {
      setState({ is: err instanceof NotThisSite ? 'none' : 'failed' });
    }
  }, []);
  useEffect(() => {
    if (session === undefined || welcome) return;
    if (user) open();
    else {
      // Nobody signed in: nothing of the last person stays on the screen.
      router = null;
      setState({ is: 'door' });
      applyLook(null, 'system');
    }
  }, [user, session === undefined, welcome, open]); // eslint-disable-line

  if (welcome) return <Welcome w={w} onDone={() => { history.replaceState(null, '', '/'); setWelcome(false); }} />;
  if (state.is === 'loading') return <div className="wait wait-page" aria-busy="true"><span>{w.loading}</span></div>;
  if (state.is === 'door') return <SignIn w={w} />;
  if (state.is === 'failed') return <Stop title={w.failed} body={w.signIn.offline} action={{ label: w.retry, run: open }} w={w} />;
  if (state.is !== 'open') return <Stop title={w[state.is].title} body={w[state.is].body} w={w} />;
  router ??= createBrowserRouter(routes);
  return <StoreProvider key={user} source={state.source} first={state.portal}><RouterProvider router={router} /></StoreProvider>;
}
