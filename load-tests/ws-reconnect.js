import ws from "k6/ws";
import { check } from "k6";
import { Counter } from "k6/metrics";

const WS_URL = __ENV.WS_URL || "ws://127.0.0.1:4000/ws";
const MATCH_ID = __ENV.MATCH_ID || "demo";
const SINCE_SEQ = Number(__ENV.SINCE_SEQ || 0);

const replayedEvents = new Counter("krikbuzz_replayed_events");
const duplicateReplays = new Counter("krikbuzz_duplicate_replays");

export const options = {
  vus: Number(__ENV.VUS || 25),
  iterations: Number(__ENV.ITERATIONS || 25),
  thresholds: {
    krikbuzz_duplicate_replays: ["count==0"],
  },
};

export default function () {
  const url = `${WS_URL}?matchId=${encodeURIComponent(MATCH_ID)}&since=${SINCE_SEQ}`;
  const seen = new Set();

  const res = ws.connect(url, {}, (socket) => {
    socket.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw);
        if (msg.type === "ball" && typeof msg.seq === "number") {
          if (seen.has(msg.seq)) duplicateReplays.add(1);
          seen.add(msg.seq);
          replayedEvents.add(1);
        }
      } catch {
        // Ignore control frames.
      }
    });
    socket.setTimeout(() => socket.close(), 5000);
  });

  check(res, { "reconnect upgraded (101)": (r) => r && r.status === 101 });
}
