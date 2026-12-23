export interface DatabaseConnectionConfig {
  connectionString: string;
}

const VALID_POSTGRES_PROTOCOLS = new Set(["postgres:", "postgresql:"]);

/**
 * Validates and normalizes a PostgreSQL connection string without opening a network connection.
 */
export function parseDatabaseConfig(rawUrl: string | undefined): DatabaseConnectionConfig {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    throw new Error("DATABASE_URL is required and cannot be empty.");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }

  if (!VALID_POSTGRES_PROTOCOLS.has(parsed.protocol)) {
    throw new Error("DATABASE_URL must use the postgres:// or postgresql:// protocol.");
  }

  if (!parsed.hostname) {
    throw new Error("DATABASE_URL must include a hostname.");
  }

  if (!parsed.pathname || parsed.pathname === "/") {
    throw new Error("DATABASE_URL must include a database name.");
  }

  return { connectionString: trimmed };
}
