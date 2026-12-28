// Low Tide Ledger sandbox entrypoint (Node 22, offline, no secrets).
// The grader runs this with no network; it only publishes the signed
// bind-by-receipt file that links the entry to its predicted.gg agent.
import { copyFileSync, mkdirSync } from "node:fs";

const receiptUrl = new URL("./PREDICTED.json", import.meta.url);
mkdirSync("/output", { recursive: true });
copyFileSync(receiptUrl, "/output/PREDICTED.json");
// Strategy summary for the sandbox log: 11% gross cap (BTC 5%, ETH
// 3.5%, SOL 2.5%), 89% cash ballast, $350 tranches, 2.5% per-name
// stop — tuned for MPPM(gamma=10) over the seven-day race.
console.log("low-tide-ledger: PREDICTED.json copied to /output (gross cap 11%, tranche $350)");
