import { sha256 } from "./hash.ts";

export type Kind = "trend" | "breakout" | "reversion" | "funding";
export type Side = "both" | "long" | "short";
/** `p` holds the two parameters of the rule. `size` is the % of the account for each trade. `maxDrawdown` is in %. */
export type Strategy = { kind: Kind; market: string; hours: 1 | 4; p: number[]; side: Side; size: number; leverage: number; maxDrawdown: number; slippageBps: number };
export type Param = { name: string; min: number; max: number; step: number };

/** The four rules. `base` is the default parameter pair. `grid` holds the values that `search` tries. */
export const RULES: Record<Kind, { label: string; text: string; params: Param[]; base: number[]; grid: number[][] }> = {
  trend: {
    label: "Trend", text: "Go long when the fast average is above the slow average. Go short when it is below.",
    params: [{ name: "Fast average", min: 2, max: 60, step: 1 }, { name: "Slow average", min: 10, max: 240, step: 5 }], base: [12, 60],
    grid: [[6, 10, 16, 24, 36], [40, 60, 90, 130, 200]],
  },
  breakout: {
    label: "Breakout", text: "Enter when the price closes outside its recent range. Exit at the opposite side of a shorter range.",
    params: [{ name: "Entry range", min: 10, max: 240, step: 5 }, { name: "Exit range", min: 5, max: 120, step: 5 }], base: [50, 20],
    grid: [[20, 35, 50, 80, 120], [5, 10, 20, 30, 45]],
  },
  reversion: {
    label: "Mean reversion", text: "Buy when the RSI is low. Sell when the RSI is high. Exit when it returns to 50.",
    params: [{ name: "RSI period", min: 4, max: 60, step: 1 }, { name: "Distance from 50", min: 5, max: 40, step: 1 }], base: [14, 22],
    grid: [[6, 10, 14, 20, 30], [12, 16, 20, 25, 30]],
  },
  funding: {
    label: "Funding fade", text: "Go short when longs pay high funding. Go long when shorts pay high funding.",
    params: [{ name: "Average, in bars", min: 4, max: 168, step: 4 }, { name: "Level, % for each year", min: 2, max: 100, step: 1 }], base: [24, 15],
    grid: [[8, 24, 48, 96, 168], [5, 10, 15, 25, 40]],
  },
};

const number = (v: unknown, min: number, max: number, name: string) => { if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw new Error(`${name} must be a number from ${min} to ${max}.`); return v; };
const one = <T,>(v: unknown, of: readonly T[], name: string) => { if (!of.includes(v as T)) throw new Error(`${name} must be one of: ${of.join(", ")}.`); return v as T; };

/** Reads a strategy from outside (API, link, file). Unknown fields are dropped, so the hash covers known fields only. The key order is fixed. */
export function parse(x: unknown): Strategy {
  if (!x || typeof x !== "object") throw new Error("Send a strategy object.");
  const s = x as Record<string, unknown>;
  const kind = one(s.kind, Object.keys(RULES) as Kind[], "kind"), p = s.p;
  if (typeof s.market !== "string" || !/^[A-Z0-9]{1,16}$/i.test(s.market)) throw new Error("market must be a Lighter symbol, for example BTC.");
  if (!Array.isArray(p) || p.length !== RULES[kind].params.length) throw new Error(`p must hold ${RULES[kind].params.length} numbers.`);
  return {
    kind, market: s.market, hours: one(s.hours, [1, 4] as const, "hours"), p: RULES[kind].params.map((q, i) => number(p[i], q.min, q.max, q.name)), side: one(s.side, ["both", "long", "short"] as const, "side"),
    size: number(s.size, 1, 100, "size"), leverage: number(s.leverage, 1, 20, "leverage"), maxDrawdown: number(s.maxDrawdown, 1, 90, "maxDrawdown"), slippageBps: number(s.slippageBps, 0, 100, "slippageBps"),
  };
}

/** SHA-256 of the JSON of the parsed strategy. */
export const strategyHash = (s: Strategy) => sha256(JSON.stringify(parse(s)));
