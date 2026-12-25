import http from "k6/http";
import { check, sleep } from "k6";

const API_URL = __ENV.API_URL || "http://127.0.0.1:4000";

export const options = {
  vus: Number(__ENV.VUS || 50),
  duration: __ENV.DURATION || "30s",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500"],
  },
};

export default function () {
  const matches = http.get(`${API_URL}/api/matches?limit=50`);
  check(matches, { "GET /api/matches 200": (r) => r.status === 200 });

  const demo = http.get(`${API_URL}/api/matches/demo`);
  check(demo, { "GET /api/matches/demo 200": (r) => r.status === 200 });

  const lb = http.get(`${API_URL}/api/matches/demo/leaderboard`);
  check(lb, { "GET /api/matches/demo/leaderboard 200": (r) => r.status === 200 });

  sleep(0.5);
}
