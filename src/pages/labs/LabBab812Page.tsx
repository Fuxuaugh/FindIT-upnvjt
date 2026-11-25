import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RefreshCw } from "lucide-react";
import type {
  ApiErrorResponse,
  DbMode,
  LabDistributionResponse,
  LabXmlResponse,
} from "../../../shared/types";
import { DistributionTab } from "../../components/labs/bab812/DistributionTab";
import { OodbXmlTab } from "../../components/labs/bab812/OodbXmlTab";
import {
  PolyglotTab,
  type PolyglotDetailedData,
} from "../../components/labs/bab812/PolyglotTab";
import { Button } from "../../components/ui/Button";
import {
  InlineErrorBanner,
  SkeletonBlock,
  SkeletonRows,
} from "../../components/ui/FeedbackStates";
import { SegmentedTabs } from "../../components/ui/SegmentedTabs";
import { StatusLabel } from "../../components/ui/StatusLabel";
import { COPY } from "../../content/copy";
import {
  DURATION_EXIT_OPERATE,
  DURATION_OPERATE,
  EASE_DECEL,
  EASE_EXIT,
  usePrefersReducedMotion,
} from "../../motion/presets";

type Bab812TabId = "distribution" | "nosql" | "oodbXml";

async function fetchAdvancedJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    let message = `Permintaan gagal dengan status ${response.status}.`;
    try {
      const errBody = (await response.json()) as ApiErrorResponse;
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // Abaikan jika body bukan JSON
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export default function LabBab812Page() {
  const reducedMotion = usePrefersReducedMotion();
  const [activeTab, setActiveTab] = useState<Bab812TabId>("distribution");

  // State Tab 1: Distribusi & Paralel
  const [distData, setDistData] = useState<LabDistributionResponse | null>(null);
  const [loadingDist, setLoadingDist] = useState<boolean>(true);
  const [distError, setDistError] = useState<string | null>(null);

  // State Tab 2: Polyglot NoSQL & Big Data
  const [polyData, setPolyData] = useState<PolyglotDetailedData | null>(null);
  const [loadingPoly, setLoadingPoly] = useState<boolean>(false);
  const [polyError, setPolyError] = useState<string | null>(null);
  const [polyItemId, setPolyItemId] = useState<number | null>(null);

  // State Tab 3: OODB & XML/XPath
  const [xmlData, setXmlData] = useState<LabXmlResponse | null>(null);
  const [loadingXml, setLoadingXml] = useState<boolean>(false);
  const [xmlError, setXmlError] = useState<string | null>(null);
  const [xpathError, setXpathError] = useState<string | null>(null);
  const [xpathInput, setXpathInput] = useState<string>(
    COPY.labs.bab812.oodbXml.presets[0].expr,
  );

  const loadDistribution = useCallback(async () => {
    setLoadingDist(true);
    setDistError(null);
    try {
      const res = await fetchAdvancedJson<LabDistributionResponse>(
        "/api/lab/advanced/distribution",
      );
      setDistData(res);
    } catch (err) {
      setDistError(
        err instanceof Error ? err.message : COPY.states.error.server.description,
      );
    } finally {
      setLoadingDist(false);
    }
  }, []);

  const loadPolyglot = useCallback(async (itemId?: number | null) => {
    setLoadingPoly(true);
    setPolyError(null);
    try {
      const qs = itemId ? `?itemId=${itemId}` : "";
      const res = await fetchAdvancedJson<PolyglotDetailedData>(
        `/api/lab/advanced/polyglot${qs}`,
      );
      setPolyData(res);
    } catch (err) {
      setPolyError(
        err instanceof Error ? err.message : COPY.states.error.server.description,
      );
    } finally {
      setLoadingPoly(false);
    }
  }, []);

  const loadXml = useCallback(async (expr: string) => {
    setLoadingXml(true);
    setXpathError(null);
    setXmlError(null);
    try {
      const qs = new URLSearchParams({ xpath: expr || "//item" });
      const res = await fetchAdvancedJson<LabXmlResponse>(
        `/api/lab/advanced/xml?${qs.toString()}`,
      );
      setXmlData(res);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : COPY.states.error.server.description;
      // Bedakan error sintaks XPath ketika xmlData sudah pernah dimuat
      if (xmlData) {
        setXpathError(msg);
      } else {
        setXmlError(msg);
      }
    } finally {
      setLoadingXml(false);
    }
  }, [xmlData]);

  // Muat distribusi segera saat halaman dibuka
  useEffect(() => {
    void loadDistribution();
  }, [loadDistribution]);

  // Muat data tab lain secara malas saat tab dipilih pertama kali
  useEffect(() => {
    if (activeTab === "nosql" && !polyData && !loadingPoly && !polyError) {
      void loadPolyglot(polyItemId);
    } else if (activeTab === "oodbXml" && !xmlData && !loadingXml && !xmlError) {
      void loadXml(xpathInput);
    }
  }, [
    activeTab,
    polyData,
    loadingPoly,
    polyError,
    polyItemId,
    loadPolyglot,
    xmlData,
    loadingXml,
    xmlError,
    xpathInput,
    loadXml,
  ]);

  const handleSelectPolyItem = (itemId: number) => {
    setPolyItemId(itemId);
    void loadPolyglot(itemId);
  };

  const handleRefreshActiveTab = () => {
    if (activeTab === "distribution") {
      void loadDistribution();
    } else if (activeTab === "nosql") {
      void loadPolyglot(polyItemId);
    } else {
      void loadXml(xpathInput);
    }
  };

  const dbMode: DbMode =
    distData?.dbMode ?? polyData?.dbMode ?? xmlData?.dbMode ?? "memory";

  const isRefreshing =
    (activeTab === "distribution" && loadingDist) ||
    (activeTab === "nosql" && loadingPoly) ||
    (activeTab === "oodbXml" && loadingXml);

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header Operasional Lab Bab 8-12 (tanpa kicker di atas H1) */}
      <header className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-body text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[var(--text-primary)] sm:text-[26px]">
            {COPY.labs.bab812.title}
          </h1>
          <p className="prose-measure text-[14px] leading-relaxed text-[var(--text-secondary)]">
            {COPY.labs.bab812.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <StatusLabel
            status={dbMode === "postgres" ? "COMMIT" : "ACTIVE"}
            appearance="framed"
            label={
              dbMode === "postgres"
                ? COPY.labs.shared.liveDbBadge
                : COPY.labs.shared.memoryDbBadge
            }
          />
          <Button
            variant="secondary"
            size="sm"
            loading={isRefreshing}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={handleRefreshActiveTab}
          >
            Muat Ulang Data
          </Button>
        </div>
      </header>

      {/* Bar Navigasi 3 Tab Bab 8-12 + Panduan Singkat */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedTabs<Bab812TabId>
          layoutId="bab812-main-tabs"
          ariaLabel="Pilih modul praktikum Bab 8 sampai 12"
          value={activeTab}
          onChange={setActiveTab}
          className="max-w-full overflow-x-auto"
          options={[
            {
              value: "distribution",
              label: COPY.labs.bab812.tabs.distribution,
              count: distData?.fragments.length,
            },
            {
              value: "nosql",
              label: COPY.labs.bab812.tabs.nosql,
              count: polyData?.totalSourceItems,
            },
            {
              value: "oodbXml",
              label: COPY.labs.bab812.tabs.oodbXml,
              count: xmlData?.matchedCount,
            },
          ]}
        />

        <p className="font-mono-data text-[11px] text-[var(--text-muted)]">
          {COPY.labs.shared.twoZoneHint}
        </p>
      </div>

      {/* Konten Tab Aktif */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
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
          {/* TAB 1: BAB 8-9 DISTRIBUSI & PARALEL */}
          {activeTab === "distribution" && (
            <>
              {distError ? (
                <InlineErrorBanner
                  title="Gagal memuat data fragmentasi kampus"
                  message={distError}
                  onRetry={() => void loadDistribution()}
                />
              ) : loadingDist && !distData ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <SkeletonBlock className="h-28" />
                    <SkeletonBlock className="h-28" />
                    <SkeletonBlock className="h-28" />
                  </div>
                  <SkeletonRows rows={5} columns={4} label="Memuat distribusi shard kampus..." />
                </div>
              ) : distData ? (
                <DistributionTab data={distData} />
              ) : null}
            </>
          )}

          {/* TAB 2: BAB 10-11 POLYGLOT NOSQL & BIG DATA */}
          {activeTab === "nosql" && (
            <>
              {polyError ? (
                <InlineErrorBanner
                  title="Gagal memuat transformasi Polyglot NoSQL"
                  message={polyError}
                  onRetry={() => void loadPolyglot(polyItemId)}
                />
              ) : loadingPoly && !polyData ? (
                <div className="space-y-4">
                  <SkeletonBlock className="h-16" />
                  <SkeletonRows rows={6} columns={4} label="Membangun representasi Polyglot..." />
                </div>
              ) : polyData ? (
                <PolyglotTab
                  data={polyData}
                  onSelectItemId={handleSelectPolyItem}
                  loadingItem={loadingPoly}
                />
              ) : null}
            </>
          )}

          {/* TAB 3: BAB 12 OODB & XML/XPATH */}
          {activeTab === "oodbXml" && (
            <>
              {xmlError ? (
                <InlineErrorBanner
                  title="Gagal menghasilkan dokumen XML"
                  message={xmlError}
                  onRetry={() => void loadXml(xpathInput)}
                />
              ) : loadingXml && !xmlData ? (
                <div className="space-y-4">
                  <SkeletonBlock className="h-20" />
                  <SkeletonRows rows={6} columns={4} label={COPY.states.loading.xml} />
                </div>
              ) : xmlData ? (
                <OodbXmlTab
                  data={xmlData}
                  xpathInput={xpathInput}
                  onXpathInputChange={setXpathInput}
                  onEvaluateXpath={(expr) => void loadXml(expr)}
                  evaluating={loadingXml}
                  xpathError={xpathError}
                />
              ) : null}
            </>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Panduan Eksperimen Ringkas */}
      <footer className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
        <span className="mr-2 font-mono-data text-[11px] font-semibold uppercase text-[var(--brand-primary)]">
          Panduan Demo Bab 8–12:
        </span>
        {COPY.labs.bab812.experimentGuide}
      </footer>
    </div>
  );
}
