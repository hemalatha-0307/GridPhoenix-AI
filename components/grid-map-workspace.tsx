"use client";

import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { CheckCircle2, ChevronDown, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { PlatformHeader } from "@/components/platform-chrome";
import type { GridTopologySnapshot, RouteCandidate, SnapshotNode } from "@/lib/topology/types";

const GridMapCanvas = dynamic(
  () => import("@/components/grid-map-canvas").then((module) => module.GridMapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[680px] items-center justify-center rounded-[30px] border border-slate-200/70 bg-white/80 text-sm text-slate-500 shadow-[0_24px_56px_rgba(15,23,42,0.08)]">
        Loading Recovery Zone A digital twin...
      </div>
    )
  }
);

const TYPE_LABEL: Record<SnapshotNode["type"], string> = {
  bess: "BESS",
  powerPlant: "Power Plant",
  substation: "Substation",
  transformer: "Transformer",
  hospital: "Hospital",
  industry: "Industrial Unit",
  waterSystem: "Water System",
  controlRoom: "Control Room",
  house: "House"
};

export function GridMapWorkspace({ initialSnapshot }: { initialSnapshot: GridTopologySnapshot }) {
  const [selectedNodeId, setSelectedNodeId] = useState(initialSnapshot.defaultSelectedNodeId);
  const [highlightedRouteId, setHighlightedRouteId] = useState(initialSnapshot.highlightedRouteId);
  const [zoom, setZoom] = useState(initialSnapshot.zone.default_zoom);
  const [resetSignal, setResetSignal] = useState(0);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);

  const selectedNode = useMemo(
    () => initialSnapshot.nodes.find((node) => node.id === selectedNodeId) ?? initialSnapshot.nodes[0],
    [initialSnapshot.nodes, selectedNodeId]
  );
  const highlightedRoute = useMemo(
    () => initialSnapshot.routes.find((route) => route.id === highlightedRouteId) ?? initialSnapshot.routes[0],
    [highlightedRouteId, initialSnapshot.routes]
  );

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(20,184,166,0.14),transparent_24%),radial-gradient(circle_at_top_right,rgba(59,130,246,0.14),transparent_26%),linear-gradient(180deg,#eef6fb_0%,#f7fafc_46%,#edf5f1_100%)] px-4 py-4 text-slate-900 md:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1820px] flex-col overflow-hidden rounded-[34px] border border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.82),rgba(247,250,252,0.76))] bg-control-grid shadow-[0_36px_90px_rgba(15,23,42,0.14)] backdrop-blur-xl">
        <PlatformHeader systemStatus={initialSnapshot.systemStatus} frequencyHz={initialSnapshot.averageFrequencyHz} />

        <section className="flex-1 p-4 md:p-5">
          <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-slate-400">Grid Topology</div>
              <h1 className="mt-2 text-[30px] font-semibold tracking-tight text-slate-950">
                Recovery Zone A - Industrial Residential Cluster
              </h1>
              <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">
                Utility-grade physical network visibility and route intelligence derived from structured backend data,
                constrained to the active blackout recovery locality.
              </p>
            </div>

            <div className="rounded-full border border-teal-100/80 bg-[linear-gradient(180deg,rgba(240,253,250,0.98),rgba(239,246,255,0.88))] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-slate-600 shadow-[0_14px_28px_rgba(15,23,42,0.08)]">
              Generated {formatGeneratedAt(initialSnapshot.generatedAtUtc)}
            </div>
          </div>

          <div className="mb-4 grid gap-3 lg:grid-cols-5">
            {initialSnapshot.stripMetrics.map((metric) => (
              <TopologyStripMetric key={metric.label} label={metric.label} value={metric.value} />
            ))}
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.56fr_0.56fr]">
            <motion.section
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: "easeOut" }}
              className="relative overflow-hidden rounded-[32px] border border-cyan-100/70 bg-[radial-gradient(circle_at_top_left,rgba(45,212,191,0.18),transparent_26%),radial-gradient(circle_at_top_right,rgba(59,130,246,0.18),transparent_28%),linear-gradient(180deg,rgba(255,255,255,0.98),rgba(244,250,253,0.94))] shadow-[0_28px_64px_rgba(15,23,42,0.08)]"
            >
              <div className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(20,184,166,0.34),rgba(59,130,246,0.34),transparent)]" />

              <div className="absolute left-5 right-5 top-5 z-[550] flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="max-w-xl rounded-[22px] border border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.94),rgba(240,253,250,0.8))] px-4 py-3.5 shadow-[0_20px_42px_rgba(15,23,42,0.12)] backdrop-blur-sm">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal-600/70">Operational Map</div>
                  <div className="mt-1 text-lg font-semibold tracking-tight text-slate-950">
                    Locality-bounded digital twin with progressive visibility
                  </div>
                  <div className="mt-2 text-sm text-slate-600">
                    Zoom Level 1 shows source, plant, and substations. Zoom Level 2 reveals transformers and road-level
                    routing. Zoom Level 3 exposes houses, hospitals, industries, and street-level dependencies.
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {initialSnapshot.routes.map((route) => (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => setHighlightedRouteId(route.id)}
                      className={`rounded-full px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.14em] transition ${
                        route.id === highlightedRouteId
                          ? route.role === "best"
                            ? "bg-[linear-gradient(135deg,#059669,#10b981)] text-white shadow-[0_16px_34px_rgba(16,185,129,0.28)]"
                            : route.role === "backup"
                              ? "bg-[linear-gradient(135deg,#0284c7,#38bdf8)] text-white shadow-[0_16px_34px_rgba(14,165,233,0.28)]"
                              : "bg-[linear-gradient(135deg,#ea580c,#fb923c)] text-white shadow-[0_16px_34px_rgba(249,115,22,0.28)]"
                          : "border border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.92),rgba(248,250,252,0.84))] text-slate-600 shadow-[0_14px_30px_rgba(15,23,42,0.08)]"
                      }`}
                    >
                      {route.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setResetSignal((value) => value + 1)}
                    className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.92),rgba(241,245,249,0.84))] px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-600 shadow-[0_14px_30px_rgba(15,23,42,0.08)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Recenter
                  </button>
                </div>
              </div>

              <div className="absolute bottom-5 left-5 z-[550] flex flex-wrap gap-2">
                <LegendPill label="Best route" tone="best" />
                <LegendPill label="Backup route" tone="backup" />
                <LegendPill label="Risky route" tone="risky" />
                <LegendPill label="Physical power lines" tone="network" />
              </div>

              <div className="absolute bottom-5 right-5 z-[550] rounded-[20px] border border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.94),rgba(239,246,255,0.84))] px-4 py-3 shadow-[0_18px_40px_rgba(15,23,42,0.12)] backdrop-blur-sm">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-700/70">Selected route</div>
                <div className="mt-1 text-sm font-semibold text-slate-900">{highlightedRoute.displayRoute}</div>
              </div>

              <GridMapCanvas
                snapshot={initialSnapshot}
                selectedNodeId={selectedNodeId}
                highlightedRouteId={highlightedRouteId}
                resetSignal={resetSignal}
                zoom={zoom}
                onSelectNode={setSelectedNodeId}
                onZoomChange={setZoom}
              />
            </motion.section>

            <motion.aside
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.42, ease: "easeOut", delay: 0.05 }}
              className="flex max-h-[680px] flex-col overflow-hidden rounded-[32px] border border-blue-100/70 bg-[radial-gradient(circle_at_top_left,rgba(147,197,253,0.2),transparent_26%),radial-gradient(circle_at_bottom_right,rgba(45,212,191,0.14),transparent_28%),linear-gradient(180deg,rgba(255,255,255,0.98),rgba(246,249,252,0.96))] shadow-[0_28px_64px_rgba(15,23,42,0.08)]"
            >
              <div className="border-b border-slate-200/70 px-5 py-5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-sky-700/70">Node Intelligence Panel</div>
                <div className="mt-2 text-xl font-semibold tracking-tight text-slate-950">{selectedNode.name}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <PanelPill label={TYPE_LABEL[selectedNode.type]} />
                  <PanelPill label={selectedNode.metrics.riskStatus} emphasis />
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  Hover gives quick operational preview. Click opens this full inspection panel for electrical, risk,
                  dependency, and diagnostic analysis.
                </p>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                <DetailSection title="Section 1 - Identity">
                  <DetailRow label="Node Name" value={selectedNode.name} />
                  <DetailRow label="Type" value={TYPE_LABEL[selectedNode.type]} />
                  <DetailRow label="Zone" value={selectedNode.zone} />
                  <DetailRow label="Critical Tag" value={selectedNode.criticalTag} />
                </DetailSection>

                <DetailSection title="Section 2 - Live Electrical Metrics">
                  <DetailRow label="Capacity" value={`${selectedNode.metrics.capacityKva} kVA`} />
                  <DetailRow label="Current Load" value={`${selectedNode.metrics.currentLoadKw} kW`} />
                  <DetailRow label="Voltage" value={`${selectedNode.metrics.voltageKv} kV`} />
                  <DetailRow label="Current" value={`${selectedNode.metrics.currentAmp} A`} />
                  <DetailRow label="Frequency" value={`${selectedNode.metrics.frequencyHz} Hz`} />
                  <DetailRow label="Load %" value={`${selectedNode.metrics.loadPercentage}%`} />
                </DetailSection>

                <DetailSection title="Section 3 - Risk & Stability">
                  <DetailRow label="Health Score" value={`${selectedNode.metrics.healthScore}/100`} />
                  <DetailRow label="Voltage Stability" value={selectedNode.metrics.voltageStability} />
                  <DetailRow label="Surge Risk" value={selectedNode.metrics.surgeRisk} />
                  <DetailRow label="Maintenance Due" value={`${selectedNode.metrics.maintenanceDueDays} days`} />
                  <DetailRow label="Fault History" value={selectedNode.metrics.faultHistory} />
                  <DetailRow label="Risk Status" value={selectedNode.metrics.riskStatus} />
                </DetailSection>

                <DetailSection title="Section 4 - Dependencies">
                  <DetailRow label="Connected Houses" value={`${selectedNode.dependencies.connectedHouses}`} />
                  <DetailRow label="Connected Industries" value={`${selectedNode.dependencies.connectedIndustries}`} />
                  <DetailRow label="Connected Hospitals" value={`${selectedNode.dependencies.connectedHospitals}`} />
                  <DetailRow
                    label="Linked Backup Paths"
                    value={selectedNode.dependencies.backupPaths.length ? selectedNode.dependencies.backupPaths.join(", ") : "No alternate path"}
                  />
                  <DetailRow
                    label="Critical Priority Dependencies"
                    value={buildCriticalDependencySummary(selectedNode)}
                  />
                </DetailSection>

                <DetailSection title="Section 5 - Advanced Diagnostics">
                  <button
                    type="button"
                    onClick={() => setDiagnosticsOpen((value) => !value)}
                    className="flex w-full items-center justify-between rounded-[18px] bg-slate-50/80 px-3.5 py-3 ring-1 ring-slate-200/70"
                  >
                    <span className="text-sm font-semibold text-slate-800">Open diagnostics payload</span>
                    <ChevronDown className={`h-4 w-4 text-slate-500 transition ${diagnosticsOpen ? "rotate-180" : ""}`} />
                  </button>

                  {diagnosticsOpen ? (
                    <div className="rounded-[18px] bg-slate-50/80 p-3.5 ring-1 ring-slate-200/70">
                      <pre className="overflow-x-auto whitespace-pre-wrap text-xs leading-6 text-slate-700">
                        {JSON.stringify(selectedNode.diagnostics, null, 2)}
                      </pre>
                    </div>
                  ) : null}
                </DetailSection>
              </div>
            </motion.aside>
          </div>

          <motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.46, ease: "easeOut", delay: 0.08 }}
            className="mt-4 overflow-hidden rounded-[32px] border border-emerald-100/70 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.12),transparent_28%),radial-gradient(circle_at_top_right,rgba(14,165,233,0.12),transparent_30%),linear-gradient(180deg,rgba(255,255,255,0.98),rgba(247,250,252,0.95))] shadow-[0_28px_64px_rgba(15,23,42,0.08)]"
          >
            <div className="border-b border-slate-200/70 px-5 py-5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-emerald-700/70">Route Intelligence</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">
                Best route, fallback route, and risky route from backend graph traversal
              </div>
            </div>

            <div className="grid gap-4 p-5 xl:grid-cols-[1.02fr_0.98fr]">
              <div className="rounded-[28px] border border-emerald-100/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.92),rgba(236,253,245,0.72))] p-5 shadow-[0_18px_40px_rgba(15,23,42,0.06)]">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-700/70">
                      Selected Route Analysis
                    </div>
                    <div className="mt-2 text-xl font-semibold tracking-tight text-slate-950">Current Best Route</div>
                    <div className="mt-3 rounded-[22px] bg-[linear-gradient(135deg,rgba(236,253,245,0.96),rgba(224,242,254,0.9))] px-4 py-4 text-lg font-semibold text-slate-900 ring-1 ring-emerald-100/80">
                      {initialSnapshot.routes[0].displayRoute}
                    </div>
                  </div>

                  <div className="rounded-[24px] border border-emerald-100 bg-[linear-gradient(180deg,rgba(236,253,245,0.98),rgba(209,250,229,0.84))] px-5 py-4 text-center shadow-[0_18px_36px_rgba(16,185,129,0.12)]">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-700">Confidence Score</div>
                    <div className="mt-2 text-4xl font-semibold tracking-tight text-slate-950">
                      {Math.round(initialSnapshot.routes[0].confidenceScore)}%
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {initialSnapshot.routes[0].reasons.map((reason) => (
                    <ReasonLine key={reason} label={reason} />
                  ))}
                </div>
              </div>

              <div className="rounded-[28px] border border-sky-100/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.92),rgba(239,246,255,0.72))] p-5 shadow-[0_18px_40px_rgba(15,23,42,0.06)]">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-700/70">
                      Alternate Route Comparison
                    </div>
                    <div className="mt-2 text-xl font-semibold tracking-tight text-slate-950">
                      Path intelligence benchmark
                    </div>
                  </div>
                    <div className="rounded-full bg-[linear-gradient(135deg,#0f172a,#1e3a8a)] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white">
                      Backend scored
                    </div>
                  </div>

                <div className="mt-4 space-y-3">
                  {initialSnapshot.routes.map((route) => (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => setHighlightedRouteId(route.id)}
                      className={`w-full rounded-[24px] border px-4 py-4 text-left transition ${
                        route.id === highlightedRouteId
                          ? "border-slate-950 bg-slate-950 text-white shadow-[0_22px_40px_rgba(15,23,42,0.2)]"
                          : "border-slate-200/80 bg-slate-50/80 text-slate-900 hover:bg-white"
                      }`}
                    >
                      <div className="flex flex-col gap-5">
                        <div className="flex flex-col gap-1.5 border-b border-slate-200/40 pb-2.5">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold">{route.label}</span>
                            <RouteStatusBadge role={route.role} inverted={route.id === highlightedRouteId} />
                          </div>
                          <div className={`text-sm tracking-tight ${route.id === highlightedRouteId ? "text-slate-200" : "text-slate-600"}`}>
                            {route.displayRoute}
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                          <RouteMetric label="Load Stress" value={`${Math.round(route.loadStressScore)}%`} inverted={route.id === highlightedRouteId} />
                          <RouteMetric label="Route Length" value={`${route.routeLengthKm} km`} inverted={route.id === highlightedRouteId} />
                          <RouteMetric
                            label="Failure Risk"
                            value={`${Math.round(route.failureProbability)}%`}
                            inverted={route.id === highlightedRouteId}
                          />
                          <RouteMetric
                            label="Backup Paths"
                            value={`${Math.round(route.backupAvailability)}`}
                            inverted={route.id === highlightedRouteId}
                          />
                          <RouteMetric
                            label="Stability Score"
                            value={`${Math.round(route.stabilityScore)}/100`}
                            inverted={route.id === highlightedRouteId}
                          />
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.section>
        </section>
      </div>
    </main>
  );
}

function TopologyStripMetric({ label, value }: { label: string; value: string }) {
  const toneClass =
    label === "Total Nodes"
      ? "border-slate-200/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(248,250,252,0.94))]"
      : label === "Critical Assets"
        ? "border-cyan-100/80 bg-[linear-gradient(180deg,rgba(239,246,255,0.98),rgba(224,242,254,0.9))]"
        : label === "Alternate Paths"
          ? "border-sky-100/80 bg-[linear-gradient(180deg,rgba(239,246,255,0.98),rgba(219,234,254,0.88))]"
          : label === "Dependency Risk"
            ? "border-amber-100/80 bg-[linear-gradient(180deg,rgba(255,251,235,0.98),rgba(254,243,199,0.88))]"
            : "border-emerald-100/80 bg-[linear-gradient(180deg,rgba(236,253,245,0.98),rgba(209,250,229,0.88))]";

  return (
    <div className={`rounded-[22px] border px-4 py-3.5 shadow-[0_14px_30px_rgba(15,23,42,0.06)] ${toneClass}`}>
      <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{value}</div>
    </div>
  );
}

function DetailSection({
  title,
  children
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[24px] border border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.92),rgba(241,245,249,0.84))] p-4 shadow-[0_16px_34px_rgba(15,23,42,0.05)]">
      <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">{title}</div>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[18px] bg-[linear-gradient(180deg,rgba(255,255,255,0.84),rgba(248,250,252,0.9))] px-3.5 py-3 ring-1 ring-slate-200/70">
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</div>
      <div className="mt-1.5 text-sm font-medium leading-6 text-slate-800">{value}</div>
    </div>
  );
}

function ReasonLine({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-[20px] bg-[linear-gradient(180deg,rgba(255,255,255,0.84),rgba(236,253,245,0.88))] px-3.5 py-3 ring-1 ring-emerald-100/80">
      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
      <span className="text-sm font-medium text-slate-800">{label}</span>
    </div>
  );
}

function LegendPill({ label, tone }: { label: string; tone: "best" | "backup" | "risky" | "network" }) {
  const iconClass =
    tone === "best"
      ? "bg-emerald-500"
      : tone === "backup"
        ? "bg-sky-500"
        : tone === "risky"
          ? "bg-orange-500"
          : "bg-slate-400";

  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.94),rgba(248,250,252,0.88))] px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[0_14px_30px_rgba(15,23,42,0.08)]">
      <span className={`h-2.5 w-2.5 rounded-full ${iconClass}`} />
      {label}
    </span>
  );
}

function PanelPill({ label, emphasis = false }: { label: string; emphasis?: boolean }) {
  return (
    <span
      className={`rounded-full px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] ${
        emphasis
          ? "bg-[linear-gradient(135deg,#0f172a,#1e3a8a)] text-white"
          : "border border-slate-200/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(248,250,252,0.82))] text-slate-600"
      }`}
    >
      {label}
    </span>
  );
}

function RouteMetric({
  label,
  value,
  inverted
}: {
  label: string;
  value: string;
  inverted: boolean;
}) {
  return (
    <div className={`rounded-[18px] px-3 py-2.5 ${inverted ? "bg-white/10" : "bg-white/84 ring-1 ring-slate-200/70"}`}>
      <div className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${inverted ? "text-slate-300" : "text-slate-400"}`}>
        {label}
      </div>
      <div className={`mt-1 text-sm font-semibold ${inverted ? "text-white" : "text-slate-800"}`}>{value}</div>
    </div>
  );
}

function RouteStatusBadge({
  role,
  inverted
}: {
  role: RouteCandidate["role"];
  inverted: boolean;
}) {
  const className =
    role === "best"
      ? inverted
        ? "bg-emerald-400/20 text-emerald-100"
        : "bg-emerald-50 text-emerald-700"
      : role === "backup"
        ? inverted
          ? "bg-sky-400/20 text-sky-100"
          : "bg-sky-50 text-sky-700"
        : inverted
          ? "bg-orange-400/20 text-orange-100"
          : "bg-orange-50 text-orange-700";

  const label = role === "best" ? "Best" : role === "backup" ? "Backup" : "Risky";
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] ${className}`}>{label}</span>;
}

function buildCriticalDependencySummary(node: SnapshotNode) {
  if (node.dependencies.connectedHospitals > 0) {
    return `${node.dependencies.connectedHospitals} hospital dependency`;
  }

  if (node.dependencies.connectedWaterSystems > 0) {
    return `${node.dependencies.connectedWaterSystems} water continuity dependency`;
  }

  if (node.dependencies.connectedIndustries > 0) {
    return `${node.dependencies.connectedIndustries} industrial dependency`;
  }

  if (node.dependencies.connectedControlRooms > 0) {
    return `${node.dependencies.connectedControlRooms} command dependency`;
  }

  if (node.dependencies.connectedTransformer) {
    return `Served by ${node.dependencies.connectedTransformer}`;
  }

  return "No critical dependency";
}

function formatGeneratedAt(timestamp: string) {
  return new Date(timestamp).toUTCString().replace("GMT", "UTC");
}
