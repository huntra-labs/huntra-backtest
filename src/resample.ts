import type { Bar } from "./types.ts";

const HOUR = 3600;

/** Joins hourly bars into bars of `hours` hours. Funding adds up. Same code as huntra-lighter, so this package has no dependencies. */
export function resample(bars: Bar[], hours: number): Bar[] {
  if (hours === 1) return bars;
  const out: Bar[] = [], size = hours * HOUR;
  for (const b of bars) {
    const t = Math.floor(b.t / size) * size, last = out[out.length - 1];
    if (last?.t === t) { last.h = Math.max(last.h, b.h); last.l = Math.min(last.l, b.l); last.c = b.c; last.f += b.f; } else out.push({ ...b, t });
  }
  return out;
}
