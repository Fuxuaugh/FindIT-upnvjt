import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  type AdminExportFormat,
  type AdminExportPreviewResponse,
  type ItemCategory,
  type ItemStatus,
  type ItemType,
  type Location,
} from "../../../shared/types";
import { api } from "../../lib/api";
import { Button } from "../../components/ui/Button";
import {
  InlineErrorBanner,
  SkeletonRows,
  useToast,
} from "../../components/ui/FeedbackStates";

export default function AdminExportPage() {
  const toast = useToast();
  const [locations, setLocations] = useState<Location[]>([]);
  const [kodeGedung, setKodeGedung] = useState("");
  const [kategori, setKategori] = useState<ItemCategory | "">("");
  const [tipe, setTipe] = useState<ItemType | "">("");
  const [status, setStatus] = useState<ItemStatus | "">("");

  const [preview, setPreview] = useState<AdminExportPreviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<AdminExportFormat | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .getLocations()
      .then((res) => {
        if (active) setLocations(res.locations);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadPreview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminExportPreview({
        kodeGedung: kodeGedung || undefined,
        kategori: kategori || undefined,
        tipe: tipe || undefined,
        status: status || undefined,
      });
      setPreview(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyusun pratinjau XML.",
      );
    } finally {
      setLoading(false);
    }
  }, [kodeGedung, kategori, tipe, status]);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  const handleDownload = async (format: AdminExportFormat) => {
    setDownloading(format);
    try {
      const result = await api.downloadAdminExport({
        format,
        kodeGedung: kodeGedung || undefined,
        kategori: kategori || undefined,
        tipe: tipe || undefined,
        status: status || undefined,
      });
      toast.success(
        `Berhasil mengunduh ${format.toUpperCase()}`,
        `${result.filename} (${Math.max(1, Math.round(result.sizeBytes / 1024))} KB)`,
      );
    } catch (err) {
      toast.error(
        "Gagal mengunduh laporan",
        err instanceof Error ? err.message : "Terjadi kesalahan saat ekspor.",
      );
    } finally {
      setDownloading(null);
    }
  };

  const handleCopyXml = async () => {
    if (!preview?.xmlPreview) return;
    try {
      await navigator.clipboard.writeText(preview.xmlPreview);
      setCopied(true);
      toast.info("XML disalin", "Pratinjau dokumen XML disalin ke clipboard.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Gagal menyalin", "Browser membatasi akses clipboard.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[28px]">
            Arsip &amp; Ekspor Laporan (SQL/XML · CSV · JSON)
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Terbitkan rekap arsip barang kampus langsung dari PostgreSQL memakai{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              XMLELEMENT
            </code>
            ,{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              XMLATTRIBUTES
            </code>
            ,{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              XMLFOREST
            </code>
            , dan{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              XMLAGG
            </code>
            .
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          loading={loading}
          onClick={() => void loadPreview()}
        >
          Perbarui Pratinjau
        </Button>
      </section>

      {/* Banner Kepatuhan Privasi UU PDP */}
      <section className="flex items-start gap-3 rounded-[var(--radius-card)] border border-[var(--status-returned-border)] bg-[var(--status-returned-bg)] px-4 py-3.5 text-[13px] text-[var(--status-returned)]">
        <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0" />
        <div>
          <p className="font-semibold">
            Kepatuhan Privasi UU PDP No. 27 Tahun 2022
          </p>
          <p className="mt-0.5 opacity-90">
            Seluruh berkas ekspor secara otomatis menyaring kolom sensitif (
            <code>jawaban_rahasia_hash</code>, <code>password_hash</code>, dan nomor WhatsApp pribadi pelapor/pengklaim).
          </p>
        </div>
      </section>

      {/* Filter & Tombol Unduh */}
      <section className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)] space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="exp-gedung"
              className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
            >
              Gedung Kampus
            </label>
            <select
              id="exp-gedung"
              value={kodeGedung}
              onChange={(e) => setKodeGedung(e.target.value)}
              className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
            >
              <option value="">Semua 9 Gedung</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.kodeGedung}>
                  {loc.kodeGedung} — {loc.namaGedung}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="exp-kategori"
              className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
            >
              Kategori
            </label>
            <select
              id="exp-kategori"
              value={kategori}
              onChange={(e) => setKategori(e.target.value as ItemCategory | "")}
              className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
            >
              <option value="">Semua Kategori</option>
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="exp-tipe"
              className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
            >
              Tipe Laporan
            </label>
            <select
              id="exp-tipe"
              value={tipe}
              onChange={(e) => setTipe(e.target.value as ItemType | "")}
              className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
            >
              <option value="">Semua Tipe</option>
              <option value="HILANG">Hilang</option>
              <option value="TEMUAN">Temuan</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="exp-status"
              className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
            >
              Status Barang
            </label>
            <select
              id="exp-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ItemStatus | "")}
              className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
            >
              <option value="">Semua Status</option>
              {ITEM_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-[var(--text-secondary)] tabular-nums">
            Total rekaman siap ekspor:{" "}
            <strong className="text-[var(--text-primary)]">
              {preview?.totalRows ?? 0} barang
            </strong>{" "}
            {preview && (
              <span className="text-[var(--text-muted)]">
                ({preview.sqlXmlUsed ? "Generator SQL/XML PostgreSQL" : "Generator In-Memory"})
              </span>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="md"
              leftIcon={<FileCode2 className="h-4 w-4" />}
              rightIcon={<Download className="h-3.5 w-3.5" />}
              loading={downloading === "xml"}
              onClick={() => void handleDownload("xml")}
            >
              Unduh XML
            </Button>
            <Button
              variant="secondary"
              size="md"
              leftIcon={<FileSpreadsheet className="h-4 w-4" />}
              loading={downloading === "csv"}
              onClick={() => void handleDownload("csv")}
            >
              Unduh CSV
            </Button>
            <Button
              variant="secondary"
              size="md"
              leftIcon={<FileJson className="h-4 w-4" />}
              loading={downloading === "json"}
              onClick={() => void handleDownload("json")}
            >
              Unduh JSON
            </Button>
          </div>
        </div>
      </section>

      {error && (
        <InlineErrorBanner
          title="Gagal memuat pratinjau ekspor"
          message={error}
          onRetry={() => void loadPreview()}
        />
      )}

      {/* Pratinjau XML Live */}
      {loading && !preview ? (
        <SkeletonRows rows={6} columns={2} label="Menyusun dokumen XML..." />
      ) : preview ? (
        <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-5 py-3.5">
            <div>
              <h2 className="font-display text-[16px] font-bold text-[var(--text-primary)]">
                Pratinjau Dokumen XML (12 Barang Terbaru)
              </h2>
              <p className="text-[12px] text-[var(--text-muted)]">
                Dokumen well-formed berakar tunggal <code>&lt;laporan_findit_upnvjt&gt;</code>
              </p>
            </div>

            <Button
              variant="secondary"
              size="sm"
              leftIcon={
                copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />
              }
              onClick={() => void handleCopyXml()}
            >
              {copied ? "Disalin" : "Salin XML"}
            </Button>
          </div>

          <pre
            data-lenis-prevent
            className="max-h-[420px] overflow-auto bg-[var(--bg-ink-card)] p-5 text-[12px] leading-relaxed text-[var(--text-on-ink)] font-mono-data"
          >
            {preview.xmlPreview}
          </pre>

          <details className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-5 py-3">
            <summary className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text-secondary)] cursor-pointer select-none">
              <Code2 className="h-3.5 w-3.5" />
              <span>Lihat Query SQL/XML PostgreSQL (Bab 12)</span>
            </summary>
            <pre
              data-lenis-prevent
              className="mt-3 overflow-x-auto rounded-[var(--radius-control)] bg-[var(--bg-ink-card)] p-4 text-[12px] leading-relaxed text-[var(--text-on-ink)] font-mono-data"
            >
              {preview.sqlSnippet}
            </pre>
          </details>
        </section>
      ) : null}
    </div>
  );
}
