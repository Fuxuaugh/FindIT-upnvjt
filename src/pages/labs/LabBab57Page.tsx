import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type {
  CatalogTableStat,
  DbMode,
  LabStatsResponse,
} from "../../../shared/types";
import { COPY } from "../../content/copy";
import {
  DURATION_EXIT_OPERATE,
  DURATION_OPERATE,
  EASE_DECEL,
  EASE_EXIT,
  usePrefersReducedMotion,
} from "../../motion/presets";
import { SegmentedTabs, type SegmentedTabOption } from "../../components/ui/SegmentedTabs";
import { ExplainLivePanel } from "../../components/labs/bab57/ExplainLivePanel";
import { BTreeBitmapPanel } from "../../components/labs/bab57/BTreeBitmapPanel";
import { JoinCostPanel } from "../../components/labs/bab57/JoinCostPanel";

type Bab57Tab = "explain" | "indexSim" | "joinCost";

const TAB_OPTIONS: ReadonlyArray<SegmentedTabOption<Bab57Tab>> = [
  { value: "explain", label: COPY.labs.bab57.tabs.explain },
  { value: "indexSim", label: COPY.labs.bab57.tabs.indexSim },
  { value: "joinCost", label: COPY.labs.bab57.tabs.joinCost },
];

export default function LabBab57Page() {
  const reducedMotion = usePrefersReducedMotion();
  const [activeTab, setActiveTab] = useState<Bab57Tab>("explain");
  const [dbMode, setDbMode] = useState<DbMode | null>(null);
  const [tables, setTables] = useState<CatalogTableStat[]>([]);
  const [loadingStats, setLoadingStats] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    setLoadingStats(true);
    fetch("/api/lab/stats")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: LabStatsResponse | null) => {
        if (!active || !payload) return;
        setTables(payload.tables);
        setDbMode(payload.dbMode);
      })
      .catch(() => {
        // panel tetap tampil dengan default aman
      })
      .finally(() => {
        if (active) setLoadingStats(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Header Halaman Workspace — Tanpa Eyebrow Kicker di Atas Heading */}
      <header className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <h1 className="font-body text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
              {COPY.labs.bab57.title}
            </h1>
            <p className="prose-measure mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              {COPY.labs.bab57.subtitle}
            </p>
          </div>

          {dbMode && (
            <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono-data text-[11px] font-medium text-[var(--text-secondary)]">
              <span
                aria-hidden="true"
                className={[
                  "inline-block h-[6px] w-[6px] rounded-full",
                  dbMode === "postgres"
                    ? "bg-[var(--status-returned)]"
                    : "bg-[var(--brand-accent)]",
                ].join(" ")}
              />
              <span>
                {dbMode === "postgres"
                  ? COPY.labs.shared.liveDbBadge
                  : COPY.labs.shared.memoryDbBadge}
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div data-lenis-prevent className="max-w-full overflow-x-auto">
            <SegmentedTabs
              options={TAB_OPTIONS}
              value={activeTab}
              onChange={setActiveTab}
              layoutId="lab-bab57-tabs"
              ariaLabel="Sub-modul Laboratorium Bab 5 sampai 7"
            />
          </div>
          <span className="hidden xl:inline font-mono-data text-[11px] text-[var(--text-muted)]">
            {COPY.labs.shared.twoZoneHint}
          </span>
        </div>
      </header>

      {/* Kanvas Sub-Tab Aktif */}
      <AnimatePresence mode="wait">
        {activeTab === "explain" && (
          <motion.div
            key="explain"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: { duration: DURATION_OPERATE, ease: EASE_DECEL },
            }}
            exit={{
              opacity: 0,
              transition: { duration: DURATION_EXIT_OPERATE, ease: EASE_EXIT },
            }}
          >
            <ExplainLivePanel
              tables={tables}
              loadingStats={loadingStats}
              onDbModeChange={setDbMode}
            />
          </motion.div>
        )}

        {activeTab === "indexSim" && (
          <motion.div
            key="indexSim"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: { duration: DURATION_OPERATE, ease: EASE_DECEL },
            }}
            exit={{
              opacity: 0,
              transition: { duration: DURATION_EXIT_OPERATE, ease: EASE_EXIT },
            }}
          >
            <BTreeBitmapPanel />
          </motion.div>
        )}

        {activeTab === "joinCost" && (
          <motion.div
            key="joinCost"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: { duration: DURATION_OPERATE, ease: EASE_DECEL },
            }}
            exit={{
              opacity: 0,
              transition: { duration: DURATION_EXIT_OPERATE, ease: EASE_EXIT },
            }}
          >
            <JoinCostPanel tables={tables} loadingStats={loadingStats} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
