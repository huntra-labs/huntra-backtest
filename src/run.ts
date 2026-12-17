import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { curveCsv, tradesCsv } from "./export.ts";
import { dataHash } from "./hash.ts";
import { backtest, type Report } from "./report.ts";
import { search } from "./search.ts";
import { stability } from "./stability.ts";
import { starter, starters } from "./starters.ts";
import { parse, type Strategy } from "./strategy.ts";
import type { Data } from "./types.ts";
import { walkForward } from "./walk.ts";

export const HELP = `huntra-backtest: run a Huntra backtest on Lighter data.

Usage:
  huntra-backtest --data <file> (--starter <id> | --strategy <file>) [options]

  --data <file>       Hourly data from: huntra-lighter candles <SYMBOL> --to <unix> --json
  --starter <id>      A starter strategy: ${starters.map((s) => s.id).join(", ")}
  --strategy <file>   A strategy JSON file, or a proof file with a strategy.
  --attempts <n>      Versions that you tried, the failed ones too. Default 1.
  --search            Try the 25 grid pairs on seen data first. They count as 25 attempts.
  --walk <n>          Also run a walk-forward test with n windows.
  --stability         Also score the grid neighbours on seen data.
  --curve <file>      Write the equity curve as CSV.
  --trades <file>     Write the closed trades as CSV.
  --json              Print JSON.

Exit codes: 0 the report passed, 1 the report did not pass or an error, 2 usage error.`;

export type Io = { out: (s: string) => void; err: (s: string) => void };

const pct = (x: number) => `${(x * 100).toFixed(2)}%`;

/** A short text view of a report. */
export function show(s: Strategy, r: Report): string {
  const row = (name: string, a: string, b: string) => `${name.padEnd(14)}${a.padStart(12)}${b.padStart(12)}`;
  return [
    `${r.engine}  ${s.kind} ${s.market} ${s.hours}h  p=${s.p.join(",")}  side ${s.side}  size ${s.size}%  ${s.leverage}x`,
    `Data ${new Date(r.from * 1000).toISOString()} to ${new Date(r.to * 1000).toISOString()}, unseen from ${new Date(r.split * 1000).toISOString()}`,
    "",
    row("", "seen", "unseen"),
    row("Return", pct(r.seen.return), pct(r.unseen.return)),
    row("Max drawdown", pct(r.seen.maxDrawdown), pct(r.unseen.maxDrawdown)),
    row("Trades", String(r.seen.trades), String(r.unseen.trades)),
    row("Win rate", pct(r.seen.winRate), pct(r.unseen.winRate)),
    row("Score", r.seen.score.toFixed(2), r.unseen.score.toFixed(2)),
    row("Costs", pct(r.seen.costs), pct(r.unseen.costs)),
    row("Funding paid", pct(r.seen.funding), pct(r.unseen.funding)),
    row("Buy and hold", pct(r.seen.hold), pct(r.unseen.hold)),
    "",
    ...r.checks.map((c) => `${c.ok ? "ok  " : "FAIL"}  ${c.name}: ${c.text}`),
    "",
    `${r.passed ? "PASSED" : "NOT PASSED"}  attempts ${r.attempts}, luck bar ${r.luckBar.toFixed(2)}`,
    `Strategy hash ${r.strategyHash}`,
    `Data hash     ${r.dataHash}`,
    `Report hash   ${r.hash}`,
  ].join("\n");
}

/** Reads a data file and checks that its hash matches its bars. */
export async function readData(file: string): Promise<Data> {
  const d = JSON.parse(await readFile(file, "utf8")) as Data;
  if (!Array.isArray(d?.bars) || !d.market || typeof d.hash !== "string") throw new Error(`${file} is not a data file. Make one with: huntra-lighter candles BTC --json`);
  if (dataHash(d.bars) !== d.hash) throw new Error(`The data hash in ${file} does not match its bars.`);
  return d;
}

/** Runs the CLI. Returns the exit code. */
export async function main(argv: string[], io: Io): Promise<number> {
  let a;
  try {
    a = parseArgs({ args: argv, options: {
      data: { type: "string" }, starter: { type: "string" }, strategy: { type: "string" }, attempts: { type: "string" },
      search: { type: "boolean" }, walk: { type: "string" }, stability: { type: "boolean" }, curve: { type: "string" }, trades: { type: "string" },
      json: { type: "boolean" }, help: { type: "boolean", short: "h" },
    } });
  } catch (e) { io.err(`${(e as Error).message}\n\n${HELP}`); return 2; }
  const v = a.values;
  if (v.help) { io.out(HELP); return 0; }
  if (!v.data || !!v.starter === !!v.strategy) { io.err(`Give --data and one of --starter or --strategy.\n\n${HELP}`); return 2; }
  const given = v.attempts === undefined ? undefined : Number(v.attempts);
  if (given !== undefined && (!Number.isInteger(given) || given < 1)) { io.err("--attempts must be a whole number, 1 or more."); return 2; }
  const walk = v.walk === undefined ? undefined : Number(v.walk);
  try {
    const data = await readData(v.data);
    // A strategy file holds a strategy, or a proof file holds one in its `strategy` field.
    let s: Strategy;
    if (v.starter) s = { ...starter(v.starter), market: data.market.symbol };
    else { const x = JSON.parse(await readFile(v.strategy!, "utf8")); s = parse(x?.kind ? x : x?.strategy); }
    if (s.market.toUpperCase() !== data.market.symbol.toUpperCase()) throw new Error(`The strategy is for ${s.market}, but the data is for ${data.market.symbol}.`);
    let attempts = given ?? 1;
    if (v.search) { const f = search(data, s); s = f.best; attempts = (given ?? 0) + f.tried; }
    const run = backtest(data, s, attempts), out: Record<string, unknown> = { strategy: parse(s), report: run.report };
    if (walk !== undefined) out.walk = walkForward(data, s, walk);
    if (v.stability) out.stability = stability(data, s);
    if (v.curve) await writeFile(v.curve, curveCsv({ seen: run.seen.curve, unseen: run.unseen.curve }));
    if (v.trades) await writeFile(v.trades, tradesCsv(run.trades));
    io.out(v.json ? JSON.stringify(out, null, 2) : [show(s, run.report), ...extra(out)].join("\n"));
    return run.report.passed ? 0 : 1;
  } catch (e) { io.err((e as Error).message); return 1; }
}

function extra(out: Record<string, unknown>): string[] {
  const lines: string[] = [], w = out.walk as ReturnType<typeof walkForward> | undefined, st = out.stability as ReturnType<typeof stability> | undefined;
  if (w) {
    lines.push("", `Walk-forward: ${w.profitable} of ${w.folds.length} windows with profit`);
    for (const f of w.folds) lines.push(`  ${new Date(f.from * 1000).toISOString().slice(0, 10)} to ${new Date(f.to * 1000).toISOString().slice(0, 10)}  p=${f.p.join(",").padEnd(8)}${pct(f.result.return).padStart(10)}  score ${f.result.score.toFixed(2)}`);
  }
  if (st) {
    lines.push("", `Stability: ${st.positive} of ${st.points.length} neighbours with a score above 0, worst score ${st.worst.toFixed(2)}`);
    for (const x of st.points) lines.push(`  ${x.center ? "*" : " "} p=${x.p.join(",").padEnd(8)}${pct(x.return).padStart(10)}  score ${x.score.toFixed(2)}  trades ${x.trades}`);
  }
  return lines;
}
