'use client';
import { useState, type ReactNode } from 'react';
import { KeyRound, RefreshCw } from 'lucide-react';
import Button from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { serverStore, useServer, type ServerStatus } from '@/data/serverStore';

const Code = ({ children }: { children: ReactNode }) => <code className="type-equation rounded-control bg-canvas px-1.5 py-0.5 text-ink">{children}</code>;
const WHY: Record<Exclude<ServerStatus, 'ready' | 'locked'>, ReactNode> = {
  unknown: 'Not asked yet.',
  unreachable: 'The server did not answer. This page still works with what is in the browser.',
  off: <>Storage is switched off. To use it on your own computer, run <Code>npm run storage:on</Code> in the project folder and start RIVERSIGHT again.</>,
  'no-token': <>Storage has no token, or one that is too short. Run <Code>npm run storage:on</Code> in the project folder and start RIVERSIGHT again.</>,
  'old-node': 'Storage needs Node.js 22.13 or later on the computer that runs RIVERSIGHT.',
};

/** What stands between this browser and the storage of its server. Shows `children` once nothing does. */
export default function StorageAccess({ children }: { children: ReactNode }) {
  const { status } = useServer(), [token, setToken] = useState(''), [problem, setProblem] = useState(''), [busy, setBusy] = useState(false);
  if (status === 'ready') return children;
  if (status === 'locked') return (
    <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const p = await serverStore.signIn(token); setBusy(false); setToken(''); setProblem(p ?? ''); }}>
      <p className="type-body max-w-[70ch] text-ink-2">Storage is on. Enter its token once to use it in this browser for 30 days. You find it in the file <Code>.env.local</Code>, after <Code>RIVERSIGHT_TOKEN=</Code>.</p>
      <div className="flex flex-wrap items-end gap-3"><TextField label="Storage token" type="password" autoComplete="off" className="w-80 max-w-full" value={token} error={problem || undefined} onChange={(e) => setToken(e.target.value)} /><Button type="submit" disabled={busy || !token.trim()}><KeyRound size={15} aria-hidden />Unlock</Button></div>
    </form>
  );
  return <div className="flex flex-wrap items-center gap-3"><p className="type-body max-w-[70ch] text-ink-2">{WHY[status]}</p><Button className="h-8" disabled={busy} onClick={async () => { setBusy(true); await serverStore.refresh(); setBusy(false); }}><RefreshCw size={14} aria-hidden />Check now</Button></div>;
}
