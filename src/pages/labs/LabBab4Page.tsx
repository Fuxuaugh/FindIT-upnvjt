import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { DbMode } from "../../../shared/types";
import { COPY } from "../../content/copy";
import {
  DURATION_EXIT_OPERATE,
  DURATION_OPERATE,
  EASE_DECEL,
  EASE_EXIT,
  usePrefersReducedMotion,
} from "../../motion/presets";
import { SegmentedTabs, type SegmentedTabOption } from "../../components/ui/SegmentedTabs";
import { WalAuditPanel } from "../../components/labs/bab4/WalAuditPanel";
import { AriesSimulatorPanel } from "../../components/labs/bab4/AriesSimulatorPanel";

type Bab4Tab = "audit" | "aries";

const TAB_OPTIONS: ReadonlyArray<SegmentedTabOption<Bab4Tab>> = [
  { value: "audit", label: COPY.labs.bab4.tabs.audit },
  { value: "aries", label: COPY.labs.bab4.tabs.aries },
];

export default function LabBab4Page() {
  const reducedMotion = usePrefersReducedMotion();
  const [activeTab, setActiveTab] = useState<Bab4Tab>("audit");
  const [dbMode, setDbMode] = useState<DbMode | null>(null);

  return (
    <div className="space-y-6">
      {/* Header Halaman Workspace — Tanpa Eyebrow Kicker di Atas Heading */}
      <header className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="font-body text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
            {COPY.labs.bab4.title}
          </h1>
          <p className="prose-measure mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
            {COPY.labs.bab4.subtitle}
          </p>
        </div>

        <div className="flex min-w-0 max-w-full shrink-0 flex-wrap items-center gap-3">
          {dbMode && (
            <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono-data text-[11px] font-medium text-[var(--text-secondary)]">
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

          <SegmentedTabs
            options={TAB_OPTIONS}
            value={activeTab}
            onChange={setActiveTab}
            layoutId="lab-bab4-tabs"
            ariaLabel="Mode Laboratorium Bab 4"
          />
        </div>
      </header>

      {/* Kanvas Tab Aktif */}
      <AnimatePresence mode="wait">
        {activeTab === "audit" ? (
          <motion.div
            key="audit"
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
            <WalAuditPanel onDbModeChange={setDbMode} />
          </motion.div>
        ) : (
          <motion.div
            key="aries"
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
            <AriesSimulatorPanel />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
