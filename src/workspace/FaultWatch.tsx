'use client';
import { useEffect } from 'react';
import { noteFault } from '@/data/errorLogStore';

/** Writes faults that nothing else caught into the log shown in Diagnostics. */
export default function FaultWatch() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => { if (e.error || e.message) noteFault(e.error ?? e.message, location.pathname); };
    const onReject = (e: PromiseRejectionEvent) => noteFault(e.reason, location.pathname);
    window.addEventListener('error', onError); window.addEventListener('unhandledrejection', onReject);
    return () => { window.removeEventListener('error', onError); window.removeEventListener('unhandledrejection', onReject); };
  }, []);
  return null;
}
