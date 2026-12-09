'use client';
import { useEffect, useState } from 'react';
import type { PublishedState } from '@/lib/publish-state';

type Run = { status: string; conclusion: string | null; startedAt: string; updatedAt: string; url: string } | null;
/** What the register's labels need: is a publish running, and what is live vs. published-but-deploying. */
export type PublishStatus = { running: boolean; live: PublishedState | null; head: PublishedState | null };

const when = (t: string) => new Date(t).toLocaleString('en-AU', { timeZone: 'Australia/Sydney', dateStyle: 'medium', timeStyle: 'short' });
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** "Publish to website": photos, text and new works go live (see /api/admin/publish). */
export default function PublishButton({ onStatus }: { onStatus?: (s: PublishStatus) => void }) {
  const [run, setRun] = useState<Run>(null);
  const [deploying, setDeploying] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'error' | 'off'>('idle');
  const [msg, setMsg] = useState('');

  const poll = async () => {
    const r = await fetch('/api/admin/publish', { cache: 'no-store' }).then(x => x.json()).catch(() => null);
    if (!r) return;
    if (r.error === 'not-configured') setState('off');
    if (!r.ok) return;
    setRun(r.run);
    const running = !!r.run && r.run.status !== 'completed';
    // Published on GitHub but this deployment doesn't have it yet: Vercel is still building.
    const waiting = !running && !!r.head && !!r.live && !same(r.head, r.live);
    setDeploying(waiting);
    onStatus?.({ running, live: r.live ?? null, head: r.head ?? null });
  };
  useEffect(() => { poll(); }, []);
  const running = !!run && run.status !== 'completed';
  useEffect(() => {
    if (!running && !deploying && state !== 'sending') return;
    const t = setInterval(poll, 10000);
    return () => clearInterval(t);
  }, [running, deploying, state]);

  const publish = async () => {
    if (!confirm('Publish the register to ritushka.com? New photos, descriptions, sizes and new works will go live in about 5 minutes.')) return;
    setState('sending'); setMsg('');
    onStatus?.({ running: true, live: null, head: null });
    const r = await fetch('/api/admin/publish', { method: 'POST' }).then(x => x.json()).catch(() => ({ ok: false, error: 'Network error — try again.' }));
    if (!r.ok) { setState('error'); setMsg(r.error || 'Publishing failed.'); poll(); return; }
    setMsg('');
    setTimeout(() => { poll(); setState('idle'); }, 8000);
  };

  let status = '';
  if (state === 'off') status = 'Publishing isn’t switched on yet.';
  else if (state === 'sending' || running) status = 'Publishing… this takes about a minute, then the website rebuilds.';
  else if (deploying) status = 'Published. The website is rebuilding and will show the changes in a few minutes — no need to press Publish again.';
  else if (run?.conclusion === 'success') status = `Last published ${when(run.updatedAt)}. The website is up to date.`;
  else if (run && run.conclusion) status = `The last publish (${when(run.updatedAt)}) didn’t finish — ask Nick to check it.`;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button onClick={publish} disabled={state === 'sending' || state === 'off' || running}
        className="rounded-md bg-ink px-4 py-2 text-sm text-white disabled:opacity-50">
        {state === 'sending' || running ? 'Publishing…' : 'Publish to website'}
      </button>
      <span className={`text-xs ${state === 'error' ? 'text-red-800' : 'text-ink/65'}`}>{msg || status}</span>
    </div>
  );
}
