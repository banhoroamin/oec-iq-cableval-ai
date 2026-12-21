"use client";

import React, { useMemo, useState } from "react";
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
  AlertCircle,
  CalendarClock,
  Compass,
  Download,
  Fuel,
  Link2,
  Ship,
  Sparkles,
} from "lucide-react";
import {
  CableProject,
  MarketAndOpexParams,
  buildElliFSchedule,
  evaluateCableDeal,
} from "@/lib/cableEngine";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatEUR, formatNumber } from "@/lib/utils";

interface FleetUtilizationViewProps {
  projects: CableProject[];
  params: MarketAndOpexParams;
  selectedIds: Set<string>;
  onSimulateProject: (project: CableProject) => void;
}

const ANNUAL_OPERATIONAL_DAYS = 330;

export default function FleetUtilizationView({
  projects,
  params,
  selectedIds,
  onSimulateProject,
}: FleetUtilizationViewProps) {
  const [optimizeRoute, setOptimizeRoute] = useState(true);

  const selectedProjects = useMemo(
    () => projects.filter((p) => selectedIds.has(p.id)),
    [projects, selectedIds]
  );

  const unoptimizedPlan = useMemo(
    () => buildElliFSchedule(selectedProjects, params, false),
    [selectedProjects, params]
  );

  const optimizedPlan = useMemo(
    () => buildElliFSchedule(selectedProjects, params, true),
    [selectedProjects, params]
  );

  const activePlan = optimizeRoute ? optimizedPlan : unoptimizedPlan;

  const optimizationDelta = useMemo(() => {
    const savedDays = Math.max(
      0,
      unoptimizedPlan.totalTransitDays - optimizedPlan.totalTransitDays
    );
    const savedEur = Math.max(
      0,
      unoptimizedPlan.totalTransitCost - optimizedPlan.totalTransitCost
    );
    return { savedDays, savedEur };
  }, [unoptimizedPlan, optimizedPlan]);

  const rankingChartData = useMemo(() => {
    return projects
      .map((project) => {
        const val = evaluateCableDeal(
          {
            lengthKm: project.lengthKm,
            avgDepthM: project.avgDepthM,
            distanceToCadizKm: project.distanceToCadizKm,
            mix: project.mix,
          },
          params
        );
        return {
          name: project.name.replace(" Trans-Atlantic East", " East"),
          ebitdaPerDay: Math.round(val.netValuePerVesselDay),
          recommendation: val.recommendation,
          days: Number(val.totalVesselDays.toFixed(1)),
        };
      })
      .sort((a, b) => b.ebitdaPerDay - a.ebitdaPerDay);
  }, [projects, params]);

  const totalHorizonDays = Math.max(660, Math.ceil(activePlan.totalDays / 30) * 30);
  const recoveryPct =
    activePlan.totalDays > 0
      ? (activePlan.totalRecoveryDays / activePlan.totalDays) * 100
      : 0;
  const transitPct =
    activePlan.totalDays > 0
      ? (activePlan.totalTransitDays / activePlan.totalDays) * 100
      : 0;
  const portPct = Math.max(0, 100 - recoveryPct - transitPct);

  const handleExportScheduleCsv = () => {
    const header = [
      "Sequence",
      "Cable System",
      "Basin",
      "Chained Voyage",
      "Start Day",
      "End Day",
      "Recovery Days",
      "Deadhead Transit Days",
      "Port Days",
      "Total Days",
      "Recommendation",
      "EBITDA / Vessel-Day (EUR)",
    ];
    const rows = activePlan.campaigns.map((item, idx) => [
      String(idx + 1),
      item.project.name,
      item.project.region,
      item.chainedFromPrevious ? "Yes (-34% transit)" : "No",
      String(Math.round(item.startDay) + 1),
      String(Math.round(item.endDay)),
      item.valuation.recoveryDays.toFixed(1),
      item.adjustedTransitDays.toFixed(1),
      item.valuation.portDays.toFixed(1),
      item.adjustedTotalDays.toFixed(1),
      item.valuation.recommendation,
      Math.round(item.valuation.netValuePerVesselDay).toString(),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${c}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `OEC-IQ_Elli-F_${optimizeRoute ? "Optimized" : "Unoptimized"}_Schedule.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* V2 Route Optimization Control Banner */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#10B981]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#134074]">
              V2 — CS Elli F Route Optimizer
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Compare unoptimized basin-jumping vs.{" "}
            <strong className="text-[#0B2545]">
              Basin-Clustered Sequencing
            </strong>{" "}
            (Mediterranean → North Atlantic → North Sea) to eliminate costly
            deadhead steaming.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setOptimizeRoute(false)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                !optimizeRoute
                  ? "bg-white text-[#0B2545] shadow-sm"
                  : "text-slate-600 hover:text-[#0B2545]"
              }`}
            >
              Unoptimized (By Yield)
            </button>
            <button
              type="button"
              onClick={() => setOptimizeRoute(true)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                optimizeRoute
                  ? "bg-[#10B981] text-white shadow-sm"
                  : "text-slate-600 hover:text-[#0B2545]"
              }`}
            >
              Basin-Clustered (Optimized)
            </button>
          </div>
          <Button variant="outline" size="sm" onClick={handleExportScheduleCsv}>
            <Download className="h-3.5 w-3.5" />
            Export Schedule
          </Button>
        </div>
      </div>

      {/* Top Fleet KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-l-4 border-l-[#0B2545]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Total Committed Vessel-Days
              </span>
              <CalendarClock className="h-4 w-4 text-[#134074]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums text-[#0B2545]">
                {formatNumber(activePlan.totalDays, 0)} days
              </span>
              <span className="text-xs text-slate-500 tabular-nums">
                ({(activePlan.totalDays / ANNUAL_OPERATIONAL_DAYS).toFixed(2)}{" "}
                yrs)
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Basis: {ANNUAL_OPERATIONAL_DAYS} active days/yr (35d dry-dock)
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#10B981]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Productive Recovery Share
              </span>
              <Ship className="h-4 w-4 text-[#10B981]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums text-emerald-700">
                {recoveryPct.toFixed(1)}%
              </span>
              <span className="text-xs text-slate-500 tabular-nums">
                ({formatNumber(activePlan.totalRecoveryDays, 0)} recovery days)
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums">
              {formatNumber(activePlan.totalTransitDays, 1)}d transit ·{" "}
              {formatNumber(activePlan.totalPortDays, 0)}d Cádiz port
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-red-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Deadhead Transit &amp; Port Cost
              </span>
              <Fuel className="h-4 w-4 text-red-500" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums text-red-600">
                -{formatEUR(activePlan.totalTransitCost, true)}
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums">
              {formatEUR(params.elliFDayRateEur + params.mgoFuelPerDayEur)}/day
              burned steaming empty
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Route Optimization Uplift
              </span>
              <Sparkles className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums text-emerald-700">
                +{formatEUR(optimizationDelta.savedEur, true)}
              </span>
              <span className="text-xs font-semibold text-emerald-600 tabular-nums">
                (-{formatNumber(optimizationDelta.savedDays, 1)}d)
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {optimizeRoute
                ? "Active — transit savings applied to Gantt"
                : "Switch to Optimized to capture savings"}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Visual Vessel-Time Split Bar (Instant Visual Clarity) */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">
            Where CS Elli F Spends Its Time ({formatNumber(activePlan.totalDays, 0)}{" "}
            Total Days)
          </CardTitle>
          <CardDescription>
            Every empty transit day destroys{" "}
            {formatEUR(params.elliFDayRateEur + params.mgoFuelPerDayEur)} in
            charter &amp; MGO fuel cost.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          <div className="flex h-6 w-full overflow-hidden rounded-lg bg-slate-100 text-[11px] font-bold text-white">
            <div
              className="flex items-center justify-center bg-[#10B981] transition-all"
              style={{ width: `${recoveryPct}%` }}
            >
              {recoveryPct >= 15 && `Recovery ${recoveryPct.toFixed(0)}%`}
            </div>
            <div
              className="flex items-center justify-center bg-red-500 transition-all"
              style={{ width: `${transitPct}%` }}
            >
              {transitPct >= 8 && `Transit ${transitPct.toFixed(0)}%`}
            </div>
            <div
              className="flex items-center justify-center bg-slate-500 transition-all"
              style={{ width: `${portPct}%` }}
            >
              {portPct >= 6 && `Port`}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#10B981]" />
              Productive Cable Recovery (
              {formatNumber(activePlan.totalRecoveryDays, 0)} days)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-red-500" />
              Deadhead Transit Steaming (
              {formatNumber(activePlan.totalTransitDays, 1)} days)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-500" />
              Cádiz Offload &amp; Mobilization (
              {formatNumber(activePlan.totalPortDays, 0)} days)
            </span>
          </div>
        </CardContent>
      </Card>

      {/* V2: Visual 24-Month Campaign Gantt Timeline */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">
                CS Elli F Multi-Campaign Gantt Schedule (24-Month Horizon)
              </CardTitle>
              <CardDescription>
                {optimizeRoute
                  ? "Optimized Basin-Clustered order — consecutive campaigns in the same basin chain directly (-34% deadhead transit)."
                  : "Unoptimized Yield-only order — vessel jumps between basins between campaigns."}
              </CardDescription>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#10B981]" /> Buy
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Hybrid
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-red-500" /> DaaS
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-800" />{" "}
                Transit
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {activePlan.campaigns.length === 0 ? (
            <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-500">
              <AlertCircle className="h-4 w-4" />
              Select projects in Backlog Prioritizer to build the CS Elli F
              Gantt schedule.
            </div>
          ) : (
            <div className="space-y-2.5 overflow-x-auto pb-2">
              {/* Month Axis Header */}
              <div className="min-w-[680px]">
                <div className="grid grid-cols-12 border-b border-slate-200 pb-1.5 pl-48 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} className="border-l border-slate-200 pl-1">
                      Q{Math.floor((i * 2) / 3) + 1} · M{i * 2 + 1}
                    </div>
                  ))}
                </div>

                {/* Gantt Rows */}
                <div className="mt-2 space-y-2">
                  {activePlan.campaigns.map((camp, idx) => {
                    const leftPct = (camp.startDay / totalHorizonDays) * 100;
                    const widthPct = Math.max(
                      2.5,
                      (camp.adjustedTotalDays / totalHorizonDays) * 100
                    );
                    const recSharePct =
                      (camp.valuation.recoveryDays / camp.adjustedTotalDays) *
                      100;
                    const barColor =
                      camp.valuation.recommendation === "BUY"
                        ? "bg-[#10B981]"
                        : camp.valuation.recommendation === "HYBRID"
                        ? "bg-amber-500"
                        : "bg-red-500";

                    return (
                      <div
                        key={camp.project.id}
                        className="flex items-center gap-3 group"
                      >
                        <div className="w-44 shrink-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                              #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => onSimulateProject(camp.project)}
                              className="truncate text-xs font-semibold text-[#0B2545] hover:text-[#134074] hover:underline text-left"
                            >
                              {camp.project.name}
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                            <span>{camp.project.region}</span>
                            {camp.chainedFromPrevious && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1 py-0.2 text-[9px] font-semibold text-emerald-700">
                                <Link2 className="h-2.5 w-2.5" />
                                Chained
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Timeline Track */}
                        <div className="relative h-7 flex-1 rounded-md bg-slate-100/90 border border-slate-200/70">
                          {/* Year 1 divider line */}
                          <div
                            className="absolute inset-y-0 border-l border-dashed border-[#0B2545]/30"
                            style={{
                              left: `${(330 / totalHorizonDays) * 100}%`,
                            }}
                            title="End of Year 1 (330 operational days)"
                          />

                          {/* Campaign Bar */}
                          <div
                            className="absolute top-1 bottom-1 flex overflow-hidden rounded shadow-sm transition-all"
                            style={{
                              left: `${leftPct}%`,
                              width: `${widthPct}%`,
                            }}
                            title={`${camp.project.name}: ${camp.valuation.recoveryDays.toFixed(
                              1
                            )}d recovery + ${camp.adjustedTransitDays.toFixed(
                              1
                            )}d transit`}
                          >
                            <div
                              className={`${barColor} h-full`}
                              style={{ width: `${recSharePct}%` }}
                            />
                            <div
                              className="bg-slate-800/80 h-full"
                              style={{ width: `${100 - recSharePct}%` }}
                            />
                          </div>
                        </div>

                        <div className="w-16 shrink-0 text-right text-[11px] font-semibold tabular-nums text-slate-600">
                          {formatNumber(camp.adjustedTotalDays, 0)}d
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* EBITDA per Vessel-Day Ranking Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Compass className="h-4 w-4 text-[#134074]" />
            Capital Allocation Ranking — EBITDA per Vessel-Day (€/day)
          </CardTitle>
          <CardDescription>
            Green systems generate strong daily profit; red LW fiber systems
            require DaaS contracts before vessel commitment.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={rankingChartData}
                margin={{ top: 12, right: 20, left: 12, bottom: 24 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#334155" }}
                  angle={-15}
                  textAnchor="end"
                  interval={0}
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
                  formatter={(val: number, _name, item) => [
                    `${formatEUR(val)}/day (${item?.payload?.days}d total)`,
                    "Operating EBITDA/day",
                  ]}
                  contentStyle={{
                    borderRadius: "0.75rem",
                    borderColor: "#E2E8F0",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="ebitdaPerDay"
                  radius={[6, 6, 6, 6]}
                  maxBarSize={54}
                >
                  {rankingChartData.map((entry, idx) => {
                    const color =
                      entry.recommendation === "BUY"
                        ? "#10B981"
                        : entry.recommendation === "HYBRID"
                        ? "#F59E0B"
                        : "#EF4444";
                    return <Cell key={idx} fill={color} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Detailed Campaign Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Campaign Deployment Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Seq</TableHead>
                <TableHead>System &amp; Basin</TableHead>
                <TableHead>Window</TableHead>
                <TableHead className="text-right">Recovery</TableHead>
                <TableHead className="text-right">Transit</TableHead>
                <TableHead className="text-right">EBITDA / Day</TableHead>
                <TableHead>Signal</TableHead>
                <TableHead className="pr-5 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activePlan.campaigns.map((camp, idx) => {
                const recVariant =
                  camp.valuation.recommendation === "BUY"
                    ? "buy"
                    : camp.valuation.recommendation === "HYBRID"
                    ? "hybrid"
                    : "daas";
                return (
                  <TableRow key={camp.project.id}>
                    <TableCell className="pl-5 font-bold tabular-nums text-[#0B2545]">
                      #{idx + 1}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#0B2545]">
                          {camp.project.name}
                        </span>
                        {camp.chainedFromPrevious && (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Chained (-34% transit)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {camp.project.region} ·{" "}
                        {formatNumber(camp.project.distanceToCadizKm)} km from
                        Cádiz
                      </div>
                    </TableCell>
                    <TableCell className="text-xs font-medium tabular-nums text-[#0B2545]">
                      Year {camp.year} · Day {Math.round(camp.startDay) + 1}–
                      {Math.round(camp.endDay)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {formatNumber(camp.valuation.recoveryDays, 1)}d
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-red-600 font-medium">
                      {formatNumber(camp.adjustedTransitDays, 1)}d
                    </TableCell>
                    <TableCell
                      className={`text-right font-bold tabular-nums ${
                        camp.valuation.netValuePerVesselDay >= 0
                          ? "text-emerald-700"
                          : "text-red-600"
                      }`}
                    >
                      {formatEUR(camp.valuation.netValuePerVesselDay)}/d
                    </TableCell>
                    <TableCell>
                      <Badge variant={recVariant}>
                        {camp.valuation.recommendation === "BUY"
                          ? "Buy Cable"
                          : camp.valuation.recommendation === "HYBRID"
                          ? "Hybrid"
                          : "DaaS Fee"}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs"
                        onClick={() => onSimulateProject(camp.project)}
                      >
                        Price Deal →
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
