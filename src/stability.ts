import { SPLIT } from "./report.ts";
import { resample } from "./resample.ts";
import { signals } from "./signals.ts";
import { simulate } from "./simulate.ts";
import { parse, RULES, type Strategy } from "./strategy.ts";
import type { Data } from "./types.ts";

export type Point = { p: number[]; score: number; return: number; trades: number; center: boolean };

/**
 * Parameter stability, a library feature. The studio does not show it.
 * Finds the grid point nearest to the strategy, then scores it and its neighbours (up to 3 by 3) on seen data only.
 * A good result that has weak neighbours is often luck of one parameter pair.
 */
export function stability(data: Data, strategy: Strategy): { points: Point[]; positive: number; worst: number } {
  const s = parse(strategy), bars = resample(data.bars, s.hours), cut = Math.floor(bars.length * SPLIT), grid = RULES[s.kind].grid;
  const near = grid.map((g, k) => g.reduce((best, v, i) => (Math.abs(v - s.p[k]) < Math.abs(g[best] - s.p[k]) ? i : best), 0));
  const around = (k: number) => [near[k] - 1, near[k], near[k] + 1].filter((i) => i >= 0 && i < grid[k].length);
  const points: Point[] = [];
  for (const i of around(0)) for (const j of around(1)) {
    const t = { ...s, p: [grid[0][i], grid[1][j]] }, r = simulate(bars, signals(bars.slice(0, cut), t), 0, cut, t, data.market.feeBps, data.market.maintenance).result;
    points.push({ p: t.p, score: r.score, return: r.return, trades: r.trades, center: i === near[0] && j === near[1] });
  }
  return { points, positive: points.filter((x) => x.score > 0).length, worst: Math.min(...points.map((x) => x.score)) };
}
