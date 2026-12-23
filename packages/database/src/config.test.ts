import { describe, expect, it } from "vitest";
import { parseDatabaseConfig } from "./config.js";

describe("@krikbuzz/database connection config parsing", () => {
  it("accepts a valid postgresql:// URL and trims surrounding whitespace", () => {
    const result = parseDatabaseConfig("  postgresql://user:pass@localhost:5432/krikbuzz  ");
    expect(result.connectionString).toBe("postgresql://user:pass@localhost:5432/krikbuzz");
  });

  it("accepts a valid postgres:// URL", () => {
    const result = parseDatabaseConfig("postgres://db.example.com:6543/postgres?sslmode=require");
    expect(result.connectionString).toBe("postgres://db.example.com:6543/postgres?sslmode=require");
  });

  it("rejects missing or empty connection strings", () => {
    expect(() => parseDatabaseConfig(undefined)).toThrow(/required/i);
    expect(() => parseDatabaseConfig("")).toThrow(/required/i);
    expect(() => parseDatabaseConfig("   ")).toThrow(/required/i);
  });

  it("rejects malformed URLs", () => {
    expect(() => parseDatabaseConfig("not-a-valid-url")).toThrow(/valid PostgreSQL/i);
  });

  it("rejects non-Postgres protocols", () => {
    expect(() => parseDatabaseConfig("mysql://localhost:3306/krikbuzz")).toThrow(/protocol/i);
    expect(() => parseDatabaseConfig("https://example.com/db")).toThrow(/protocol/i);
  });

  it("rejects URLs missing a database name", () => {
    expect(() => parseDatabaseConfig("postgresql://localhost:5432")).toThrow(/database name/i);
    expect(() => parseDatabaseConfig("postgresql://localhost:5432/")).toThrow(/database name/i);
  });
});
