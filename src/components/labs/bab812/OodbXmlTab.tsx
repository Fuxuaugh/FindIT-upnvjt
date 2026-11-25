import { useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Code2, Download, FileCode2, GitFork, Play } from "lucide-react";
import type { LabXmlResponse } from "../../../../shared/types";
import { COPY } from "../../../content/copy";
import {
  DURATION_EXIT_OPERATE,
  DURATION_OPERATE,
  EASE_DECEL,
  EASE_EXIT,
  usePrefersReducedMotion,
} from "../../../motion/presets";
import { Button } from "../../ui/Button";
import { EmptyState, InlineErrorBanner, useToast } from "../../ui/FeedbackStates";
import { StatusLabel } from "../../ui/StatusLabel";

export interface OodbXmlTabProps {
  data: LabXmlResponse;
  xpathInput: string;
  onXpathInputChange: (val: string) => void;
  onEvaluateXpath: (expr: string) => void;
  evaluating: boolean;
  xpathError: string | null;
}

const EXTRA_XPATH_PRESETS = [
  { label: "Semua simpul barang", expr: "//item" },
  ...COPY.labs.bab812.oodbXml.presets,
  { label: "Atribut kode lokasi FIK-01 (@kode)", expr: "//item[lokasi/@kode='FIK-01']" },
];

export function OodbXmlTab({
  data,
  xpathInput,
  onXpathInputChange,
  onEvaluateXpath,
  evaluating,
  xpathError,
}: OodbXmlTabProps) {
  const toast = useToast();
  const reducedMotion = usePrefersReducedMotion();
  const [selectedSubclass, setSelectedSubclass] = useState<string>(
    () => data.inheritanceGroups[0]?.subclass ?? "Elektronik",
  );

  const activeGroup =
    data.inheritanceGroups.find((g) => g.subclass === selectedSubclass) ??
    data.inheritanceGroups[0] ??
    null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onEvaluateXpath(xpathInput.trim() || "//item");
  };

  const handleDownloadXml = () => {
    try {
      const blob = new Blob([data.xmlDocument], {
        type: "application/xml;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `findit-upnvjt-archive-${new Date().toISOString().slice(0, 10)}.xml`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      toast.success(
        COPY.states.toast.xmlDownloaded.title,
        COPY.states.toast.xmlDownloaded.description,
      );
    } catch {
      toast.error(
        "Gagal mengunduh berkas XML",
        "Browser menolak pembuatan berkas unduhan lokal.",
      );
    }
  };

  const subclassSlug = (activeGroup?.subclass ?? "elektronik")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_");

  return (
    <div className="space-y-6">
      {/* ====================================================================
       * 1. PEWARISAN KATEGORI ORDBMS (INHERITS & JSONB ATRIBUT KHUSUS)
       * ==================================================================== */}
      <section
        aria-label="Pewarisan Kategori ORDBMS"
        className="grid grid-cols-1 gap-5 xl:grid-cols-12"
      >
        <div className="space-y-3 xl:col-span-7">
          <div>
            <h2 className="font-body text-[16px] font-semibold text-[var(--text-primary)]">
              {COPY.labs.bab812.oodbXml.inheritanceHeading}
            </h2>
            <p className="mt-0.5 prose-measure text-[13px] text-[var(--text-secondary)]">
              {COPY.labs.bab812.oodbXml.inheritanceExplanation}
            </p>
          </div>

          {/* Kelas Induk Item */}
          <div className="rounded-[var(--radius-card)] border border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/50 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitFork className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                <span className="font-mono-data text-[13px] font-semibold text-[var(--text-primary)]">
                  Superclass: Item (items)
                </span>
              </div>
              <span className="font-mono-data text-[11px] text-[var(--brand-primary)]">
                {data.totalCount} objek terinstansiasi
              </span>
            </div>
            <p className="mt-1 font-mono-data text-[11.5px] text-[var(--text-secondary)]">
              Atribut warisan: id, tipe, nama_barang, location_id, waktu_kejadian, status
            </p>
          </div>

          {/* Grid 6 Subkelas */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {data.inheritanceGroups.map((group) => {
              const isSelected = activeGroup?.subclass === group.subclass;
              return (
                <button
                  key={group.subclass}
                  type="button"
                  onClick={() => setSelectedSubclass(group.subclass)}
                  className={[
                    "rounded-[var(--radius-card)] border p-3 text-left transition-colors duration-150 cursor-pointer",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]",
                    isSelected
                      ? "border-[var(--brand-primary)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/60",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-mono-data text-[11px] font-semibold text-[var(--brand-primary)]">
                      extends Item
                    </span>
                    <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
                      {group.count} item
                    </span>
                  </div>
                  <p className="mt-1 text-[13.5px] font-semibold text-[var(--text-primary)]">
                    {group.subclass}
                  </p>
                  <p className="mt-1 truncate font-mono-data text-[10.5px] text-[var(--text-muted)]">
                    +{group.extraFields.slice(0, 3).join(", ")}
                    {group.extraFields.length > 3 ? "…" : ""}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inspektor Subkelas ORDBMS & Contoh JSONB Nyata */}
        <aside
          aria-label="Detail Subkelas ORDBMS Terpilih"
          className="flex flex-col rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] xl:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3">
            <h3 className="font-mono-data text-[13px] font-semibold text-[var(--text-primary)]">
              Subkelas: {activeGroup?.subclass ?? "—"}
            </h3>
            <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
              PostgreSQL INHERITS / JSONB
            </span>
          </div>

          {activeGroup && (
            <div className="space-y-3 p-4">
              {/* DDL konseptual ORDBMS */}
              <pre
                data-lenis-prevent
                className="overflow-x-auto rounded-[4px] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] p-3 font-mono-data text-[11px] leading-relaxed text-[var(--text-on-ink)]"
              >
{`CREATE TABLE item_${subclassSlug} (
  ${activeGroup.extraFields
    .slice(0, 4)
    .map((f) => `${f} TEXT`)
    .join(",\n  ")}
) INHERITS (items); -- dipetakan via JSONB atribut_khusus`}
              </pre>

              <div>
                <p className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                  Contoh Instansi Nyata dari Database
                </p>
                <div
                  data-lenis-prevent
                  className="mt-1.5 max-h-[185px] space-y-2 overflow-y-auto"
                >
                  {activeGroup.examples.map((ex) => (
                    <div
                      key={ex.id}
                      className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 text-[12px]"
                    >
                      <p className="font-medium text-[var(--text-primary)]">
                        #{ex.id} {ex.namaBarang}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {Object.entries(ex.attributes).map(([k, v]) => (
                          <span
                            key={k}
                            className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono-data text-[10.5px] text-[var(--text-secondary)]"
                          >
                            {k}: {String(v)}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>
      </section>

      {/* ====================================================================
       * 2. GENERATOR XML & EVALUATOR XPATH LANGSUNG (TWO-ZONE)
       * ==================================================================== */}
      <section
        aria-label="Generator XML dan Evaluator XPath"
        className="grid grid-cols-1 gap-5 xl:grid-cols-12"
      >
        {/* Kanvas Hasil XPath & Dokumen XML Kiri (8 kolom) */}
        <div className="space-y-4 xl:col-span-8">
          <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-body text-[15.5px] font-semibold text-[var(--text-primary)]">
                  {COPY.labs.bab812.oodbXml.xmlHeading}
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                  {COPY.labs.bab812.oodbXml.xmlExplanation}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={handleDownloadXml}
              >
                {COPY.labs.bab812.oodbXml.downloadXmlLabel}
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="xpath-expression-input" className="sr-only">
                {COPY.labs.bab812.oodbXml.xpathLabel}
              </label>
              <input
                id="xpath-expression-input"
                type="text"
                value={xpathInput}
                onChange={(e) => onXpathInputChange(e.target.value)}
                placeholder="//item[@tipe='TEMUAN' and lokasi='FIK-01']"
                className="h-10 flex-1 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono-data text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={evaluating}
                leftIcon={<Play className="h-3.5 w-3.5" />}
              >
                {COPY.labs.bab812.oodbXml.runXpathLabel}
              </Button>
            </form>

            {xpathError && (
              <InlineErrorBanner
                title="Ekspresi XPath tidak valid"
                message={xpathError}
                onRetry={() => {
                  onXpathInputChange("//item");
                  onEvaluateXpath("//item");
                }}
                retryLabel="Gunakan //item"
              />
            )}
          </div>

          {/* Hasil Simpul XPath Cocok (dengan AnimatePresence) */}
          <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <FileCode2
                  className="h-4 w-4 text-[var(--brand-primary)]"
                  aria-hidden="true"
                />
                <span className="font-mono-data text-[11.5px] font-semibold text-[var(--text-primary)]">
                  Simpul XPath Cocok: {data.matchedCount} / {data.totalCount}
                </span>
              </div>
              <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
                {data.xpathExpression}
              </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`${data.xpathExpression}-${data.matchedCount}`}
                initial={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: { duration: DURATION_OPERATE, ease: EASE_DECEL },
                }}
                exit={{
                  opacity: 0,
                  y: reducedMotion ? 0 : -4,
                  transition: { duration: DURATION_EXIT_OPERATE, ease: EASE_EXIT },
                }}
              >
                {data.matchedItems.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      compact
                      title={COPY.states.empty.xmlMatches.title}
                      description={COPY.states.empty.xmlMatches.description}
                      actionLabel={COPY.states.empty.xmlMatches.actionLabel}
                      onAction={() => {
                        const fallback = COPY.labs.bab812.oodbXml.presets[0].expr;
                        onXpathInputChange(fallback);
                        onEvaluateXpath(fallback);
                      }}
                    />
                  </div>
                ) : (
                  <div
                    data-lenis-prevent
                    className="max-h-[290px] divide-y divide-[var(--border-hairline)] overflow-y-auto"
                  >
                    {data.matchedItems.slice(0, 40).map((node) => (
                      <div
                        key={node.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-[12.5px] hover:bg-[var(--bg-subtle)]/60 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-data text-[11px] font-semibold text-[var(--brand-primary)]">
                              &lt;item id=&quot;{node.id}&quot;&gt;
                            </span>
                            <span className="font-medium text-[var(--text-primary)]">
                              {node.namaBarang}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono-data text-[11px] text-[var(--text-muted)]">
                            kategori={node.kategori} · lokasi={node.kodeGedung}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <StatusLabel status={node.tipe} appearance="framed" />
                          <StatusLabel status={node.status} appearance="framed" />
                        </div>
                      </div>
                    ))}
                    {data.matchedItems.length > 40 && (
                      <div className="bg-[var(--bg-subtle)] px-4 py-2 font-mono-data text-[11px] text-[var(--text-muted)]">
                        Menampilkan 40 simpul pertama dari {data.matchedCount} hasil cocok. Unduh
                        berkas .xml untuk arsip lengkap.
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Pratinjau Dokumen XML Mentah */}
          <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] text-[var(--text-on-ink)]">
            <div className="flex items-center justify-between border-b border-[var(--border-ink)] px-4 py-2.5 font-mono-data text-[11px] text-[var(--text-on-ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Code2 className="h-3.5 w-3.5 text-[var(--brand-accent-bright)]" />
                DOKUMEN XML TERSTRUKTUR (&lt;findit_archive&gt;)
              </span>
              <span>UTF-8 · VALID XML 1.0</span>
            </div>
            <pre
              data-lenis-prevent
              className="max-h-[280px] overflow-auto px-4 py-3.5 font-mono-data text-[11.5px] leading-relaxed text-[var(--text-on-ink)]"
            >
              <code>{data.xmlDocument.slice(0, 9500)}</code>
              {data.xmlDocument.length > 9500
                ? "\n<!-- ... pratinjau dipotong demi performa; tekan Unduh Laporan .xml untuk dokumen penuh ... -->"
                : ""}
            </pre>
          </div>
        </div>

        {/* Dek Preset XPath Kanan (4 kolom) */}
        <aside
          aria-label="Preset Ekspresi XPath"
          className="space-y-4 xl:col-span-4"
        >
          <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3">
              <h3 className="font-body text-[14px] font-semibold text-[var(--text-primary)]">
                Preset Query XPath Siap Uji
              </h3>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Klik preset untuk langsung mengeksekusi evaluator XPath di server.
              </p>
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {EXTRA_XPATH_PRESETS.map((preset) => {
                const isActive = data.xpathExpression === preset.expr;
                return (
                  <button
                    key={preset.expr}
                    type="button"
                    onClick={() => {
                      onXpathInputChange(preset.expr);
                      onEvaluateXpath(preset.expr);
                    }}
                    className={[
                      "block w-full px-4 py-3 text-left transition-colors duration-150 cursor-pointer",
                      isActive
                        ? "bg-[var(--brand-primary-soft)]/70"
                        : "hover:bg-[var(--bg-subtle)]/70",
                    ].join(" ")}
                  >
                    <p className="text-[12.5px] font-medium text-[var(--text-primary)]">
                      {preset.label}
                    </p>
                    <p className="mt-1 font-mono-data text-[11px] text-[var(--brand-primary)]">
                      {preset.expr}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-2 text-[12px] text-[var(--text-secondary)]">
            <p className="font-mono-data text-[10.5px] font-semibold uppercase text-[var(--brand-primary)]">
              Sintaks XPath yang Didukung
            </p>
            <ul className="space-y-1 font-mono-data text-[11px]">
              <li>· //item[@tipe=&apos;TEMUAN&apos;]</li>
              <li>· //item[kategori=&apos;Elektronik&apos;]</li>
              <li>· //item[lokasi/@kode=&apos;FIK-01&apos;]</li>
              <li>· //item[@status=&apos;OPEN&apos; and lokasi=&apos;GKB-02&apos;]</li>
              <li>· //item[contains(nama_barang, &apos;Charger&apos;)]</li>
            </ul>
            <p className="border-t border-[var(--border-hairline)] pt-2 text-[11.5px] text-[var(--text-muted)]">
              Privasi UU PDP terjaga: hash jawaban rahasia tidak pernah disertakan pada dokumen
              XML ekspor.
            </p>
          </div>
        </aside>
      </section>
    </div>
  );
}
