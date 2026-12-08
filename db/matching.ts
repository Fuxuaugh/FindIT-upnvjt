import type { ItemPublic, Location, SuggestedMatch } from "../shared/types.js";

const STOPWORDS = new Set([
  "di",
  "ke",
  "dari",
  "dan",
  "atau",
  "yang",
  "pada",
  "untuk",
  "dengan",
  "dekat",
  "sekitar",
  "dalam",
  "atas",
  "bawah",
  "area",
  "ruang",
  "gedung",
  "kampus",
  "barang",
  "milik",
  "saya",
  "tertinggal",
  "ditemukan",
  "hilang",
  "temuan",
  "upnvjt",
  "lantai",
  "lt",
  "meja",
  "kursi",
]);

function extractTokens(item: ItemPublic): Set<string> {
  const attrValues = Object.values(item.atributKhusus ?? {})
    .filter((v) => v !== null && v !== undefined && typeof v !== "boolean")
    .map((v) => String(v))
    .join(" ");

  const raw = `${item.namaBarang} ${item.deskripsiPublik} ${attrValues}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ");

  const tokens = new Set<string>();
  for (const word of raw.split(/\s+/)) {
    if (word.length >= 3 && !STOPWORDS.has(word)) {
      tokens.add(word);
    }
  }
  return tokens;
}

/**
 * Algoritma Suggested Matches antar laporan HILANG dan TEMUAN.
 * Menggunakan kombinasi kategori, lokasi/zona fakultas, kemiripan kata kunci, dan kedekatan waktu.
 */
export function computeSuggestedMatches(
  target: ItemPublic,
  candidates: ItemPublic[],
  locationMap: Map<number, Location>,
  limit = 5,
): SuggestedMatch[] {
  const targetTokens = extractTokens(target);
  const targetLocation = target.location ?? locationMap.get(target.locationId);
  const targetTime = new Date(target.waktuKejadian).getTime();

  const matches: SuggestedMatch[] = [];

  for (const candidate of candidates) {
    if (candidate.id === target.id) continue;
    if (candidate.tipe === target.tipe) continue;
    if (candidate.status === "RETURNED") continue;

    let score = 0;
    const reasons: string[] = [];

    // 1. Kecocokan kategori (bobot 40)
    if (candidate.kategori === target.kategori) {
      score += 40;
      reasons.push(`Kategori sama (${candidate.kategori})`);
    }

    // 2. Kecocokan gedung / zona fakultas (bobot 25 / 12)
    const candLocation = candidate.location ?? locationMap.get(candidate.locationId);
    if (candidate.locationId === target.locationId) {
      score += 25;
      reasons.push(`Gedung sama (${candLocation?.kodeGedung ?? "Lokasi"})`);
    } else if (
      targetLocation &&
      candLocation &&
      targetLocation.fakultasZona === candLocation.fakultasZona
    ) {
      score += 12;
      reasons.push(`Zona fakultas sama (${candLocation.fakultasZona})`);
    }

    // 3. Kemiripan kata kunci nama, deskripsi, dan atribut JSONB (bobot hingga 25)
    const candTokens = extractTokens(candidate);
    const sharedWords: string[] = [];
    for (const token of targetTokens) {
      if (candTokens.has(token)) {
        sharedWords.push(token);
      }
    }

    if (sharedWords.length > 0) {
      const overlapPoints = Math.min(25, sharedWords.length * 8);
      score += overlapPoints;
      reasons.push(`Kata kunci cocok: ${sharedWords.slice(0, 3).join(", ")}`);
    }

    // 4. Kedekatan waktu kejadian (bobot hingga 10)
    const candTime = new Date(candidate.waktuKejadian).getTime();
    const diffHours = Math.abs(targetTime - candTime) / (1000 * 60 * 60);
    if (diffHours <= 48) {
      score += 10;
      reasons.push("Waktu kejadian dalam rentang 48 jam");
    } else if (diffHours <= 168) {
      score += 6;
      reasons.push("Waktu kejadian dalam minggu yang sama");
    } else if (diffHours <= 720) {
      score += 3;
    }

    // Minimal harus cocok kategori atau punya kata kunci kuat + skor >= 45
    if (score >= 45) {
      matches.push({
        item: candidate,
        score: Math.min(100, score),
        reasons,
      });
    }
  }

  return matches
    .sort((a, b) => b.score - a.score || b.item.id - a.item.id)
    .slice(0, limit);
}
