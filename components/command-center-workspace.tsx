"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, ShieldCheck, Timer, TrendingUp, Zap, AlertCircle } from "lucide-react";
import { gridStats, liveAlerts } from "@/lib/grid-data";
import { ExecutiveSummaryStrip, PlatformHeader } from "@/components/platform-chrome";
import { GridTopologySnapshot } from "@/lib/topology/types";

const EMERGENCY_PRIORITY_QUEUE = [
  "Power Plant",
  "Hospital",
  "Water System",
  "Control Room",
  "Residential Backup"
];

const OPERATIONAL_IMPACT_COMPARISONS = [
  {
    label: "Recovery Time",
    description: "Priority restoration window",
    beforeLabel: "Manual",
    beforeValue: "4.0 hrs",
    beforeWidth: "100%",
    afterLabel: "AI Smart",
    afterValue: "1.5 hrs",
    afterWidth: "38%",
    delta: "62% faster"
  },
  {
    label: "Grid Stability",
    description: "Switching confidence during restart",
    beforeLabel: "Manual",
    beforeValue: "68%",
    beforeWidth: "68%",
    afterLabel: "AI Smart",
    afterValue: "92%",
    afterWidth: "92%",
    delta: "+24 pts"
  },
  {
    label: "Critical Load Protection",
    description: "Protected hospital and civic infrastructure",
    beforeLabel: "Manual",
    beforeValue: "72%",
    beforeWidth: "72%",
    afterLabel: "AI Smart",
    afterValue: "96%",
    afterWidth: "96%",
    delta: "+24 pts"
  },
  {
    label: "Surge Failure Risk",
    description: "Protection exposure during energization",
    beforeLabel: "Manual",
    beforeValue: "High",
    beforeWidth: "84%",
    afterLabel: "AI Smart",
    afterValue: "Low",
    afterWidth: "26%",
    delta: "Risk reduced"
  }
] as const;

const EXECUTIVE_IMPACT_OUTCOMES = [
  "+18% Efficiency",
  "Lower switching instability",
  "Hospital continuity preserved",
  "Reduced operator burden",
  "Critical infrastructure protected"
] as const;

export function CommandCenterWorkspace() {
  const [snapshot, setSnapshot] = useState<GridTopologySnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchSnapshot() {
      try {
        const response = await fetch("/api/grid-topology");
        const data = await response.json();
        setSnapshot(data);
      } catch (error) {
        console.error("Failed to fetch topology snapshot:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchSnapshot();
  }, []);

  const bestRoute = snapshot?.routes[0];
  const stabilityPct = bestRoute?.stabilityScore ?? 0;
  const hospitalPct = bestRoute?.hospitalProtectionScore ?? 0;
  const failureRiskPct = bestRoute?.failureProbability ?? 0;
  const confidenceScore = bestRoute?.confidenceScore ?? 0;

  const operationalImpactComparisons = [
    {
      label: "Recovery Time",
      description: "Priority restoration window",
      beforeLabel: "Manual",
      beforeValue: "4.0 hrs",
      beforeWidth: "100%",
      afterLabel: "AI Smart",
      afterValue: "1.5 hrs",
      afterWidth: "38%",
      delta: "62% faster"
    },
    {
      label: "Grid Stability",
      description: "Switching confidence during restart",
      beforeLabel: "Manual",
      beforeValue: "68%",
      beforeWidth: "68%",
      afterLabel: "AI Smart",
      afterValue: `${Math.round(stabilityPct)}%`,
      afterWidth: `${Math.round(stabilityPct)}%`,
      delta: `+${Math.round(Math.max(0, stabilityPct - 68))} pts`
    },
    {
      label: "Critical Load Protection",
      description: "Protected hospital and civic infrastructure",
      beforeLabel: "Manual",
      beforeValue: "72%",
      beforeWidth: "72%",
      afterLabel: "AI Smart",
      afterValue: `${Math.round(hospitalPct)}%`,
      afterWidth: `${Math.round(hospitalPct)}%`,
      delta: `+${Math.round(Math.max(0, hospitalPct - 72))} pts`
    },
    {
      label: "Surge Failure Risk",
      description: "Protection exposure during energization",
      beforeLabel: "Manual",
      beforeValue: "High",
      beforeWidth: "84%",
      afterLabel: "AI Smart",
      afterValue: failureRiskPct > 40 ? "Mod" : "Low",
      afterWidth: `${Math.round(failureRiskPct)}%`,
      delta: failureRiskPct < 30 ? "Risk minimized" : "Managed"
    }
  ];

  const decisionReasons = bestRoute?.reasons?.length ? bestRoute.reasons : [
    "Lowest surge probability",
    "Fastest recovery route",
    "Protected hospital backup",
    "Transformer load below threshold",
    "Highest switching stability score"
  ];
  return (
    <main className="min-h-screen px-4 py-4 text-slate-900 md:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1820px] flex-col overflow-hidden rounded-[34px] border border-white/70 bg-white/55 bg-control-grid shadow-[0_36px_90px_rgba(15,23,42,0.12)] backdrop-blur-xl">
        <PlatformHeader />
        <ExecutiveSummaryStrip />

        <section className="flex-1 p-4 md:p-5">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h1 className="text-[28px] font-semibold tracking-tight text-slate-950">Command Center</h1>
            <div className="rounded-full border border-blue-100 bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(239,246,255,0.82))] px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-600 shadow-[0_12px_28px_rgba(59,130,246,0.1)]">
              Executive Live Control Panel
            </div>
          </div>

          <div className="grid gap-4">
            <div className="grid gap-4 xl:grid-cols-[1.45fr_0.78fr]">
              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: "easeOut" }}
                className="relative overflow-hidden rounded-[34px] border border-blue-100/80 bg-[radial-gradient(circle_at_top_left,rgba(191,219,254,0.58),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.98),rgba(239,246,255,0.88))] p-6 shadow-[0_26px_64px_rgba(59,130,246,0.14)]"
              >
                <div className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(59,130,246,0.45),transparent)]" />

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">
                      Restoration Command
                    </div>
                    <div className="mt-3 text-[30px] font-semibold tracking-tight text-slate-950">
                      {loading ? "Calculating..." : bestRoute?.displayRoute || "BESS -> SS2 -> TR4 -> Power Plant"}
                    </div>
                    <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                      AI is actively steering the safest restoration corridor based on transformer loading, switching
                      stability, surge behavior, and protected critical service continuity.
                    </p>
                  </div>

                  <div className="shrink-0 rounded-full border border-emerald-100 bg-[linear-gradient(180deg,rgba(236,253,245,0.98),rgba(209,250,229,0.86))] px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700 shadow-[0_12px_28px_rgba(5,150,105,0.12)]">
                    Restoring
                  </div>
                </div>

                <div className="mt-6 grid gap-3 md:grid-cols-4">
                  <InlineMetric label="Confidence" value={loading ? "..." : `${Math.round(confidenceScore)}%`} icon={ShieldCheck} tone="blue" />
                  <InlineMetric label="ETA" value="3.2 min" icon={Timer} tone="slate" />
                  <InlineMetric label="Healthy Paths" value={loading ? "..." : `${gridStats.healthyPaths}`} icon={TrendingUp} tone="green" />
                  <InlineMetric label="Grid Stability" value={loading ? "..." : stabilityPct > 80 ? "Stable" : "Watch"} icon={Zap} tone="blue" />
                </div>

                <div className="mt-6 rounded-[26px] bg-white/58 px-4 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] ring-1 ring-white/65 backdrop-blur-sm">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">
                        Priority Restoration Queue
                      </div>
                      <div className="mt-1 text-sm text-slate-600">Dispatch order for protected recovery loads</div>
                    </div>
                    <div className="rounded-full bg-white/80 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 ring-1 ring-slate-200/80">
                      Route status stable
                    </div>
                  </div>

                  <div className="mt-4 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                    {EMERGENCY_PRIORITY_QUEUE.map((item, index) => (
                      <div
                        key={item}
                        className={`flex items-center gap-3 rounded-[20px] px-3.5 py-3 ${
                          index === 0
                            ? "bg-blue-50/85 ring-1 ring-blue-100"
                            : index === 1
                              ? "bg-emerald-50/85 ring-1 ring-emerald-100"
                              : "bg-slate-50/85 ring-1 ring-slate-200/80"
                        }`}
                      >
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-slate-600 shadow-sm">
                          {index + 1}
                        </div>
                        <div className="text-sm font-medium text-slate-700">{item}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, ease: "easeOut", delay: 0.05 }}
                className="relative overflow-hidden rounded-[34px] border border-slate-200/75 bg-[radial-gradient(circle_at_top_left,rgba(226,232,240,0.7),transparent_32%),linear-gradient(180deg,rgba(255,255,255,0.98),rgba(248,250,252,0.92))] p-5 shadow-[0_24px_56px_rgba(15,23,42,0.09)]"
              >
                <div className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(148,163,184,0.35),transparent)]" />

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">
                      Decision Intelligence
                    </div>
                    <div className="mt-2 text-xl font-semibold tracking-tight text-slate-950">
                      Why this path was selected
                    </div>
                  </div>
                  <div className="rounded-full bg-slate-950 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white shadow-lg">
                    AI verified
                  </div>
                </div>

                <div className="mt-5 space-y-2.5">
                  {decisionReasons.map((reason) => (
                    <div
                      key={reason}
                      className="group flex items-center gap-3 rounded-[22px] bg-white/72 px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] ring-1 ring-white/80 transition duration-200 hover:-translate-y-[1px] hover:shadow-[0_14px_30px_rgba(15,23,42,0.08)]"
                    >
                      <div className="rounded-full bg-emerald-50 p-1.5 text-emerald-600 ring-1 ring-emerald-100 transition group-hover:scale-105">
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                      <div className="text-sm font-medium text-slate-800">{reason}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-[24px] bg-[linear-gradient(180deg,rgba(239,246,255,0.92),rgba(219,234,254,0.74))] px-4 py-4 shadow-[0_16px_34px_rgba(59,130,246,0.12)] ring-1 ring-blue-100/90">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-600">
                    AI Decision Summary
                  </div>
                  <div className="mt-2 text-sm leading-6 text-slate-700">
                    The route balances the lowest surge profile with the shortest stable switching corridor while keeping
                    the hospital backup line protected throughout restoration.
                  </div>
                </div>
              </motion.section>
            </div>

            <div className="grid gap-4 xl:grid-cols-[0.72fr_1.28fr]">
              <motion.section
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, ease: "easeOut", delay: 0.08 }}
                className="relative overflow-hidden rounded-[30px] border border-slate-200/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(248,250,252,0.94))] p-4 shadow-[0_22px_46px_rgba(15,23,42,0.08)]"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">
                      Live Operations
                    </div>
                    <div className="mt-1 text-lg font-semibold tracking-tight text-slate-950">Active incident feed</div>
                  </div>
                  <div className="flex items-center gap-2 rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-red-600 ring-1 ring-red-100">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                    Live
                  </div>
                </div>

                <div className="mt-4 max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
                  {liveAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      className="rounded-[20px] bg-white/82 px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] ring-1 ring-slate-200/70 transition duration-200 hover:-translate-y-[1px] hover:shadow-[0_14px_28px_rgba(15,23,42,0.08)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span
                            className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                              alert.tone === "critical"
                                ? "bg-red-500 shadow-[0_0_0_6px_rgba(239,68,68,0.12)]"
                                : alert.tone === "warning"
                                  ? "bg-amber-500 shadow-[0_0_0_6px_rgba(245,158,11,0.12)]"
                                  : "bg-emerald-500 shadow-[0_0_0_6px_rgba(16,185,129,0.12)]"
                            } ${alert.tone !== "stable" ? "animate-pulse" : ""}`}
                          />
                          <div>
                            <div className="text-sm font-semibold text-slate-900">{alert.title}</div>
                            <div className="mt-1 text-xs text-slate-500">Switching and protection event</div>
                          </div>
                        </div>
                        <div className="shrink-0 text-[11px] font-medium text-slate-500">{alert.timestamp}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: "easeOut", delay: 0.1 }}
                className="relative overflow-hidden rounded-[34px] border border-slate-200/75 bg-[radial-gradient(circle_at_top_left,rgba(191,219,254,0.46),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.98),rgba(241,245,249,0.92))] p-5 shadow-[0_24px_52px_rgba(15,23,42,0.08)]"
              >
                <div className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(59,130,246,0.35),transparent)]" />

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">Executive Impact</div>
                    <div className="mt-1 text-xl font-semibold tracking-tight text-slate-950">Operational Impact</div>
                    <div className="mt-2 text-sm text-slate-600">
                      AI-driven recovery performance vs traditional restoration
                    </div>
                  </div>
                  <div className="rounded-full border border-emerald-100 bg-[linear-gradient(180deg,rgba(236,253,245,0.98),rgba(209,250,229,0.86))] px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700 shadow-[0_12px_26px_rgba(5,150,105,0.12)]">
                    62% Faster
                  </div>
                </div>

                <div className="mt-5 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
                  <div className="relative overflow-hidden rounded-[30px] border border-white/70 bg-[radial-gradient(circle_at_top_left,rgba(191,219,254,0.42),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.88),rgba(239,246,255,0.68))] p-5 shadow-[0_22px_44px_rgba(59,130,246,0.12)] ring-1 ring-blue-100/60 backdrop-blur-sm">
                    <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),transparent_30%,rgba(59,130,246,0.04))]" />
                    <div className="relative">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">
                            Before AI vs After AI
                          </div>
                          <div className="mt-1 text-lg font-semibold tracking-tight text-slate-950">
                            Visual recovery advantage
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                          <span className="inline-flex items-center gap-2 rounded-full bg-white/72 px-3 py-1.5 ring-1 ring-slate-200/80">
                            <span className="h-2 w-2 rounded-full bg-slate-400" />
                            Manual
                          </span>
                          <span className="inline-flex items-center gap-2 rounded-full bg-white/72 px-3 py-1.5 ring-1 ring-blue-100/90">
                            <span className="h-2 w-2 rounded-full bg-[linear-gradient(180deg,#38bdf8,#10b981)]" />
                            AI Smart
                          </span>
                        </div>
                      </div>

                      <div className="mt-5 space-y-4">
                        {operationalImpactComparisons.map((comparison) => (
                          <div
                            key={comparison.label}
                            className="rounded-[24px] bg-white/62 px-4 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] ring-1 ring-white/80"
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div>
                                <div className="text-sm font-semibold text-slate-900">{comparison.label}</div>
                                <div className="mt-1 text-xs text-slate-500">{comparison.description}</div>
                              </div>
                              <div className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-700 ring-1 ring-emerald-100">
                                {comparison.delta}
                              </div>
                            </div>

                            <div className="mt-4 space-y-3">
                              <ComparisonBar
                                label={comparison.beforeLabel}
                                value={comparison.beforeValue}
                                width={comparison.beforeWidth}
                                tone="manual"
                              />
                              <ComparisonBar
                                label={comparison.afterLabel}
                                value={comparison.afterValue}
                                width={comparison.afterWidth}
                                tone="smart"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="relative overflow-hidden rounded-[30px] border border-emerald-100/90 bg-[radial-gradient(circle_at_top_left,rgba(187,247,208,0.45),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(125,211,252,0.34),transparent_34%),linear-gradient(180deg,rgba(247,254,231,0.88),rgba(239,246,255,0.88))] px-5 py-5 shadow-[0_24px_48px_rgba(5,150,105,0.12)] ring-1 ring-white/70">
                    <div className="absolute -right-12 top-10 h-36 w-36 rounded-full bg-emerald-200/40 blur-3xl" />
                    <div className="absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-sky-200/40 blur-3xl" />

                    <div className="relative">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-700">
                        Executive Impact Panel
                      </div>
                      <div className="mt-4 rounded-[26px] bg-white/55 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] ring-1 ring-white/80 backdrop-blur-sm">
                        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-700 ring-1 ring-emerald-100">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Recovery Benchmark
                        </div>
                        <div className="mt-4 text-4xl font-semibold tracking-tight text-slate-950">
                          {loading ? "..." : "62% Faster Recovery"}
                        </div>
                        <div className="mt-2 text-sm leading-6 text-slate-700">
                          AI-assisted restoration compresses outage duration while holding protected infrastructure in a
                          safer operating envelope.
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          <span className="rounded-full bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200/80">
                            1.5 hrs smart recovery
                          </span>
                          <span className="rounded-full bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200/80">
                            {loading ? "..." : `${Math.round(hospitalPct)}% critical load coverage`}
                          </span>
                        </div>

                        <div className="mt-5 space-y-2.5">
                          {EXECUTIVE_IMPACT_OUTCOMES.map((outcome) => (
                            <ValueLine key={outcome} label={outcome} />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.section>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function InlineMetric({
  label,
  value,
  icon: Icon,
  tone
}: {
  label: string;
  value: string;
  icon: typeof Zap;
  tone: "blue" | "green" | "slate";
}) {
  const toneClass =
    tone === "blue"
      ? "bg-[linear-gradient(180deg,rgba(239,246,255,0.96),rgba(219,234,254,0.84))] ring-blue-100"
      : tone === "green"
        ? "bg-[linear-gradient(180deg,rgba(236,253,245,0.96),rgba(209,250,229,0.84))] ring-emerald-100"
        : "bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(248,250,252,0.9))] ring-slate-200/80";

  return (
    <div className={`rounded-[22px] px-4 py-3 shadow-sm ring-1 ${toneClass}`}>
      <div className="flex items-center gap-2 text-slate-500">
        <Icon className="h-4 w-4" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em]">{label}</span>
      </div>
      <div className="mt-2 text-lg font-semibold tracking-tight text-slate-950">{value}</div>
    </div>
  );
}

function ComparisonBar({
  label,
  value,
  width,
  tone
}: {
  label: string;
  value: string;
  width: string;
  tone: "manual" | "smart";
}) {
  const fillClass =
    tone === "smart"
      ? "bg-[linear-gradient(90deg,rgba(56,189,248,0.96),rgba(16,185,129,0.9))] shadow-[0_10px_24px_rgba(14,165,233,0.18)]"
      : "bg-[linear-gradient(90deg,rgba(148,163,184,0.92),rgba(100,116,139,0.9))] shadow-[0_10px_24px_rgba(100,116,139,0.12)]";

  const labelClass =
    tone === "smart"
      ? "text-sky-700 bg-sky-50 ring-sky-100"
      : "text-slate-600 bg-slate-100/90 ring-slate-200/80";

  return (
    <div className="grid gap-2.5 sm:grid-cols-[78px_minmax(0,1fr)_auto] sm:items-center">
      <div className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] ring-1 ${labelClass}`}>
        {label}
      </div>
      <div className="h-3.5 overflow-hidden rounded-full bg-slate-200/70 shadow-[inset_0_1px_2px_rgba(148,163,184,0.28)]">
        <div className={`h-full rounded-full ${fillClass}`} style={{ width }} />
      </div>
      <div className="text-sm font-semibold tracking-tight text-slate-800">{value}</div>
    </div>
  );
}

function ValueLine({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-[18px] bg-white/62 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] ring-1 ring-white/80">
      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
      <span className="text-sm font-medium text-slate-700">{label}</span>
    </div>
  );
}
