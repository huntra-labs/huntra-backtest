import assert from "node:assert/strict";
import { test } from "node:test";
import { parse, RULES, strategyHash, type Strategy } from "../src/strategy.ts";

const s: Strategy = { kind: "trend", market: "BTC", hours: 1, p: [12, 60], side: "both", size: 50, leverage: 2, maxDrawdown: 20, slippageBps: 3 };

test("parse keeps known fields in a fixed order", () => {
  const x = parse({ slippageBps: 3, extra: 1, maxDrawdown: 20, leverage: 2, size: 50, side: "both", p: [12, 60], hours: 1, market: "BTC", kind: "trend" });
  assert.equal(JSON.stringify(x), JSON.stringify(s));
});

test("unknown fields do not change the strategy hash", () => {
  assert.equal(strategyHash(s), strategyHash({ ...s, note: "x" } as Strategy));
  assert.notEqual(strategyHash(s), strategyHash({ ...s, p: [13, 60] }));
});

test("the BTC trend starter has the hash that the studio gives", () => {
  assert.equal(strategyHash(s), "0x9ebf2336e101c0f2269fcccca8b16351110eb3dfa824033b2d7151e91c6d6277");
});

test("parse refuses bad input", () => {
  for (const bad of [null, 1, {}, { ...s, kind: "x" }, { ...s, p: [1] }, { ...s, p: [NaN, 10] }, { ...s, p: [1, 60] }, { ...s, leverage: 100 }, { ...s, hours: 2 }, { ...s, side: "up" }, { ...s, market: "../x" }, { ...s, size: 0 }])
    assert.throws(() => parse(bad));
});

test("each rule has a base pair in its limits and a 5 by 5 grid", () => {
  for (const r of Object.values(RULES)) {
    r.params.forEach((q, i) => assert.ok(r.base[i] >= q.min && r.base[i] <= q.max));
    assert.deepEqual(r.grid.map((g) => g.length), [5, 5]);
  }
});
