'use client';
import { useEffect, useState } from 'react';

type Run = { status: string; conclusion: string | null; startedAt: string; updatedAt: string; url: string } | null;

const when = (t: string) => new Date(t).toLocaleString('en-AU', { timeZone: 'Australia/Sydney', dateStyle: 'medium', timeStyle: 'short' });

/** "Publish to website": photos, text and new works go live (see /api/admin/publish). */
export default function PublishButton() {
  const [run, setRun] = useState<Run>(null);
  const [state, setState] = useState<'idle' | 'sending' | 'error' | 'off'>('idle');
  const [msg, setMsg] = useState('');

  const poll = async () => {
    const r = await fetch('/api/admin/publish', { cache: 'no-store' }).then(x => x.json()).catch(() => null);
    if (!r) return;
    if (r.error === 'not-configured') setState('off');
    if (r.ok) setRun(r.run);
  };
  useEffect(() => { poll(); }, []);
  const running = run && run.status !== 'completed';
  useEffect(() => {
    if (!running && state !== 'sending') return;
    const t = setInterval(poll, 10000);
    return () => clearInterval(t);
  }, [running, state]);

  const publish = async () => {
    if (!confirm('Publish the register to ritushka.com? New photos, descriptions, sizes and new works will go live in about 5 minutes.')) return;
    setState('sending'); setMsg('');
    const r = await fetch('/api/admin/publish', { method: 'POST' }).then(x => x.json()).catch(() => ({ ok: false, error: 'Network error — try again.' }));
    if (!r.ok) { setState('error'); setMsg(r.error || 'Publishing failed.'); return; }
    setMsg('Publishing… the website updates about 5 minutes from now.');
    setTimeout(() => { poll(); setState('idle'); }, 8000);
  };

  let status = '';
  if (state === 'off') status = 'Publishing isn’t switched on yet.';
  else if (running) status = `Publishing… started ${when(run!.startedAt)}.`;
  else if (run?.conclusion === 'success') status = `Last published ${when(run.updatedAt)}. Changes show on the site a few minutes after that.`;
  else if (run && run.conclusion) status = `The last publish (${when(run.updatedAt)}) didn’t finish — ask Nick to check it.`;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button onClick={publish} disabled={state === 'sending' || state === 'off' || !!running}
        className="rounded-md bg-ink px-4 py-2 text-sm text-white disabled:opacity-50">
        {state === 'sending' || running ? 'Publishing…' : 'Publish to website'}
      </button>
      <span className={`text-xs ${state === 'error' ? 'text-red-800' : 'text-ink/65'}`}>{msg || status}</span>
    </div>
  );
}
