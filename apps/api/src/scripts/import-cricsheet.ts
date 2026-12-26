import fs from "node:fs";
import path from "node:path";
import {
  HistoricalMatchupStore,
  type CricsheetMatchFile,
} from "../modules/analytics/historical-matchups.js";

/**
 * Offline Cricsheet JSON directory importer.
 * Licence: Open Data Commons Attribution License (ODC-By) — https://cricsheet.org/
 *
 * Usage:
 *   pnpm --filter @krikbuzz/api exec tsx src/scripts/import-cricsheet.ts <path-to-json-dir>
 */
function main() {
  const dir = process.argv[2];
  if (!dir || !fs.existsSync(dir)) {
    console.error("Usage: tsx src/scripts/import-cricsheet.ts <directory-of-cricsheet-json-files>");
    process.exit(1);
  }

  const store = new HistoricalMatchupStore();
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
  let skipped = 0;

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const matchId = path.basename(file, ".json");
    const parsed = JSON.parse(fs.readFileSync(fullPath, "utf8")) as CricsheetMatchFile;
    const result = store.importMatch(matchId, parsed);
    if (!result.imported) skipped += 1;
  }

  console.log(JSON.stringify({ ...store.getImportSummary(), skipped }, null, 2));
}

main();
