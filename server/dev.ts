import "dotenv/config";
import { resolveDbMode } from "../db/index.js";
import app from "./app.js";
import { isDemoAuthEnabled } from "./middleware/auth.js";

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
