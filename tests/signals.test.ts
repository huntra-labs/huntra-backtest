import assert from "node:assert/strict";
import { test } from "node:test";
import { signals } from "../src/signals.ts";
import type { Strategy } from "../src/strategy.ts";
import { walk } from "./bars.ts";

const s: Strategy = { kind: "trend", market: "BTC", hours: 1, p: [12, 60], side: "both", size: 50, leverage: 2, maxDrawdown: 20, slippageBps: 3 };
const up = Array.from({ length: 200 }, (_, i) => ({ t: i * 3600, o: 100 + i, h: 101 + i, l: 99 + i, c: 100 + i, f: 0 }));

test("trend is flat until the slow average is ready, then long in a rising market", () => {
  const x = signals(up, s);
  assert.ok(x.slice(0, 60).every((v) => v === 0));
  assert.ok(x.slice(60).every((v) => v === 1));
});

test("side long removes short signals and side short removes long signals", () => {
  const down = up.map((b) => ({ ...b, c: 1000 - b.c }));
  assert.ok(signals(down, { ...s, side: "long" }).every((v) => v === 0));
  assert.ok(signals(up, { ...s, side: "short" }).every((v) => v === 0));
});

test("trend does not look ahead", () => {
  const bars = walk(3000), a = signals(bars, s), b = signals(bars.map((x, i) => (i < 2000 ? x : { ...x, c: 1 })), s);
  assert.deepEqual(a.slice(0, 2000), b.slice(0, 2000));
});
