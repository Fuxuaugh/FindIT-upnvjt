import "dotenv/config";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import type { DbMode } from "../shared/types.js";
import * as schema from "./schema.js";

const { Pool } = pg;

export type FindItDb = NodePgDatabase<typeof schema>;

declare global {
  // Singleton pool cache untuk Vercel Serverless warm instances & tsx watch
  // eslint-disable-next-line no-var
  var __finditPgPool: pg.Pool | undefined;
  // eslint-disable-next-line no-var
  var __finditDrizzleDb: FindItDb | undefined;
}

function isPlaceholderUrl(url: string): boolean {
  return (
    url.includes("[PROJECT-REF]") ||
    url.includes("[PASSWORD]") ||
    url.includes("your-")
  );
}

export function hasConfiguredDatabaseUrl(): boolean {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return false;
  if (isPlaceholderUrl(raw)) return false;
  return raw.startsWith("postgres://") || raw.startsWith("postgresql://");
}

function shouldUseSsl(connectionString: string): boolean | { rejectUnauthorized: boolean } {
  const lower = connectionString.toLowerCase();
  if (
    lower.includes("sslmode=disable") ||
    lower.includes("@localhost") ||
    lower.includes("@127.0.0.1")
  ) {
    return false;
  }
  return { rejectUnauthorized: false };
}

export function getPool(): pg.Pool | null {
  if (!hasConfiguredDatabaseUrl()) {
    return null;
  }

  if (!globalThis.__finditPgPool) {
    const connectionString = process.env.DATABASE_URL!.trim();
    globalThis.__finditPgPool = new Pool({
      connectionString,
      max: 5, // Ramah batas koneksi serverless Vercel + Supabase Supavisor Pooler
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 6_000,
      ssl: shouldUseSsl(connectionString),
    });

    globalThis.__finditPgPool.on("error", (err) => {
      console.error("[FindIt DB Pool] Unexpected idle client error:", err.message);
    });
  }

  return globalThis.__finditPgPool;
}

export function getDb(): FindItDb | null {
  const pool = getPool();
  if (!pool) return null;

  if (!globalThis.__finditDrizzleDb) {
    globalThis.__finditDrizzleDb = drizzle(pool, { schema });
  }
  return globalThis.__finditDrizzleDb;
}

let cachedMode: DbMode | null = null;
let lastCheckedAt = 0;
const HEALTH_CACHE_TTL_MS = 30_000;

/**
 * Mengembalikan mode database terakhir yang diketahui secara sinkron.
 */
export function getDbMode(): DbMode {
  if (!hasConfiguredDatabaseUrl()) {
    return "memory";
  }
  return cachedMode ?? "postgres";
}

/**
 * Memverifikasi konektivitas PostgreSQL (dengan cache 30 detik agar ringan di serverless).
 * Jika DATABASE_URL belum diisi atau Supabase tidak terjangkau, aplikasi otomatis
 * beroperasi dengan in-memory store transaksional penuh.
 */
export async function resolveDbMode(forceCheck = false): Promise<DbMode> {
  if (!hasConfiguredDatabaseUrl()) {
    cachedMode = "memory";
    return "memory";
  }

  const now = Date.now();
  if (!forceCheck && cachedMode && now - lastCheckedAt < HEALTH_CACHE_TTL_MS) {
    return cachedMode;
  }

  const pool = getPool();
  if (!pool) {
    cachedMode = "memory";
    lastCheckedAt = now;
    return "memory";
  }

  try {
    await pool.query("SELECT 1");
    cachedMode = "postgres";
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown connection error";
    console.warn(
      `[FindIt DB] PostgreSQL tidak terjangkau (${message}); beralih ke in-memory transactional store.`,
    );
    cachedMode = "memory";
  }

  lastCheckedAt = now;
  return cachedMode;
}

export async function isPostgresActive(): Promise<boolean> {
  return (await resolveDbMode()) === "postgres";
}

export { schema };
