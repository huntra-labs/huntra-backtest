import { RULES, type Kind, type Strategy } from "./strategy.ts";

const base = (kind: Kind, market: string): Strategy => ({ kind, market, hours: 1, p: RULES[kind].base, side: "both", size: 50, leverage: 2, maxDrawdown: 20, slippageBps: 3 });

/** The starter strategies of the Huntra studio, with the default settings. The results were not used to choose them. */
export const starters: { id: string; name: string; strategy: Strategy }[] = [
  { id: "btc-trend", name: "BTC trend", strategy: base("trend", "BTC") },
  { id: "eth-breakout", name: "ETH breakout", strategy: base("breakout", "ETH") },
  { id: "spy-reversion", name: "SPY mean reversion", strategy: base("reversion", "SPY") },
  { id: "xau-trend", name: "Gold trend", strategy: base("trend", "XAU") },
  { id: "nvda-breakout", name: "NVDA breakout", strategy: base("breakout", "NVDA") },
  { id: "hype-funding", name: "HYPE funding fade", strategy: base("funding", "HYPE") },
];

/** Finds a starter by its id, for example btc-trend. */
export function starter(id: string): Strategy {
  const x = starters.find((s) => s.id === id);
  if (!x) throw new Error(`Unknown starter ${id}. Use one of: ${starters.map((s) => s.id).join(", ")}.`);
  return { ...x.strategy, p: [...x.strategy.p] };
}
