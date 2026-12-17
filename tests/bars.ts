import type { Bar } from "../src/types.ts";

/** A random walk with a fixed seed, as in the self-check of the Huntra studio. */
export function walk(n: number): Bar[] {
  let seed = 7, p = 100;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, (_, i) => {
    const o = p; p *= 1 + (rnd() - 0.5) * 0.02;
    return { t: i * 3600, o, h: Math.max(o, p) * 1.002, l: Math.min(o, p) * 0.998, c: p, f: (rnd() - 0.5) * 1e-4 };
  });
}
