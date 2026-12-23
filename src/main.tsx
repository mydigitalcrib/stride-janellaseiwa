import { createRoot } from 'react-dom/client';
import './styles.css';

const root = createRoot(document.getElementById('root')!);
// Each build only carries its own part: the real site has no sample data, and the preview can't reach the network.
if (__KIND__ === 'live') import('./live/Live.tsx').then(({ Live }) => root.render(<Live />));
else if (__KIND__ === 'preview') import('./Preview.tsx').then(({ Preview }) => root.render(<Preview />));
else import('./Demo.tsx').then(({ Demo }) => root.render(<Demo />));
