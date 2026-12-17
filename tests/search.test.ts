import assert from "node:assert/strict";
import { test } from "node:test";
import { search } from "../src/search.ts";
import { RULES, type Kind, type Strategy } from "../src/strategy.ts";
import { walkData } from "./bars.ts";

const data = walkData();
const s = (kind: Kind, hours: 1 | 4 = 1): Strategy => ({ kind, market: "BTC", hours, p: RULES[kind].base, side: "both", size: 50, leverage: 2, maxDrawdown: 20, slippageBps: 3 });

// The best pairs that the studio engine gives on the same bars.
const STUDIO: Record<string, number[]> = {
  "trend-1h": [12, 60], "trend-4h": [12, 60], "breakout-1h": [120, 10], "breakout-4h": [50, 20],
  "reversion-1h": [10, 25], "reversion-4h": [6, 25], "funding-1h": [24, 10], "funding-4h": [8, 5],
};

test("search finds the same best pair as the studio and tries 25 pairs", () => {
  for (const [key, p] of Object.entries(STUDIO)) {
    const [kind, h] = key.split("-"), r = search(data, s(kind as Kind, h === "4h" ? 4 : 1));
    assert.deepEqual(r.best.p, p, key);
    assert.equal(r.tried, 25);
  }
});

test("search does not read unseen data", () => {
  const changed = { ...data, bars: data.bars.map((b, i) => (i < 2100 ? b : { ...b, o: 5, h: 5, l: 5, c: 5 })) };
  for (const kind of ["trend", "breakout", "reversion", "funding"] as const) assert.deepEqual(search(data, s(kind)), search(changed, s(kind)));
});
