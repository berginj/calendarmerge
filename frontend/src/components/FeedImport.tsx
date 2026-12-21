import { useEffect, useRef, useState } from 'react';
import Button from './ui/Button';
import { requestJson } from '../api/feedsApi';

interface Candidate { clientRef: string; name: string; provider?: string; scope?: string; status: 'ready' | 'warning' | 'duplicate' | 'invalid'; message?: string; warnings?: string[]; eventCount?: number }
interface Preview { importId: string; expiresAt: string; candidates: Candidate[] }
interface Commit { created: string[]; failed: Array<{ clientRef: string; message: string }>; refreshTriggered: boolean }
interface Handoff { token: string; expiresAt: string }

export default function FeedImport({ onDone }: { onDone: () => void }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [acknowledge, setAcknowledge] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Commit | null>(null);
  const [handoff, setHandoff] = useState<Handoff | null>(null);
  const [importId, setImportId] = useState('');
  const [activeToken, setActiveToken] = useState('');
  const [progress, setProgress] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const applyPreview = (data: Preview) => {
    setPreview(data);
    setSelected(new Set(data.candidates.filter((item) => item.status === 'ready').map((item) => item.clientRef)));
    setAcknowledge(false);
    setResult(null);
    setProgress(`${data.candidates.length} candidates found. Review team names and select feeds to add.`);
  };
  const choose = (ref: string) => setSelected((previous) => {
    const next = new Set(previous);
    if (next.has(ref)) next.delete(ref); else next.add(ref);
    return next;
  });
  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true); setError(''); setProgress('Reading and checking calendar links…');
    try {
      if (file.size > 24 * 1024) throw new Error('The manifest must be 24 KB or smaller.');
      const manifest: unknown = JSON.parse(await file.text());
      if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error('Choose a valid manifest object.');
      const data = await requestJson<Preview>('/feed-imports/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(manifest) }, true);
      applyPreview(data);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not read the manifest.'); setProgress(''); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };
  const commit = async (refs = [...selected]) => {
    if (!preview) return;
    setBusy(true); setError('');
    try {
      const data = await requestJson<Commit>(`/feed-imports/${preview.importId}/commit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientRefs: refs, acknowledgeWarnings: acknowledge }) }, true);
      setResult(data); setProgress(`${data.created.length} added; ${data.failed.length} failed.`); if (data.created.length) onDone();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not add feeds.'); }
    finally { setBusy(false); }
  };
  const createHandoff = async () => {
    setBusy(true); setError('');
    try {
      const data = await requestJson<Handoff>('/feed-imports/handoff', { method: 'POST' }, true);
      setHandoff(data); setActiveToken(data.token); setProgress('Direct handoff is ready. Give the token only to your authorized agent; it can stage but not activate feeds.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not create handoff.'); }
    finally { setBusy(false); }
  };
  const revoke = async () => {
    if (!handoff) return;
    try {
      await requestJson('/feed-imports/handoff/revoke', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: handoff.token }) }, true);
      setHandoff(null); setActiveToken(''); setProgress('Handoff revoked.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not revoke handoff.'); }
  };
  const copy = async () => {
    if (!handoff) return;
    try { await navigator.clipboard.writeText(handoff.token); setProgress('Token copied. Share it only with your authorized agent.'); }
    catch { setError('Clipboard was blocked. Copy the token manually.'); }
  };
  const loadStaged = async () => {
    if (!importId.trim()) return;
    setBusy(true); setError('');
    try {
      const data = await requestJson<Preview>(`/feed-imports/${encodeURIComponent(importId.trim())}`, undefined, true);
      applyPreview(data);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not load staged import.'); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    if (!activeToken) return;
    let stopped = false;
    const poll = window.setInterval(() => {
      void requestJson<{ importId?: string; expired: boolean }>('/feed-imports/handoff/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: activeToken }) }, true).then(async (status) => {
        if (stopped) return;
        if (status.expired) { setActiveToken(''); setProgress('Direct handoff expired.'); return; }
        if (!status.importId) return;
        setActiveToken('');
        const data = await requestJson<Preview>(`/feed-imports/${encodeURIComponent(status.importId)}`, undefined, true);
        if (!stopped) { setImportId(status.importId); applyPreview(data); }
      }).catch(() => { if (!stopped) setProgress('Waiting for your agent to stage the import.'); });
    }, 3000);
    return () => { stopped = true; window.clearInterval(poll); };
  }, [activeToken]);

  return <section className="space-y-4 rounded-lg border border-slate-200 p-4" aria-label="Browser agent batch import">
    <h3 className="font-semibold">Collect all teams in one batch</h3>
    <p className="text-sm text-slate-700">Sign in yourself to each supported app in a browser you explicitly authorize for your agent. The agent can only inspect that granted browser context, never arbitrary sessions or unrelated tabs. It should list eligible teams, confirm names, and return one manifest. LeagueApps remains manual.</p>
    <p className="text-sm text-slate-700">Use the <a className="text-primary-700 underline" href="https://github.com/berginj/calendarmerge/blob/main/BROWSER_AGENT_INGEST.md" target="_blank" rel="noreferrer">copyable browser-agent prompt</a>. No credentials or raw URLs are requested here.</p>
    <label className="block text-sm font-medium" htmlFor="feed-import-file">Upload a calendar manifest (.json)</label>
    <input ref={fileRef} id="feed-import-file" type="file" accept=".json,application/json" onChange={(event) => void upload(event.target.files?.[0])} disabled={busy} />
    <Button type="button" variant="secondary" onClick={() => void createHandoff()} disabled={busy}>Create direct handoff</Button>
    {handoff && <div className="space-y-2"><p className="text-sm">Expires {handoff.expiresAt}. This token can only stage, never activate feeds.</p><input aria-label="Handoff token" className="w-full rounded border p-2" readOnly value={handoff.token} /><Button type="button" variant="secondary" onClick={() => void copy()}>Copy token</Button> <Button type="button" variant="secondary" onClick={() => void revoke()}>Revoke</Button></div>}
    <label className="block text-sm" htmlFor="staged-import">Import ID supplied by your agent (for direct handoff)</label>
    <input id="staged-import" className="w-full rounded border p-2" value={importId} onChange={(event) => setImportId(event.target.value)} />
    <Button type="button" variant="secondary" disabled={busy || !importId.trim()} onClick={() => void loadStaged()}>Review staged import</Button>
    {progress && <p aria-live="polite" className="text-sm">{progress}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {preview && <div className="space-y-3">
      <p className="text-sm">Review expires {preview.expiresAt}. URLs are masked; nothing is activated until you confirm.</p>
      {preview.candidates.map((candidate) => <label key={candidate.clientRef} className="block rounded border p-2 text-sm"><input type="checkbox" checked={selected.has(candidate.clientRef)} disabled={candidate.status === 'invalid' || candidate.status === 'duplicate' || Boolean(result)} onChange={() => choose(candidate.clientRef)} /> <strong>{candidate.name}</strong> ({candidate.provider ?? 'unknown'} / {candidate.scope ?? 'unknown'}) — {candidate.status}{candidate.eventCount !== undefined ? `, ${candidate.eventCount} events` : ''}{candidate.message ? `: ${candidate.message}` : ''}{candidate.warnings?.length ? `: ${candidate.warnings.join('; ')}` : ''}</label>)}
      {preview.candidates.some((candidate) => selected.has(candidate.clientRef) && candidate.status === 'warning') && <label className="block text-sm"><input type="checkbox" checked={acknowledge} onChange={(event) => setAcknowledge(event.target.checked)} /> I acknowledge the warnings for selected calendars.</label>}
      <Button type="button" onClick={() => void commit()} disabled={busy || !selected.size || Boolean(result)}>Add selected calendars</Button>
      {result?.failed.length ? <Button type="button" onClick={() => void commit(result.failed.map((failure) => failure.clientRef))} disabled={busy}>Retry failed feeds</Button> : null}
    </div>}
    {result && <p role="status" className="text-sm">{result.created.length} added; {result.failed.length} failed. {result.refreshTriggered ? 'One refresh was requested.' : ''} {result.failed.map((failure) => failure.message).join(' ')}</p>}
  </section>;
}
