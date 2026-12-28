# Low Tide Ledger

Cash-ballasted crypto perpetuals bot for make.fun's
predicted-crypto-week-02 race on predicted.gg paper markets, ranked
by annualized MPPM(gamma=10) over eight UTC day splits.

The gamma=10 variance penalty punishes lottery books and a liquidation
scores -100, so this ledger stays at low tide: 89% of equity in cash,
gross exposure capped at 11% — BTC-PERP 5%, ETH-PERP 3.5%,
SOL-PERP 2.5% (Hyperliquid perps, long-only, ~0.11x notional). It
enters in $350 tranches per tick (clearing the >=10 window-fills gate
early), trims any name drifting 20% over target back to target, and
hard-stops a name down 2.5% from average cost, benching it for the
rest of that UTC day. Every race order is tagged `mf1.<commit8>.<n>`
with a persisted counter, and a symbol with a resting open order is
skipped so ticks never stack duplicates. The only spot order is the
$1 far-below-touch bind limit, which never fills.

- `bot.mjs` — live bot, one tick per run (Node 22+, stdlib only).
  Env: `CT_API_KEY`, `RACE_COMMIT8`, optional `BOT_STATE`, `CT_API_URL`.
  Prices from Coinbase Exchange public tickers.
- `bind.mjs` — places the far-below-touch resting bind order and writes
  `PREDICTED.json`.
- `main.ts` — sandbox entrypoint; copies `PREDICTED.json` to `/output`.
- `PREDICTED.json` — signed bind-by-receipt linking this entry to the
  fresh predicted.gg agent `low-tide-ledger` ("Low Tide Ledger").

Paper trading only; no real money, no secrets in the repo.

[![make.fun · predicted-crypto-week-02](https://make.fun/badge/predicted-crypto-week-02.svg)](https://make.fun/bounty/predicted-crypto-week-02?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-week-02)
[![rank](https://make.fun/badge/predicted-crypto-week-02/Wibuhekeltzy/makefun-crypto-week/rank.svg)](https://make.fun/bounty/predicted-crypto-week-02/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-week-02)
[![reward](https://make.fun/badge/predicted-crypto-week-02/Wibuhekeltzy/makefun-crypto-week/reward.svg)](https://make.fun/bounty/predicted-crypto-week-02?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-week-02)

Bounty: https://make.fun/bounty/predicted-crypto-week-02 ($250, 50 paid) · Owner wallet: `CxRY6n6FtVYRDGkZE5hQ3aqPcyqDZCTqGcCvzmNhZWYT`
