import "dotenv/config";
import { resolveDbMode } from "../db/index";
import app from "./app";
import { isDemoAuthEnabled } from "./middleware/auth";

const PORT = Number(process.env.PORT) || 3001;

async function start() {
  const dbMode = await resolveDbMode(true);
  app.listen(PORT, () => {
    console.log(
      `[FindIt UPNVJT API] Berjalan di http://localhost:${PORT} | dbMode=${dbMode} | demoAuth=${isDemoAuthEnabled()}`,
    );
  });
}

start().catch((err) => {
  console.error("[FindIt UPNVJT API] Gagal memulai server lokal:", err);
  process.exit(1);
});
