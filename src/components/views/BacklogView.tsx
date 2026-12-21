"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  Anchor,
  ArrowUpDown,
  Banknote,
  Cable,
  CheckCircle2,
  Clock,
  Filter,
  Leaf,
  Plus,
  Scale,
  SlidersHorizontal,
  TrendingUp,
} from "lucide-react";
import {
  CABLE_COMPOSITIONS,
  CableProject,
  CableTypeKey,
  CommercialRecommendation,
  MarketAndOpexParams,
  evaluateCableDeal,
  normalizeMix,
} from "@/lib/cableEngine";
import { EvaluatedProject } from "@/components/map/MaritimeMap";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatEUR, formatNumber, formatPercent } from "@/lib/utils";

const MaritimeMap = dynamic(() => import("@/components/map/MaritimeMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[440px] w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-100/80 text-sm text-slate-500">
      Loading Maritime GIS Map (Cádiz Hub &amp; OOS Backlog)…
    </div>
  ),
});

interface BacklogViewProps {
  projects: CableProject[];
  params: MarketAndOpexParams;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleAll: (ids: string[]) => void;
  onSimulateProject: (project: CableProject) => void;
  onOpenImportModal: () => void;
}

type SortKey =
  | "name"
  | "lengthKm"
  | "distanceToCadizKm"
  | "revenue"
  | "ebitda"
  | "ebitdaPerDay"
  | "vesselDays";

const MIX_COLORS: Record<CableTypeKey, string> = {
  coax: "#10B981",
  lw: "#94A3B8",
  lwp: "#64748B",
  sa: "#134074",
  da: "#0B2545",
};

export default function BacklogView({
  projects,
  params,
  selectedIds,
  onToggleSelect,
  onToggleAll,
  onSimulateProject,
  onOpenImportModal,
}: BacklogViewProps) {
  const [regionFilter, setRegionFilter] = useState<string>("ALL");
  const [recFilter, setRecFilter] = useState<string>("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("ebitdaPerDay");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [highlightedId, setHighlightedId] = useState<string | null>(
    projects[0]?.id ?? null
  );

  const evaluated: EvaluatedProject[] = useMemo(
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

  const signalCounts = useMemo(() => {
    const buy = evaluated.filter((e) => e.valuation.recommendation === "BUY").length;
    const hybrid = evaluated.filter((e) => e.valuation.recommendation === "HYBRID").length;
    const daas = evaluated.filter((e) => e.valuation.recommendation === "DAAS").length;
    return { buy, hybrid, daas };
  }, [evaluated]);

  const filtered = useMemo(() => {
    return evaluated
      .filter(({ project, valuation }) => {
        if (regionFilter !== "ALL" && project.region !== regionFilter)
          return false;
        if (recFilter !== "ALL" && valuation.recommendation !== recFilter)
          return false;
        return true;
      })
      .sort((a, b) => {
        let diff = 0;
        switch (sortKey) {
          case "name":
            diff = a.project.name.localeCompare(b.project.name);
            break;
          case "lengthKm":
            diff = a.project.lengthKm - b.project.lengthKm;
            break;
          case "distanceToCadizKm":
            diff = a.project.distanceToCadizKm - b.project.distanceToCadizKm;
            break;
          case "revenue":
            diff =
              a.valuation.materials.grossMaterialRevenue -
              b.valuation.materials.grossMaterialRevenue;
            break;
          case "ebitda":
            diff = a.valuation.operatingEbitda - b.valuation.operatingEbitda;
            break;
          case "ebitdaPerDay":
            diff =
              a.valuation.netValuePerVesselDay -
              b.valuation.netValuePerVesselDay;
            break;
          case "vesselDays":
            diff = a.valuation.totalVesselDays - b.valuation.totalVesselDays;
            break;
        }
        return sortDir === "asc" ? diff : -diff;
      });
  }, [evaluated, regionFilter, recFilter, sortKey, sortDir]);

  const activeInspector = useMemo(() => {
    return (
      evaluated.find((e) => e.project.id === highlightedId) ??
      filtered[0] ??
      evaluated[0]
    );
  }, [evaluated, filtered, highlightedId]);

  const portfolioKpis = useMemo(() => {
    const active = evaluated.filter(({ project }) =>
      selectedIds.has(project.id)
    );
    const totalKm = active.reduce((s, x) => s + x.project.lengthKm, 0);
    const totalRevenue = active.reduce(
      (s, x) => s + x.valuation.materials.grossMaterialRevenue,
      0
    );
    const totalEbitda = active.reduce(
      (s, x) => s + x.valuation.operatingEbitda,
      0
    );
    const totalVesselDays = active.reduce(
      (s, x) => s + x.valuation.totalVesselDays,
      0
    );
    const totalCo2 = active.reduce(
      (s, x) => s + x.valuation.materials.co2AvoidedTonnes,
      0
    );
    const totalTonnes = active.reduce(
      (s, x) => s + x.valuation.materials.totalTonnes,
      0
    );
    const avgEbitdaPerDay =
      totalVesselDays > 0 ? totalEbitda / totalVesselDays : 0;

    return {
      count: active.length,
      totalKm,
      totalRevenue,
      totalEbitda,
      totalVesselDays,
      totalCo2,
      totalTonnes,
      avgEbitdaPerDay,
    };
  }, [evaluated, selectedIds]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const badgeVariant = (rec: CommercialRecommendation) => {
    if (rec === "BUY") return "buy";
    if (rec === "HYBRID") return "hybrid";
    return "daas";
  };

  const recShortText = (rec: CommercialRecommendation) => {
    if (rec === "BUY") return "Buy Cable";
    if (rec === "HYBRID") return "Hybrid Share";
    return "Charge DaaS";
  };

  const allFilteredSelected =
    filtered.length > 0 &&
    filtered.every(({ project }) => selectedIds.has(project.id));

  return (
    <div className="space-y-5">
      {/* Plain-Language Portfolio Decision Strip + Import CTA */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-1">
            Portfolio Health:
          </span>
          <button
            type="button"
            onClick={() => setRecFilter(recFilter === "BUY" ? "ALL" : "BUY")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
              recFilter === "BUY"
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {signalCounts.buy} Buy Cable{" "}
            <span className="font-normal opacity-80">(Profitable)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setRecFilter(recFilter === "HYBRID" ? "ALL" : "HYBRID")
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
              recFilter === "HYBRID"
                ? "border-amber-600 bg-amber-600 text-white"
                : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            {signalCounts.hybrid} Hybrid Share{" "}
            <span className="font-normal opacity-80">(Borderline)</span>
          </button>

          <button
            type="button"
            onClick={() => setRecFilter(recFilter === "DAAS" ? "ALL" : "DAAS")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
              recFilter === "DAAS"
                ? "border-red-600 bg-red-600 text-white"
                : "border-red-200 bg-red-50 text-red-800 hover:bg-red-100"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {signalCounts.daas} Charge DaaS{" "}
            <span className="font-normal opacity-80">(Fee Required)</span>
          </button>
        </div>

        <Button variant="circular" size="sm" onClick={onOpenImportModal}>
          <Plus className="h-4 w-4" />
          Import Cable (RPL / GeoJSON)
        </Button>
      </div>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-l-4 border-l-[#0B2545]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Selected Backlog Length
              </span>
              <Cable className="h-4 w-4 text-[#134074]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums text-[#0B2545]">
                {formatNumber(portfolioKpis.totalKm)} km
              </span>
              <span className="text-xs text-slate-500">
                ({portfolioKpis.count} of {projects.length} cables)
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums">
              {formatNumber(portfolioKpis.totalTonnes)} tonnes to recycle at
              Cádiz
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#134074]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Recoverable Material Value
              </span>
              <Banknote className="h-4 w-4 text-[#134074]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums text-[#0B2545]">
                {formatEUR(portfolioKpis.totalRevenue, true)}
              </span>
              <span className="text-xs text-emerald-600 font-semibold">
                99% recycled
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums">
              Copper €{formatNumber(params.copperPriceEurT)}/t · rHDPE €
              {formatNumber(params.hdpePriceEurT)}/t
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#10B981]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Net Operating EBITDA
              </span>
              <TrendingUp className="h-4 w-4 text-[#10B981]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span
                className={`text-2xl font-bold tabular-nums ${
                  portfolioKpis.totalEbitda >= 0
                    ? "text-emerald-700"
                    : "text-red-600"
                }`}
              >
                {formatEUR(portfolioKpis.totalEbitda, true)}
              </span>
              <span className="text-xs text-slate-500 tabular-nums">
                {formatEUR(portfolioKpis.avgEbitdaPerDay)}/vessel-day
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1 text-xs text-emerald-700 tabular-nums">
              <Leaf className="h-3.5 w-3.5" />
              {formatNumber(portfolioKpis.totalCo2)} tCO₂e emissions avoided
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                CS Elli F Vessel-Days Needed
              </span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums text-[#0B2545]">
                {formatNumber(portfolioKpis.totalVesselDays, 0)} days
              </span>
              <span className="text-xs text-slate-500 tabular-nums">
                ({(portfolioKpis.totalVesselDays / 330).toFixed(1)} vessel-yrs)
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Recovery + Cádiz transit + 12% weather buffer
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Map + Live Selected Cable Inspector Split */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Anchor className="h-4 w-4 text-[#134074]" />
                Maritime Portfolio Map — Cádiz Recycling Hub
              </CardTitle>
              <CardDescription>
                Click any route to inspect its economics on the right and view
                its transit leg to Cádiz.
              </CardDescription>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 shrink-0 overflow-x-auto">
              <Filter className="ml-1.5 h-3.5 w-3.5 text-slate-400 shrink-0" />
              {(
                ["ALL", "Mediterranean", "North Atlantic", "North Sea"] as const
              ).map((region) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => setRegionFilter(region)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    regionFilter === region
                      ? "bg-[#0B2545] text-white"
                      : "text-slate-600 hover:text-[#0B2545]"
                  }`}
                >
                  {region === "ALL" ? "All" : region}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <MaritimeMap
              items={filtered}
              selectedIds={selectedIds}
              highlightedId={activeInspector?.project.id ?? null}
              onSelectProject={(project) => setHighlightedId(project.id)}
              onSimulateProject={onSimulateProject}
            />
          </CardContent>
        </Card>

        {/* Right Side: Live Cable Decision Inspector */}
        {activeInspector && (
          <Card className="xl:col-span-4 flex flex-col justify-between border-t-4 border-t-[#134074]">
            <div>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Selected System Inspector
                    </div>
                    <CardTitle className="text-lg mt-0.5">
                      {activeInspector.project.name}
                    </CardTitle>
                    <CardDescription className="mt-0.5">
                      {activeInspector.project.routeLabel}
                    </CardDescription>
                  </div>
                  <Badge
                    variant={badgeVariant(
                      activeInspector.valuation.recommendation
                    )}
                  >
                    {recShortText(activeInspector.valuation.recommendation)}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Key Physical Metrics */}
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                  <div>
                    <div className="text-[10px] font-medium text-slate-500">
                      Length
                    </div>
                    <div className="text-sm font-bold tabular-nums text-[#0B2545]">
                      {formatNumber(activeInspector.project.lengthKm)} km
                    </div>
                  </div>
                  <div className="border-x border-slate-200">
                    <div className="text-[10px] font-medium text-slate-500">
                      Avg. Depth
                    </div>
                    <div className="text-sm font-bold tabular-nums text-[#0B2545]">
                      {formatNumber(activeInspector.project.avgDepthM)} m
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-medium text-slate-500">
                      To Cádiz
                    </div>
                    <div className="text-sm font-bold tabular-nums text-[#0B2545]">
                      {formatNumber(activeInspector.project.distanceToCadizKm)}{" "}
                      km
                    </div>
                  </div>
                </div>

                {/* Cable Composition Visual Bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-700">
                      Cable Composition
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {formatNumber(
                        activeInspector.valuation.materials.tonnesPerKm,
                        2
                      )}{" "}
                      t/km ·{" "}
                      {formatNumber(
                        activeInspector.valuation.materials.copperTonnes,
                        0
                      )}{" "}
                      t Cu
                    </span>
                  </div>
                  {(() => {
                    const norm = normalizeMix(activeInspector.project.mix);
                    return (
                      <>
                        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          {(Object.keys(MIX_COLORS) as CableTypeKey[]).map(
                            (k) =>
                              norm[k] > 0 ? (
                                <div
                                  key={k}
                                  style={{
                                    width: `${norm[k]}%`,
                                    backgroundColor: MIX_COLORS[k],
                                  }}
                                />
                              ) : null
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600">
                          {(Object.keys(MIX_COLORS) as CableTypeKey[]).map(
                            (k) =>
                              norm[k] >= 3 ? (
                                <span
                                  key={k}
                                  className="inline-flex items-center gap-1"
                                >
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: MIX_COLORS[k] }}
                                  />
                                  {CABLE_COMPOSITIONS[k].shortLabel}{" "}
                                  {norm[k].toFixed(0)}%
                                </span>
                              ) : null
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>

                <Separator />

                {/* Plain-English P&L Summary */}
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      Gross Material Value (99% yield)
                    </span>
                    <span className="font-semibold tabular-nums text-[#0B2545]">
                      {formatEUR(
                        activeInspector.valuation.materials
                          .grossMaterialRevenue,
                        true
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      Total Maritime &amp; Cádiz OpEx (
                      {formatNumber(
                        activeInspector.valuation.totalVesselDays,
                        0
                      )}{" "}
                      days)
                    </span>
                    <span className="font-semibold tabular-nums text-slate-700">
                      -{formatEUR(activeInspector.valuation.totalOpex, true)}
                    </span>
                  </div>
                  <div className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-2 font-bold">
                    <span className="text-[#0B2545]">
                      Net Operating EBITDA
                    </span>
                    <span
                      className={`tabular-nums ${
                        activeInspector.valuation.operatingEbitda >= 0
                          ? "text-emerald-700"
                          : "text-red-600"
                      }`}
                    >
                      {formatEUR(
                        activeInspector.valuation.operatingEbitda,
                        true
                      )}{" "}
                      (
                      {formatPercent(
                        activeInspector.valuation.operatingMarginPct
                      )}
                      )
                    </span>
                  </div>
                </div>

                {/* Actionable Pricing Guidance */}
                <div
                  className={`rounded-xl border p-3 text-xs ${
                    activeInspector.valuation.recommendation === "BUY"
                      ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                      : activeInspector.valuation.recommendation === "HYBRID"
                      ? "border-amber-200 bg-amber-50/70 text-amber-900"
                      : "border-red-200 bg-red-50/70 text-red-900"
                  }`}
                >
                  <div className="font-bold">
                    {activeInspector.valuation.recommendation === "BUY"
                      ? `Max Purchase Price: ${formatEUR(
                          activeInspector.valuation.maxAcquisitionPrice,
                          true
                        )} (${formatEUR(
                          activeInspector.valuation.maxAcquisitionPricePerKm
                        )}/km)`
                      : `Min DaaS Fee to Charge: ${formatEUR(
                          activeInspector.valuation.minDaasFee,
                          true
                        )} (${formatEUR(
                          activeInspector.valuation.minDaasFeePerKm
                        )}/km)`}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed opacity-90">
                    {activeInspector.project.notes}
                  </p>
                </div>
              </CardContent>
            </div>

            <div className="p-5 pt-0">
              <Button
                className="w-full"
                onClick={() => onSimulateProject(activeInspector.project)}
              >
                <SlidersHorizontal className="h-4 w-4" />
                Open in Deal Pricing Simulator →
              </Button>
            </div>
          </Card>
        )}
      </div>

      {/* Simplified, Readable Backlog Prioritization Table */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">
              Backlog Prioritization Table ({projects.length} OOS Systems)
            </CardTitle>
            <CardDescription>
              Select cables to include in portfolio KPIs and CS Elli F campaign
              planning. Click any row to highlight it on the map.
            </CardDescription>
          </div>
          {recFilter !== "ALL" && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setRecFilter("ALL")}
            >
              Clear Filter ({recFilter})
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 pl-5">
                  <Checkbox
                    checked={allFilteredSelected}
                    onCheckedChange={() =>
                      onToggleAll(filtered.map((f) => f.project.id))
                    }
                    aria-label="Select all projects"
                  />
                </TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => handleSort("name")}
                    className="inline-flex items-center gap-1 hover:text-[#0B2545]"
                  >
                    Cable System <ArrowUpDown className="h-3 w-3" />
                  </button>
                </TableHead>
                <TableHead className="text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("lengthKm")}
                    className="inline-flex items-center gap-1 hover:text-[#0B2545]"
                  >
                    Length &amp; Depth <ArrowUpDown className="h-3 w-3" />
                  </button>
                </TableHead>
                <TableHead className="text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("revenue")}
                    className="inline-flex items-center gap-1 hover:text-[#0B2545]"
                  >
                    Material Rev. <ArrowUpDown className="h-3 w-3" />
                  </button>
                </TableHead>
                <TableHead className="text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("ebitda")}
                    className="inline-flex items-center gap-1 hover:text-[#0B2545]"
                  >
                    Net EBITDA <ArrowUpDown className="h-3 w-3" />
                  </button>
                </TableHead>
                <TableHead className="text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("ebitdaPerDay")}
                    className="inline-flex items-center gap-1 hover:text-[#0B2545]"
                  >
                    EBITDA / Vessel-Day <ArrowUpDown className="h-3 w-3" />
                  </button>
                </TableHead>
                <TableHead className="text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("vesselDays")}
                    className="inline-flex items-center gap-1 hover:text-[#0B2545]"
                  >
                    Vessel-Days <ArrowUpDown className="h-3 w-3" />
                  </button>
                </TableHead>
                <TableHead>Recommended Action</TableHead>
                <TableHead className="pr-5 text-right">Simulate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(({ project, valuation }) => {
                const isSelected = selectedIds.has(project.id);
                const isHighlighted = activeInspector?.project.id === project.id;
                return (
                  <TableRow
                    key={project.id}
                    onClick={() => setHighlightedId(project.id)}
                    className={`cursor-pointer ${
                      isHighlighted ? "bg-blue-50/70" : ""
                    }`}
                  >
                    <TableCell
                      className="pl-5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => onToggleSelect(project.id)}
                        aria-label={`Select ${project.name}`}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#0B2545]">
                          {project.name}
                        </span>
                        {project.isCustom && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            Imported
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {project.routeLabel} ·{" "}
                        {formatNumber(project.distanceToCadizKm)} km from Cádiz
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <div className="font-medium text-[#0B2545]">
                        {formatNumber(project.lengthKm)} km
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatNumber(project.avgDepthM)}m avg depth
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatEUR(valuation.materials.grossMaterialRevenue, true)}
                    </TableCell>
                    <TableCell
                      className={`text-right font-bold tabular-nums ${
                        valuation.operatingEbitda >= 0
                          ? "text-emerald-700"
                          : "text-red-600"
                      }`}
                    >
                      {formatEUR(valuation.operatingEbitda, true)}
                      <div className="text-[10px] font-normal text-slate-500">
                        {formatPercent(valuation.operatingMarginPct)} margin
                      </div>
                    </TableCell>
                    <TableCell
                      className={`text-right font-semibold tabular-nums ${
                        valuation.netValuePerVesselDay >= 0
                          ? "text-[#0B2545]"
                          : "text-red-600"
                      }`}
                    >
                      {formatEUR(valuation.netValuePerVesselDay)}/day
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-slate-600">
                      {formatNumber(valuation.totalVesselDays, 1)} days
                    </TableCell>
                    <TableCell>
                      <Badge variant={badgeVariant(valuation.recommendation)}>
                        {recShortText(valuation.recommendation)}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className="pr-5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onSimulateProject(project)}
                        className="h-7 text-[11px]"
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        Price Deal
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
