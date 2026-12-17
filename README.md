# huntra-backtest

The backtest engine of [Huntra](https://dapp.huntra.app) for perps strategies on Lighter data.
It is the same engine as the backtest studio (`huntra-engine/0.1`). The same data and the same strategy give the same report hash.

- Four rules: trend, breakout, mean reversion, funding fade.
- Fees, slippage, hourly funding, liquidation at the maintenance margin, and a drawdown stop.
- A 70/30 split. The last 30% of the bars is unseen data.
- A luck bar: the best of N attempts with no edge has a score near sqrt(2 ln N). The unseen score must beat it.
- Five checks and a SHA-256 report hash.

No dependencies.

## Install

```sh
npm install github:huntra-labs/huntra-backtest#v0.1.0
```

Node.js 22 or later.

## Quickstart

Get the data with [huntra-lighter](https://github.com/huntra-labs/huntra-lighter), then run the BTC trend starter:

```sh
npx huntra-lighter candles BTC --to 1797465600 --json > btc.json
npx huntra-backtest --data btc.json --starter btc-trend
```

Output of a real run:

```
huntra-engine/0.1  trend BTC 1h  p=12,60  side both  size 50%  2x
Data 2026-06-26T20:00:00.000Z to 2026-12-17T00:00:00.000Z, unseen from 2026-10-26T01:00:00.000Z

                      seen      unseen
Return             -18.61%      15.14%
Max drawdown        20.30%      14.71%
Trades                  25          25
Win rate            24.00%      28.00%
Score                -2.04        0.66
Costs                1.37%       1.48%
Funding paid         0.16%      -0.52%
Buy and hold        34.21%     -45.05%

ok    Enough trades: 50 trades, 25 on unseen data. Minimum: 30 and 8.
FAIL  Profit on seen data: -18.6% after fees, slippage and funding.
ok    Profit on unseen data: 15.1% after fees, slippage and funding.
FAIL  Drawdown in the limit: 20.3% at worst. Your limit is 20%.
FAIL  Better than luck: Score 0.66. The bar for 1 attempt is 1.00.

NOT PASSED  attempts 1, luck bar 1.00
Strategy hash 0x9ebf2336e101c0f2269fcccca8b16351110eb3dfa824033b2d7151e91c6d6277
Data hash     0x508b8badfbaae756fa0859a80908efc3e72149869c90bf63aace765b9984a378
Report hash   0xbfd246bc9303dc82fb489306117779da923e063bce073f1d2f474311e8e0fd21
```

`POST https://dapp.huntra.app/api/proof` with the same strategy and `"to": 1797465600` gives the same report hash.

From code:

```js
import { readFile } from "node:fs/promises";
import { backtest, starter } from "huntra-backtest";

const data = JSON.parse(await readFile("btc.json", "utf8"));
const { report } = backtest(data, starter("btc-trend"), 1);
console.log(report.passed, report.hash);
```

## CLI

```
huntra-backtest --data <file> (--starter <id> | --strategy <file>) [options]
```

| Option | Use |
|---|---|
| `--data <file>` | Hourly data from `huntra-lighter candles <SYMBOL> --json`. The CLI checks the data hash. |
| `--starter <id>` | `btc-trend`, `eth-breakout`, `spy-reversion`, `xau-trend`, `nvda-breakout`, `hype-funding`. The market comes from the data. |
| `--strategy <file>` | A strategy JSON file, or a proof file with a `strategy` field. |
| `--attempts <n>` | Versions that you tried, the failed ones too. Default 1. More attempts make the luck bar higher. |
| `--search` | Try the 25 grid pairs on seen data first. They count as 25 attempts, as in the studio. |
| `--walk <n>` | Also run a walk-forward test with n windows. |
| `--stability` | Also score the grid neighbours of the strategy on seen data. |
| `--curve <file>` | Write the equity curve as CSV. |
| `--trades <file>` | Write the closed trades as CSV. |
| `--json` | Print the strategy, the report and the extra results as JSON. |

Exit codes: 0 the report passed, 1 the report did not pass or an error, 2 usage error.

A strategy file:

```json
{ "kind": "trend", "market": "BTC", "hours": 1, "p": [12, 60], "side": "both", "size": 50, "leverage": 2, "maxDrawdown": 20, "slippageBps": 3 }
```

| Field | Values |
|---|---|
| `kind` | `trend`, `breakout`, `reversion`, `funding` |
| `hours` | 1 or 4 |
| `p` | Two numbers. See `RULES[kind].params` for the names and limits. |
| `side` | `both`, `long`, `short` |
| `size` | % of the account for each trade, 1 to 100 |
| `leverage` | 1 to 20, and not more than the market permits |
| `maxDrawdown` | % from 1 to 90. At this drawdown the position closes and no new trade starts. |
| `slippageBps` | 0 to 100 |

## Library features that the studio does not show

These are library and CLI features. They are not part of the report and they do not change the report hash.

- `walkForward(data, strategy, folds, start)`: the test part starts at `start` (default 50%) of the bars. For each window, the grid search reads only the earlier bars, and the best pair trades the window.
- `stability(data, strategy)`: scores the grid point nearest to the strategy and its neighbours (up to 3 by 3) on seen data. A good result with weak neighbours is often the luck of one pair.
- `backtest(...).trades`: the closed trades of seen and unseen data, with the reason for each close: signal, drawdown, liquidation or end.
- `curveCsv` and `tradesCsv`.

Example on the same BTC data, from a real run of `--search --walk 4 --stability`:

```
Walk-forward: 2 of 4 windows with profit
  2026-09-21 to 2026-10-13  p=6,200       -8.06%  score -1.09
  2026-10-13 to 2026-11-03  p=10,60      -16.73%  score -2.79
  2026-11-03 to 2026-11-25  p=36,200      11.37%  score 0.99
  2026-11-25 to 2026-12-16  p=36,200      25.46%  score 1.38

Stability: 0 of 4 neighbours with a score above 0, worst score -0.52
```

## API

| Export | Use |
|---|---|
| `backtest(data, strategy, attempts)` | The report, the runs on seen and unseen data, the bars and the trades. |
| `search(data, strategy)` | The best grid pair on seen data. The unseen data is not read. |
| `parse(x)` | Checks a strategy and drops unknown fields. |
| `strategyHash(s)`, `reportHash(body)`, `dataHash(bars)` | The hashes of the studio. |
| `luckBar(attempts)` | max(1, sqrt(2 ln N)), with 4 decimals. |
| `signals(bars, s)`, `simulate(...)` | The parts of the engine. |
| `RULES`, `starters`, `starter(id)`, `ENGINE`, `SPLIT` | Rules, starter strategies and constants. |
| `walkForward`, `stability`, `curveCsv`, `tradesCsv` | Library features. |

## How the engine works

- A signal from the close of a bar trades at the open of the next bar. Signals use only the bar and earlier bars.
- The account starts at 1.0. A trade uses `size`% of the account times `leverage`.
- Each change of position costs the taker fee plus `slippageBps`.
- Funding is hourly, from Lighter. Longs pay a positive rate. Shorts get it.
- When equity at the worst price of a bar falls to the maintenance margin, the position is liquidated at that price.
- The score is the t-value of daily returns. Zero means no edge.

## Limits

- The data is hourly. The engine does not see moves inside the hour, and the order of the high and the low in a bar is not known.
- Slippage is a fixed number. A large order can move the price more.
- Lighter permits a small number of requests for each minute. huntra-lighter waits on a 429 reply and keeps finished pages in a cache.
- A passed report shows the past. It does not promise profit.

## Tests

```sh
npm test
```

The tests compare report hashes and search results with the studio engine on the same bars.

## License

Apache-2.0
