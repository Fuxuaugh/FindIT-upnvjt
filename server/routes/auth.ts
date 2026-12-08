import crypto from "node:crypto";
import { eq, ilike, or } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb, isPostgresActive, schema } from "../../db/index.js";
import { getMemoryStore } from "../../db/memory-store.js";
import { DEMO_USERS, SEED_USERS } from "../../db/seed-data.js";
import type { AuthMeResponse, AuthSessionResponse } from "../../shared/types.js";
import {
  isDemoAuthEnabled,
  requireAuth,
  serializeUserRow,
  signDemoToken,
  signSessionToken,
  upsertAuthenticatedUser,
} from "../middleware/auth.js";
import { AppError, asyncHandler } from "../middleware/error.js";

function hashUserPassword(plain: string): string {
  const salt = crypto.randomBytes(12).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

function verifyUserPassword(plain: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actualHex = crypto.scryptSync(plain, salt, 32).toString("hex");
  const a = Buffer.from(actualHex, "hex");
  const b = Buffer.from(expectedHex, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const demoLoginSchema = z.object({
  role: z.enum(["MAHASISWA", "PETUGAS", "ADMIN"]),
});

const localLoginSchema = z.object({
  identifier: z.string().trim().min(3, "Masukkan email kampus atau NPM"),
  password: z.string().min(6, "Kata sandi minimal 6 karakter"),
});

const registerSchema = z.object({
  nama: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(160),
  npmNim: z.string().trim().min(5, "NPM/NIM minimal 5 karakter").max(32),
  emailKampus: z.string().trim().email("Format email kampus tidak valid").max(160),
  jenisKelamin: z.enum(["PEREMPUAN", "LAKI_LAKI"]),
  fakultas: z.string().trim().min(2, "Pilih fakultas / unit kerja").max(120),
  noWa: z.string().trim().min(8, "Nomor WhatsApp minimal 8 digit").max(32),
  password: z.string().min(8, "Kata sandi minimal 8 karakter").max(128),
});

const updateProfileSchema = z
  .object({
    nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(160).optional(),
    npmNim: z.string().trim().min(5, "NPM/NIM minimal 5 karakter").max(32).optional(),
    jenisKelamin: z.enum(["PEREMPUAN", "LAKI_LAKI"]).nullable().optional(),
    noWa: z.string().trim().max(32).nullable().optional(),
    fakultas: z.string().trim().min(2).max(120).optional(),
  })
  .refine(
    (v) =>
      v.nama !== undefined ||
      v.npmNim !== undefined ||
      v.jenisKelamin !== undefined ||
      v.noWa !== undefined ||
      v.fakultas !== undefined,
    { message: "Minimal satu kolom profil harus diisi untuk pembaruan." },
  );

export const authRouter = Router();

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const response: AuthMeResponse = {
      user: req.authUser!,
      provider: req.authProvider ?? "demo",
      demoAuthEnabled: isDemoAuthEnabled(),
    };
    res.json(response);
  }),
);

authRouter.patch(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const parsed = updateProfileSchema.parse(req.body);
    const currentUser = req.authUser!;

    if (await isPostgresActive()) {
      const db = getDb()!;
      const updateValues: Partial<typeof schema.users.$inferInsert> = {};
      if (parsed.nama !== undefined) updateValues.nama = parsed.nama;
      if (parsed.npmNim !== undefined) updateValues.npmNim = parsed.npmNim;
      if (parsed.jenisKelamin !== undefined) updateValues.jenisKelamin = parsed.jenisKelamin;
      if (parsed.noWa !== undefined) updateValues.noWa = parsed.noWa;
      if (parsed.fakultas !== undefined) updateValues.fakultas = parsed.fakultas;

      const [updated] = await db
        .update(schema.users)
        .set(updateValues)
        .where(eq(schema.users.id, currentUser.id))
        .returning();

      if (!updated) {
        throw new AppError(404, "USER_NOT_FOUND", "Profil pengguna tidak ditemukan.");
      }
      return res.json({ user: serializeUserRow(updated) });
    }

    const updated = getMemoryStore().updateUserProfile(currentUser.id, parsed);
    return res.json({ user: updated });
  }),
);

/**
 * POST /api/auth/register
 * Registrasi akun civitas kampus baru — tersimpan persisten di PostgreSQL (password_hash scrypt).
 */
authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.parse(req.body);

    if (await isPostgresActive()) {
      const db = getDb()!;
      const normalizedEmail = parsed.emailKampus.trim().toLowerCase();
      const normalizedNpm = parsed.npmNim.trim();

      const existing = await db
        .select({
          id: schema.users.id,
          emailKampus: schema.users.emailKampus,
          npmNim: schema.users.npmNim,
        })
        .from(schema.users)
        .where(
          or(
            ilike(schema.users.emailKampus, normalizedEmail),
            eq(schema.users.npmNim, normalizedNpm),
          ),
        )
        .limit(1);

      if (existing.length > 0) {
        if (existing[0].emailKampus.toLowerCase() === normalizedEmail) {
          throw new AppError(
            409,
            "EMAIL_ALREADY_REGISTERED",
            "Email kampus ini sudah terdaftar. Silakan masuk menggunakan akun Anda.",
          );
        }
        throw new AppError(
          409,
          "NPM_ALREADY_REGISTERED",
          "NPM/NIM ini sudah terdaftar pada akun FindIt lain.",
        );
      }

      const uid = `civitas-${crypto.randomBytes(6).toString("hex")}`;
      const passwordHash = hashUserPassword(parsed.password);

      const [created] = await db
        .insert(schema.users)
        .values({
          uid,
          nama: parsed.nama.trim(),
          npmNim: normalizedNpm,
          emailKampus: normalizedEmail,
          jenisKelamin: parsed.jenisKelamin,
          noWa: parsed.noWa.trim(),
          fakultas: parsed.fakultas.trim(),
          role: "MAHASISWA",
          passwordHash,
        })
        .returning();

      const user = serializeUserRow(created);
      const { token, expiresAt } = signSessionToken(user);
      const response: AuthSessionResponse = {
        token,
        provider: "demo",
        user,
        expiresAt,
      };
      return res.status(201).json(response);
    }

    const user = getMemoryStore().registerLocalUser(parsed);
    const { token, expiresAt } = signSessionToken(user);
    const response: AuthSessionResponse = {
      token,
      provider: "demo",
      user,
      expiresAt,
    };
    return res.status(201).json(response);
  }),
);

/**
 * POST /api/auth/login
 * Masuk menggunakan Email Kampus atau NPM + Kata Sandi (stateless di Vercel + Supabase PostgreSQL).
 */
authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const parsed = localLoginSchema.parse(req.body);

    if (await isPostgresActive()) {
      const db = getDb()!;
      const trimmed = parsed.identifier.trim();
      const [row] = await db
        .select()
        .from(schema.users)
        .where(
          or(
            ilike(schema.users.emailKampus, trimmed),
            eq(schema.users.npmNim, trimmed),
          ),
        )
        .limit(1);

      if (!row || !row.passwordHash) {
        throw new AppError(
          401,
          "INVALID_CREDENTIALS",
          "Email kampus/NPM atau kata sandi tidak sesuai.",
        );
      }

      if (!verifyUserPassword(parsed.password, row.passwordHash)) {
        throw new AppError(
          401,
          "INVALID_CREDENTIALS",
          "Email kampus/NPM atau kata sandi tidak sesuai.",
        );
      }

      const user = serializeUserRow(row);
      const { token, expiresAt } = signSessionToken(user);
      const response: AuthSessionResponse = {
        token,
        provider: "demo",
        user,
        expiresAt,
      };
      return res.json(response);
    }

    const user = getMemoryStore().authenticateLocalUser(
      parsed.identifier,
      parsed.password,
    );
    const { token, expiresAt } = signSessionToken(user);
    const response: AuthSessionResponse = {
      token,
      provider: "demo",
      user,
      expiresAt,
    };
    return res.json(response);
  }),
);

/**
 * POST /api/auth/demo-login
 * Mode masuk cepat untuk pengujian lokal/demo (terkontrol via ENABLE_DEMO_AUTH).
 */
authRouter.post(
  "/demo-login",
  asyncHandler(async (req, res) => {
    if (!isDemoAuthEnabled()) {
      throw new AppError(
        403,
        "DEMO_AUTH_DISABLED",
        "Mode Masuk Cepat dinonaktifkan pada lingkungan ini. Gunakan email kampus atau Google UPNVJT.",
      );
    }

    const { role } = demoLoginSchema.parse(req.body);
    const targetUid =
      role === "ADMIN"
        ? DEMO_USERS.ADMIN_UID
        : role === "PETUGAS"
          ? DEMO_USERS.PETUGAS_UID
          : DEMO_USERS.MAHASISWA_UID;
    const seedProfile = SEED_USERS.find((u) => u.uid === targetUid)!;

    const user = await upsertAuthenticatedUser({
      uid: seedProfile.uid,
      emailKampus: seedProfile.emailKampus,
      nama: seedProfile.nama,
      npmNim: seedProfile.npmNim,
      jenisKelamin: seedProfile.jenisKelamin,
      noWa: seedProfile.noWa,
      fakultas: seedProfile.fakultas,
      role: seedProfile.role,
    });

    const { token, expiresAt } = signDemoToken(user);
    const response: AuthSessionResponse = {
      token,
      provider: "demo",
      user,
      expiresAt,
    };

    res.json(response);
  }),
);
