import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

let schemaReady: Promise<void> | null = null;

/**
 * Adds columns introduced after the first migration (drizzle/0001_deliverables.sql), once per server process.
 * Every statement is idempotent, so an already migrated database is untouched.
 */
export function ensureSchema(): Promise<void> {
  if (!isNeonConfigured()) return Promise.resolve();
  schemaReady ??= (async () => {
    const sql = neon(process.env.DATABASE_URL!.trim());
    await sql`ALTER TABLE approvals ADD COLUMN IF NOT EXISTS artifact jsonb`;
    await sql`ALTER TABLE missions ADD COLUMN IF NOT EXISTS direct_agent_id text`;
    await sql`ALTER TABLE approvals ADD COLUMN IF NOT EXISTS scheduled_for timestamptz`;
  })().catch((err) => {
    schemaReady = null;
    throw err;
  });
  return schemaReady;
}

let cachedDb: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function isNeonConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && url.startsWith("postgres"));
}

export function getNeonDb() {
  if (!isNeonConfigured()) {
    return null;
  }
  if (!cachedDb) {
    const sql = neon(process.env.DATABASE_URL!.trim());
    cachedDb = drizzle(sql, { schema });
  }
  return cachedDb;
}
