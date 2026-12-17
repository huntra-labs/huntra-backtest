import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { main } from "../src/run.ts";
import { starter } from "../src/starters.ts";
import { walkData } from "./bars.ts";

let dir = "", data = "";
before(async () => { dir = await mkdtemp(join(import.meta.dirname, ".cli-")); data = join(dir, "btc.json"); await writeFile(data, JSON.stringify(walkData())); });
after(() => rm(dir, { recursive: true }));

const run = async (...args: string[]) => {
  const out: string[] = [], err: string[] = [];
  const code = await main(args, { out: (s) => out.push(s), err: (s) => err.push(s) });
  return { code, out: out.join("\n"), err: err.join("\n") };
};

test("a starter prints the report with the studio hash", async () => {
  const r = await run("--data", data, "--starter", "btc-trend", "--attempts", "3");
  assert.match(r.out, /Report hash {3}0x43fac61de2b41f14fc455315b5950f3111fb1e5e475b46e05d2c9a9a5a5d94b5/);
  assert.match(r.out, /Enough trades/);
  assert.ok(r.code === 0 || r.code === 1);
});

test("--json gives the same report as the library", async () => {
  const { backtest } = await import("../src/report.ts");
  const r = JSON.parse((await run("--data", data, "--starter", "btc-trend", "--json")).out);
  assert.equal(r.report.hash, backtest(walkData(), starter("btc-trend"), 1).report.hash);
});

test("a strategy file or a proof file works", async () => {
  const s = join(dir, "s.json"), p = join(dir, "p.json");
  await writeFile(s, JSON.stringify(starter("btc-trend")));
  await writeFile(p, JSON.stringify({ strategy: starter("btc-trend"), report: {} }));
  const a = JSON.parse((await run("--data", data, "--strategy", s, "--json")).out), b = JSON.parse((await run("--data", data, "--strategy", p, "--json")).out);
  assert.equal(a.report.hash, b.report.hash);
});

test("--search counts 25 attempts and --walk, --stability, --curve, --trades add their output", async () => {
  const curve = join(dir, "c.csv"), trades = join(dir, "t.csv");
  const r = JSON.parse((await run("--data", data, "--starter", "eth-breakout", "--search", "--walk", "3", "--stability", "--curve", curve, "--trades", trades, "--json")).out);
  assert.equal(r.report.attempts, 25);
  assert.deepEqual(r.strategy.p, [120, 10]);
  assert.equal(r.walk.folds.length, 3);
  assert.equal(r.stability.points.length, 6);
  assert.equal((await readFile(curve, "utf8")).trimEnd().split("\n").length, 3001);
  assert.match(await readFile(trades, "utf8"), /^part,side,open/);
  const text = await run("--data", data, "--starter", "eth-breakout", "--walk", "2", "--stability");
  assert.match(text.out, /Walk-forward: \d of 2 windows/);
  assert.match(text.out, /Stability: \d of \d neighbours/);
});

test("bad input exits with 1 or 2", async () => {
  assert.equal((await run()).code, 2);
  assert.equal((await run("--data", data)).code, 2);
  assert.equal((await run("--data", data, "--starter", "btc-trend", "--attempts", "0")).code, 2);
  assert.equal((await run("--data", data, "--starter", "nope")).code, 1);
  const bad = join(dir, "bad.json");
  await writeFile(bad, JSON.stringify({ ...walkData(), hash: "0x00" }));
  assert.match((await run("--data", bad, "--starter", "btc-trend")).err, /does not match/);
  const eth = join(dir, "eth.json");
  await writeFile(eth, JSON.stringify({ strategy: { ...starter("eth-breakout") } }));
  assert.match((await run("--data", data, "--strategy", eth)).err, /for ETH, but the data is for BTC/);
});
