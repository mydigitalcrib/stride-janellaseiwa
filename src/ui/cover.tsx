// The cover of a report. Editorial: a magazine cover, set in type on one of the creator's colours, with her photo on the newest one.
// Playful: jogakbo, the Korean patchwork made of leftover cloth, in the colours of their hanbok and a Colombian yellow. Each week is
// a new cloth, always the same one for the same report.
import { periodName } from '../lib/dates.ts';
import { usePicture, useStore } from '../lib/store.tsx';
import type { Report } from '../lib/types.ts';

const numberFrom = (text: string) => [...text].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);

interface Patch { x: number; y: number; w: number; h: number; tone: number }
export function patches(seed: string, width: number, height: number, smallest = 26): Patch[] {
  let state = numberFrom(seed) || 1;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const out: Patch[] = [];
  let last = -1;
  const cut = (x: number, y: number, w: number, h: number, depth: number) => {
    const wide = w > h * (0.8 + random() * 0.5);
    const long = wide ? w : h;
    if (depth > 5 || long < smallest * 2 || (depth > 2 && random() < 0.18)) {
      let tone = Math.floor(random() * 7);
      if (tone === last) tone = (tone + 1 + Math.floor(random() * 5)) % 7;
      last = tone;
      return void out.push({ x, y, w, h, tone });
    }
    const at = long * (0.3 + random() * 0.4);
    if (wide) { cut(x, y, at, h, depth + 1); cut(x + at, y, w - at, h, depth + 1); } else { cut(x, y, w, at, depth + 1); cut(x, y + at, w, h - at, depth + 1); }
  };
  cut(0, 0, width, height, 0);
  return out;
}
export function Patchwork({ seed, width = 300, height = 300, className = '', smallest }: { seed: string; width?: number; height?: number; className?: string; smallest?: number }) {
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" className={`patchwork ${className}`} aria-hidden>
      {patches(seed, width, height, smallest).map((p, i) => <rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} className={`cloth-${p.tone}`} />)}
    </svg>
  );
}

const GROUND = { monthly: 'olive', quarterly: 'olive', annual: 'night', seasonal: 'sage' } as Record<string, string>;
const WEEKS = ['burgundy', 'nude', 'earth', 'ivory'];
/** lead: the newest report, with the photo. bare: without the title, for when it's written right beside it. */
export function Cover({ report, lead, bare }: { report: Report; lead?: boolean; bare?: boolean }) {
  const { w, l, portal } = useStore();
  const photo = usePicture(lead ? portal.creator.profile.cover || portal.creator.profile.photo : null);
  const playful = portal.creator.theme.base === 'playful';
  const ground = GROUND[report.type] || WEEKS[Math.floor(Date.parse(report.period_start) / 604_800_000) % WEEKS.length];
  return (
    <span className={`cover ${playful ? 'cover-cloth' : `cover-${ground}`} ${lead && photo && !playful ? 'cover-photo' : ''}`}>
      {playful ? <Patchwork seed={report.series} width={300} height={380} /> : lead && photo && <img src={photo} alt="" />}
      <span className="cover-words">
        <span className="cover-when">{w.trends.types[report.type]}<span>{periodName(report, l, w.to)}</span></span>
        {!bare && <span className="cover-title" lang={report.language}>{report.title}</span>}
      </span>
    </span>
  );
}
