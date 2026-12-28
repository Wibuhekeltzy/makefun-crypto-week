// Low Tide Ledger — sandbox entrypoint (Node 22, offline, no secrets).
// The grader sandbox has no network and no env secrets; all it needs
// is the signed bind receipt, so this copies PREDICTED.json to
// /output/PREDICTED.json and logs the strategy shape: 11% gross cap
// across BTC/ETH/SOL perps, 89% cash, $120 slices, 2.5% stop.
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("/output", { recursive: true });
copyFileSync(new URL("./PREDICTED.json", import.meta.url), "/output/PREDICTED.json");
console.log("low-tide-ledger: PREDICTED.json copied to /output (gross cap 11%, slice $120)");
