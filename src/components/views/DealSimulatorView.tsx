"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  RotateCcw,
  Scale,
  ShieldCheck,
  Ship,
  TrendingUp,
} from "lucide-react";
import {
  CABLE_COMPOSITIONS,
  CableProject,
  CableTypeKey,
  DEFAULT_PARAMS,
  MarketAndOpexParams,
  SegmentMix,
  buildCopperSensitivity,
  buildStressTestScenarios,
  computeCopperHedgeMetrics,
  computeRecoverySpeed,
  evaluateCableDeal,
  normalizeMix,
} from "@/lib/cableEngine";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { formatEUR, formatNumber, formatPercent } from "@/lib/utils";

export interface SimulatorState {
  projectId: string;
  projectName: string;
  routeLabel: string;
  lengthKm: number;
  avgDepthM: number;
  distanceToCadizKm: number;
  mix: SegmentMix;
}

interface DealSimulatorViewProps {
  projects: CableProject[];
  sim: SimulatorState;
  params: MarketAndOpexParams;
  onChangeSim: (next: SimulatorState) => void;
  onChangeParams: (next: MarketAndOpexParams) => void;
  onLoadProject: (project: CableProject) => void;
}

const MIX_COLORS: Record<CableTypeKey, string> = {
  coax: "#10B981",
  lw: "#94A3B8",
  lwp: "#64748B",
  sa: "#134074",
  da: "#0B2545",
};

const QUICK_ARCHETYPES: { label: string; mix: SegmentMix; depthM: number }[] = [
  {
    label: "Legacy Coax",
    mix: { coax: 85, lw: 0, lwp: 3, sa: 8, da: 4 },
    depthM: 1800,
  },
  {
    label: "Deep LW Fiber",
    mix: { coax: 0, lw: 88, lwp: 7, sa: 4, da: 1 },
    depthM: 3600,
  },
  {
    label: "Armored Shelf",
    mix: { coax: 0, lw: 10, lwp: 20, sa: 45, da: 25 },
    depthM: 150,
  },
];

type ControlTab = "cable" | "commodities" | "opex";

export default function DealSimulatorView({
  projects,
  sim,
  params,
  onChangeSim,
  onChangeParams,
  onLoadProject,
}: DealSimulatorViewProps) {
  const [activeTab, setActiveTab] = useState<ControlTab>("cable");

  const valuationInput = useMemo(
    () => ({
      lengthKm: sim.lengthKm,
      avgDepthM: sim.avgDepthM,
      distanceToCadizKm: sim.distanceToCadizKm,
      mix: sim.mix,
    }),
    [sim]
  );

  const valuation = useMemo(
    () => evaluateCableDeal(valuationInput, params),
    [valuationInput, params]
  );

  const normalizedMix = useMemo(() => normalizeMix(sim.mix), [sim.mix]);

  const copperSensitivity = useMemo(
    () => buildCopperSensitivity(valuationInput, params),
    [valuationInput, params]
  );

  const stressScenarios = useMemo(
    () => buildStressTestScenarios(valuationInput, params),
    [valuationInput, params]
  );

  const hedgeMetrics = useMemo(
    () => computeCopperHedgeMetrics(valuation, params),
    [valuation, params]
  );

  const waterfallData = useMemo(() => {
    const rev = Math.round(valuation.materials.grossMaterialRevenue);
    const maritime = Math.round(valuation.maritimeRecoveryCost);
    const transit = Math.round(valuation.transitAndFuelCost);
    const cadiz = Math.round(valuation.cadizProcessingCost);
    const ebitda = Math.round(valuation.operatingEbitda);

    const afterMaritime = rev - maritime;
    const afterTransit = afterMaritime - transit;
    const afterCadiz = afterTransit - cadiz;

    return [
      {
        name: "Gross Material Rev.",
        range: [0, rev] as [number, number],
        delta: rev,
        fill: "#10B981",
      },
      {
        name: "Maritime Recovery",
        range: [afterMaritime, rev] as [number, number],
        delta: -maritime,
        fill: "#134074",
      },
      {
        name: "Transit & Fuel",
        range: [afterTransit, afterMaritime] as [number, number],
        delta: -transit,
        fill: "#3B82F6",
      },
      {
        name: "Cádiz Plant",
        range: [afterCadiz, afterTransit] as [number, number],
        delta: -cadiz,
        fill: "#64748B",
      },
      {
        name: "Net Op. EBITDA",
        range: (ebitda >= 0 ? [0, ebitda] : [ebitda, 0]) as [number, number],
        delta: ebitda,
        fill: ebitda >= 0 ? "#059669" : "#EF4444",
      },
    ];
  }, [valuation]);

  const materialChartData = useMemo(
    () => [
      {
        material: "Copper (LME)",
        revenue: Math.round(valuation.materials.copperRevenue),
        tonnes: Number(valuation.materials.copperTonnes.toFixed(1)),
        fill: "#D97706",
      },
      {
        material: "rHDPE / rLDPE",
        revenue: Math.round(valuation.materials.hdpeRevenue),
        tonnes: Number(valuation.materials.hdpeTonnes.toFixed(1)),
        fill: "#10B981",
      },
      {
        material: "Steel Armor",
        revenue: Math.round(valuation.materials.steelRevenue),
        tonnes: Number(valuation.materials.steelTonnes.toFixed(1)),
        fill: "#134074",
      },
      {
        material: "Aluminum",
        revenue: Math.round(valuation.materials.aluminumRevenue),
        tonnes: Number(valuation.materials.aluminumTonnes.toFixed(1)),
        fill: "#64748B",
      },
    ],
    [valuation]
  );

  const handleExportCsv = () => {
    const rows: [string, string][] = [
      ["OEC-IQ | CableVal AI — Investment Committee Deal Memo", ""],
      ["Generated", new Date().toISOString().slice(0, 10)],
      ["Cable System", sim.projectName],
      ["Route", sim.routeLabel],
      ["Length (km)", String(sim.lengthKm)],
      ["Average Depth (m)", String(sim.avgDepthM)],
      ["Distance to Cadiz Hub (km)", String(sim.distanceToCadizKm)],
      ["Recovery Speed (km/day)", String(computeRecoverySpeed(sim.avgDepthM))],
      ["", ""],
      ["Financial Valuation Summary", ""],
      [
        "Gross Material Revenue (EUR)",
        Math.round(valuation.materials.grossMaterialRevenue).toString(),
      ],
      ["Total OpEx (EUR)", Math.round(valuation.totalOpex).toString()],
      [
        "Operating EBITDA (EUR)",
        Math.round(valuation.operatingEbitda).toString(),
      ],
      [
        "Operating Margin (%)",
        (valuation.operatingMarginPct * 100).toFixed(1),
      ],
      ["Net Value per km (EUR/km)", Math.round(valuation.netValuePerKm).toString()],
      [
        "Net Value per Vessel-Day (EUR/day)",
        Math.round(valuation.netValuePerVesselDay).toString(),
      ],
      ["Commercial Recommendation", valuation.recommendationTitle],
      [
        "Max Cable Acquisition Price (EUR)",
        Math.round(valuation.maxAcquisitionPrice).toString(),
      ],
      [
        "Min DaaS Fee to Client (EUR)",
        Math.round(valuation.minDaasFee).toString(),
      ],
      ["", ""],
      ["LME Copper Hedging Floor", ""],
      ["Copper Exposure (tonnes)", String(hedgeMetrics.copperExposureTonnes)],
      ["Break-Even Copper LME (EUR/t)", String(hedgeMetrics.breakEvenCopperEurT)],
      [
        "Target EBITDA Hedge Floor (EUR/t)",
        String(hedgeMetrics.targetHedgeCopperEurT),
      ],
    ];

    const csv = rows
      .map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `OEC-IQ_DealMemo_${sim.projectName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const recStyles = {
    BUY: {
      border: "border-emerald-300 bg-gradient-to-r from-emerald-50/90 to-white",
      icon: <CheckCircle2 className="h-6 w-6 text-emerald-600" />,
      badge: "buy" as const,
    },
    HYBRID: {
      border: "border-amber-300 bg-gradient-to-r from-amber-50/90 to-white",
      icon: <Scale className="h-6 w-6 text-amber-600" />,
      badge: "hybrid" as const,
    },
    DAAS: {
      border: "border-red-300 bg-gradient-to-r from-red-50/90 to-white",
      icon: <AlertTriangle className="h-6 w-6 text-red-600" />,
      badge: "daas" as const,
    },
  }[valuation.recommendation];

  return (
    <div className="space-y-5">
      {/* Print-only Investment Committee Banner */}
      <div className="hidden print-only border-b-2 border-[#0B2545] pb-3 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#10B981]">
              Oceanic Environmental Cables GmbH · Investment Committee Deal Memo
            </div>
            <h1 className="text-xl font-bold text-[#0B2545]">
              {sim.projectName} — {sim.routeLabel}
            </h1>
          </div>
          <div className="text-right text-xs text-slate-600">
            <div>Prepared by OEC-IQ | CableVal AI</div>
            <div>Date: {new Date().toISOString().slice(0, 10)}</div>
          </div>
        </div>
      </div>

      {/* Top Toolbar: System Loader + Export Deal Memo */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#134074]" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Cable:
            </span>
          </div>
          <select
            value={sim.projectId}
            onChange={(e) => {
              const found = projects.find((p) => p.id === e.target.value);
              if (found) onLoadProject(found);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-[#0B2545] focus:border-[#134074] focus:outline-none"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatNumber(p.lengthKm)} km · {p.region})
              </option>
            ))}
          </select>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChangeParams(DEFAULT_PARAMS)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Market Defaults
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export Deal Memo (CSV)
          </Button>
          <Button variant="default" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </Button>
        </div>
      </div>

      {/* Commercial Recommendation Hero Card with 3-Step Visual Equation */}
      <Card className={`border-2 ${recStyles.border} print-break-avoid`}>
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1 max-w-2xl">
              <div className="flex items-center gap-2.5">
                {recStyles.icon}
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Commercial Decision
                </span>
                <Badge variant={recStyles.badge}>
                  {valuation.recommendation}
                </Badge>
              </div>
              <h2 className="text-xl font-bold text-[#0B2545]">
                {valuation.recommendationTitle}
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                {valuation.recommendationSummary}
              </p>
            </div>

            {/* Pricing Action Highlight Box */}
            <div className="flex flex-wrap gap-3">
              {valuation.recommendation === "BUY" ? (
                <div className="rounded-xl border-2 border-emerald-300 bg-white px-4 py-3 shadow-sm min-w-[200px]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Max Purchase Price ({formatPercent(params.targetEbitdaMargin, 0)} EBITDA)
                  </div>
                  <div className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
                    {formatEUR(valuation.maxAcquisitionPrice, true)}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    Up to {formatEUR(valuation.maxAcquisitionPricePerKm)}/km
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border-2 border-red-300 bg-white px-4 py-3 shadow-sm min-w-[200px]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                    Min DaaS Fee to Charge ({formatPercent(params.targetEbitdaMargin, 0)} EBITDA)
                  </div>
                  <div className="mt-1 text-xl font-bold tabular-nums text-red-700">
                    {formatEUR(valuation.minDaasFee, true)}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    Bill telecom {formatEUR(valuation.minDaasFeePerKm)}/km
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm min-w-[165px]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Yield per Vessel-Day
                </div>
                <div
                  className={`mt-1 text-xl font-bold tabular-nums ${
                    valuation.netValuePerVesselDay >= 0
                      ? "text-[#0B2545]"
                      : "text-red-600"
                  }`}
                >
                  {formatEUR(valuation.netValuePerVesselDay)}/d
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {formatNumber(valuation.totalVesselDays, 1)} days ·{" "}
                  {formatEUR(valuation.netValuePerKm)}/km
                </div>
              </div>
            </div>
          </div>

          {/* 3-Step Plain-Language Formula Strip */}
          <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200/80 bg-white/80 p-3 sm:grid-cols-3 text-xs">
            <div className="flex items-center justify-between sm:justify-start sm:gap-3 px-2">
              <span className="text-slate-500 font-medium">
                1. Material Value (99%):
              </span>
              <span className="font-bold tabular-nums text-emerald-700">
                +{formatEUR(valuation.materials.grossMaterialRevenue, true)}
              </span>
            </div>
            <div className="flex items-center justify-between sm:justify-start sm:gap-3 px-2 sm:border-x border-slate-200">
              <span className="text-slate-500 font-medium">
                2. Maritime + Cádiz Cost:
              </span>
              <span className="font-bold tabular-nums text-[#0B2545]">
                -{formatEUR(valuation.totalOpex, true)}
              </span>
            </div>
            <div className="flex items-center justify-between sm:justify-start sm:gap-3 px-2">
              <span className="text-slate-500 font-medium">
                3. Operating Surplus:
              </span>
              <span
                className={`font-bold tabular-nums ${
                  valuation.operatingEbitda >= 0
                    ? "text-emerald-700"
                    : "text-red-600"
                }`}
              >
                {valuation.operatingEbitda >= 0 ? "+" : ""}
                {formatEUR(valuation.operatingEbitda, true)} (
                {formatPercent(valuation.operatingMarginPct)})
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Split: Left Tabbed Controls (Compact, No Long Scroll) + Right Charts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Tabbed Controls Column */}
        <Card className="xl:col-span-4 h-fit no-print">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Simulation Parameters</CardTitle>
            <CardDescription>
              Switch tabs to adjust cable mix, LME prices, or Elli F costs — all
              charts update live.
            </CardDescription>
            {/* Tab Switcher */}
            <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: "cable", label: "Cable Mix" },
                  { id: "commodities", label: "LME Prices" },
                  { id: "opex", label: "Vessel & Plant" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-all ${
                    activeTab === tab.id
                      ? "bg-[#0B2545] text-white shadow-sm"
                      : "text-slate-600 hover:text-[#0B2545]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {activeTab === "cable" && (
              <>
                {/* 1-Click Archetype Presets */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                    Quick Archetype Presets:
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {QUICK_ARCHETYPES.map((arch) => (
                      <button
                        key={arch.label}
                        type="button"
                        onClick={() =>
                          onChangeSim({
                            ...sim,
                            mix: { ...arch.mix },
                            avgDepthM: arch.depthM,
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-semibold text-[#0B2545] hover:border-[#134074] hover:bg-blue-50/50 transition-colors"
                      >
                        {arch.label}
                      </button>
                    ))}
                  </div>
                </div>

                <Separator />

                <SliderRow
                  label="Cable Length"
                  valueDisplay={`${formatNumber(sim.lengthKm)} km`}
                  value={sim.lengthKm}
                  min={200}
                  max={3000}
                  step={20}
                  onChange={(v) => onChangeSim({ ...sim, lengthKm: v })}
                />
                <SliderRow
                  label="Avg. Water Depth"
                  valueDisplay={`${formatNumber(sim.avgDepthM)} m (${
                    valuation.recoverySpeedKmPerDay
                  } km/d)`}
                  value={sim.avgDepthM}
                  min={50}
                  max={4500}
                  step={50}
                  onChange={(v) => onChangeSim({ ...sim, avgDepthM: v })}
                />
                <SliderRow
                  label="Sea Distance to Cádiz"
                  valueDisplay={`${formatNumber(sim.distanceToCadizKm)} km`}
                  value={sim.distanceToCadizKm}
                  min={150}
                  max={4000}
                  step={50}
                  onChange={(v) =>
                    onChangeSim({ ...sim, distanceToCadizKm: v })
                  }
                />

                <Separator />

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-[#0B2545] mb-2">
                    <span>Typology Mix</span>
                    <span className="text-[11px] font-normal text-slate-500">
                      {formatNumber(valuation.materials.tonnesPerKm, 2)} t/km
                    </span>
                  </div>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100 mb-3">
                    {(Object.keys(MIX_COLORS) as CableTypeKey[]).map((key) => {
                      const pct = normalizedMix[key];
                      if (pct <= 0) return null;
                      return (
                        <div
                          key={key}
                          style={{
                            width: `${pct}%`,
                            backgroundColor: MIX_COLORS[key],
                          }}
                        />
                      );
                    })}
                  </div>
                  <div className="space-y-2.5">
                    {(Object.keys(CABLE_COMPOSITIONS) as CableTypeKey[]).map(
                      (key) => (
                        <SliderRow
                          key={key}
                          label={CABLE_COMPOSITIONS[key].label}
                          valueDisplay={`${normalizedMix[key].toFixed(0)}%`}
                          value={sim.mix[key]}
                          min={0}
                          max={100}
                          step={1}
                          dotColor={MIX_COLORS[key]}
                          onChange={(v) =>
                            onChangeSim({
                              ...sim,
                              mix: { ...sim.mix, [key]: v },
                            })
                          }
                        />
                      )
                    )}
                  </div>
                </div>
              </>
            )}

            {activeTab === "commodities" && (
              <div className="space-y-4">
                <SliderRow
                  label="Copper (LME Spot)"
                  valueDisplay={`€${formatNumber(params.copperPriceEurT)}/t`}
                  value={params.copperPriceEurT}
                  min={5500}
                  max={13000}
                  step={100}
                  onChange={(v) =>
                    onChangeParams({ ...params, copperPriceEurT: v })
                  }
                />
                <SliderRow
                  label="rHDPE / rLDPE Polymer"
                  valueDisplay={`€${formatNumber(params.hdpePriceEurT)}/t`}
                  value={params.hdpePriceEurT}
                  min={600}
                  max={1800}
                  step={25}
                  onChange={(v) =>
                    onChangeParams({ ...params, hdpePriceEurT: v })
                  }
                />
                <SliderRow
                  label="Aluminum"
                  valueDisplay={`€${formatNumber(params.aluminumPriceEurT)}/t`}
                  value={params.aluminumPriceEurT}
                  min={1400}
                  max={3500}
                  step={50}
                  onChange={(v) =>
                    onChangeParams({ ...params, aluminumPriceEurT: v })
                  }
                />
                <SliderRow
                  label="Steel Armor Scrap"
                  valueDisplay={`€${formatNumber(params.steelPriceEurT)}/t`}
                  value={params.steelPriceEurT}
                  min={200}
                  max={800}
                  step={10}
                  onChange={(v) =>
                    onChangeParams({ ...params, steelPriceEurT: v })
                  }
                />
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  <strong className="text-[#0B2545]">Copper Dominance:</strong>{" "}
                  Copper represents{" "}
                  <strong className="text-amber-700">
                    {formatPercent(
                      valuation.materials.grossMaterialRevenue > 0
                        ? valuation.materials.copperRevenue /
                            valuation.materials.grossMaterialRevenue
                        : 0,
                      0
                    )}
                  </strong>{" "}
                  of gross material value for this cable configuration.
                </div>
              </div>
            )}

            {activeTab === "opex" && (
              <div className="space-y-4">
                <SliderRow
                  label="CS Elli F Vessel Day Rate"
                  valueDisplay={`€${formatNumber(params.elliFDayRateEur)}/day`}
                  value={params.elliFDayRateEur}
                  min={25000}
                  max={55000}
                  step={500}
                  onChange={(v) =>
                    onChangeParams({ ...params, elliFDayRateEur: v })
                  }
                />
                <SliderRow
                  label="MGO Marine Fuel"
                  valueDisplay={`€${formatNumber(params.mgoFuelPerDayEur)}/day`}
                  value={params.mgoFuelPerDayEur}
                  min={2000}
                  max={9500}
                  step={200}
                  onChange={(v) =>
                    onChangeParams({ ...params, mgoFuelPerDayEur: v })
                  }
                />
                <SliderRow
                  label="Cádiz Recycling Plant"
                  valueDisplay={`€${formatNumber(params.cadizProcessingEurT)}/t`}
                  value={params.cadizProcessingEurT}
                  min={100}
                  max={320}
                  step={5}
                  onChange={(v) =>
                    onChangeParams({ ...params, cadizProcessingEurT: v })
                  }
                />
                <SliderRow
                  label="Target EBITDA Margin Hurdle"
                  valueDisplay={`${(params.targetEbitdaMargin * 100).toFixed(0)}%`}
                  value={Math.round(params.targetEbitdaMargin * 100)}
                  min={10}
                  max={40}
                  step={1}
                  onChange={(v) =>
                    onChangeParams({ ...params, targetEbitdaMargin: v / 100 })
                  }
                />
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
                  <div className="flex justify-between">
                    <span>Recovery Speed (depth-adjusted)</span>
                    <strong className="tabular-nums text-[#0B2545]">
                      {valuation.recoverySpeedKmPerDay} km/day
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Voyages to Cádiz (4,000t hold)</span>
                    <strong className="tabular-nums text-[#0B2545]">
                      {valuation.voyages} round-trip
                      {valuation.voyages > 1 ? "s" : ""}
                    </strong>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Analytics & Charts Column */}
        <div className="space-y-5 xl:col-span-8">
          {/* Margin Waterfall Chart */}
          <Card className="print-break-avoid">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Ship className="h-4 w-4 text-[#134074]" />
                  Deal Economics Waterfall (EUR)
                </CardTitle>
                <CardDescription>
                  Step-by-step margin bridge from gross recycled materials to
                  net operating EBITDA
                </CardDescription>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-slate-500">
                  Operating Margin
                </div>
                <div
                  className={`text-lg font-bold tabular-nums ${
                    valuation.operatingMarginPct >= params.targetEbitdaMargin
                      ? "text-emerald-600"
                      : valuation.operatingMarginPct >= 0
                      ? "text-amber-600"
                      : "text-red-600"
                  }`}
                >
                  {formatPercent(valuation.operatingMarginPct)}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={waterfallData}
                    margin={{ top: 12, right: 16, left: 12, bottom: 4 }}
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
                      formatter={(_val, _name, item) => {
                        const delta = item?.payload?.delta ?? 0;
                        return [
                          `${delta >= 0 ? "+" : ""}${formatEUR(delta)}`,
                          "Cash Impact",
                        ];
                      }}
                      contentStyle={{
                        borderRadius: "0.75rem",
                        borderColor: "#E2E8F0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="range" radius={[6, 6, 6, 6]} maxBarSize={64}>
                      {waterfallData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* V2: LME Stress-Test & Copper Hedging Card */}
          <Card className="print-break-avoid border-t-4 border-t-[#0B2545]">
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                    V2 — LME Stress-Test &amp; Copper Hedging Floor
                  </CardTitle>
                  <CardDescription>
                    Evaluate deal resilience against Copper LME &amp; MGO marine
                    fuel shocks before signing a fixed-price contract.
                  </CardDescription>
                </div>
                <div className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold tabular-nums text-[#0B2545]">
                  Exposure: {formatNumber(hedgeMetrics.copperExposureTonnes, 0)}{" "}
                  t Copper
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 3-Scenario Comparison Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {stressScenarios.map((sc) => {
                  const isBase = sc.id === "base";
                  const badgeVar =
                    sc.valuation.recommendation === "BUY"
                      ? "buy"
                      : sc.valuation.recommendation === "HYBRID"
                      ? "hybrid"
                      : "daas";
                  return (
                    <div
                      key={sc.id}
                      className={`rounded-xl border p-3.5 ${
                        isBase
                          ? "border-[#134074] bg-blue-50/40 ring-1 ring-[#134074]/20"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0B2545]">
                          {sc.label}
                        </span>
                        <Badge variant={badgeVar}>
                          {sc.valuation.recommendation}
                        </Badge>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {sc.subtitle}
                      </div>
                      <div className="mt-3 space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Operating EBITDA</span>
                          <span
                            className={`font-bold tabular-nums ${
                              sc.valuation.operatingEbitda >= 0
                                ? "text-emerald-700"
                                : "text-red-600"
                            }`}
                          >
                            {formatEUR(sc.valuation.operatingEbitda, true)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Margin</span>
                          <span className="font-semibold tabular-nums text-[#0B2545]">
                            {formatPercent(sc.valuation.operatingMarginPct)}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-slate-100 pt-1.5">
                          <span className="text-slate-500">
                            {sc.valuation.recommendation === "BUY"
                              ? "Max Buy Price"
                              : "Min DaaS Fee"}
                          </span>
                          <span className="font-bold tabular-nums text-[#0B2545]">
                            {sc.valuation.recommendation === "BUY"
                              ? formatEUR(sc.valuation.maxAcquisitionPrice, true)
                              : formatEUR(sc.valuation.minDaasFee, true)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Copper Hedge Floor Strip */}
              <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#0B2545] p-4 text-white sm:grid-cols-3">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                    Break-Even LME Copper (0% Margin)
                  </div>
                  <div className="mt-1 text-lg font-bold tabular-nums text-white">
                    €{formatNumber(hedgeMetrics.breakEvenCopperEurT)}/t
                  </div>
                  <div className="text-[11px] text-slate-300 tabular-nums">
                    {hedgeMetrics.currentCopperHeadroomEurT >= 0
                      ? `+€${formatNumber(
                          hedgeMetrics.currentCopperHeadroomEurT
                        )}/t safety buffer`
                      : `€${formatNumber(
                          Math.abs(hedgeMetrics.currentCopperHeadroomEurT)
                        )}/t below break-even`}
                  </div>
                </div>
                <div className="sm:border-x sm:border-white/15 sm:px-4">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                    Hedge Floor for{" "}
                    {formatPercent(params.targetEbitdaMargin, 0)} EBITDA
                  </div>
                  <div className="mt-1 text-lg font-bold tabular-nums text-[#10B981]">
                    €{formatNumber(hedgeMetrics.targetHedgeCopperEurT)}/t
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Lock LME forward above this floor
                  </div>
                </div>
                <div className="sm:pl-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                    Trading Desk Guidance
                  </div>
                  <div className="mt-1 text-xs leading-relaxed text-slate-200">
                    {params.copperPriceEurT >= hedgeMetrics.targetHedgeCopperEurT
                      ? `Current spot (€${formatNumber(
                          params.copperPriceEurT
                        )}/t) exceeds hedge floor — lock 70% of ${formatNumber(
                          hedgeMetrics.copperExposureTonnes,
                          0
                        )}t Cu via LME forward.`
                      : `Spot is below target floor — do not rely on copper upside; require DaaS fee or LME collar.`}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Bottom 2 Charts: Material Breakdown & Copper Sensitivity */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card className="print-break-avoid">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  Recovered Material Value &amp; Tonnage
                </CardTitle>
                <CardDescription>
                  Total {formatNumber(valuation.materials.totalTonnes, 0)} t ·{" "}
                  {formatNumber(valuation.materials.co2AvoidedTonnes, 0)} tCO₂e
                  avoided
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={materialChartData}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        horizontal={false}
                        stroke="#E2E8F0"
                      />
                      <XAxis
                        type="number"
                        tickFormatter={(v) => formatEUR(v, true)}
                        tick={{ fontSize: 10, fill: "#64748B" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="material"
                        width={92}
                        tick={{ fontSize: 11, fill: "#0B2545" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(val: number, _name, item) => [
                          `${formatEUR(val)} (${item?.payload?.tonnes} t)`,
                          "Revenue",
                        ]}
                        contentStyle={{
                          borderRadius: "0.75rem",
                          borderColor: "#E2E8F0",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="revenue" radius={[0, 6, 6, 0]} barSize={22}>
                        {materialChartData.map((m, idx) => (
                          <Cell key={idx} fill={m.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="print-break-avoid">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-1.5 text-sm">
                  <TrendingUp className="h-4 w-4 text-[#10B981]" />
                  Copper LME Sensitivity (€/km)
                </CardTitle>
                <CardDescription>
                  Net value per km across LME Copper €6,000–€12,000/t
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={copperSensitivity}
                      margin={{ top: 8, right: 16, left: 6, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#E2E8F0"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#334155" }}
                        axisLine={{ stroke: "#CBD5E1" }}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(v) => `€${v}`}
                        tick={{ fontSize: 10, fill: "#64748B" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine
                        y={0}
                        stroke="#EF4444"
                        strokeDasharray="4 4"
                      />
                      <Tooltip
                        formatter={(val: number) => [
                          `${formatEUR(val)}/km`,
                          "Net Value/km",
                        ]}
                        labelFormatter={(lbl) => `LME Copper ${lbl}/t`}
                        contentStyle={{
                          borderRadius: "0.75rem",
                          borderColor: "#E2E8F0",
                          fontSize: "12px",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="netValuePerKm"
                        stroke="#134074"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: "#0B2545", strokeWidth: 0 }}
                        activeDot={{ r: 6, fill: "#10B981" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SliderRowProps {
  label: string;
  valueDisplay: string;
  value: number;
  min: number;
  max: number;
  step: number;
  dotColor?: string;
  onChange: (value: number) => void;
}

function SliderRow({
  label,
  valueDisplay,
  value,
  min,
  max,
  step,
  dotColor,
  onChange,
}: SliderRowProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 font-medium text-slate-700">
          {dotColor && (
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: dotColor }}
            />
          )}
          {label}
        </span>
        <span className="font-semibold tabular-nums text-[#0B2545]">
          {valueDisplay}
        </span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v)}
      />
    </div>
  );
}
