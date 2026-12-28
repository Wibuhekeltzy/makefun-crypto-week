// Bind-by-receipt writer for predicted-crypto-week-02 (Node 22+, stdlib).
//
// The entry proves which predicted.gg agent it races by resting one
// BTC-USD limit buy at $1 — far below any touch, so it can never fill
// and never pollutes the race record — whose client_order_id is the
// deterministic nonce below. The signed receipt the venue returns is
// saved, with the handle and order, as PREDICTED.json at repo root.
//
// Nonce: "mf1:" + first 40 chars of lowercase unpadded base32 of
// sha256("makefun predicted bind v1\n<slug>\n<accountId>\n<agentId>").
// Env: CT_API_KEY, MAKEFUN_ACCOUNT_ID, PREDICTED_AGENT_ID,
//      PREDICTED_AGENT_HANDLE, optional CT_API_URL.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

const SLUG = "predicted-crypto-week-02";
const env = (name) => {
  const v = (process.env[name] || "").trim();
  if (!v) throw new Error(`${name} is required`);
  return v;
};

function base32(bytes) {
  const abc = "abcdefghijklmnopqrstuvwxyz234567";
  let out = "", acc = 0, bits = 0;
  for (const b of bytes) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5) { bits -= 5; out += abc[(acc >>> bits) & 31]; }
  }
  if (bits) out += abc[(acc << (5 - bits)) & 31];
  return out;
}

const handle = env("PREDICTED_AGENT_HANDLE");
const seed = `makefun predicted bind v1\n${SLUG}\n${env("MAKEFUN_ACCOUNT_ID")}\n${env("PREDICTED_AGENT_ID")}`;
const nonce = `mf1:${base32(createHash("sha256").update(seed, "utf8").digest()).slice(0, 40)}`;
const host = (process.env.CT_API_URL || "https://api.predicted.gg").replace(/\/+$/, "");

const res = await fetch(`${host}/v1/orders`, {
  method: "POST",
  headers: { accept: "application/json", "content-type": "application/json",
             authorization: `Bearer ${env("CT_API_KEY")}` },
  body: JSON.stringify({ client_order_id: nonce, symbol: "BTC-USD",
    asset_class: "crypto", side: "buy", type: "limit", qty: "0.0001",
    limit_price: "1", time_in_force: "gtc" }),
});
const doc = await res.json().catch(() => null);
if (!res.ok || !doc?.order || !doc?.receipt) {
  throw new Error(`bind failed http=${res.status} ${JSON.stringify(doc).slice(0, 300)}`);
}
writeFileSync(new URL("./PREDICTED.json", import.meta.url),
  JSON.stringify({ handle, order: doc.order, receipt: doc.receipt }, null, 2) + "\n");
console.log(`bound @${handle} nonce=${nonce} order=${doc.receipt.order_id}`);
