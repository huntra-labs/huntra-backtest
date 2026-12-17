import type { Strategy } from "./strategy.ts";
import type { Bar } from "./types.ts";

/** `return`, `maxDrawdown`, `costs` and `funding` are fractions of the starting account. `score` is the t-value of daily returns. */
export type Result = { return: number; maxDrawdown: number; trades: number; winRate: number; score: number; costs: number; funding: number; hold: number; stopped: boolean };
/** `curve` holds [bar start, equity] pairs. */
export type Run = { result: Result; curve: [number, number][] };

/** One closed trade. `pnl` is the change of the account in this trade, after costs and funding, as a fraction of the starting account. */
export type Trade = { side: 1 | -1; openT: number; openPrice: number; closeT: number; closePrice: number; pnl: number; reason: "signal" | "drawdown" | "liquidation" | "end" };

export const round = (x: number, d = 6) => Number((Object.is(x, -0) ? 0 : x).toFixed(d)) || 0;

/**
 * One account that starts with 1.0. A signal from the close of a bar trades at the open of the next bar.
 * Costs: taker fee plus slippage on each change of position. Funding: hourly, from the bars.
 * The position is liquidated at the worst price of a bar when equity falls to the maintenance margin.
 * When the drawdown reaches `maxDrawdown`, the position closes at the next open and no new trade starts.
 * Give `trades` to get a list of the closed trades. The list does not change the result.
 */
export function simulate(bars: Bar[], sig: number[], from: number, to: number, s: Strategy, feeBps: number, maintenance: number, trades?: Trade[]): Run {
  const cost = (s.slippageBps + feeBps) / 1e4, curve: [number, number][] = [];
  let cash = 1, units = 0, entry = 0, peak = 1, dd = 0, count = 0, wins = 0, costs = 0, paid = 0, stopped = false, gone = false, open = { t: 0, price: 0 };
  const trade = (target: number, price: number) => { const c = Math.abs(target - units) * price * cost; cash -= (target - units) * price + c; costs += c; units = target; };
  const close = (price: number, t: number, reason: Trade["reason"]) => {
    if (!units) return;
    const side = units > 0 ? 1 : -1;
    trade(0, price); count++; if (cash > entry) wins++;
    trades?.push({ side, openT: open.t, openPrice: open.price, closeT: t, closePrice: price, pnl: round(cash - entry), reason });
  };
  for (let i = from; i < to; i++) {
    const b = bars[i], want = i === from || stopped || gone ? 0 : sig[i - 1];
    if (Math.sign(units) !== want) {
      close(b.o, b.t, stopped ? "drawdown" : "signal");
      if (want && cash > 0) { entry = cash; open = { t: b.t, price: b.o }; trade((want * cash * (s.size / 100) * s.leverage) / b.o, b.o); }
    }
    const worst = units > 0 ? b.l : b.h;
    if (units && cash + units * worst <= Math.abs(units) * worst * maintenance) { close(worst, b.t, "liquidation"); cash = Math.max(0, cash); gone = true; } // liquidation at the worst price of the bar
    const f = units * b.c * b.f; cash -= f; paid += f;
    if (i === to - 1) close(b.c, b.t, "end");
    const eq = Math.max(0, cash + units * b.c);
    peak = Math.max(peak, eq); dd = Math.max(dd, 1 - eq / peak);
    if (dd * 100 >= s.maxDrawdown) stopped = true;
    curve.push([b.t, eq]);
  }
  // Score = the t-value of the daily returns. Zero means no edge.
  const day = Math.round(24 / s.hours), r: number[] = [];
  for (let i = day; i < curve.length; i += day) r.push(curve[i - day][1] > 0 ? curve[i][1] / curve[i - day][1] - 1 : 0);
  const mean = r.reduce((x, y) => x + y, 0) / (r.length || 1), sd = Math.sqrt(r.reduce((x, y) => x + (y - mean) ** 2, 0) / Math.max(1, r.length - 1));
  const end = curve[curve.length - 1]?.[1] ?? 1;
  return { curve, result: { return: round(end - 1), maxDrawdown: round(dd), trades: count, winRate: round(count ? wins / count : 0), score: round(sd > 0 ? (mean / sd) * Math.sqrt(r.length) : 0, 4), costs: round(costs), funding: round(paid), hold: round(bars[to - 1].c / bars[from].o - 1), stopped: stopped || gone } };
}
