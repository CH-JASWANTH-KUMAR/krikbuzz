import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { parseDatabaseConfig } from "./config.js";
import * as schema from "./schema/index.js";

export type DatabaseClient = ReturnType<typeof createDatabaseClient>;

/**
 * Creates a Drizzle PostgreSQL client lazily using the provided connection string.
 * Validates configuration first and never opens a connection during module import.
 */
export function createDatabaseClient(connectionString: string) {
  const config = parseDatabaseConfig(connectionString);
  const pool = new Pool({ connectionString: config.connectionString });
  const db = drizzle(pool, { schema });
  return { pool, db };
}

export * from "./config.js";
export * from "./schema/index.js";
export * from "./relations/index.js";
