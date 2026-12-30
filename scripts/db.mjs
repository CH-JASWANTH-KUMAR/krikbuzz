import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTAINER = process.env.KRIKBUZZ_PG_CONTAINER || "krikbuzz-pg-test";

function readRootEnv() {
  const envPath = path.join(ROOT, ".env");
  const values = {};
  if (!fs.existsSync(envPath)) return values;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    values[key] = value;
  }
  return values;
}

function getDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  return readRootEnv().DATABASE_URL || "";
}

function isLocalhostDockerUrl(url) {
  return /^postgres(ql)?:\/\/[^/]*@(127\.0\.0\.1|localhost)(:\d+)?\//i.test(url);
}

function runDocker(args, { allowFail = false } = {}) {
  const res = spawnSync("docker", args, { encoding: "utf8" });
  if (res.status !== 0 && !allowFail) {
    const msg = (res.stderr || res.stdout || "docker command failed").trim();
    throw new Error(msg);
  }
  return res;
}

function checkDockerDaemon() {
  const res = spawnSync("docker", ["info", "--format", "{{.ServerVersion}}"], {
    encoding: "utf8",
  });
  if (res.status !== 0) {
    console.error(
      "ERROR: Docker is not running or inaccessible.\n" +
        "Start Docker (e.g., `sudo systemctl start docker`) and retry `pnpm dev`.\n" +
        "Krikbuzz will NOT silently switch to in-memory storage.",
    );
    process.exit(1);
  }
}

function getContainerState() {
  const res = runDocker(["inspect", "-f", "{{.State.Status}}", CONTAINER], { allowFail: true });
  if (res.status !== 0) return "missing";
  return res.stdout.trim();
}

function waitForPgReady(timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = runDocker(["exec", CONTAINER, "pg_isready"], { allowFail: true });
    if (res.status === 0) return true;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  }
  return false;
}

function cmdUp() {
  const dbUrl = getDatabaseUrl();
  if (!dbUrl) {
    console.error(
      "ERROR: DATABASE_URL is not set in the root .env file.\n" +
        "Copy .env.example to .env and configure DATABASE_URL before starting Krikbuzz.",
    );
    process.exit(1);
  }

  if (!isLocalhostDockerUrl(dbUrl)) {
    console.log("DATABASE_URL points to a remote host — skipping local Docker container start.");
    return;
  }

  checkDockerDaemon();
  const state = getContainerState();

  if (state === "missing") {
    console.error(
      `ERROR: Local PostgreSQL container "${CONTAINER}" does not exist.\n` +
        "Create your PostgreSQL 16 container or point DATABASE_URL in .env to a running instance.\n" +
        "No container or data was modified.",
    );
    process.exit(1);
  }

  if (state !== "running") {
    console.log(`Starting PostgreSQL container "${CONTAINER}" (preserving existing data)…`);
    runDocker(["start", CONTAINER]);
  } else {
    console.log(`PostgreSQL container "${CONTAINER}" is already running.`);
  }

  process.stdout.write("Waiting for PostgreSQL readiness… ");
  if (!waitForPgReady(30_000)) {
    console.log("FAILED");
    console.error(
      `ERROR: PostgreSQL inside "${CONTAINER}" did not become ready within 30 seconds.\n` +
        `Inspect logs with: docker logs ${CONTAINER}`,
    );
    process.exit(1);
  }
  console.log("ready.");
}

function cmdDown() {
  checkDockerDaemon();
  const state = getContainerState();
  if (state === "missing") {
    console.log(`PostgreSQL container "${CONTAINER}" is not present (nothing to stop).`);
    return;
  }
  if (state !== "running") {
    console.log(`PostgreSQL container "${CONTAINER}" is already stopped.`);
    return;
  }
  console.log(`Stopping PostgreSQL container "${CONTAINER}" (data and volumes preserved)…`);
  runDocker(["stop", CONTAINER]);
  console.log("Stopped.");
}

function cmdStatus() {
  const dbUrl = getDatabaseUrl();
  console.log(`DATABASE_URL: ${dbUrl ? "configured" : "missing"}`);
  if (dbUrl && !isLocalhostDockerUrl(dbUrl)) {
    console.log("Target: remote PostgreSQL instance (not managed by local Docker).");
    return;
  }
  const dockerCheck = spawnSync("docker", ["info", "--format", "{{.ServerVersion}}"], {
    encoding: "utf8",
  });
  if (dockerCheck.status !== 0) {
    console.log("Docker: unavailable");
    process.exit(1);
  }
  const state = getContainerState();
  console.log(`Container "${CONTAINER}": ${state}`);
  if (state === "running") {
    const ports = runDocker(["port", CONTAINER], { allowFail: true }).stdout.trim();
    if (ports) console.log(`Ports: ${ports.replace(/\n/g, ", ")}`);
    const ready = runDocker(["exec", CONTAINER, "pg_isready"], { allowFail: true });
    console.log(`pg_isready: ${ready.status === 0 ? "accepting connections" : "not ready"}`);
  }
}

function cmdMigrate() {
  const dbUrl = getDatabaseUrl();
  if (!dbUrl) {
    console.error("ERROR: DATABASE_URL is missing in root .env.");
    process.exit(1);
  }

  // If local Docker PostgreSQL has core tables already, check non-destructively first.
  if (isLocalhostDockerUrl(dbUrl)) {
    const state = getContainerState();
    if (state === "running") {
      const check = runDocker(
        [
          "exec",
          CONTAINER,
          "psql",
          "-U",
          "krikbuzz",
          "-d",
          "krikbuzz_test",
          "-tAc",
          "SELECT to_regclass('public.matches') IS NOT NULL;",
        ],
        { allowFail: true },
      );
      if (check.status === 0 && check.stdout.trim() === "t") {
        // Ensure incremental SQL migrations (0001–0005) are applied idempotently.
        for (const file of [
          "0001_cricket_data_provider.sql",
          "0002_demo_cycles_and_summaries.sql",
          "0003_provider_scores_json.sql",
          "0004_user_follows.sql",
          "0005_push_subscriptions.sql",
        ]) {
          const sqlPath = path.join(ROOT, "packages/database/src/migrations", file);
          if (fs.existsSync(sqlPath)) {
            const sqlContent = fs.readFileSync(sqlPath, "utf8");
            const applyRes = spawnSync(
              "docker",
              ["exec", "-i", CONTAINER, "psql", "-U", "krikbuzz", "-d", "krikbuzz_test", "-v", "ON_ERROR_STOP=1"],
              { input: sqlContent, encoding: "utf8" },
            );
            if (applyRes.status !== 0) {
              console.error(`ERROR applying ${file}:`, applyRes.stderr || applyRes.stdout);
              process.exit(1);
            }
          }
        }
        console.log("Database schema is up to date.");
        return;
      }
    }
  }

  console.log("Running Drizzle migrations (non-destructive)…");
  execFileSync("pnpm", ["--filter", "@krikbuzz/database", "db:migrate"], {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: dbUrl },
  });
}

const command = process.argv[2] || "status";
if (command === "up") cmdUp();
else if (command === "down") cmdDown();
else if (command === "status") cmdStatus();
else if (command === "migrate") cmdMigrate();
else {
  console.error(`Unknown command: ${command}. Use: up | down | status | migrate`);
  process.exit(1);
}
