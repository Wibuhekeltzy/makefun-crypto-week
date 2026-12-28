// Low Tide Ledger tick — predicted-crypto-week-02 (Node 22+, stdlib).
//
// Scoring is annualized MPPM(gamma=10): variance is taxed hard and a
// liquidation floors the entry, so the book is mostly cash. Three
// Hyperliquid perpetuals share an 11% gross budget (BTC 5%, ETH 3.5%,
// SOL 2.5% of equity, long-only); the other 89% never leaves cash.
// Exposure is built $120 at a time, one slice per symbol per tick,
// which also clears the ten-fill gate inside the first four ticks.
//
// Guards, in order, for every symbol each tick:
//   1. no reference price -> sit out
//   2. a resting order already open -> sit out (no stacked duplicates)
//   3. mark 2.5% under average cost -> flatten, bench until tomorrow UTC
//   4. benched today -> sit out
//   5. 20% over target weight -> sell the excess back to target
//   6. under target -> buy one tranche (never over 20% of equity)
// Order ids are mf1.<commit8>.<n>; the counter is written to disk
// before each send so a crash can never reuse an id.
//
// Env: CT_API_KEY, RACE_COMMIT8, optional BOT_STATE, CT_API_URL.
// Reference prices: Coinbase Exchange public spot tickers.
import { readFileSync, writeFileSync } from "node:fs";

const BOOK = [
  ["BTC-PERP.HYPERLIQUID", "BTC", 0.05],
  ["ETH-PERP.HYPERLIQUID", "ETH", 0.035],
  ["SOL-PERP.HYPERLIQUID", "SOL", 0.025],
];
const SLICE_USD = 120;
const DRIFT_BAND = 1.2;
const STOP_PCT = 0.025;
const DUST_USD = 25;

const key = (process.env.CT_API_KEY || "").trim();
const tag = (process.env.RACE_COMMIT8 || "").trim().toLowerCase();
if (!key) throw new Error("CT_API_KEY is required");
if (!/^[0-9a-f]{8}$/.test(tag)) throw new Error("RACE_COMMIT8 must be 8 hex chars");
const host = (process.env.CT_API_URL || "https://api.predicted.gg").replace(/\/+$/, "");
const stateFile = process.env.BOT_STATE || new URL("./bot-state.json", import.meta.url).pathname;

const ledger = { seq: 0, benched: {} };
try { Object.assign(ledger, JSON.parse(readFileSync(stateFile, "utf8"))); } catch { /* first run */ }
const persist = () => writeFileSync(stateFile, JSON.stringify(ledger, null, 2) + "\n");

async function call(path, init) {
  const res = await fetch(host + path, {
    ...init,
    signal: AbortSignal.timeout(20_000),
    headers: { accept: "application/json", "content-type": "application/json",
               authorization: `Bearer ${key}` },
  });
  return { code: res.status, doc: await res.json().catch(() => null) };
}

async function send(fields) {
  ledger.seq += 1;
  const id = `mf1.${tag}.${ledger.seq}`;
  persist();
  const { code, doc } = await call("/v1/orders", {
    method: "POST",
    body: JSON.stringify({ client_order_id: id, asset_class: "crypto",
                           type: "market", time_in_force: "gtc", ...fields }),
  });
  const shown = fields.notional ? `$${fields.notional}` : fields.qty;
  console.log(`${fields.side} ${fields.symbol} ${shown} id=${id} status=${doc?.order?.status ?? `http${code}`}`);
  if (code >= 400) console.log("  refused:", JSON.stringify(doc).slice(0, 240));
  return code < 400;
}

async function spot(coin) {
  try {
    const r = await fetch(`https://api.exchange.coinbase.com/products/${coin}-USD/ticker`, {
      signal: AbortSignal.timeout(15_000),
      headers: { accept: "application/json", "user-agent": "low-tide-ledger/1.0" },
    });
    const px = Number((await r.json().catch(() => null))?.price);
    return px > 0 ? px : null;
  } catch { return null; }
}

const acct = (await call("/v1/account")).doc;
const equity = Number(acct?.equity ?? acct?.balance ?? 0);
if (!(equity > 0)) throw new Error(`equity unavailable: ${JSON.stringify(acct).slice(0, 200)}`);
const held = new Map(((await call("/v1/positions")).doc?.items ?? []).map((p) => [p.symbol, p]));
const openDoc = (await call("/v1/orders?status=open&limit=100")).doc;
const resting = new Set((openDoc?.items ?? openDoc?.orders ?? []).map((o) => o.symbol));
const today = new Date().toISOString().slice(0, 10);
let gross = 0;

for (const [symbol, coin, weight] of BOOK) {
  const px = await spot(coin);
  if (px === null) { console.log(`${symbol} no price, skipped`); continue; }
  const pos = held.get(symbol);
  const qty = Number(pos?.qty ?? 0);
  const value = qty * px;
  gross += Math.abs(value);
  const goal = equity * weight;
  if (resting.has(symbol)) { console.log(`${symbol} resting order, skipped`); continue; }

  const cost = Number(pos?.avg_cost ?? pos?.average_cost ?? pos?.entry_price ?? 0);
  if (qty > 0 && cost > 0 && px <= cost * (1 - STOP_PCT)) {
    console.log(`${symbol} stop ${((px / cost - 1) * 100).toFixed(2)}% from cost, closing + benching today`);
    if (await send({ symbol, side: "sell", qty: String(pos.qty) })) ledger.benched[symbol] = today;
    persist();
    continue;
  }
  if (ledger.benched[symbol] === today) { console.log(`${symbol} benched today`); continue; }

  if (value > goal * DRIFT_BAND && value - goal >= DUST_USD) {
    const excess = ((value - goal) / px).toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
    await send({ symbol, side: "sell", qty: excess });
  } else if (goal - value >= DUST_USD) {
    const slice = Math.min(SLICE_USD, goal - value, equity * 0.2);
    await send({ symbol, side: "buy", notional: slice.toFixed(2) });
  } else {
    console.log(`${symbol} at target $${value.toFixed(2)}/$${goal.toFixed(2)}`);
  }
}
persist();
console.log(`equity=$${equity.toFixed(2)} gross_before=$${gross.toFixed(2)} seq=${ledger.seq} tick done`);
