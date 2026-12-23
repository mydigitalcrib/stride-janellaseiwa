// Shown inside Stride OS, in a frame of the same address. Stride OS hands over what's about to be published, and this draws the real
// portal with it, so the preview is exactly what the creator will see.
import { useEffect, useState } from 'react';
import { createHashRouter, RouterProvider } from 'react-router';
import { StoreProvider } from './lib/store.tsx';
import type { Portal, Source } from './lib/types.ts';
import { routes } from './routes.tsx';
import { memorySource, type Approved } from './sources/memory.ts';

const router = createHashRouter(routes);
export function Preview() {
  const [ready, setReady] = useState<{ source: Source; portal: Portal; n: number } | null>(null);
  useEffect(() => {
    let n = 0;
    const receive = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== 'byb-preview') return;
      const source = memorySource('preview', e.data.approved as Approved);
      source.load().then((portal) => setReady({ source, portal, n: ++n }));
    };
    window.addEventListener('message', receive);
    window.parent?.postMessage({ type: 'byb-ready' }, location.origin);
    return () => window.removeEventListener('message', receive);
  }, []);
  return ready && <StoreProvider key={ready.n} source={ready.source} first={ready.portal}><RouterProvider router={router} /></StoreProvider>;
}
