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

test("breakout goes long above the range and exits below the exit range", () => {
  const b = { ...s, kind: "breakout" as const, p: [10, 5] };
  const flat = Array.from({ length: 20 }, (_, i) => ({ t: i * 3600, o: 100, h: 101, l: 99, c: 100, f: 0 }));
  const hold = Array.from({ length: 4 }, (_, i) => ({ t: (21 + i) * 3600, o: 102, h: 103, l: 101, c: 102, f: 0 }));
  const bars = [...flat, { t: 20 * 3600, o: 100, h: 103, l: 100, c: 102, f: 0 }, ...hold, { t: 25 * 3600, o: 102, h: 102, l: 99.5, c: 99.8, f: 0 }];
  const x = signals(bars, b);
  assert.deepEqual(x.slice(19), [0, 1, 1, 1, 1, 1, 0]);
});

test("breakout does not look ahead", () => {
  const b = { ...s, kind: "breakout" as const, p: [50, 20] }, bars = walk(3000);
  assert.deepEqual(signals(bars, b).slice(0, 2000), signals(bars.map((x, i) => (i < 2000 ? x : { ...x, h: 1, l: 1, c: 1 })), b).slice(0, 2000));
  assert.ok(signals(bars, b).some((v) => v !== 0));
});

test("reversion buys after a fall, sells after a rise and exits at 50", () => {
  const r = { ...s, kind: "reversion" as const, p: [4, 20] };
  const prices = [...Array(12).fill(100), 99, 98, 97, 96, 97, 98, 99, 100, 101, 102, 103, 104, 103];
  const bars = prices.map((c, i) => ({ t: i * 3600, o: c, h: c, l: c, c, f: 0 }));
  const x = signals(bars, r);
  assert.equal(x[15], 1);
  assert.ok(x.slice(17).includes(0));
  assert.equal(x[23], -1);
});

test("reversion does not look ahead", () => {
  const r = { ...s, kind: "reversion" as const, p: [14, 22] }, bars = walk(3000);
  assert.deepEqual(signals(bars, r).slice(0, 2000), signals(bars.map((x, i) => (i < 2000 ? x : { ...x, c: 1 })), r).slice(0, 2000));
  assert.ok(signals(bars, r).some((v) => v !== 0));
});

test("funding fade goes short when longs pay a high rate and long when shorts pay", () => {
  const f = { ...s, kind: "funding" as const, p: [4, 10] }, high = 0.2 / 8760;
  const bars = [...Array(8).fill(high), ...Array(8).fill(-high), ...Array(8).fill(0)].map((x, i) => ({ t: i * 3600, o: 1, h: 1, l: 1, c: 1, f: x }));
  const x = signals(bars, f);
  assert.deepEqual(x.slice(0, 4), [0, 0, 0, 0]);
  assert.equal(x[7], -1);
  assert.equal(x[15], 1);
  assert.equal(x[23], 0);
});

test("funding fade does not look ahead", () => {
  const f = { ...s, kind: "funding" as const, p: [24, 5] }, bars = walk(3000);
  assert.deepEqual(signals(bars, f).slice(0, 2000), signals(bars.map((x, i) => (i < 2000 ? x : { ...x, f: 1 })), f).slice(0, 2000));
  assert.ok(signals(bars, f).some((v) => v !== 0));
});
