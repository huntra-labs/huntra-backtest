import assert from "node:assert/strict";
import { test } from "node:test";
import { starter, starters } from "../src/starters.ts";
import { parse } from "../src/strategy.ts";

test("every starter parses and has a unique id", () => {
  for (const s of starters) assert.deepEqual(parse(s.strategy), s.strategy);
  assert.equal(new Set(starters.map((s) => s.id)).size, starters.length);
});

test("starter gives a copy and refuses an unknown id", () => {
  const a = starter("btc-trend");
  a.p[0] = 99;
  assert.deepEqual(starter("btc-trend").p, [12, 60]);
  assert.throws(() => starter("x"), /Unknown starter/);
});
