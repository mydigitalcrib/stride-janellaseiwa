// Before the portal opens: signing in, the first visit with Michelle's link, and the messages when there's nothing to open.
import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import type { Words } from '../i18n/en.ts';
import { configured, supabase } from '../sources/live.ts';

const Door = ({ w, children }: { w: Words; children: ReactNode }) => (
  <div className="door">
    <header><p className="mark">{w.app}</p></header>
    <main>{children}</main>
  </div>
);
function Field({ label, note, ...input }: { label: string; note?: string } & React.ComponentProps<'input'>) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label><input id={id} aria-describedby={note ? `${id}-note` : undefined} {...input} />{note && <p id={`${id}-note`} className="small">{note}</p>}</div>;
}

export function SignIn({ w }: { w: Words }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  useEffect(() => { document.title = w.app; }, [w]);
  const enter = async (address: string, secret: string) => {
    setBusy(true);
    setWrong('');
    const { error } = await supabase.auth.signInWithPassword({ email: address.trim(), password: secret }).catch((e) => ({ error: e }));
    setBusy(false);
    // The same words whether the email exists or not.
    if (error) setWrong(error.status >= 400 && error.status < 500 ? w.signIn.wrong : w.signIn.offline);
  };
  const local = import.meta.env.VITE_LOCAL_ACCOUNTS ? (JSON.parse(import.meta.env.VITE_LOCAL_ACCOUNTS) as { name: string; email: string; password: string }[]) : [];
  return (
    <Door w={w}>
      <h1>{w.signIn.title}</h1>
      <p className="lead">{w.signIn.lead}</p>
      {!configured && <p role="alert" className="late">{w.signIn.offline}</p>}
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); enter(email, password); }}>
        <Field label={w.signIn.email} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label={w.signIn.password} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {wrong && <p role="alert" className="late">{wrong}</p>}
        <button type="submit" className="button" disabled={busy || !configured}>{busy ? w.signIn.entering : w.signIn.enter}</button>
        <p className="small">{w.signIn.forgot}</p>
      </form>
      {local.length > 0 && <div className="local"><p>{w.signIn.demo}</p><div className="row">{local.map((p) => <button key={p.email} type="button" className="plain" onClick={() => enter(p.email, p.password)}>{p.name}</button>)}</div></div>}
    </Door>
  );
}

/** Michelle's link: /welcome#token_hash=…&type=invite. The token is after the #, so it never reaches a server's log, and it's only used
 *  after a click: chat apps open links to show a preview, and that would spend it. */
export function Welcome({ w, onDone }: { w: Words; onDone: () => void }) {
  const [link] = useState(() => new URLSearchParams(location.hash.slice(1)));
  const [step, setStep] = useState<'start' | 'password' | 'expired'>(link.get('token_hash') ? 'start' : 'expired');
  const [name, setName] = useState('');
  const [one, setOne] = useState('');
  const [two, setTwo] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  useEffect(() => {
    document.title = w.app;
    history.replaceState(null, '', '/welcome');
  }, [w]);
  const start = async () => {
    setBusy(true);
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: link.get('token_hash')!, type: link.get('type') === 'invite' ? 'invite' : 'recovery' });
    setBusy(false);
    setName(data?.user?.user_metadata?.name || '');
    setStep(error ? 'expired' : 'password');
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (one.length < 10) return setWrong(w.welcome.rule);
    if (one !== two) return setWrong(w.welcome.different);
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: one });
    setBusy(false);
    if (error) setWrong(error.message);
    else onDone();
  };
  return (
    <Door w={w}>
      <h1>{w.welcome.title(name)}</h1>
      {step === 'expired' ? <><p className="lead">{w.welcome.expired}</p><button type="button" className="plain" onClick={onDone}>{w.signIn.enter}</button></> : step === 'start' ? (
        <><p className="lead">{w.welcome.start}</p><button type="button" className="button" disabled={busy} onClick={start}>{w.welcome.open}</button></>
      ) : (
        <form onSubmit={save}>
          <p className="lead">{w.welcome.lead}</p>
          <Field label={w.welcome.password} note={w.welcome.rule} type="password" autoComplete="new-password" minLength={10} required value={one} onChange={(e) => setOne(e.target.value)} />
          <Field label={w.welcome.again} type="password" autoComplete="new-password" required value={two} onChange={(e) => setTwo(e.target.value)} />
          {wrong && <p role="alert" className="late">{wrong}</p>}
          <button type="submit" className="button" disabled={busy}>{w.welcome.save}</button>
        </form>
      )}
    </Door>
  );
}

export function Stop({ w, title, body, action }: { w: Words; title: string; body: string; action?: { label: string; run: () => void } }) {
  return (
    <Door w={w}>
      <h1>{title}</h1>
      <p className="lead">{body}</p>
      <div className="row">
        {action && <button type="button" className="button" onClick={action.run}>{action.label}</button>}
        <button type="button" className="plain" onClick={() => supabase.auth.signOut()}>{w.signOut}</button>
      </div>
    </Door>
  );
}
