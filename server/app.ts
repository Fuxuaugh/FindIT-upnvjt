import "dotenv/config";
import cors from "cors";
import express from "express";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { adminRouter } from "./routes/admin.js";
import { authRouter } from "./routes/auth.js";
import { portalRouter } from "./routes/portal.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(
    cors({
      origin: true,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "2mb" }));

  // Router Autentikasi (Supabase Auth JWT, Registrasi, Masuk, Profil & Demo Quick-Login)
  app.use("/api/auth", authRouter);

  // Router Dasbor Admin & Analitik (Wajib RBAC: PETUGAS / ADMIN)
  app.use("/api/admin", adminRouter);

  // Router Portal Operasional Lost & Found (Health, Metrics, Locations, Items, Claims)
  app.use("/api", portalRouter);

  // Handler 404 untuk endpoint /api yang tidak terdaftar & Two-Layer Error Handling
  app.use("/api", notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
