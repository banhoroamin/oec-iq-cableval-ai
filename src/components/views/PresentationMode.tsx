"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  Anchor,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Leaf,
  Maximize2,
  Printer,
  Scale,
  ShieldCheck,
  Ship,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import {
  CableProject,
  MarketAndOpexParams,
  buildElliFSchedule,
  computeCopperHedgeMetrics,
  evaluateCableDeal,
} from "@/lib/cableEngine";
import { SimulatorState } from "@/components/views/DealSimulatorView";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatEUR, formatNumber, formatPercent } from "@/lib/utils";

interface PresentationModeProps {
  open: boolean;
  projects: CableProject[];
  selectedIds: Set<string>;
  params: MarketAndOpexParams;
  sim: SimulatorState;
  onSelectSimProject: (project: CableProject) => void;
  onClose: () => void;
}

const SLIDE_TITLES = [
  "Executive Summary",
  "Portfolio Commercial Triage",
  "Flagship Deal Economics",
  "CS Elli F Fleet Optimization",
  "Board Decisions & ESG Impact",
];

export default function PresentationMode({
  open,
  projects,
  selectedIds,
  params,
  sim,
  onSelectSimProject,
  onClose,
}: PresentationModeProps) {
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        setSlide((s) => Math.min(SLIDE_TITLES.length - 1, s + 1));
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSlide((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const evaluated = useMemo(
    () =>
      projects.map((project) => ({
        project,
        valuation: evaluateCableDeal(
          {
            lengthKm: project.lengthKm,
            avgDepthM: project.avgDepthM,
            distanceToCadizKm: project.distanceToCadizKm,
            mix: project.mix,
          },
          params
        ),
      })),
    [projects, params]
  );

  const selectedProjects = useMemo(
    () => projects.filter((p) => selectedIds.has(p.id)),
    [projects, selectedIds]
  );

  const selectedEvaluated = useMemo(
    () => evaluated.filter((e) => selectedIds.has(e.project.id)),
    [evaluated, selectedIds]
  );

  const portfolio = useMemo(() => {
    const totalKm = selectedEvaluated.reduce((s, x) => s + x.project.lengthKm, 0);
    const totalRevenue = selectedEvaluated.reduce(
      (s, x) => s + x.valuation.materials.grossMaterialRevenue,
      0
    );
    const totalEbitda = selectedEvaluated.reduce(
      (s, x) => s + x.valuation.operatingEbitda,
      0
    );
    const totalDays = selectedEvaluated.reduce(
      (s, x) => s + x.valuation.totalVesselDays,
      0
    );
    const totalCo2 = selectedEvaluated.reduce(
      (s, x) => s + x.valuation.materials.co2AvoidedTonnes,
      0
    );
    const totalCopperT = selectedEvaluated.reduce(
      (s, x) => s + x.valuation.materials.copperTonnes * params.recyclingYieldPct,
      0
    );

    const buyItems = evaluated.filter((e) => e.valuation.recommendation === "BUY");
    const hybridItems = evaluated.filter(
      (e) => e.valuation.recommendation === "HYBRID"
    );
    const daasItems = evaluated.filter(
      (e) => e.valuation.recommendation === "DAAS"
    );

    const totalMaxBuy = buyItems.reduce(
      (s, x) => s + x.valuation.maxAcquisitionPrice,
      0
    );
    const totalMinDaas = daasItems.reduce(
      (s, x) => s + x.valuation.minDaasFee,
      0
    );

    return {
      totalKm,
      totalRevenue,
      totalEbitda,
      totalDays,
      totalCo2,
      totalCopperT,
      buyItems,
      hybridItems,
      daasItems,
      totalMaxBuy,
      totalMinDaas,
    };
  }, [selectedEvaluated, evaluated, params.recyclingYieldPct]);

  const activeSimValuation = useMemo(
    () =>
      evaluateCableDeal(
        {
          lengthKm: sim.lengthKm,
          avgDepthM: sim.avgDepthM,
          distanceToCadizKm: sim.distanceToCadizKm,
          mix: sim.mix,
        },
        params
      ),
    [sim, params]
  );

  const activeHedge = useMemo(
    () => computeCopperHedgeMetrics(activeSimValuation, params),
    [activeSimValuation, params]
  );

  const waterfallData = useMemo(() => {
    const rev = Math.round(activeSimValuation.materials.grossMaterialRevenue);
    const maritime = Math.round(activeSimValuation.maritimeRecoveryCost);
    const transit = Math.round(activeSimValuation.transitAndFuelCost);
    const cadiz = Math.round(activeSimValuation.cadizProcessingCost);
    const ebitda = Math.round(activeSimValuation.operatingEbitda);

    const a = rev - maritime;
    const b = a - transit;
    const c = b - cadiz;

    return [
      { name: "Material Rev.", range: [0, rev] as [number, number], delta: rev, fill: "#10B981" },
      { name: "Maritime", range: [a, rev] as [number, number], delta: -maritime, fill: "#134074" },
      { name: "Transit", range: [b, a] as [number, number], delta: -transit, fill: "#3B82F6" },
      { name: "Cádiz Plant", range: [c, b] as [number, number], delta: -cadiz, fill: "#64748B" },
      {
        name: "Net EBITDA",
        range: (ebitda >= 0 ? [0, ebitda] : [ebitda, 0]) as [number, number],
        delta: ebitda,
        fill: ebitda >= 0 ? "#059669" : "#EF4444",
      },
    ];
  }, [activeSimValuation]);

  const unoptFleet = useMemo(
    () => buildElliFSchedule(selectedProjects, params, false),
    [selectedProjects, params]
  );
  const optFleet = useMemo(
    () => buildElliFSchedule(selectedProjects, params, true),
    [selectedProjects, params]
  );

  const fleetSavedDays = Math.max(
    0,
    unoptFleet.totalTransitDays - optFleet.totalTransitDays
  );
  const fleetSavedEur = Math.max(
    0,
    unoptFleet.totalTransitCost - optFleet.totalTransitCost
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1200] flex flex-col bg-[#071A32] text-white overflow-hidden">
      {/* Top Boardroom Control Bar */}
      <header className="flex items-center justify-between border-b border-white/10 bg-[#0B2545] px-6 py-3.5 no-print">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#10B981]/20 ring-1 ring-[#10B981]/50">
            <Anchor className="h-4 w-4 text-[#10B981]" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight">
              OEC-IQ | CableVal AI{" "}
              <span className="ml-1.5 rounded bg-[#10B981]/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#10B981]">
                Boardroom Presentation
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              Oceanic Environmental Cables GmbH · Live Executive Deck (Synced
              with Model)
            </div>
          </div>
        </div>

        {/* Slide Jump Pills */}
        <div className="hidden lg:flex items-center gap-1.5">
          {SLIDE_TITLES.map((title, idx) => (
            <button
              key={title}
              type="button"
              onClick={() => setSlide(idx)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                slide === idx
                  ? "bg-[#10B981] text-[#071A32]"
                  : "bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              {idx + 1}. {title}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="border-white/20 bg-white/5 text-white hover:bg-white/15 hover:text-white"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Slide
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="border-white/20 bg-white/5 text-white hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
            Exit Deck
          </Button>
        </div>
      </header>

      {/* Main Slide Canvas */}
      <main className="flex-1 overflow-y-auto p-6 sm:p-10 flex items-center justify-center">
        <div className="w-full max-w-6xl rounded-2xl border border-white/10 bg-white text-[#0B2545] shadow-2xl overflow-hidden">
          {/* Slide 1: Executive Summary */}
          {slide === 0 && (
            <div className="bg-gradient-to-br from-[#0B2545] via-[#134074] to-[#0B2545] text-white p-8 sm:p-12 space-y-8">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-white/15 pb-6">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-[#10B981]/20 px-3 py-1 text-xs font-semibold text-[#10B981] mb-3">
                    <Maximize2 className="h-3.5 w-3.5" />
                    Investment Committee Briefing ·{" "}
                    {new Date().toISOString().slice(0, 10)}
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
                    OEC Subsea Recovery &amp; DaaS Strategy
                  </h1>
                  <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-2xl">
                    Live financial valuation of OEC&apos;s Out-of-Service cable
                    backlog, CS Elli F fleet utilization, and Cádiz 99% circular
                    recycling economics.
                  </p>
                </div>
                <div className="text-right text-xs text-slate-300 tabular-nums">
                  <div>LME Copper: €{formatNumber(params.copperPriceEurT)}/t</div>
                  <div>Elli F Rate: €{formatNumber(params.elliFDayRateEur)}/day</div>
                  <div>Target EBITDA: {formatPercent(params.targetEbitdaMargin, 0)}</div>
                </div>
              </div>

              {/* 4 Big Executive KPIs */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl bg-white/10 p-5 ring-1 ring-white/15 backdrop-blur-sm">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Active Backlog Scope
                  </div>
                  <div className="mt-2 text-3xl font-bold tabular-nums">
                    {formatNumber(portfolio.totalKm)} km
                  </div>
                  <div className="mt-1 text-xs text-slate-300">
                    {selectedEvaluated.length} OOS submarine systems
                  </div>
                </div>

                <div className="rounded-xl bg-white/10 p-5 ring-1 ring-white/15 backdrop-blur-sm">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Gross Material Value
                  </div>
                  <div className="mt-2 text-3xl font-bold tabular-nums text-white">
                    {formatEUR(portfolio.totalRevenue, true)}
                  </div>
                  <div className="mt-1 text-xs text-emerald-300">
                    99% circular recovery at Cádiz
                  </div>
                </div>

                <div className="rounded-xl bg-[#10B981]/20 p-5 ring-1 ring-[#10B981]/50">
                  <div className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
                    Net Operating EBITDA
                  </div>
                  <div className="mt-2 text-3xl font-bold tabular-nums text-[#10B981]">
                    {formatEUR(portfolio.totalEbitda, true)}
                  </div>
                  <div className="mt-1 text-xs text-emerald-100 tabular-nums">
                    {formatEUR(
                      portfolio.totalDays > 0
                        ? portfolio.totalEbitda / portfolio.totalDays
                        : 0
                    )}
                    /vessel-day avg
                  </div>
                </div>

                <div className="rounded-xl bg-white/10 p-5 ring-1 ring-white/15 backdrop-blur-sm">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Circular ESG Impact
                  </div>
                  <div className="mt-2 text-3xl font-bold tabular-nums text-emerald-300">
                    {formatNumber(portfolio.totalCo2, 0)} t
                  </div>
                  <div className="mt-1 text-xs text-slate-300">
                    CO₂e avoided vs. primary mining
                  </div>
                </div>
              </div>

              {/* Core Strategic Thesis */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3 pt-2">
                <div className="rounded-xl bg-[#071A32]/70 p-4 border border-white/10">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#10B981]">
                    01 · Capture Coax Value
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Legacy coaxial trunks deliver ~0.45 t/km Copper, supporting
                    outright asset acquisition up to{" "}
                    <strong className="text-white">
                      {formatEUR(portfolio.totalMaxBuy, true)}
                    </strong>{" "}
                    while holding 25% EBITDA.
                  </p>
                </div>
                <div className="rounded-xl bg-[#071A32]/70 p-4 border border-white/10">
                  <div className="text-xs font-bold uppercase tracking-wider text-red-400">
                    02 · Enforce DaaS on LW Fiber
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Deep-sea LW fiber (~1.4 t/km) destroys margin if bought.
                    Mandate{" "}
                    <strong className="text-white">
                      {formatEUR(portfolio.totalMinDaas, true)}
                    </strong>{" "}
                    in DaaS decommissioning fees from telecom owners.
                  </p>
                </div>
                <div className="rounded-xl bg-[#071A32]/70 p-4 border border-white/10">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    03 · Eliminate Deadhead Steaming
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Clustering CS Elli F campaigns by sea basin saves{" "}
                    <strong className="text-white">
                      {formatNumber(fleetSavedDays, 1)} vessel-days
                    </strong>{" "}
                    and{" "}
                    <strong className="text-white">
                      {formatEUR(fleetSavedEur, true)}
                    </strong>{" "}
                    in charter &amp; MGO fuel burn.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Slide 2: Portfolio Commercial Triage */}
          {slide === 1 && (
            <div className="p-8 sm:p-10 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#10B981]">
                    Slide 02 · Commercial Triage
                  </div>
                  <h2 className="text-2xl font-bold text-[#0B2545]">
                    Backlog Segmentation: Buy Cable vs. Hybrid vs. DaaS
                  </h2>
                </div>
                <Badge variant="default">{projects.length} Systems Modeled</Badge>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {/* BUY Bucket */}
                <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/40 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-emerald-800">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      Buy Cable ({portfolio.buyItems.length})
                    </div>
                    <Badge variant="buy">Asset Purchase</Badge>
                  </div>
                  <div className="text-2xl font-bold tabular-nums text-emerald-700">
                    {formatEUR(
                      portfolio.buyItems.reduce(
                        (s, x) => s + x.valuation.operatingEbitda,
                        0
                      ),
                      true
                    )}{" "}
                    <span className="text-xs font-normal text-slate-600">
                      Op. EBITDA
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    Max Purchase Ceiling:{" "}
                    <strong className="text-[#0B2545]">
                      {formatEUR(portfolio.totalMaxBuy, true)}
                    </strong>
                  </div>
                  <div className="space-y-2 border-t border-emerald-200 pt-3">
                    {portfolio.buyItems.map(({ project, valuation }) => (
                      <div
                        key={project.id}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="font-semibold text-[#0B2545] truncate pr-2">
                          {project.name}
                        </span>
                        <span className="font-bold tabular-nums text-emerald-700 shrink-0">
                          {formatEUR(valuation.operatingEbitda, true)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* HYBRID Bucket */}
                <div className="rounded-xl border-2 border-amber-200 bg-amber-50/40 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-amber-800">
                      <Scale className="h-5 w-5 text-amber-600" />
                      Hybrid Share ({portfolio.hybridItems.length})
                    </div>
                    <Badge variant="hybrid">LME-Indexed</Badge>
                  </div>
                  <div className="text-2xl font-bold tabular-nums text-amber-700">
                    {formatEUR(
                      portfolio.hybridItems.reduce(
                        (s, x) => s + x.valuation.operatingEbitda,
                        0
                      ),
                      true
                    )}{" "}
                    <span className="text-xs font-normal text-slate-600">
                      Op. EBITDA
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    Structure: Zero upfront + Copper-indexed share
                  </div>
                  <div className="space-y-2 border-t border-amber-200 pt-3">
                    {portfolio.hybridItems.length === 0 ? (
                      <div className="text-xs text-slate-500">
                        No systems currently in Hybrid range.
                      </div>
                    ) : (
                      portfolio.hybridItems.map(({ project, valuation }) => (
                        <div
                          key={project.id}
                          className="flex items-center justify-between text-xs"
                        >
                          <span className="font-semibold text-[#0B2545] truncate pr-2">
                            {project.name}
                          </span>
                          <span className="font-bold tabular-nums text-amber-700 shrink-0">
                            {formatEUR(valuation.operatingEbitda, true)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* DAAS Bucket */}
                <div className="rounded-xl border-2 border-red-200 bg-red-50/40 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-red-800">
                      <AlertTriangle className="h-5 w-5 text-red-600" />
                      Charge DaaS ({portfolio.daasItems.length})
                    </div>
                    <Badge variant="daas">Paid Service</Badge>
                  </div>
                  <div className="text-2xl font-bold tabular-nums text-red-700">
                    {formatEUR(portfolio.totalMinDaas, true)}{" "}
                    <span className="text-xs font-normal text-slate-600">
                      Min DaaS Fees
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    Standalone scrap deficit:{" "}
                    <strong className="text-red-700">
                      {formatEUR(
                        portfolio.daasItems.reduce(
                          (s, x) => s + x.valuation.operatingEbitda,
                          0
                        ),
                        true
                      )}
                    </strong>
                  </div>
                  <div className="space-y-2 border-t border-red-200 pt-3">
                    {portfolio.daasItems.map(({ project, valuation }) => (
                      <div
                        key={project.id}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="font-semibold text-[#0B2545] truncate pr-2">
                          {project.name}
                        </span>
                        <span className="font-bold tabular-nums text-red-700 shrink-0">
                          Fee {formatEUR(valuation.minDaasFee, true)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Slide 3: Flagship Deal Economics */}
          {slide === 2 && (
            <div className="p-8 sm:p-10 space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#10B981]">
                    Slide 03 · Unit Economics &amp; LME Hedging
                  </div>
                  <h2 className="text-2xl font-bold text-[#0B2545]">
                    Deal Spotlight: {sim.projectName}
                  </h2>
                </div>
                <select
                  value={sim.projectId}
                  onChange={(e) => {
                    const p = projects.find((x) => x.id === e.target.value);
                    if (p) onSelectSimProject(p);
                  }}
                  className="h-9 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-[#0B2545] no-print"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      Switch Cable: {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <div className="text-xs font-semibold text-slate-500 mb-2">
                    Margin Waterfall Bridge (EUR)
                  </div>
                  <div className="h-[280px] w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={waterfallData}
                        margin={{ top: 12, right: 12, left: 8, bottom: 4 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#E2E8F0"
                        />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 11, fill: "#334155" }}
                          axisLine={{ stroke: "#CBD5E1" }}
                          tickLine={false}
                        />
                        <YAxis
                          tickFormatter={(v) => formatEUR(v, true)}
                          tick={{ fontSize: 11, fill: "#64748B" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <ReferenceLine y={0} stroke="#0B2545" strokeWidth={1.5} />
                        <Tooltip
                          formatter={(_v, _n, item) => [
                            formatEUR(item?.payload?.delta ?? 0),
                            "Impact",
                          ]}
                        />
                        <Bar dataKey="range" radius={[6, 6, 6, 6]} maxBarSize={56}>
                          {waterfallData.map((w, i) => (
                            <Cell key={i} fill={w.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Recommendation
                      </span>
                      <Badge
                        variant={
                          activeSimValuation.recommendation === "BUY"
                            ? "buy"
                            : activeSimValuation.recommendation === "HYBRID"
                            ? "hybrid"
                            : "daas"
                        }
                      >
                        {activeSimValuation.recommendation}
                      </Badge>
                    </div>
                    <div className="text-lg font-bold text-[#0B2545]">
                      {activeSimValuation.recommendationTitle}
                    </div>
                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 text-xs">
                      <div>
                        <div className="text-slate-500">
                          {activeSimValuation.recommendation === "BUY"
                            ? "Max Purchase Price"
                            : "Min DaaS Fee"}
                        </div>
                        <div className="text-base font-bold tabular-nums text-[#0B2545]">
                          {activeSimValuation.recommendation === "BUY"
                            ? formatEUR(activeSimValuation.maxAcquisitionPrice, true)
                            : formatEUR(activeSimValuation.minDaasFee, true)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">EBITDA / Vessel-Day</div>
                        <div
                          className={`text-base font-bold tabular-nums ${
                            activeSimValuation.netValuePerVesselDay >= 0
                              ? "text-emerald-700"
                              : "text-red-600"
                          }`}
                        >
                          {formatEUR(activeSimValuation.netValuePerVesselDay)}/d
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#0B2545] p-4 text-white space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#10B981]">
                      <ShieldCheck className="h-4 w-4" />
                      LME Copper Hedging Floor
                    </div>
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div>
                        <div className="text-[11px] text-slate-300">
                          Break-Even Copper
                        </div>
                        <div className="text-lg font-bold tabular-nums">
                          €{formatNumber(activeHedge.breakEvenCopperEurT)}/t
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-300">
                          25% EBITDA Floor
                        </div>
                        <div className="text-lg font-bold tabular-nums text-[#10B981]">
                          €{formatNumber(activeHedge.targetHedgeCopperEurT)}/t
                        </div>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-300 pt-1 border-t border-white/15">
                      Copper exposure:{" "}
                      <strong className="text-white">
                        {formatNumber(activeHedge.copperExposureTonnes, 0)} t
                      </strong>{" "}
                      at 99% Cádiz recycling yield.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Slide 4: CS Elli F Fleet Optimization */}
          {slide === 3 && (
            <div className="p-8 sm:p-10 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#10B981]">
                    Slide 04 · Maritime Fleet Productivity
                  </div>
                  <h2 className="text-2xl font-bold text-[#0B2545]">
                    CS Elli F — Basin-Clustered Route Optimization
                  </h2>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  <Sparkles className="h-3.5 w-3.5" />+
                  {formatEUR(fleetSavedEur, true)} Margin Protected
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Before · Unoptimized (Basin-Jumping)
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs text-slate-500">Total Days</div>
                      <div className="text-2xl font-bold tabular-nums text-[#0B2545]">
                        {formatNumber(unoptFleet.totalDays, 0)} d
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">
                        Deadhead Transit Cost
                      </div>
                      <div className="text-2xl font-bold tabular-nums text-red-600">
                        -{formatEUR(unoptFleet.totalTransitCost, true)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50/60 p-5 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    After · Basin-Clustered (Med → Atlantic → North Sea)
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs text-slate-600">
                        Total Days (-{formatNumber(fleetSavedDays, 1)}d)
                      </div>
                      <div className="text-2xl font-bold tabular-nums text-emerald-800">
                        {formatNumber(optFleet.totalDays, 0)} d
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-600">
                        Deadhead Transit Cost
                      </div>
                      <div className="text-2xl font-bold tabular-nums text-emerald-700">
                        -{formatEUR(optFleet.totalTransitCost, true)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Top 5 Campaigns by Yield */}
              <div className="rounded-xl border border-slate-200 p-5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0B2545] mb-3">
                  <Ship className="h-4 w-4 text-[#134074]" />
                  Priority Sequencing — Top Campaigns by Operating EBITDA / Day
                </div>
                <div className="space-y-2.5">
                  {[...evaluated]
                    .sort(
                      (a, b) =>
                        b.valuation.netValuePerVesselDay -
                        a.valuation.netValuePerVesselDay
                    )
                    .slice(0, 5)
                    .map(({ project, valuation }, idx) => (
                      <div
                        key={project.id}
                        className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2 text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-400">
                            #{idx + 1}
                          </span>
                          <span className="font-bold text-[#0B2545]">
                            {project.name}
                          </span>
                          <span className="text-slate-500">
                            ({project.region} · {formatNumber(project.lengthKm)} km)
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold tabular-nums text-emerald-700">
                            {formatEUR(valuation.netValuePerVesselDay)}/day
                          </span>
                          <Badge
                            variant={
                              valuation.recommendation === "BUY"
                                ? "buy"
                                : valuation.recommendation === "HYBRID"
                                ? "hybrid"
                                : "daas"
                            }
                          >
                            {valuation.recommendation}
                          </Badge>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* Slide 5: Board Decisions & ESG Impact */}
          {slide === 4 && (
            <div className="p-8 sm:p-10 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#10B981]">
                    Slide 05 · Investment Committee Resolutions
                  </div>
                  <h2 className="text-2xl font-bold text-[#0B2545]">
                    Recommended Board Actions &amp; Circular ESG Impact
                  </h2>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
                  <Leaf className="h-3.5 w-3.5" />
                  99% Recycling Yield
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-slate-200 p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    1. Authorize Coax Acquisitions
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Approve acquisition budget up to{" "}
                    <strong className="text-[#0B2545]">
                      {formatEUR(portfolio.totalMaxBuy, true)}
                    </strong>{" "}
                    across {portfolio.buyItems.length} Buy-rated systems,
                    preserving ≥{formatPercent(params.targetEbitdaMargin, 0)}{" "}
                    EBITDA margin.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-red-700">
                    <TrendingUp className="h-4 w-4" />
                    2. Enforce DaaS Pricing Policy
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Require minimum{" "}
                    <strong className="text-[#0B2545]">
                      {formatEUR(portfolio.totalMinDaas, true)}
                    </strong>{" "}
                    in telecom DaaS decommissioning contracts before committing
                    CS Elli F to deep-sea LW fiber recovery.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#134074]">
                    <ShieldCheck className="h-4 w-4" />
                    3. Lock LME &amp; Basin Schedule
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Hedge 70% of{" "}
                    <strong className="text-[#0B2545]">
                      {formatNumber(portfolio.totalCopperT, 0)} t
                    </strong>{" "}
                    recoverable Copper via LME forwards and execute
                    basin-clustered routing to capture{" "}
                    <strong className="text-emerald-700">
                      +{formatEUR(fleetSavedEur, true)}
                    </strong>{" "}
                    in transit savings.
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-gradient-to-r from-[#0B2545] to-[#134074] p-6 text-white flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#10B981]">
                    Verified Circular Economy Outcome (Cádiz Plant)
                  </div>
                  <div className="mt-1 text-xl font-bold">
                    {formatNumber(portfolio.totalCo2, 0)} tonnes of CO₂e avoided
                    across {formatNumber(portfolio.totalKm)} km of seabed cleared
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-slate-300">
                    Recoverable Copper
                  </div>
                  <div className="text-2xl font-bold tabular-nums text-[#10B981]">
                    {formatNumber(portfolio.totalCopperT, 0)} t Cu
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Navigation & Progress Footer */}
      <footer className="flex items-center justify-between border-t border-white/10 bg-[#0B2545] px-6 py-3 no-print">
        <div className="text-xs text-slate-400">
          Slide{" "}
          <strong className="text-white">
            {slide + 1} / {SLIDE_TITLES.length}
          </strong>{" "}
          — {SLIDE_TITLES[slide]} · Use ← / → keys or Esc to exit
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={slide === 0}
            onClick={() => setSlide((s) => Math.max(0, s - 1))}
            className="border-white/20 bg-white/5 text-white hover:bg-white/15 hover:text-white disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <Button
            variant="circular"
            size="sm"
            disabled={slide === SLIDE_TITLES.length - 1}
            onClick={() =>
              setSlide((s) => Math.min(SLIDE_TITLES.length - 1, s + 1))
            }
            className="disabled:opacity-30"
          >
            Next Slide
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </footer>
    </div>
  );
}
