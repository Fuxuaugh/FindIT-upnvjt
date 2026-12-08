import { useNavigate } from "react-router-dom";
import { ArrowRight, Plus } from "lucide-react";
import { COPY } from "../content/copy";
import { Button } from "../components/ui/Button";

export default function AboutPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-9 sm:px-6 lg:px-10 lg:py-11">
      {/* 1. Mission Hero Deep Olive */}
      <section className="grid grid-cols-1 gap-8 rounded-[var(--radius-card)] bg-[var(--bg-ink-slab)] p-7 text-[var(--text-on-ink)] sm:p-10 lg:grid-cols-12 lg:items-center lg:p-12">
        <div className="lg:col-span-7">
          <h1 className="font-display text-[30px] font-bold leading-[1.18] tracking-[-0.025em] text-[var(--text-on-ink)] sm:text-[38px]">
            {COPY.about.heroTitle}
          </h1>
          <p className="mt-4 max-w-[56ch] text-[15px] leading-relaxed text-[var(--text-on-ink-muted)] sm:text-[15.5px]">
            {COPY.about.heroSubtitle}
          </p>
        </div>

        <div className="space-y-3 lg:col-span-5">
          {COPY.about.pillars.map((pillar) => (
            <div
              key={pillar.title}
              className="rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] p-4.5"
            >
              <p className="text-[13.5px] font-semibold text-[var(--brand-accent-bright)]">
                {pillar.title}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-on-ink-muted)]">
                {pillar.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Tim di Balik FindIt UPNVJT (Grid 3x2) */}
      <section className="mt-12">
        <h2 className="font-display text-[26px] font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
          {COPY.about.teamTitle}
        </h2>
        <p className="mt-1.5 text-[14.5px] text-[var(--text-secondary)]">
          {COPY.about.teamSubtitle}
        </p>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {COPY.about.teamMembers.map((member, idx) => {
            const darkBadge = idx === 0 || idx === 1 || idx === 3;
            return (
              <article
                key={member.code}
                className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-subtle)]"
              >
                <div className="flex items-center gap-4">
                  <span
                    className={[
                      "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-control)] font-display text-[17px] font-bold tabular-nums",
                      darkBadge
                        ? "bg-[var(--bg-ink-slab)] text-[var(--brand-accent-bright)]"
                        : "border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]",
                    ].join(" ")}
                  >
                    {member.code}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-[var(--brand-accent-text)]">
                      {member.role}
                    </p>
                    <h3 className="mt-0.5 truncate font-display text-[16.5px] font-bold text-[var(--text-primary)]">
                      {member.name}
                    </h3>
                  </div>
                </div>
                <p className="mt-4 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                  {member.bio}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. Pos Koordinasi FindIt — Gedung FIK UPNVJT Lt. 1 */}
      <section className="mt-10 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)] sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-[21px] font-bold text-[var(--text-primary)]">
              {COPY.about.helpdeskTitle}
            </h2>
            <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
              {COPY.about.helpdeskAddress}
            </p>
          </div>

          <div className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-4 sm:flex-row sm:items-center sm:gap-6">
            <div className="text-[13px] tabular-nums">
              <p className="font-semibold text-[var(--text-primary)]">
                WA / Tel: {COPY.brand.phone}
              </p>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                Email: {COPY.brand.email}
              </p>
            </div>

            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="h-4 w-4" />}
              rightIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() => navigate("/lapor")}
            >
              Lapor Barang
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
