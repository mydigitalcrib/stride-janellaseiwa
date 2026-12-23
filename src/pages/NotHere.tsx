import { Link } from 'react-router';
import { useStore } from '../lib/store.tsx';

/** An address that doesn't exist, or that belongs to somebody else: the answer is the same for both. */
export function NotHere({ to = '/', label }: { to?: string; label?: string }) {
  const { w, l } = useStore();
  return (
    <div className="nothing">
      <h1 tabIndex={-1}>{l === 'es' ? 'Esto no está aquí' : 'This isn’t here'}</h1>
      <Link to={to} className="button">{label || w.nav.overview}</Link>
    </div>
  );
}
