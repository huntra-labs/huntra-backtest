import assert from "node:assert/strict";
import { test } from "node:test";
import { curveCsv, tradesCsv } from "../src/export.ts";
import { backtest } from "../src/report.ts";
import { starter } from "../src/starters.ts";
import { walkData } from "./bars.ts";

const run = backtest(walkData(), starter("btc-trend"), 1);

test("curveCsv has one row for each bar of seen and unseen data", () => {
  const lines = curveCsv({ seen: run.seen.curve, unseen: run.unseen.curve }).trimEnd().split("\n");
  assert.equal(lines[0], "time,t,equity,part");
  assert.equal(lines.length, 1 + 3000);
  assert.equal(lines[1], "1970-01-01T00:00:00.000Z,0,1,seen");
  assert.match(lines.at(-1)!, /,unseen$/);
});

test("tradesCsv has one row for each trade in the report", () => {
  const lines = tradesCsv(run.trades).trimEnd().split("\n");
  assert.equal(lines.length - 1, run.report.seen.trades + run.report.unseen.trades);
  assert.match(lines[1], /^seen,(long|short),/);
});
