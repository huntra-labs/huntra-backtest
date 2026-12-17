import { dataHash } from "../src/hash.ts";
import type { Bar, Data } from "../src/types.ts";

/** A random walk with a fixed seed, as in the self-check of the Huntra studio. */
export function walk(n: number): Bar[] {
  let seed = 7, p = 100;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, (_, i) => {
    const o = p; p *= 1 + (rnd() - 0.5) * 0.02;
    return { t: i * 3600, o, h: Math.max(o, p) * 1.002, l: Math.min(o, p) * 0.998, c: p, f: (rnd() - 0.5) * 1e-4 };
  });
}

/** 3000 bars of the walk as BTC data with a 2 bps fee, as used for the studio report hashes. */
export function walkData(): Data {
  const bars = walk(3000);
  return { market: { symbol: "BTC", feeBps: 2, maintenance: 0.03, maxLeverage: 20 }, from: 0, to: 3000 * 3600, bars, hash: dataHash(bars) };
}
