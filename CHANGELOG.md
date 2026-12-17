# Changelog

## v0.1.0

- The engine of the Huntra studio, `huntra-engine/0.1`: four rules (trend, breakout, mean reversion, funding fade), `parse`, `signals`, `simulate` with fees, slippage, funding, liquidation and a drawdown stop.
- `backtest`: 70/30 split, luck bar sqrt(2 ln N), five checks and a report hash that is the same as in the studio.
- `search`: grid search on seen data only.
- `starters`: the starter strategies of the studio.
- Library features: `walkForward`, `stability`, a list of closed trades, `curveCsv` and `tradesCsv`.
- CLI `huntra-backtest --data <file> (--starter <id> | --strategy <file>)` with `--search`, `--walk`, `--stability`, `--curve`, `--trades` and `--json`.
