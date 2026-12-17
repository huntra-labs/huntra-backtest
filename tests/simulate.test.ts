import assert from "node:assert/strict";
import { test } from "node:test";
import { simulate, type Trade } from "../src/simulate.ts";
import type { Strategy } from "../src/strategy.ts";
import type { Bar } from "../src/types.ts";

const bar = (i: number, o: number, c: number, f = 0): Bar => ({ t: i * 3600, o, h: Math.max(o, c), l: Math.min(o, c), c, f });
const s: Strategy = { kind: "trend", market: "BTC", hours: 1, p: [2, 10], side: "both", size: 100, leverage: 1, maxDrawdown: 50, slippageBps: 0 };
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test("a signal from bar 0 trades at the open of bar 1", () => {
  near(simulate([bar(0, 50, 100), bar(1, 100, 110)], [1, 1], 0, 2, s, 0, 0.03).result.return, 0.1);
  near(simulate([bar(0, 50, 100), bar(1, 100, 110)], [-1, -1], 0, 2, s, 0, 0.03).result.return, -0.1);
});

test("fees and slippage cost both sides of a trade", () => {
  near(simulate([bar(0, 100, 100), bar(1, 100, 100)], [1, 1], 0, 2, { ...s, slippageBps: 10 }, 0, 0.03).result.return, -0.002);
  near(simulate([bar(0, 100, 100), bar(1, 100, 100)], [1, 1], 0, 2, s, 5, 0.03).result.costs, 0.001);
});

test("longs pay funding and shorts get it", () => {
  near(simulate([bar(0, 100, 100), bar(1, 100, 100, 0.01)], [1, 1], 0, 2, s, 0, 0.03).result.return, -0.01);
  near(simulate([bar(0, 100, 100), bar(1, 100, 100, 0.01)], [-1, -1], 0, 2, s, 0, 0.03).result.return, 0.01);
});

test("10x long and a 12% fall: liquidation, and no account below zero", () => {
  const liq = simulate([bar(0, 100, 100), bar(1, 100, 88), bar(2, 88, 120)], [1, 1, 1], 0, 3, { ...s, leverage: 10 }, 0, 0.03).result;
  near(liq.return, -1);
  assert.ok(liq.stopped);
});

test("the drawdown limit closes at the next open and stops new trades", () => {
  const dd = simulate([bar(0, 100, 100), bar(1, 100, 80), bar(2, 80, 80), bar(3, 80, 200)], [1, 1, 1, 1], 0, 4, { ...s, maxDrawdown: 15 }, 0, 0.03).result;
  near(dd.return, -0.2);
  assert.equal(dd.trades, 1);
  assert.ok(dd.stopped);
});

test("the curve has one point for each bar and the hold return is buy and hold", () => {
  const r = simulate([bar(0, 100, 100), bar(1, 100, 120), bar(2, 120, 90)], [0, 0, 0], 0, 3, s, 0, 0.03);
  assert.equal(r.curve.length, 3);
  near(r.result.hold, -0.1);
  assert.equal(r.result.trades, 0);
});

test("the trade list has each closed trade with its reason", () => {
  const list: Trade[] = [];
  const bars = [bar(0, 100, 100), bar(1, 100, 110), bar(2, 110, 100), bar(3, 100, 90), bar(4, 90, 95)];
  const r = simulate(bars, [1, -1, -1, 1, 1], 0, 5, s, 0, 0.03, list).result;
  assert.equal(list.length, r.trades);
  assert.deepEqual(list.map((x) => [x.side, x.openT / 3600, x.closeT / 3600, x.reason]), [[1, 1, 2, "signal"], [-1, 2, 4, "signal"], [1, 4, 4, "end"]]);
  near(list[0].pnl, 0.1);
  assert.deepEqual(simulate(bars, [1, -1, -1, 1, 1], 0, 5, s, 0, 0.03), { ...simulate(bars, [1, -1, -1, 1, 1], 0, 5, s, 0, 0.03, []) });
});

test("the trade list shows a liquidation and a drawdown stop", () => {
  const a: Trade[] = [], b: Trade[] = [];
  simulate([bar(0, 100, 100), bar(1, 100, 88), bar(2, 88, 120)], [1, 1, 1], 0, 3, { ...s, leverage: 10 }, 0, 0.03, a);
  simulate([bar(0, 100, 100), bar(1, 100, 80), bar(2, 80, 80), bar(3, 80, 200)], [1, 1, 1, 1], 0, 4, { ...s, maxDrawdown: 15 }, 0, 0.03, b);
  assert.equal(a[0].reason, "liquidation");
  assert.equal(b[0].reason, "drawdown");
});
