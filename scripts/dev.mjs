import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readRootEnv() {
  const envPath = path.join(ROOT, ".env");
  const values = {};
  if (!fs.existsSync(envPath)) return values;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    values[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return values;
}

const envValues = readRootEnv();
const useInMemory = (process.env.USE_IN_MEMORY_REPO ?? envValues.USE_IN_MEMORY_REPO) === "true";
const redisUrl = process.env.REDIS_URL ?? envValues.REDIS_URL ?? "";
const isLocalRedis = /^rediss?:\/\/([^/]*@)?(127\.0\.0\.1|localhost)(:\d+)?(\/.*)?$/i.test(redisUrl);

if (!useInMemory) {
  execFileSync("node", ["scripts/db.mjs", "up"], { cwd: ROOT, stdio: "inherit" });
  execFileSync("node", ["scripts/db.mjs", "migrate"], { cwd: ROOT, stdio: "inherit" });
} else {
  console.log("USE_IN_MEMORY_REPO=true — skipping PostgreSQL startup (non-persistent dev mode).");
}

if (redisUrl && isLocalRedis) {
  execFileSync("node", ["scripts/redis.mjs", "up"], { cwd: ROOT, stdio: "inherit" });
} else if (!redisUrl) {
  console.log("REDIS_URL not set — running in single-instance local-only realtime mode.");
} else {
  console.log("REDIS_URL points to a remote host — skipping local Docker Redis startup.");
}

console.log("\nStarting Krikbuzz Live (WEB on :3000, API on :4000)…\n");

const child = spawn(
  "pnpm",
  [
    "exec",
    "concurrently",
    "-k",
    "-n",
    "WEB,API",
    "-c",
    "blue,green",
    "pnpm --filter @krikbuzz/web dev",
    "pnpm --filter @krikbuzz/api dev",
  ],
  {
    cwd: ROOT,
    stdio: "inherit",
    env: process.env,
  },
);

const forward = (signal) => {
  if (!child.killed) child.kill(signal);
};
process.on("SIGINT", () => forward("SIGINT"));
process.on("SIGTERM", () => forward("SIGTERM"));

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
