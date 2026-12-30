import { randomUUID } from "node:crypto";
import { createDatabaseClient } from "@krikbuzz/database";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createLogger } from "../../utils/logger.js";
import {
  PostgresPushSubscriptionStore,
  WicketPushService,
  type PushSender,
} from "./push-service.js";

const TEST_DB_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DB_URL)("PostgresPushSubscriptionStore (isolated PG)", () => {
  const client = createDatabaseClient(TEST_DB_URL!);
  const userIds: string[] = [];
  const matchId = `push_test_${randomUUID().slice(0, 8)}`;

  afterAll(async () => {
    await client.pool.query("DELETE FROM push_subscriptions WHERE match_id = $1", [matchId]);
    for (const id of userIds) {
      await client.pool.query("DELETE FROM users WHERE id = $1", [id]);
    }
    await client.pool.end();
  });

  async function makeUser(label: string): Promise<string> {
    const email = `push_${label}_${randomUUID().slice(0, 8)}@example.com`;
    const res = await client.pool.query<{ id: string }>(
      "INSERT INTO users (email, password_hash, name, role) VALUES ($1, 'hash', $2, 'fan') RETURNING id",
      [email, label],
    );
    const id = res.rows[0]!.id;
    userIds.push(id);
    return id;
  }

  it("persists subscriptions, prevents duplicates, enforces user-scoped delete, deduplicates across instances, and prunes 410", async () => {
    const userA = await makeUser("userA");
    const userB = await makeUser("userB");

    const send = vi.fn<PushSender["send"]>().mockImplementation((sub) => {
      if (sub.endpoint.includes("expired")) {
        return Promise.resolve({ ok: false, statusCode: 410 });
      }
      return Promise.resolve({ ok: true, statusCode: 201 });
    });

    const storeA = new PostgresPushSubscriptionStore(client.pool);
    const storeB = new PostgresPushSubscriptionStore(client.pool);
    const logger = createLogger("test");

    const svcA = new WicketPushService(logger, {
      vapidPublicKey: "pub-test",
      store: storeA,
      sender: { send },
      retryDelayMs: 0,
    });
    const svcB = new WicketPushService(logger, {
      vapidPublicKey: "pub-test",
      store: storeB,
      sender: { send },
      retryDelayMs: 0,
    });

    const epActive = `https://push.example.com/${matchId}/active`;
    const epExpired = `https://push.example.com/${matchId}/expired`;

    // Upsert twice on same (matchId, endpoint) -> single row.
    await svcA.subscribe(userA, {
      matchId,
      endpoint: epActive,
      keys: { p256dh: "p256dh-initial-key-1234", auth: "auth-init-123" },
    });
    await svcA.subscribe(userA, {
      matchId,
      endpoint: epActive,
      keys: { p256dh: "p256dh-updated-key-1234", auth: "auth-upd-1234" },
    });
    await svcB.subscribe(userB, {
      matchId,
      endpoint: epExpired,
      keys: { p256dh: "p256dh-expired-key-1234", auth: "auth-exp-1234" },
    });

    const countRes = await client.pool.query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM push_subscriptions WHERE match_id = $1",
      [matchId],
    );
    expect(Number(countRes.rows[0]?.count)).toBe(2);

    // User B cannot delete User A's subscription.
    expect(await svcB.unsubscribe(userB, epActive, matchId)).toBe(0);

    // Two instances race on the same wicket (matchId, seq=7).
    const [rA, rB] = await Promise.all([
      svcA.notifyWicket({
        matchId,
        seq: 7,
        batterName: "R. Menon",
        bowlerName: "T. Iqbal",
        inningsNumber: 1,
        overNumber: 1,
        legalBallInOver: 5,
      }),
      svcB.notifyWicket({
        matchId,
        seq: 7,
        batterName: "R. Menon",
        bowlerName: "T. Iqbal",
        inningsNumber: 1,
        overNumber: 1,
        legalBallInOver: 5,
      }),
    ]);

    expect(send).toHaveBeenCalledTimes(2); // 1 active + 1 expired total, NOT 4!
    expect(rA.sent + rB.sent).toBe(1);
    expect(rA.pruned + rB.pruned).toBe(1);

    // Expired subscription was automatically deleted from PostgreSQL.
    expect((await svcA.getPublicStatus(userB, matchId)).subscribed).toBe(false);
    expect((await svcA.getPublicStatus(userA, matchId)).subscribed).toBe(true);
  });
});
