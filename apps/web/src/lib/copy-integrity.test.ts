import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOTS = [
  path.resolve(__dirname, "../app"),
  path.resolve(__dirname, "../components"),
];

const EXCLUDED_FILES = new Set([
  "copy-integrity.test.ts",
]);

function walk(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".test.ts") && !entry.name.endsWith(".test.tsx")) {
      if (!EXCLUDED_FILES.has(entry.name)) results.push(full);
    }
  }
  return results;
}

describe("authored copy integrity", () => {
  it("contains no em dashes in authored user-visible app or component source", () => {
    const offenders: string[] = [];
    for (const root of ROOTS) {
      for (const file of walk(root)) {
        const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
        lines.forEach((line, idx) => {
          const trimmed = line.trim();
          // Skip comments (single-line, block comment lines, JSX comment lines).
          if (
            trimmed.startsWith("//") ||
            trimmed.startsWith("*") ||
            trimmed.startsWith("/*") ||
            trimmed.startsWith("{/*")
          ) {
            return;
          }
          if (line.includes("\u2014")) {
            offenders.push(`${path.relative(process.cwd(), file)}:${idx + 1}`);
          }
        });
      }
    }
    expect(offenders).toEqual([]);
  });
});
