import { ArrowUpRight, Download } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { usePicture, useStore } from '../lib/store.tsx';
import type { Doc } from '../lib/types.ts';
import { Empty, Section, Title } from '../ui/kit.tsx';

export function Resources() {
  const { portal, w, source } = useStore();
  const { profile, display_name, handle } = portal.creator;
  const photo = usePicture(profile.photo);
  const [failed, setFailed] = useState('');
  const open = async (d: Doc) => {
    setFailed('');
    // The tab is opened before asking for the link, because browsers block tabs opened later. The link itself lasts five minutes.
    const tab = window.open('', '_blank');
    const address = await source.file(d.storage_path!).catch(() => null);
    if (address && tab) { tab.opener = null; tab.location.href = address; } else { tab?.close(); setFailed(d.id); }
  };
  return (
    <>
      <Title lead={w.resources.lead}>{w.resources.title}</Title>
      {(profile.line || profile.pillars?.length) && (
        <Section title={w.resources.profile}>
          <div className="profile">
            {photo && <img src={photo} alt="" />}
            <div>
              <p className="profile-name">{display_name}{handle && <span className="muted">{handle}</span>}</p>
              {profile.line && <p className="lead">{profile.line}</p>}
              {profile.pillars && <ul className="tags">{profile.pillars.map((p) => <li key={p}>{p}</li>)}</ul>}
            </div>
          </div>
        </Section>
      )}
      <ul className="documents">
        {portal.documents.map((d) => {
          const words = <><span className="brand-name">{d.title}{w.resources.kinds[d.kind as 'other'] !== d.title && <span className="muted">{w.resources.kinds[d.kind as 'other']}</span>}</span><span className="brand-next">{d.note}</span></>;
          return (
            <li key={d.id}>
              {d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer">{words}<ArrowUpRight size={20} aria-hidden className="go" /></a> : <button type="button" onClick={() => open(d)}>{words}<Download size={20} aria-hidden className="go" /></button>}
              {failed === d.id && <p role="alert" className="late">{w.resources.failed}</p>}
            </li>
          );
        })}
        <li><Link to="/trends"><span className="brand-name">{w.resources.reports}</span><span className="brand-next" /><ArrowUpRight size={20} aria-hidden className="go" /></Link></li>
      </ul>
      {!portal.documents.length && <Empty>{w.resources.empty}</Empty>}
    </>
  );
}
