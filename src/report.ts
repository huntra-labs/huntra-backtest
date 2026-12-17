import { sha256 } from "./hash.ts";
import { resample } from "./resample.ts";
import { signals } from "./signals.ts";
import { round, simulate, type Result, type Run, type Trade } from "./simulate.ts";
import { parse, strategyHash, type Strategy } from "./strategy.ts";
import type { Bar, Data, Hex } from "./types.ts";

/** The engine version in each report. A report from another version does not re-run the same way. */
export const ENGINE = "huntra-engine/0.1";
/** The first 70% of the bars is for design. The last 30% is unseen data. */
export const SPLIT = 0.7;

export type Check = { name: string; ok: boolean; text: string };
export type Report = {
  engine: string; market: string; from: number; split: number; to: number; dataHash: Hex; strategyHash: Hex; attempts: number;
  costs: { feeBps: number; slippageBps: number; funding: "hourly, from Lighter" }; seen: Result; unseen: Result; luckBar: number; checks: Check[]; passed: boolean; hash: Hex;
};

/** The best of N tries with no edge has a score near sqrt(2 ln N). A result must beat that bar. The bar is 1 or more. */
export const luckBar = (attempts: number) => round(Math.max(1, Math.sqrt(2 * Math.log(attempts))), 4);

/** The report hash: SHA-256 of the JSON of the report without `hash`, in the key order of the engine. */
export const reportHash = (body: Omit<Report, "hash">) => sha256(JSON.stringify(body));

/**
 * Runs one strategy on the data. `attempts` is the number of versions that the builder tried, the failed ones too.
 * Returns the report, the runs on seen and unseen data, the bars at the strategy resolution and the closed trades.
 */
export function backtest(data: Data, strategy: Strategy, attempts: number): { report: Report; seen: Run; unseen: Run; bars: Bar[]; trades: { seen: Trade[]; unseen: Trade[] } } {
  const s = parse(strategy);
  if (s.leverage > data.market.maxLeverage) throw new Error(`${data.market.symbol} permits ${data.market.maxLeverage}x leverage or less.`);
  const bars = resample(data.bars, s.hours), cut = Math.floor(bars.length * SPLIT), sig = signals(bars, s), { feeBps, maintenance } = data.market;
  const trades = { seen: [] as Trade[], unseen: [] as Trade[] };
  const seen = simulate(bars, sig, 0, cut, s, feeBps, maintenance, trades.seen), unseen = simulate(bars, sig, cut, bars.length, s, feeBps, maintenance, trades.unseen);
  const a = seen.result, b = unseen.result, bar = luckBar(attempts), pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const checks: Check[] = [
    { name: "Enough trades", ok: a.trades + b.trades >= 30 && b.trades >= 8, text: `${a.trades + b.trades} trades, ${b.trades} on unseen data. Minimum: 30 and 8.` },
    { name: "Profit on seen data", ok: a.return > 0, text: `${pct(a.return)} after fees, slippage and funding.` },
    { name: "Profit on unseen data", ok: b.return > 0, text: `${pct(b.return)} after fees, slippage and funding.` },
    { name: "Drawdown in the limit", ok: !a.stopped && !b.stopped, text: `${pct(Math.max(a.maxDrawdown, b.maxDrawdown))} at worst. Your limit is ${s.maxDrawdown}%.` },
    { name: "Better than luck", ok: b.score >= bar, text: `Score ${b.score.toFixed(2)}. The bar for ${attempts} ${attempts === 1 ? "attempt" : "attempts"} is ${bar.toFixed(2)}.` },
  ];
  const body = { engine: ENGINE, market: data.market.symbol, from: data.from, split: bars[cut].t, to: data.to, dataHash: data.hash, strategyHash: strategyHash(s), attempts, costs: { feeBps, slippageBps: s.slippageBps, funding: "hourly, from Lighter" as const }, seen: a, unseen: b, luckBar: bar, checks, passed: checks.every((c) => c.ok) };
  return { report: { ...body, hash: reportHash(body) }, seen, unseen, bars, trades };
}
