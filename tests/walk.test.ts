import assert from "node:assert/strict";
import { test } from "node:test";
import { search } from "../src/search.ts";
import { starter } from "../src/starters.ts";
import { walkForward } from "../src/walk.ts";
import { walkData } from "./bars.ts";

const data = walkData();

test("walkForward makes windows of the same length after the start", () => {
  const w = walkForward(data, starter("btc-trend"), 4);
  assert.equal(w.folds.length, 4);
  assert.equal(w.folds[0].from, 1500 * 3600);
  assert.equal(w.folds[1].from, 1875 * 3600);
  assert.equal(w.folds[3].to, 2999 * 3600);
  assert.equal(w.profitable, w.folds.filter((f) => f.result.return > 0).length);
});

test("each window reads only earlier bars to choose its pair", () => {
  const w = walkForward(data, starter("eth-breakout"), 2, 0.6);
  const changed = { ...data, bars: data.bars.map((b, i) => (i < 2400 ? b : { ...b, o: 5, h: 5, l: 5, c: 5 })) };
  assert.deepEqual(walkForward(changed, starter("eth-breakout"), 2, 0.6).folds[0].p, w.folds[0].p);
  // With one window at 70%, the pair is the pair of the studio search.
  assert.deepEqual(walkForward(data, starter("eth-breakout"), 1, 0.7).folds[0].p, search(data, starter("eth-breakout")).best.p);
});

test("walkForward refuses bad settings", () => {
  assert.throws(() => walkForward(data, starter("btc-trend"), 0));
  assert.throws(() => walkForward(data, starter("btc-trend"), 4, 0.95));
  assert.throws(() => walkForward(data, starter("btc-trend"), 20, 0.9), /24 bars/);
});
