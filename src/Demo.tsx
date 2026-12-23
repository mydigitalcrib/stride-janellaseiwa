// This site's sample portal, without a database: to show the design to somebody. Nothing in it is real and nothing is saved.
import { useEffect, useState } from 'react';
import { createHashRouter, RouterProvider } from 'react-router';
import { demo } from '../site/demo.ts';
import { StoreProvider } from './lib/store.tsx';
import type { Portal, Source } from './lib/types.ts';
import { routes } from './routes.tsx';
import { memorySource } from './sources/memory.ts';

const router = createHashRouter(routes);
export function Demo() {
  const [ready, setReady] = useState<{ source: Source; portal: Portal } | null>(null);
  useEffect(() => {
    const [person] = demo.people;
    const source = memorySource('demo', { snapshot: demo.snapshot, reports: demo.reports, person: person.name, language: person.language as 'en' });
    source.load().then((portal) => setReady({ source, portal }));
  }, []);
  return ready && <StoreProvider source={ready.source} first={ready.portal}><RouterProvider router={router} /></StoreProvider>;
}
