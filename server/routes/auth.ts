import { eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb, isPostgresActive, schema } from "../../db/index";
import { getMemoryStore } from "../../db/memory-store";
import { DEMO_USERS, SEED_USERS } from "../../db/seed-data";
import type { AuthMeResponse, AuthSessionResponse } from "../../shared/types";
import {
  isDemoAuthEnabled,
  requireAuth,
  serializeUserRow,
  signDemoToken,
  upsertAuthenticatedUser,
} from "../middleware/auth";
import { AppError, asyncHandler } from "../middleware/error";

const demoLoginSchema = z.object({
  role: z.enum(["MAHASISWA", "PETUGAS"]),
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
 * Registrasi akun civitas kampus baru (Nama, NPM/NIM, Email Kampus, Jenis Kelamin, Fakultas, WA, Sandi).
 */
authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.parse(req.body);
    const user = getMemoryStore().registerLocalUser(parsed);

    // Bila PostgreSQL aktif, sinkronkan profil pengguna baru ke tabel users
    if (await isPostgresActive()) {
      const synced = await upsertAuthenticatedUser({
        uid: user.uid,
        emailKampus: user.emailKampus,
        nama: user.nama,
        npmNim: user.npmNim,
        jenisKelamin: user.jenisKelamin,
        noWa: user.noWa,
        fakultas: user.fakultas,
        role: user.role,
      });
      const { token, expiresAt } = signDemoToken(synced);
      const response: AuthSessionResponse = {
        token,
        provider: "demo",
        user: synced,
        expiresAt,
      };
      return res.status(201).json(response);
    }

    const { token, expiresAt } = signDemoToken(user);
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
 * Masuk menggunakan Email Kampus atau NPM + Kata Sandi.
 */
authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const parsed = localLoginSchema.parse(req.body);
    const user = getMemoryStore().authenticateLocalUser(
      parsed.identifier,
      parsed.password,
    );

    const resolvedUser = (await isPostgresActive())
      ? await upsertAuthenticatedUser({
          uid: user.uid,
          emailKampus: user.emailKampus,
          nama: user.nama,
          npmNim: user.npmNim,
          jenisKelamin: user.jenisKelamin,
          noWa: user.noWa,
          fakultas: user.fakultas,
          role: user.role,
        })
      : user;

    const { token, expiresAt } = signDemoToken(resolvedUser);
    const response: AuthSessionResponse = {
      token,
      provider: "demo",
      user: resolvedUser,
      expiresAt,
    };
    res.json(response);
  }),
);

/**
 * POST /api/auth/demo-login
 * Mode masuk cepat untuk pengujian lokal (terkontrol via ENABLE_DEMO_AUTH).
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
      role === "PETUGAS" ? DEMO_USERS.PETUGAS_UID : DEMO_USERS.MAHASISWA_UID;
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
