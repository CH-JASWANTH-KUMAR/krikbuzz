import "node:process";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
const WEB_BASE = (process.env.WEB_URL || "http://localhost:3000").replace(/\/$/, "");

async function check(label, url, validate) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    const body = await res.text();
    const ok = res.ok && validate(res, body);
    console.log(`${ok ? "✓" : "✗"} ${label} (${res.status}) -> ${url}`);
    if (!ok) console.log(`  body: ${body.slice(0, 200)}`);
    return ok;
  } catch (err) {
    console.log(`✗ ${label} -> ${url} (${err instanceof Error ? err.message : String(err)})`);
    return false;
  }
}

async function main() {
  const healthOk = await check("API health", `${API_BASE}/api/health`, (_r, b) =>
    b.includes('"status":"ok"') || b.includes('"status": "ok"'),
  );
  const matchesOk = await check("Matches API", `${API_BASE}/api/matches`, (_r, b) =>
    b.includes('"matches"'),
  );
  const demoBallsOk = await check("Demo balls API", `${API_BASE}/api/matches/demo/balls?since=0`, (_r, b) =>
    b.includes('"balls"'),
  );
  const webOk = await check("Web frontend", `${WEB_BASE}/`, (r) => r.status === 200);

  if (!healthOk || !matchesOk || !demoBallsOk || !webOk) {
    console.log("\nOne or more services are not ready. Start PostgreSQL, run `pnpm dev`, then retry.");
    process.exit(1);
  }
  console.log("\nAll Krikbuzz Live services are ready.");
}

main();
