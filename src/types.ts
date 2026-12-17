/** One bar. `t` is the start in unix seconds. `f` is the funding that longs paid in this bar, as a fraction. */
export type Bar = { t: number; o: number; h: number; l: number; c: number; f: number };

/** The market fields that the engine reads. A `Market` from huntra-lighter fits. */
export type Market = { symbol: string; feeBps: number; maintenance: number; maxLeverage: number };

/** Hourly data of one market. The output of `load` in huntra-lighter, or of `huntra-lighter candles --json`, fits. */
export type Data = { market: Market; from: number; to: number; bars: Bar[]; hash: `0x${string}` };

export type Hex = `0x${string}`;
