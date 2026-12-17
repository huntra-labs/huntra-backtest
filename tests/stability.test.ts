import assert from "node:assert/strict";
import { test } from "node:test";
import { stability } from "../src/stability.ts";
import { starter } from "../src/starters.ts";
import { walkData } from "./bars.ts";

const data = walkData();

test("a point inside the grid has 9 neighbours with the nearest point in the center", () => {
  const r = stability(data, starter("btc-trend"));
  assert.equal(r.points.length, 9);
  assert.deepEqual(r.points.find((x) => x.center)!.p, [10, 60]);
  assert.deepEqual([...new Set(r.points.map((x) => x.p[0]))], [6, 10, 16]);
  assert.equal(r.worst, Math.min(...r.points.map((x) => x.score)));
});

test("a point at the edge of the grid has fewer neighbours", () => {
  const r = stability(data, { ...starter("btc-trend"), p: [2, 240] });
  assert.equal(r.points.length, 4);
  assert.deepEqual(r.points.find((x) => x.center)!.p, [6, 200]);
});

test("stability does not read unseen data", () => {
  const changed = { ...data, bars: data.bars.map((b, i) => (i < 2100 ? b : { ...b, o: 5, h: 5, l: 5, c: 5 })) };
  assert.deepEqual(stability(changed, starter("spy-reversion")), stability(data, starter("spy-reversion")));
});
