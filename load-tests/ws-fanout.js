import ws from "k6/ws";
import { check } from "k6";
import { Counter, Trend } from "k6/metrics";

const WS_URL = __ENV.WS_URL || "ws://127.0.0.1:4000/ws";
const MATCH_IDS = (__ENV.MATCH_IDS || "demo").split(",").map((s) => s.trim()).filter(Boolean);
const VUS = Number(__ENV.VUS || 100);
const DURATION = __ENV.DURATION || "30s";

const ballLatencyMs = new Trend("krikbuzz_ball_latency_ms");
const dupSeqCount = new Counter("krikbuzz_duplicate_seq");
const outOfOrderCount = new Counter("krikbuzz_out_of_order_seq");
const receivedBalls = new Counter("krikbuzz_received_balls");
const connectErrors = new Counter("krikbuzz_ws_connect_errors");

export const options = {
  vus: VUS,
  duration: DURATION,
  thresholds: {
    krikbuzz_ws_connect_errors: ["count==0"],
    krikbuzz_duplicate_seq: ["count==0"],
    krikbuzz_out_of_order_seq: ["count==0"],
    krikbuzz_ball_latency_ms: ["p(95)<1000"],
  },
};

export default function () {
  const matchId = MATCH_IDS[(__VU - 1) % MATCH_IDS.length];
  const url = `${WS_URL}?matchId=${encodeURIComponent(matchId)}&since=0`;
  const seen = new Set();
  let lastSeq = -1;

  const res = ws.connect(url, {}, (socket) => {
    socket.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw);
        if (msg.type === "ball" && typeof msg.seq === "number") {
          receivedBalls.add(1);
          if (seen.has(msg.seq)) {
            dupSeqCount.add(1);
          } else {
            seen.add(msg.seq);
          }
          if (lastSeq >= 0 && msg.seq < lastSeq) {
            outOfOrderCount.add(1);
          }
          lastSeq = Math.max(lastSeq, msg.seq);
          if (msg.timestamp) {
            const delta = Date.now() - Date.parse(msg.timestamp);
            if (Number.isFinite(delta) && delta >= 0) {
              ballLatencyMs.add(delta);
            }
          }
        }
      } catch {
        // Ignore non-JSON control frames.
      }
    });

    socket.on("error", () => {
      connectErrors.add(1);
    });

    socket.setTimeout(() => {
      socket.close();
    }, 25000);
  });

  const ok = check(res, { "ws upgraded (101)": (r) => r && r.status === 101 });
  if (!ok) connectErrors.add(1);
}
