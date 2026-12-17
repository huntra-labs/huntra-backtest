import type { Strategy } from "./strategy.ts";
import type { Bar } from "./types.ts";

/** The wanted direction after the close of each bar: 1 long, -1 short, 0 flat. Uses this bar and earlier bars only. */
export function signals(bars: Bar[], s: Strategy): number[] {
  const [a, b] = s.p, n = bars.length, out = new Array<number>(n).fill(0);
  if (s.kind === "trend") {
    // Two exponential averages of the close. Flat until the slow average has `b` bars.
    let f = bars[0].c, w = bars[0].c;
    for (let i = 1; i < n; i++) { f += (bars[i].c - f) * 2 / (a + 1); w += (bars[i].c - w) * 2 / (b + 1); if (i >= b) out[i] = Math.sign(f - w); }
  }
  // The side setting removes the directions that the strategy must not trade.
  return out.map((x) => ((x > 0 && s.side === "short") || (x < 0 && s.side === "long") ? 0 : x));
}
