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

const updateProfileSchema = z
  .object({
    nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(160).optional(),
    npmNim: z
      .string()
      .trim()
      .min(5, "NPM/NIM minimal 5 karakter")
      .max(32)
      .optional(),
    noWa: z
      .string()
      .trim()
      .max(32)
      .nullable()
      .optional(),
    fakultas: z.string().trim().min(2).max(120).optional(),
  })
  .refine(
    (v) =>
      v.nama !== undefined ||
      v.npmNim !== undefined ||
      v.noWa !== undefined ||
      v.fakultas !== undefined,
    { message: "Minimal satu kolom profil harus diisi untuk pembaruan." },
  );

export const authRouter = Router();

/**
 * GET /api/auth/me
 * Mengembalikan profil pengguna terautentikasi saat ini (Supabase JWT atau Demo Token).
 */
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

/**
 * PATCH /api/auth/profile
 * Melengkapi atau memperbarui profil kampus (nama, NPM/NIM, No WA, Fakultas).
 */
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
 * POST /api/auth/demo-login
 * Dev/Demo Quick-Login untuk peran MAHASISWA & PETUGAS (terkontrol via ENABLE_DEMO_AUTH).
 */
authRouter.post(
  "/demo-login",
  asyncHandler(async (req, res) => {
    if (!isDemoAuthEnabled()) {
      throw new AppError(
        403,
        "DEMO_AUTH_DISABLED",
        "Mode Demo Quick-Login dinonaktifkan pada lingkungan ini. Gunakan Supabase Auth.",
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
