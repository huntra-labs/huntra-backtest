import type { Strategy } from "./strategy.ts";
import type { Bar } from "./types.ts";

/** The wanted direction after the close of each bar: 1 long, -1 short, 0 flat. Uses this bar and earlier bars only. */
export function signals(bars: Bar[], s: Strategy): number[] {
  const [a, b] = s.p, n = bars.length, out = new Array<number>(n).fill(0);
  if (s.kind === "trend") {
    // Two exponential averages of the close. Flat until the slow average has `b` bars.
    let f = bars[0].c, w = bars[0].c;
    for (let i = 1; i < n; i++) { f += (bars[i].c - f) * 2 / (a + 1); w += (bars[i].c - w) * 2 / (b + 1); if (i >= b) out[i] = Math.sign(f - w); }
  } else if (s.kind === "breakout") {
    // Highest high and lowest low of the `len` bars before bar i.
    const range = (i: number, len: number) => { let h = -Infinity, l = Infinity; for (let k = i - len; k < i; k++) { h = Math.max(h, bars[k].h); l = Math.min(l, bars[k].l); } return [h, l]; };
    for (let i = Math.max(a, b); i < n; i++) {
      const [h, l] = range(i, a), [xh, xl] = range(i, b), c = bars[i].c, was = out[i - 1];
      out[i] = c > h ? 1 : c < l ? -1 : (was > 0 && c < xl) || (was < 0 && c > xh) ? 0 : was;
    }
  }
  // The side setting removes the directions that the strategy must not trade.
  return out.map((x) => ((x > 0 && s.side === "short") || (x < 0 && s.side === "long") ? 0 : x));
}
