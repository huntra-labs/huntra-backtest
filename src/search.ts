import { SPLIT } from "./report.ts";
import { resample } from "./resample.ts";
import { signals } from "./signals.ts";
import { simulate } from "./simulate.ts";
import { RULES, type Strategy } from "./strategy.ts";
import type { Bar, Data } from "./types.ts";

/**
 * Tries every pair of the grid on bars 0 to `cut` only. A pair needs 20 trades or more and no stop.
 * The best pair has the highest score. When no pair qualifies, the strategy stays the same.
 */
export function gridSearch(bars: Bar[], cut: number, s: Strategy, feeBps: number, maintenance: number): { best: Strategy; tried: number } {
  const [xs, ys] = RULES[s.kind].grid;
  let best = s, top = -Infinity, tried = 0;
  for (const x of xs) for (const y of ys) {
    const t = { ...s, p: [x, y] }, r = simulate(bars, signals(bars.slice(0, cut), t), 0, cut, t, feeBps, maintenance).result; tried++;
    if (r.trades >= 20 && !r.stopped && r.score > top) { top = r.score; best = t; }
  }
  return { best, tried };
}

/** Tries every pair of the grid on seen data only, as the studio does. The unseen data is not read here. */
export function search(data: Data, s: Strategy): { best: Strategy; tried: number } {
  const bars = resample(data.bars, s.hours), cut = Math.floor(bars.length * SPLIT);
  return gridSearch(bars, cut, s, data.market.feeBps, data.market.maintenance);
}
