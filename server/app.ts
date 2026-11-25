import "dotenv/config";
import cors from "cors";
import express from "express";
import { errorHandler, notFoundHandler } from "./middleware/error";
import { authRouter } from "./routes/auth";
import { portalRouter } from "./routes/portal";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(
    cors({
      origin: true,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));

  // Router Autentikasi (Supabase Auth JWT + Dev/Demo Quick-Login)
  app.use("/api/auth", authRouter);

  // Router Portal Operasional OLTP (Health, Metrics, Locations, Items, Claims, WAL)
  app.use("/api", portalRouter);

  // Titik ekstensi Router Lab Basis Data Lanjut (Wave 2: lab-core & lab-analytics)
  // - /api/lab/wal, /api/lab/explain, /api/lab/stats
  // - /api/lab/olap, /api/lab/advanced

  // Handler 404 untuk endpoint /api yang tidak terdaftar & Two-Layer Error Handling
  app.use("/api", notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
