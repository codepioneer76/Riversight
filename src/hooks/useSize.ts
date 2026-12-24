'use client';
import { useCallback, useState } from 'react';

/** Width and height of an element, for drawings that need real pixels. */
export function useSize<T extends HTMLElement>(): [(el: T | null) => (() => void) | undefined, { width: number; height: number }] {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const ref = useCallback((el: T | null) => {
    if (!el) return;
    const o = new ResizeObserver(([e]) => setSize({ width: Math.round(e.contentRect.width), height: Math.round(e.contentRect.height) }));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, size];
}
