"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, GitBranch, ShieldCheck, Sparkles, TriangleAlert, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { gridNodes, gridStats } from "@/lib/grid-data";

const PRODUCT_NAME = "GridPhoenix";

const NAV_ITEMS: Array<{ label: string; href: string } | { label: string }> = [
  { label: "Command Center", href: "/" },
  { label: "Grid Topology", href: "/grid-topology" },
  { label: "Power Intelligence", href: "/power-intelligence" }
] as const;

const SUMMARY_CARDS = [
  { label: "Integrity", value: `${gridStats.averageHealth}%`, microLabel: "Stable", tone: "blue", icon: ShieldCheck },
  { label: "Assets", value: `${gridStats.totalNodes}`, microLabel: "Active", tone: "slate", icon: Activity },
  { label: "Risk", value: `${gridStats.criticalRiskCount}`, microLabel: "Alerts", tone: "amber", icon: TriangleAlert },
  { label: "Viability", value: `${gridStats.readinessScore}%`, microLabel: "Ready", tone: "green", icon: Sparkles },
  { label: "Paths", value: `${gridStats.healthyPaths}`, microLabel: "Healthy", tone: "blue", icon: GitBranch }
] as const;

export function PlatformHeader({
  systemStatus = "Online",
  frequencyHz
}: {
  systemStatus?: string;
  frequencyHz?: number;
} = {}) {
  const pathname = usePathname();
  const [utcTime, setUtcTime] = useState<string | null>(null);

  const averageFrequency = useMemo(() => {
    if (typeof frequencyHz === "number") {
      return frequencyHz.toFixed(2);
    }

    const sum = gridNodes.reduce((total, node) => total + node.metrics.frequencyHz, 0);
    return (sum / gridNodes.length).toFixed(2);
  }, [frequencyHz]);

  useEffect(() => {
    setUtcTime(formatUtcTime(new Date()));
    const timer = window.setInterval(() => {
      setUtcTime(formatUtcTime(new Date()));
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <header className="border-b border-slate-200/70 px-5 py-4 md:px-7">
      <div className="flex items-center gap-4">
        <div className="flex shrink-0 items-center gap-3">
          <div className="rounded-2xl border border-blue-100 bg-blue-50 px-3 py-2 text-blue-700 shadow-soft">
            <Zap className="h-5 w-5" />
          </div>
          <div className="text-lg font-semibold tracking-tight text-slate-950">{PRODUCT_NAME}</div>
        </div>

        <nav className="mx-auto grid min-w-[500px] max-w-[640px] flex-1 grid-cols-3 items-center gap-2">
          {NAV_ITEMS.map((item) => {
            const isActive = "href" in item && pathname === item.href;

            if ("href" in item) {
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`rounded-full px-3.5 py-2 text-center text-sm font-medium transition ${
                    isActive ? "bg-slate-950 text-white shadow-lg" : "text-slate-600 hover:bg-white/80 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </Link>
              );
            }

            return (
              <button
                key={item.label}
                type="button"
                className="rounded-full px-3.5 py-2 text-center text-sm font-medium text-slate-500 transition hover:bg-white/70 hover:text-slate-800"
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <HeaderBadge label="System Status" value={systemStatus} tone="emerald" live />
          <HeaderBadge label="Grid Frequency" value={`${averageFrequency} Hz Stable`} tone="blue" />
          <HeaderBadge label="UTC Live Time" value={utcTime} tone="slate" />
        </div>
      </div>
    </header>
  );
}

export function ExecutiveSummaryStrip() {
  return (
    <section className="border-b border-slate-200/70 px-5 py-3.5 md:px-7">
        <div className="flex gap-2.5 overflow-x-auto whitespace-nowrap">
          {SUMMARY_CARDS.map((card) => (
            <SummaryStripCard
              key={card.label}
              label={card.label}
              value={card.value}
              microLabel={card.microLabel}
              tone={card.tone}
              icon={card.icon}
            />
          ))}
        </div>
    </section>
  );
}

function HeaderBadge({
  label,
  value,
  tone,
  live = false
}: {
  label: string;
  value: string | null;
  tone: "emerald" | "blue" | "slate";
  live?: boolean;
}) {
  const className =
    tone === "emerald"
      ? "border-emerald-100 bg-[linear-gradient(180deg,rgba(236,253,245,0.98),rgba(220,252,231,0.82))] text-emerald-700 shadow-[0_12px_30px_rgba(16,185,129,0.14)]"
      : tone === "blue"
        ? "border-blue-100 bg-[linear-gradient(180deg,rgba(239,246,255,0.98),rgba(219,234,254,0.84))] text-blue-700 shadow-[0_12px_30px_rgba(59,130,246,0.14)]"
        : "border-slate-200 bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(248,250,252,0.88))] text-slate-600 shadow-[0_12px_28px_rgba(15,23,42,0.08)]";

  return (
    <div className={`rounded-full border px-3 py-1.5 transition hover:-translate-y-[1px] ${className}`}>
      <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.14em]">
        {live ? <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> : null}
        {label}
      </div>
      <div className="mt-0.5 text-[13px] font-medium">{value ?? "--:--:-- UTC"}</div>
    </div>
  );
}

function SummaryStripCard({
  label,
  value,
  microLabel,
  tone,
  icon: Icon
}: {
  label: string;
  value: string;
  microLabel?: string;
  tone: "blue" | "slate" | "amber" | "green";
  icon: typeof ShieldCheck;
}) {
  const toneClass =
    tone === "amber"
      ? "border-amber-100 bg-[linear-gradient(180deg,rgba(255,251,235,0.98),rgba(254,243,199,0.84))] shadow-[0_16px_34px_rgba(217,119,6,0.14)]"
      : tone === "green"
        ? "border-emerald-100 bg-[linear-gradient(180deg,rgba(236,253,245,0.98),rgba(209,250,229,0.84))] shadow-[0_16px_34px_rgba(5,150,105,0.14)]"
        : tone === "blue"
          ? "border-blue-100 bg-[linear-gradient(180deg,rgba(239,246,255,0.98),rgba(219,234,254,0.84))] shadow-[0_16px_34px_rgba(59,130,246,0.14)]"
          : "border-slate-200 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(241,245,249,0.88))] shadow-[0_16px_34px_rgba(15,23,42,0.08)]";

  return (
    <div className={`min-w-0 flex-1 rounded-[20px] border px-3.5 py-3 transition duration-200 hover:-translate-y-[2px] ${toneClass}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</div>
        <div className="rounded-2xl border border-white/70 bg-white/70 p-2 text-slate-700 shadow-sm">
          <Icon className="h-3.5 w-3.5" />
        </div>
      </div>
      <div className="mt-1 text-[28px] font-semibold leading-none tracking-tight text-slate-950">{value}</div>
      <div className="mt-1 truncate text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500">
        {microLabel ?? ""}
      </div>
    </div>
  );
}

function formatUtcTime(date: Date) {
  const time = date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "UTC"
  });

  return `${time} UTC`;
}
