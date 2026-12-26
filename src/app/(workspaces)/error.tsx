'use client';
import { useEffect } from 'react';
import Button from '@/components/ui/Button';
import { noteFault } from '@/data/errorLogStore';

/** Shown inside the frame when one workspace fails, so the rest of the application stays usable. */
export default function WorkspaceError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => noteFault(error, location.pathname), [error]);
  return (
    <div role="alert" className="max-w-xl p-6">
      <h1 className="type-section text-ink">This workspace stopped working</h1>
      <p className="type-body mt-2 text-ink-2">Your saved data is untouched, and the other workspaces still work. Try again. If it fails again, open Diagnostics and export a backup before resetting anything.</p>
      <p className="type-equation mt-3 rounded-control border border-line bg-canvas px-3 py-2 text-ink-2 [overflow-wrap:anywhere]">{error.message.slice(0, 400) || 'No message was given.'}</p>
      <Button variant="primary" className="mt-4" onClick={reset}>Try again</Button>
    </div>
  );
}
