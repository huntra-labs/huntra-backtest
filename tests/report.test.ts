import assert from "node:assert/strict";
import { test } from "node:test";
import { backtest, ENGINE, luckBar, reportHash } from "../src/report.ts";
import { RULES, type Kind, type Strategy } from "../src/strategy.ts";
import { walkData } from "./bars.ts";

const data = walkData(), bars = data.bars;
const s = (kind: Kind, hours: 1 | 4 = 1): Strategy => ({ kind, market: "BTC", hours, p: RULES[kind].base, side: "both", size: 50, leverage: 2, maxDrawdown: 20, slippageBps: 3 });

// Report hashes from the engine of dapp.huntra.app (src/shared/engine.ts) on the same bars, with 3 attempts.
const STUDIO: Record<string, string> = {
  "trend-1h": "0x43fac61de2b41f14fc455315b5950f3111fb1e5e475b46e05d2c9a9a5a5d94b5",
  "trend-4h": "0x5ed8c04b1605afc153d6242b304a96b2114efc281b49759d4db5afd8341c5a83",
  "breakout-1h": "0xba3fbfd5c69d4934cdef17e6d4adf462956c627eef8ab68354dad90f58282f5a",
  "breakout-4h": "0x6514afce813739c0ffd4565697a5f20259f67e605990183c1896f1a38a8619de",
  "reversion-1h": "0x026826f7ed39739801047ca4b1b24cfc2bf367964da1974f531c38f0d0c0bc9a",
  "reversion-4h": "0xcad7e5d0813da44e507a3173aa263b84dd79d407bf55e34b90dcc241d92cb675",
  "funding-1h": "0xc6cc395c9c9c161e3b5934c583c05dbbca61f501bc68acd048be511091372099",
  "funding-4h": "0xacee4a5be2cd2709f76f62ac011844b80545a3a3a9dbb750e5bd4fb01019f955",
};

test("the data hash is the same as in the studio", () => {
  assert.equal(data.hash, "0x0634a1669cadd56ed2b5704e885810e560e9612b531e66c7ace65d399582414c");
});

test("each rule at 1h and 4h gives the report hash of the studio", () => {
  for (const [key, hash] of Object.entries(STUDIO)) {
    const [kind, h] = key.split("-");
    assert.equal(backtest(data, s(kind as Kind, h === "4h" ? 4 : 1), 3).report.hash, hash, key);
  }
});

test("the report hash covers the body and the engine version", () => {
  const { report } = backtest(data, s("trend"), 1), { hash, ...body } = report;
  assert.equal(report.engine, ENGINE);
  assert.equal(reportHash(body), hash);
  assert.notEqual(backtest(data, s("trend"), 2).report.hash, hash);
});

test("the split is at 70% of the bars", () => {
  assert.equal(backtest(data, s("trend"), 1).report.split, bars[2100].t);
  assert.equal(backtest(data, s("trend", 4), 1).report.split, 525 * 4 * 3600);
});

test("the luck bar grows with attempts and is 1 or more", () => {
  assert.equal(luckBar(1), 1);
  assert.equal(luckBar(2), 1.1774);
  assert.ok(luckBar(50) > luckBar(10));
});

test("a report has five checks and passes only when all pass", () => {
  const { report } = backtest(data, s("breakout"), 1);
  assert.deepEqual(report.checks.map((c) => c.name), ["Enough trades", "Profit on seen data", "Profit on unseen data", "Drawdown in the limit", "Better than luck"]);
  assert.equal(report.passed, report.checks.every((c) => c.ok));
});

test("leverage above the market limit is refused", () => {
  assert.throws(() => backtest({ ...data, market: { ...data.market, maxLeverage: 1 } }, s("trend"), 1), /1x leverage or less/);
});
