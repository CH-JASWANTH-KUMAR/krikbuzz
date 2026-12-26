import type { DatabaseClient } from "@krikbuzz/database";
import { z } from "zod";

export const followKindSchema = z.enum(["team", "player", "competition", "match"]);
export type FollowKind = z.infer<typeof followKindSchema>;

export const followItemSchema = z.object({
  kind: followKindSchema,
  entityId: z.string().min(1).max(160),
  label: z.string().min(1).max(160),
});
export type FollowItem = z.infer<typeof followItemSchema>;

export interface StoredFollow extends FollowItem {
  createdAt: string;
}

export interface UserFollowsStore {
  list(userId: string): Promise<StoredFollow[]>;
  add(userId: string, item: FollowItem): Promise<StoredFollow>;
  remove(userId: string, kind: FollowKind, entityId: string): Promise<number>;
  sync(userId: string, items: FollowItem[]): Promise<StoredFollow[]>;
}

export class InMemoryUserFollowsStore implements UserFollowsStore {
  private readonly rows = new Map<string, StoredFollow>();

  list(userId: string): Promise<StoredFollow[]> {
    const prefix = `${userId}::`;
    const result: StoredFollow[] = [];
    for (const [k, v] of this.rows.entries()) {
      if (k.startsWith(prefix)) result.push(v);
    }
    return Promise.resolve(result);
  }

  add(userId: string, item: FollowItem): Promise<StoredFollow> {
    const key = `${userId}::${item.kind}::${item.entityId}`;
    const existing = this.rows.get(key);
    if (existing) return Promise.resolve(existing);
    const created: StoredFollow = { ...item, createdAt: new Date().toISOString() };
    this.rows.set(key, created);
    return Promise.resolve(created);
  }

  remove(userId: string, kind: FollowKind, entityId: string): Promise<number> {
    const key = `${userId}::${kind}::${entityId}`;
    return Promise.resolve(this.rows.delete(key) ? 1 : 0);
  }

  async sync(userId: string, items: FollowItem[]): Promise<StoredFollow[]> {
    for (const item of items) {
      await this.add(userId, item);
    }
    return this.list(userId);
  }
}

export class PostgresUserFollowsStore implements UserFollowsStore {
  constructor(private readonly pool: DatabaseClient["pool"]) {}

  async list(userId: string): Promise<StoredFollow[]> {
    const res = await this.pool.query<{
      kind: FollowKind;
      entity_id: string;
      label: string;
      created_at: Date;
    }>(
      "SELECT kind, entity_id, label, created_at FROM user_follows WHERE user_id = $1 ORDER BY created_at ASC",
      [userId],
    );
    return res.rows.map((r) => ({
      kind: r.kind,
      entityId: r.entity_id,
      label: r.label,
      createdAt: r.created_at.toISOString(),
    }));
  }

  async add(userId: string, item: FollowItem): Promise<StoredFollow> {
    const res = await this.pool.query<{
      kind: FollowKind;
      entity_id: string;
      label: string;
      created_at: Date;
    }>(
      `INSERT INTO user_follows (user_id, kind, entity_id, label)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, kind, entity_id)
       DO UPDATE SET label = EXCLUDED.label
       RETURNING kind, entity_id, label, created_at`,
      [userId, item.kind, item.entityId, item.label],
    );
    const r = res.rows[0]!;
    return {
      kind: r.kind,
      entityId: r.entity_id,
      label: r.label,
      createdAt: r.created_at.toISOString(),
    };
  }

  async remove(userId: string, kind: FollowKind, entityId: string): Promise<number> {
    const res = await this.pool.query(
      "DELETE FROM user_follows WHERE user_id = $1 AND kind = $2 AND entity_id = $3",
      [userId, kind, entityId],
    );
    return Number(res.rowCount ?? 0);
  }

  async sync(userId: string, items: FollowItem[]): Promise<StoredFollow[]> {
    for (const item of items) {
      await this.pool.query(
        `INSERT INTO user_follows (user_id, kind, entity_id, label)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, kind, entity_id) DO NOTHING`,
        [userId, item.kind, item.entityId, item.label],
      );
    }
    return this.list(userId);
  }
}
