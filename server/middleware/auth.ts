import crypto from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";
import type { NextFunction, Request, Response } from "express";
import { getDb, isPostgresActive, schema } from "../../db/index.js";
import { getMemoryStore } from "../../db/memory-store.js";
import { SEED_USERS } from "../../db/seed-data.js";
import type { AuthProviderMode, User, UserGender, UserRole } from "../../shared/types.js";
import { AppError } from "./error.js";

declare global {
  namespace Express {
    interface Request {
      authUser?: User;
      authProvider?: AuthProviderMode;
    }
  }
}

const DEMO_TOKEN_PREFIX = "demo.";
const SESSION_TOKEN_PREFIX = "sess.";
const DEMO_TOKEN_TTL_SECONDS = 60 * 60 * 24; // 24 jam

export function isDemoAuthEnabled(): boolean {
  return process.env.ENABLE_DEMO_AUTH !== "false";
}

export function isSupabaseAuthConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY)?.trim();
  if (!url || !key) return false;
  if (url.includes("[PROJECT-REF]") || key.includes("your-supabase")) return false;
  return url.startsWith("https://");
}

function getDemoSecret(): string {
  return (
    process.env.DEMO_JWT_SECRET?.trim() ||
    "findit-upnvjt-session-signing-secret-local"
  );
}

let cachedSupabaseClient: SupabaseClient | null = null;
function getSupabaseServerClient(): SupabaseClient | null {
  if (!isSupabaseAuthConfigured()) return null;
  if (!cachedSupabaseClient) {
    const url = process.env.SUPABASE_URL!.trim();
    const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY)!.trim();
    cachedSupabaseClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedSupabaseClient;
}

interface DemoTokenPayload {
  uid: string;
  role: UserRole;
  email: string;
  iat: number;
  exp: number;
}

export function signDemoToken(
  user: User,
  prefix: typeof DEMO_TOKEN_PREFIX | typeof SESSION_TOKEN_PREFIX = DEMO_TOKEN_PREFIX,
): { token: string; expiresAt: string } {
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + DEMO_TOKEN_TTL_SECONDS;
  const payload: DemoTokenPayload = {
    uid: user.uid,
    role: user.role,
    email: user.emailKampus,
    iat,
    exp,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", getDemoSecret())
    .update(encodedPayload)
    .digest("base64url");

  return {
    token: `${prefix}${encodedPayload}.${signature}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function signSessionToken(user: User): { token: string; expiresAt: string } {
  return signDemoToken(user, SESSION_TOKEN_PREFIX);
}

export function verifySignedToken(
  token: string,
  prefix: typeof DEMO_TOKEN_PREFIX | typeof SESSION_TOKEN_PREFIX,
): DemoTokenPayload | null {
  if (!token.startsWith(prefix)) return null;
  const body = token.slice(prefix.length);
  const dotIdx = body.lastIndexOf(".");
  if (dotIdx <= 0) return null;

  const encodedPayload = body.slice(0, dotIdx);
  const providedSig = body.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac("sha256", getDemoSecret())
    .update(encodedPayload)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as DemoTokenPayload;
    if (!parsed.uid || typeof parsed.exp !== "number") return null;
    if (Math.floor(Date.now() / 1000) > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function verifyDemoToken(token: string): DemoTokenPayload | null {
  return verifySignedToken(token, DEMO_TOKEN_PREFIX);
}

export function serializeUserRow(row: typeof schema.users.$inferSelect): User {
  const jk =
    row.jenisKelamin === "PEREMPUAN" || row.jenisKelamin === "LAKI_LAKI"
      ? (row.jenisKelamin as UserGender)
      : null;
  return {
    id: row.id,
    uid: row.uid,
    nama: row.nama,
    npmNim: row.npmNim,
    emailKampus: row.emailKampus,
    jenisKelamin: jk,
    noWa: row.noWa ?? null,
    fakultas: row.fakultas,
    role: row.role as UserRole,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
  };
}

export async function upsertAuthenticatedUser(input: {
  uid: string;
  emailKampus: string;
  nama: string;
  npmNim?: string;
  jenisKelamin?: UserGender | null;
  noWa?: string | null;
  fakultas?: string;
  role?: UserRole;
}): Promise<User> {
  if (await isPostgresActive()) {
    const db = getDb()!;
    const existingByUid = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.uid, input.uid))
      .limit(1);

    if (existingByUid.length > 0) {
      return serializeUserRow(existingByUid[0]);
    }

    const existingByEmail = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.emailKampus, input.emailKampus))
      .limit(1);

    if (existingByEmail.length > 0) {
      const [updated] = await db
        .update(schema.users)
        .set({ uid: input.uid })
        .where(eq(schema.users.id, existingByEmail[0].id))
        .returning();
      return serializeUserRow(updated);
    }

    const [created] = await db
      .insert(schema.users)
      .values({
        uid: input.uid,
        nama: input.nama || input.emailKampus.split("@")[0] || "Pengguna UPNVJT",
        npmNim: input.npmNim || "23081010000",
        emailKampus: input.emailKampus,
        jenisKelamin: input.jenisKelamin ?? null,
        noWa: input.noWa ?? null,
        fakultas: input.fakultas || "Fakultas Ilmu Komputer (FIK)",
        role: input.role ?? "MAHASISWA",
      })
      .returning();

    return serializeUserRow(created);
  }

  return getMemoryStore().upsertUser(input);
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  if (!scheme || scheme.toLowerCase() !== "bearer" || !token) return null;
  return token.trim();
}

async function resolveAuthFromToken(
  token: string,
): Promise<{ user: User; provider: AuthProviderMode } | null> {
  if (token.startsWith(SESSION_TOKEN_PREFIX)) {
    const payload = verifySignedToken(token, SESSION_TOKEN_PREFIX);
    if (!payload) return null;

    if (await isPostgresActive()) {
      const db = getDb()!;
      const [row] = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.uid, payload.uid))
        .limit(1);
      if (!row) return null;
      return { user: serializeUserRow(row), provider: "demo" };
    }

    const memUser = getMemoryStore().getUserByUid(payload.uid);
    if (!memUser) return null;
    return { user: memUser, provider: "demo" };
  }

  if (token.startsWith(DEMO_TOKEN_PREFIX)) {
    if (!isDemoAuthEnabled()) {
      return null;
    }
    const payload = verifyDemoToken(token);
    if (!payload) return null;

    const seedProfile = SEED_USERS.find((u) => u.uid === payload.uid);
    const user = await upsertAuthenticatedUser({
      uid: payload.uid,
      emailKampus: seedProfile?.emailKampus ?? payload.email,
      nama: seedProfile?.nama ?? "Pengguna UPNVJT",
      npmNim: seedProfile?.npmNim ?? "23081010042",
      jenisKelamin: seedProfile?.jenisKelamin ?? null,
      noWa: seedProfile?.noWa ?? null,
      fakultas: seedProfile?.fakultas ?? "Fakultas Ilmu Komputer (FIK)",
      role: seedProfile?.role ?? payload.role,
    });
    return { user, provider: "demo" };
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    return null;
  }

  const sbUser = data.user;
  const meta = (sbUser.user_metadata ?? {}) as Record<string, unknown>;
  // Keamanan Supabase: baca role otorisasi HANYA dari app_metadata (tidak dapat diubah pengguna), BUKAN user_metadata
  const appMeta = (sbUser.app_metadata ?? {}) as Record<string, unknown>;
  const email = sbUser.email || `${sbUser.id}@student.upnjatim.ac.id`;
  const nama =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    email.split("@")[0];
  const npmNim =
    (typeof meta.npm_nim === "string" && meta.npm_nim) || "23081010000";
  const fakultas =
    (typeof meta.fakultas === "string" && meta.fakultas) ||
    "Fakultas Ilmu Komputer (FIK)";
  const rawJk = typeof meta.jenis_kelamin === "string" ? meta.jenis_kelamin : "";
  const jenisKelamin: UserGender | null =
    rawJk === "PEREMPUAN" || rawJk === "LAKI_LAKI" ? rawJk : null;
  const noWa = typeof meta.no_wa === "string" ? meta.no_wa : null;
  const rawRole = typeof appMeta.role === "string" ? appMeta.role.toUpperCase() : "";
  const role: UserRole =
    rawRole === "PETUGAS" || rawRole === "ADMIN" ? rawRole : "MAHASISWA";

  const user = await upsertAuthenticatedUser({
    uid: sbUser.id,
    emailKampus: email,
    nama,
    npmNim,
    jenisKelamin,
    noWa,
    fakultas,
    role,
  });

  return { user, provider: "supabase" };
}

export async function attachOptionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const token = extractBearerToken(req);
    if (token) {
      const resolved = await resolveAuthFromToken(token);
      if (resolved) {
        req.authUser = resolved.user;
        req.authProvider = resolved.provider;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(
        new AppError(
          401,
          "UNAUTHORIZED",
          "Autentikasi diperlukan. Silakan masuk terlebih dahulu.",
        ),
      );
    }

    const resolved = await resolveAuthFromToken(token);
    if (!resolved) {
      return next(
        new AppError(
          401,
          "INVALID_TOKEN",
          "Sesi masuk tidak valid atau sudah kedaluwarsa. Silakan masuk ulang.",
        ),
      );
    }

    req.authUser = resolved.user;
    req.authProvider = resolved.provider;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Middleware kontrol akses berbasis peran (RBAC — Bab 11 Slide 20).
 * Wajib dipasang setelah `requireAuth`.
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.authUser) {
      return next(
        new AppError(
          401,
          "UNAUTHORIZED",
          "Autentikasi diperlukan untuk mengakses layanan administrasi.",
        ),
      );
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      return next(
        new AppError(
          403,
          "FORBIDDEN",
          `Akses ditolak (RBAC). Fitur ini khusus peran ${allowedRoles.join(" / ")}; akun Anda berperan ${req.authUser.role}.`,
        ),
      );
    }
    return next();
  };
}
