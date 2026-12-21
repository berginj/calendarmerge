import { useEffect, useRef, useState } from 'react';
import Button from './ui/Button';
import { requestJson } from '../api/feedsApi';
import { handoffInstructions, IMPORT_PROMPT, stageEndpoint } from '../lib/feedImportGuide';
import { PROVIDER_GUIDES } from '../lib/providerGuides';

interface Candidate { clientRef: string; name: string; provider?: string; scope?: string; status: 'ready' | 'warning' | 'duplicate' | 'invalid'; message?: string; warnings?: string[]; eventCount?: number }
interface Unresolved { clientRef: string; name: string; provider?: string; scope?: string; reason: 'manual-required' | 'permission-locked' | 'unavailable' | 'not-found' | 'ambiguous' | 'other'; message?: string }
interface Preview { importId: string; expiresAt: string; candidates: Candidate[]; unresolved?: Unresolved[]; committed?: boolean; commitOutcome?: { created: string[]; failed: string[] } }
interface Commit { created: string[]; failed: Array<{ clientRef: string; message: string }>; refreshTriggered: boolean }
interface Handoff { token: string; expiresAt: string }
type HandoffState = 'waiting' | 'staged' | 'expired' | 'revoked' | 'error';

const reasons: Record<Unresolved['reason'], string> = { 'manual-required': 'Manual collection required', 'permission-locked': 'Permission locked', unavailable: 'Unavailable', 'not-found': 'Not found', ambiguous: 'Name needs confirmation', other: 'Unresolved' };
const providerNames: Record<string, string> = { teamlinkt: 'TeamLinkt', sportsconnect: 'SportsConnect', arbitersports: 'ArbiterSports' };
const providerName = (id?: string) => PROVIDER_GUIDES.find((guide) => guide.id === id)?.name ?? (id ? providerNames[id] ?? id : 'Unknown');
const scopeName = (scope?: string) => scope ? scope.charAt(0).toUpperCase() + scope.slice(1) : 'Unknown';

export default function GuidedFeedImport({ onDone }: { onDone: () => void }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [acknowledge, setAcknowledge] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Commit | null>(null);
  const [handoff, setHandoff] = useState<Handoff | null>(null);
  const [handoffState, setHandoffState] = useState<HandoffState | null>(null);
  const [agentStopped, setAgentStopped] = useState(false);
  const [importId, setImportId] = useState('');
  const [activeToken, setActiveToken] = useState('');
  const [progress, setProgress] = useState('');
  const [copyFallback, setCopyFallback] = useState('');
  const [stageRetry, setStageRetry] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const reviewRef = useRef<HTMLHeadingElement>(null);

  const applyPreview = (data: Preview) => {
    setPreview(data);
    const created = data.commitOutcome?.created ?? [];
    setSelected(new Set(data.candidates.filter((item) => item.status === 'ready' && !created.includes(item.clientRef)).map((item) => item.clientRef)));
    setAcknowledge(false);
    setResult(data.commitOutcome ? { created, failed: data.commitOutcome.failed.map((clientRef) => ({ clientRef, message: 'Could not create this calendar. Retry it or check your feeds.' })), refreshTriggered: created.length > 0 } : data.committed ? { created: [], failed: [], refreshTriggered: false } : null);
    setProgress(`${data.candidates.length} calendar${data.candidates.length === 1 ? '' : 's'} found. Review before adding.${data.unresolved?.length ? ` ${data.unresolved.length} unresolved.` : ''}`);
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
      if (activeToken) { setActiveToken(''); setHandoffState('staged'); }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not read the manifest.'); setProgress(''); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };
  const commit = async (refs = [...selected]) => {
    if (!preview) return;
    setBusy(true); setError('');
    try {
      const data = await requestJson<Commit>(`/feed-imports/${preview.importId}/commit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientRefs: refs, acknowledgeWarnings: acknowledge }) }, true);
      const created = [...(result?.created ?? []), ...data.created];
      setResult({ ...data, created });
      setSelected(new Set(data.failed.map((failure) => failure.clientRef)));
      setProgress(`${created.length} added; ${data.failed.length} failed.`);
      if (data.created.length) onDone();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not add feeds. Your selection is kept; retry when ready.'); }
    finally { setBusy(false); }
  };
  const createHandoff = async () => {
    setBusy(true); setError(''); setCopyFallback('');
    try {
      const data = await requestJson<Handoff>('/feed-imports/handoff', { method: 'POST' }, true);
      setHandoff(data); setActiveToken(data.token); setHandoffState('waiting'); setAgentStopped(false);
      setProgress('Direct handoff is ready. Copy the instructions for your authorized agent; the open page will check for staging.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not create handoff.'); }
    finally { setBusy(false); }
  };
  const revoke = async () => {
    if (!handoff) return;
    setBusy(true); setError('');
    try {
      await requestJson('/feed-imports/handoff/revoke', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: handoff.token }) }, true);
      setHandoff(null); setActiveToken(''); setHandoffState('revoked'); setCopyFallback(''); setProgress('Handoff revoked. You can create a new handoff or upload a manifest.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not revoke handoff.'); }
    finally { setBusy(false); }
  };
  const copy = async (value: string) => {
    setError(''); setCopyFallback('');
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(value);
      setProgress(value === IMPORT_PROMPT ? 'Agent prompt copied.' : 'Direct handoff instructions copied. Share only with your authorized agent.');
    } catch { setCopyFallback(value); setError('Clipboard was blocked. Select and copy the instructions below.'); }
  };
  const loadStaged = async (id = importId.trim()) => {
    if (!id) return;
    setBusy(true); setError('');
    try {
      const data = await requestJson<Preview>(`/feed-imports/${encodeURIComponent(id)}`, undefined, true);
      applyPreview(data);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not load staged import. Check the ID or upload the manifest instead.'); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    if (!activeToken) return;
    let stopped = false;
    let fetching = false;
    const poll = async () => {
      if (fetching) return;
      fetching = true;
      try {
        const status = await requestJson<{ importId?: string; expired: boolean }>('/feed-imports/handoff/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: activeToken }) }, true);
        if (stopped) return;
        if (status.expired) { setActiveToken(''); setHandoffState('expired'); setProgress('Direct handoff expired. Create a new handoff or upload the agent’s local manifest.'); return; }
        setHandoffState('waiting');
        if (!status.importId) return;
        const data = await requestJson<Preview>(`/feed-imports/${encodeURIComponent(status.importId)}`, undefined, true);
        if (!stopped) { setImportId(status.importId); applyPreview(data); setActiveToken(''); setHandoffState('staged'); }
      } catch {
        if (!stopped) { setHandoffState('error'); setProgress('Could not check staging. Retry the check, or upload the local manifest; keep this page open to resume.'); }
      } finally { fetching = false; }
    };
    void poll();
    const interval = window.setInterval(() => { void poll(); }, 3000);
    return () => { stopped = true; window.clearInterval(interval); };
  }, [activeToken, stageRetry]);
  useEffect(() => {
    if (!handoff || (handoffState !== 'waiting' && handoffState !== 'error')) return;
    const timer = window.setTimeout(() => { setActiveToken(''); setHandoffState('expired'); setProgress('Direct handoff expired. Create a new handoff or upload the agent’s local manifest.'); }, Math.min(2_147_483_647, Math.max(0, Date.parse(handoff.expiresAt) - Date.now())));
    return () => window.clearTimeout(timer);
  }, [handoff, handoffState]);
  useEffect(() => {
    if (preview) reviewRef.current?.focus();
  }, [preview]);

  const ready = preview?.candidates.filter((item) => item.status === 'ready') ?? [];
  const warnings = preview?.candidates.filter((item) => item.status === 'warning') ?? [];
  const duplicates = preview?.candidates.filter((item) => item.status === 'duplicate') ?? [];
  const invalid = preview?.candidates.filter((item) => item.status === 'invalid') ?? [];
  const unresolved = preview?.unresolved ?? [];
  const created = new Set(result?.created ?? []);
  const failed = new Set(result?.failed.map((item) => item.clientRef) ?? []);
  const selectable = (item: Candidate) => (item.status === 'ready' || item.status === 'warning') && !created.has(item.clientRef);
  const remainingReady = ready.filter((item) => !created.has(item.clientRef));
  const selectedWarnings = warnings.filter((item) => selected.has(item.clientRef));
  const disabled = busy || Boolean(result && !result.failed.length);
  const instructions = handoff ? handoffInstructions(handoff.token, stageEndpoint()) : '';

  return <section className="space-y-5 rounded-lg border border-slate-200 p-4 sm:p-6" aria-label="Browser agent batch import">
    <div>
      <h3 className="text-lg font-semibold text-slate-900">Collect all teams in one batch</h3>
      <p className="mt-1 text-sm text-slate-700">Sign in yourself, grant browser access explicitly, then review everything before adding feeds.</p>
    </div>
    <ol aria-label="Import steps" className="grid gap-2 text-sm text-slate-700 sm:grid-cols-5">
      {['Sign in', 'Grant browser access', 'Collect teams', 'Review', 'Add'].map((step, index) => <li key={step} aria-current={index === (result?.created.length ? 4 : preview ? 3 : handoff ? 2 : 0) ? 'step' : undefined} className="rounded border border-slate-200 px-2 py-1 aria-[current=step]:border-primary-700 aria-[current=step]:font-semibold aria-[current=step]:text-primary-800">{index + 1}. {step}</li>)}
    </ol>
    <div className="space-y-2 text-sm text-slate-700">
      <p>Sign in directly to each provider. Then explicitly authorize or attach only the browser context your trusted agent may inspect. An open tab is not blanket consent; arbitrary sessions and unrelated tabs are off limits. Never share passwords or MFA codes.</p>
      <p>Use only documented calendar controls. The agent must not use private APIs, developer tools or scraping, or collect rosters or unrelated data. Subscription URLs are secret bearer links. <strong>LeagueApps remains manual</strong>: collect its link yourself; do not authorize automated access.</p>
      <p>Copy the prompt into a browser-capable agent you trust. CalendarMerge does not host an agent or discover your browser sessions.</p>
      <Button type="button" variant="secondary" onClick={() => void copy(IMPORT_PROMPT)}>Copy agent prompt</Button>
    </div>
    <div className="space-y-3 border-t border-slate-200 pt-4">
      <h4 className="font-semibold text-slate-900">Choose how to hand off</h4>
      <p className="text-sm text-slate-700">Direct handoff stages for review only. After creating it, copy the complete instructions, including the destination and token, to your authorized agent. No import ID to copy; this page checks automatically.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => void createHandoff()} disabled={busy || (handoffState === 'waiting' || handoffState === 'error')}>{handoff ? 'Create a new handoff' : 'Create direct handoff'}</Button>
        {handoff && <Button type="button" variant="secondary" onClick={() => void copy(instructions)} disabled={handoffState === 'expired' || handoffState === 'revoked' || handoffState === 'staged'}>Copy direct handoff instructions</Button>}
        {handoff && <Button type="button" variant="ghost" onClick={() => void revoke()} disabled={busy || handoffState === 'revoked'}>Revoke handoff</Button>}
        {handoffState === 'waiting' && <Button type="button" variant="ghost" onClick={() => { setAgentStopped(true); setProgress('Agent stopped. Ask it to report unfinished teams and resume without repeating finished work, or upload its local manifest. This page still checks for staging.'); }}>Agent stopped?</Button>}
      </div>
      {handoff && <p className="text-sm text-slate-700">Expires {handoff.expiresAt}. The token is short-lived and can stage only; it cannot read or activate feeds.</p>}
      {handoffState === 'waiting' && <p className="text-sm text-slate-700">{agentStopped ? 'Collection interrupted. Resume only unfinished teams or upload the agent’s saved manifest; this page continues checking.' : 'Waiting for your agent to stage the import. If it stops, ask it to report unfinished teams and resume; do not repeat finished work. You can also upload its local manifest below.'}</p>}
      {handoffState === 'staged' && <p className="text-sm text-slate-700">Staging received. Review below; the single-use token can no longer be shared for collection.</p>}
      {handoffState === 'error' && <Button type="button" variant="secondary" onClick={() => setStageRetry((value) => value + 1)}>Retry staging check</Button>}
      {(handoffState === 'expired' || handoffState === 'revoked') && <p className="text-sm text-slate-700">Create a new handoff or upload the agent’s saved manifest to recover without repeating collection.</p>}
      {copyFallback && <><label className="block text-sm font-medium" htmlFor="copy-import-instructions">Copy these instructions manually</label><textarea id="copy-import-instructions" readOnly value={copyFallback} rows={6} className="w-full rounded border border-slate-300 p-2 text-sm" onFocus={(event) => event.target.select()} /></>}
      <label className="block text-sm font-medium" htmlFor="feed-import-file">Or upload a calendar manifest (.json)</label>
      <input ref={fileRef} id="feed-import-file" type="file" accept=".json,application/json" onChange={(event) => void upload(event.target.files?.[0])} disabled={busy} className="w-full text-sm" />
      <details className="text-sm text-slate-700"><summary className="cursor-pointer font-medium">Already have an import ID? (optional fallback)</summary><div className="mt-2 space-y-2"><label className="block" htmlFor="staged-import">Import ID supplied by your agent</label><input id="staged-import" className="w-full rounded border border-slate-300 p-2" value={importId} onChange={(event) => setImportId(event.target.value)} /><Button type="button" variant="secondary" disabled={busy || !importId.trim()} onClick={() => void loadStaged()}>Review staged import</Button></div></details>
    </div>
    <div className="space-y-2">
      {progress && <p aria-live="polite" className="text-sm text-slate-700">{progress}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
    {preview && <div className="space-y-4 border-t border-slate-200 pt-4">
      <h4 ref={reviewRef} tabIndex={-1} className="font-semibold text-slate-900">Review calendars</h4>
      <p className="text-sm text-slate-700">Review expires {preview.expiresAt}. Subscription URLs are masked; nothing is activated until you confirm.</p>
      <p className="text-sm text-slate-700">{ready.length} ready · {warnings.length} warnings · {duplicates.length} duplicates · {invalid.length} invalid · {unresolved.length} unresolved</p>
      {preview.candidates.length > 0 && <div className="space-y-2">
        {preview.candidates.map((candidate) => <div key={candidate.clientRef} className="rounded border border-slate-200 p-3 text-sm">
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1" checked={selected.has(candidate.clientRef)} disabled={!selectable(candidate) || disabled} onChange={() => choose(candidate.clientRef)} />
            <span><strong className="text-slate-900">{candidate.name}</strong><span className="block text-slate-700">{providerName(candidate.provider)} / {scopeName(candidate.scope)} · {created.has(candidate.clientRef) ? 'Added' : failed.has(candidate.clientRef) ? 'Failed to add' : candidate.status}{candidate.eventCount !== undefined ? ` · ${candidate.eventCount} events` : ''}</span></span>
          </label>
          {candidate.message && <p className="mt-1 text-slate-700">{candidate.message}</p>}
          {candidate.warnings?.map((warning) => <p key={warning} className="mt-1 text-amber-800">{warning}</p>)}
          {candidate.status === 'invalid' && <p className="mt-1 text-slate-700">Not selectable. Check the source link and upload a corrected manifest.</p>}
          {candidate.status === 'duplicate' && <p className="mt-1 text-slate-700">Not selectable. Keep the existing subscription or correct the batch if this is a different calendar.</p>}
          {result?.failed.filter((failure) => failure.clientRef === candidate.clientRef).map((failure) => <p key={failure.clientRef} className="mt-1 text-red-700">{failure.message}</p>)}
        </div>)}
      </div>}
      {unresolved.length > 0 && <div className="space-y-2">
        <h5 className="font-semibold text-slate-900">Unresolved teams ({unresolved.length})</h5>
        <ul className="space-y-2">{unresolved.map((item) => <li key={item.clientRef} className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <strong>{item.name}</strong> · {providerName(item.provider)} / {scopeName(item.scope)} · {reasons[item.reason]}
          {item.message && <p className="mt-1">{item.message}</p>}
          {item.provider === 'leagueapps' && <p className="mt-1">LeagueApps is manual only. <a className="text-amber-950 underline" href={PROVIDER_GUIDES.find((guide) => guide.id === 'leagueapps')?.helpUrl} target="_blank" rel="noreferrer">Open official LeagueApps calendar steps</a> and copy the link yourself.</p>}
        </li>)}</ul>
      </div>}
      {selectedWarnings.length > 0 && <label className="block text-sm text-slate-900"><input type="checkbox" checked={acknowledge} disabled={busy} onChange={(event) => setAcknowledge(event.target.checked)} /> I acknowledge the warnings for {selectedWarnings.length} selected calendar{selectedWarnings.length === 1 ? '' : 's'}.</label>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void commit(remainingReady.map((item) => item.clientRef))} disabled={busy || !remainingReady.length || Boolean(result && !result.failed.length)}>Add all ready calendars ({remainingReady.length})</Button>
        <Button type="button" variant="secondary" onClick={() => void commit()} disabled={busy || !selected.size || Boolean(result && !result.failed.length) || (selectedWarnings.length > 0 && !acknowledge)}>Add selected calendars</Button>
        {result?.failed.length ? <Button type="button" variant="secondary" onClick={() => void commit(result.failed.map((failure) => failure.clientRef))} disabled={busy || (result.failed.some((ref) => warnings.some((warning) => warning.clientRef === ref.clientRef)) && !acknowledge)}>Retry failed feeds</Button> : null}
      </div>
      <p className="text-sm text-slate-700">Warnings are separate from ready calendars: review and explicitly acknowledge them before adding. Duplicates, invalid and unresolved entries are never added.</p>
      {result && <p role="status" className="text-sm text-slate-900">{result.created.length} added; {result.failed.length} failed. {result.refreshTriggered ? 'A refresh was requested.' : ''} {result.failed.length ? 'Retry failures or check existing feeds before starting again.' : ''}</p>}
    </div>}
  </section>;
}
