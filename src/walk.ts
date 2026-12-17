import { resample } from "./resample.ts";
import { gridSearch } from "./search.ts";
import { signals } from "./signals.ts";
import { simulate, type Result } from "./simulate.ts";
import { parse, type Strategy } from "./strategy.ts";
import type { Data } from "./types.ts";

/** One window: the grid search reads the bars before `from`, then the best pair runs from `from` to `to`. Times are bar starts. */
export type Fold = { from: number; to: number; p: number[]; result: Result };

/**
 * Walk-forward test, a library feature. The studio does not show it.
 * The test part starts at `start` (default 50%) of the bars and has `folds` windows of the same length.
 * For each window, the grid search uses only the earlier bars, and the best pair trades the window.
 */
export function walkForward(data: Data, strategy: Strategy, folds = 4, start = 0.5): { folds: Fold[]; profitable: number } {
  const s = parse(strategy);
  if (!Number.isInteger(folds) || folds < 1 || folds > 20) throw new Error("folds must be a whole number from 1 to 20.");
  if (!(start >= 0.3 && start <= 0.9)) throw new Error("start must be from 0.3 to 0.9.");
  const bars = resample(data.bars, s.hours), first = Math.floor(bars.length * start), size = Math.floor((bars.length - first) / folds), { feeBps, maintenance } = data.market;
  if (size < 24) throw new Error("Each window needs 24 bars or more. Use fewer folds.");
  const out: Fold[] = [];
  for (let i = 0; i < folds; i++) {
    const cut = first + i * size, end = i === folds - 1 ? bars.length : cut + size;
    const { best } = gridSearch(bars, cut, s, feeBps, maintenance);
    const result = simulate(bars, signals(bars.slice(0, end), best), cut, end, best, feeBps, maintenance).result;
    out.push({ from: bars[cut].t, to: bars[end - 1].t, p: best.p, result });
  }
  return { folds: out, profitable: out.filter((f) => f.result.return > 0).length };
}
