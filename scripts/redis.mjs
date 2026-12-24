import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTAINER = process.env.KRIKBUZZ_REDIS_CONTAINER || "krikbuzz-redis";
const IMAGE = process.env.KRIKBUZZ_REDIS_IMAGE || "redis:7-alpine";
const PORT = process.env.KRIKBUZZ_REDIS_PORT || "6379";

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

function getRedisUrl() {
  if (process.env.REDIS_URL) return process.env.REDIS_URL;
  return readRootEnv().REDIS_URL || "";
}

function isLocalhostRedisUrl(url) {
  return /^rediss?:\/\/([^/]*@)?(127\.0\.0\.1|localhost)(:\d+)?(\/.*)?$/i.test(url);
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
        "Start Docker (e.g., `sudo systemctl start docker`) and retry `pnpm redis:up`.",
    );
    process.exit(1);
  }
}

function getContainerState() {
  const res = runDocker(["inspect", "-f", "{{.State.Status}}", CONTAINER], { allowFail: true });
  if (res.status !== 0) return "missing";
  return res.stdout.trim();
}

function pingRedis() {
  const res = runDocker(["exec", CONTAINER, "redis-cli", "ping"], { allowFail: true });
  return res.status === 0 && res.stdout.trim() === "PONG";
}

function waitForRedisReady(timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (pingRedis()) return true;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300);
  }
  return false;
}

function cmdUp() {
  const redisUrl = getRedisUrl();
  if (redisUrl && !isLocalhostRedisUrl(redisUrl)) {
    console.log("REDIS_URL points to a remote host — skipping local Docker Redis start.");
    return;
  }

  checkDockerDaemon();
  const state = getContainerState();

  if (state === "missing") {
    console.log(`Creating Redis 7 container "${CONTAINER}" bound to 127.0.0.1:${PORT}…`);
    runDocker([
      "run",
      "-d",
      "--name",
      CONTAINER,
      "--restart",
      "unless-stopped",
      "-p",
      `127.0.0.1:${PORT}:6379`,
      IMAGE,
      "redis-server",
      "--appendonly",
      "no",
      "--save",
      "",
    ]);
  } else if (state !== "running") {
    console.log(`Starting Redis container "${CONTAINER}"…`);
    runDocker(["start", CONTAINER]);
  } else {
    console.log(`Redis container "${CONTAINER}" is already running.`);
  }

  process.stdout.write("Waiting for Redis readiness… ");
  if (!waitForRedisReady(20_000)) {
    console.log("FAILED");
    console.error(`ERROR: Redis inside "${CONTAINER}" did not respond to PING within 20s.`);
    process.exit(1);
  }
  console.log("ready (PONG).");
}

function cmdDown() {
  checkDockerDaemon();
  const state = getContainerState();
  if (state === "missing") {
    console.log(`Redis container "${CONTAINER}" is not present (nothing to stop).`);
    return;
  }
  if (state !== "running") {
    console.log(`Redis container "${CONTAINER}" is already stopped.`);
    return;
  }
  console.log(`Stopping Redis container "${CONTAINER}"…`);
  runDocker(["stop", CONTAINER]);
  console.log("Stopped.");
}

function cmdStatus() {
  const redisUrl = getRedisUrl();
  console.log(`REDIS_URL: ${redisUrl ? "configured" : "not configured (local-only mode)"}`);
  if (redisUrl && !isLocalhostRedisUrl(redisUrl)) {
    console.log("Target: remote managed Redis (not managed by local Docker).");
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
    console.log(`redis-cli ping: ${pingRedis() ? "PONG" : "not ready"}`);
  }
}

function cmdHealth() {
  const redisUrl = getRedisUrl();
  if (redisUrl && !isLocalhostRedisUrl(redisUrl)) {
    console.log("Remote REDIS_URL configured; check API GET /api/ready for live health.");
    return;
  }
  checkDockerDaemon();
  const state = getContainerState();
  if (state !== "running" || !pingRedis()) {
    console.error(`UNHEALTHY: Redis container "${CONTAINER}" is ${state} or not responding to PING.`);
    process.exit(1);
  }
  console.log(`HEALTHY: Redis container "${CONTAINER}" responded PONG.`);
}

const command = process.argv[2] || "status";
if (command === "up") cmdUp();
else if (command === "down") cmdDown();
else if (command === "status") cmdStatus();
else if (command === "health") cmdHealth();
else {
  console.error(`Unknown command: ${command}. Use: up | down | status | health`);
  process.exit(1);
}
