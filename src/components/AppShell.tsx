"use client";

import React, { useState } from "react";
import {
  Anchor,
  Map as MapIcon,
  Menu,
  Plus,
  Presentation,
  Ship,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { BACKLOG_PROJECTS } from "@/data/backlog";
import {
  CableProject,
  DEFAULT_PARAMS,
  MarketAndOpexParams,
} from "@/lib/cableEngine";
import BacklogView from "@/components/views/BacklogView";
import DealSimulatorView, {
  SimulatorState,
} from "@/components/views/DealSimulatorView";
import FleetUtilizationView from "@/components/views/FleetUtilizationView";
import ImportCableModal from "@/components/modals/ImportCableModal";
import PresentationMode from "@/components/views/PresentationMode";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";

type ActiveView = "backlog" | "simulator" | "fleet";

const NAV_ITEMS: {
  id: ActiveView;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "backlog",
    label: "Backlog Prioritizer (Map)",
    sublabel: "Cádiz GIS & Portfolio Signals",
    icon: MapIcon,
  },
  {
    id: "simulator",
    label: "Deal Pricing Simulator",
    sublabel: "Waterfall, Stress-Test & Memo",
    icon: SlidersHorizontal,
  },
  {
    id: "fleet",
    label: "Fleet Utilization (Elli F)",
    sublabel: "24-Mo Gantt & Route Optimizer",
    icon: Ship,
  },
];

export default function AppShell() {
  const [activeView, setActiveView] = useState<ActiveView>("backlog");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [presentationOpen, setPresentationOpen] = useState(false);
  const [projects, setProjects] = useState<CableProject[]>(BACKLOG_PROJECTS);
  const [params, setParams] = useState<MarketAndOpexParams>(DEFAULT_PARAMS);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(BACKLOG_PROJECTS.map((p) => p.id))
  );

  const [sim, setSim] = useState<SimulatorState>(() => {
    const first = BACKLOG_PROJECTS[0];
    return {
      projectId: first.id,
      projectName: first.name,
      routeLabel: first.routeLabel,
      lengthKm: first.lengthKm,
      avgDepthM: first.avgDepthM,
      distanceToCadizKm: first.distanceToCadizKm,
      mix: { ...first.mix },
    };
  });

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleAll = (ids: string[]) => {
    setSelectedIds((prev) => {
      const allSelected = ids.every((id) => prev.has(id));
      const next = new Set(prev);
      if (allSelected) {
        ids.forEach((id) => next.delete(id));
      } else {
        ids.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleLoadProjectIntoSimulator = (project: CableProject) => {
    setSim({
      projectId: project.id,
      projectName: project.name,
      routeLabel: project.routeLabel,
      lengthKm: project.lengthKm,
      avgDepthM: project.avgDepthM,
      distanceToCadizKm: project.distanceToCadizKm,
      mix: { ...project.mix },
    });
    setActiveView("simulator");
    setMobileNavOpen(false);
  };

  const handleImportCable = (newProject: CableProject) => {
    setProjects((prev) => [newProject, ...prev]);
    setSelectedIds((prev) => new Set(prev).add(newProject.id));
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeView)!;

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Mobile overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0B2545]/50 backdrop-blur-xs lg:hidden no-print"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Fixed Sidebar — Maritime Industrial Tech Navy */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-[#0B2545] text-white transition-transform duration-200 lg:translate-x-0 no-print ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981]/15 ring-1 ring-[#10B981]/50">
              <Anchor className="h-5 w-5 text-[#10B981]" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-white">
                OEC-IQ{" "}
                <span className="font-normal text-[#10B981]">| CableVal</span>
              </div>
              <div className="text-[10px] font-medium uppercase tracking-widest text-slate-400">
                Oceanic Environmental Cables
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 px-3 py-5">
          <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Executive Modules
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setMobileNavOpen(false);
                  if (typeof window !== "undefined") {
                    window.scrollTo({ top: 0, behavior: "instant" });
                  }
                }}
                className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left transition-all ${
                  isActive
                    ? "bg-[#134074] text-white shadow-sm ring-1 ring-white/15"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? "text-[#10B981]"
                      : "text-slate-400 group-hover:text-white"
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-tight truncate">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {item.sublabel}
                  </div>
                </div>
              </button>
            );
          })}

          <div className="pt-4 px-1 space-y-2">
            <Button
              variant="circular"
              size="sm"
              className="w-full justify-center"
              onClick={() => {
                setImportModalOpen(true);
                setMobileNavOpen(false);
              }}
            >
              <Plus className="h-4 w-4" />
              Import RPL / GeoJSON
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-center border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              onClick={() => {
                setPresentationOpen(true);
                setMobileNavOpen(false);
              }}
            >
              <Presentation className="h-4 w-4 text-[#10B981]" />
              Presentation Mode
            </Button>
          </div>
        </nav>

        {/* Live Market & Asset Telemetry Footer */}
        <div className="border-t border-white/10 p-4 space-y-3">
          <div className="rounded-xl bg-[#071A32] p-3.5 ring-1 ring-white/10">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Live Assumptions</span>
              <span className="inline-flex items-center gap-1 text-[#10B981]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                Synced
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
              <div>
                <div className="text-[10px] text-slate-400">LME Copper</div>
                <div className="font-semibold tabular-nums text-white">
                  €{formatNumber(params.copperPriceEurT)}/t
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Elli F Rate</div>
                <div className="font-semibold tabular-nums text-white">
                  €{formatNumber(params.elliFDayRateEur)}/d
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Cádiz Plant</div>
                <div className="font-semibold tabular-nums text-white">
                  €{formatNumber(params.cadizProcessingEurT)}/t
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Recycling Rate</div>
                <div className="font-semibold tabular-nums text-[#10B981]">
                  99.0%
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
            <span>Hamburg HQ · Cádiz Hub</span>
            <span className="font-mono text-[10px] text-emerald-400">v2.0</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-72 min-w-0">
        {/* Top Executive Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-[#0B2545] hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-[#0B2545] truncate sm:text-lg">
                {activeNavMeta.label}
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                OEC Subsea Decommissioning &amp; Circular Recovery Decision
                Engine
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden md:flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              CS Elli F · Active Portfolio ({selectedIds.size}/{projects.length})
            </div>
            <Button
              variant="default"
              size="sm"
              onClick={() => setPresentationOpen(true)}
            >
              <Presentation className="h-3.5 w-3.5 text-[#10B981]" />
              Boardroom Deck
            </Button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {activeView === "backlog" && (
            <BacklogView
              projects={projects}
              params={params}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onToggleAll={handleToggleAll}
              onSimulateProject={handleLoadProjectIntoSimulator}
              onOpenImportModal={() => setImportModalOpen(true)}
            />
          )}

          {activeView === "simulator" && (
            <DealSimulatorView
              projects={projects}
              sim={sim}
              params={params}
              onChangeSim={setSim}
              onChangeParams={setParams}
              onLoadProject={handleLoadProjectIntoSimulator}
            />
          )}

          {activeView === "fleet" && (
            <FleetUtilizationView
              projects={projects}
              params={params}
              selectedIds={selectedIds}
              onSimulateProject={handleLoadProjectIntoSimulator}
            />
          )}
        </main>
      </div>

      {/* V2 RPL / GeoJSON Import Modal */}
      <ImportCableModal
        open={importModalOpen}
        params={params}
        onClose={() => setImportModalOpen(false)}
        onImport={handleImportCable}
      />

      {/* Executive Boardroom Presentation Mode */}
      <PresentationMode
        open={presentationOpen}
        projects={projects}
        selectedIds={selectedIds}
        params={params}
        sim={sim}
        onSelectSimProject={(project) =>
          setSim({
            projectId: project.id,
            projectName: project.name,
            routeLabel: project.routeLabel,
            lengthKm: project.lengthKm,
            avgDepthM: project.avgDepthM,
            distanceToCadizKm: project.distanceToCadizKm,
            mix: { ...project.mix },
          })
        }
        onClose={() => setPresentationOpen(false)}
      />
    </div>
  );
}
