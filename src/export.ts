import type { Trade } from "./simulate.ts";

const iso = (t: number) => new Date(t * 1000).toISOString();

/** An equity curve as CSV: time (ISO), t (unix seconds), equity, part (seen or unseen). */
export function curveCsv(parts: { seen: [number, number][]; unseen: [number, number][] }): string {
  const rows = (["seen", "unseen"] as const).flatMap((k) => parts[k].map(([t, eq]) => [iso(t), t, eq, k].join(",")));
  return ["time,t,equity,part", ...rows].join("\n") + "\n";
}

/** Closed trades as CSV, with the part (seen or unseen) of each trade. */
export function tradesCsv(parts: { seen: Trade[]; unseen: Trade[] }): string {
  const rows = (["seen", "unseen"] as const).flatMap((k) => parts[k].map((x) => [k, x.side > 0 ? "long" : "short", iso(x.openT), x.openPrice, iso(x.closeT), x.closePrice, x.pnl, x.reason].join(",")));
  return ["part,side,open,openPrice,close,closePrice,pnl,reason", ...rows].join("\n") + "\n";
}
