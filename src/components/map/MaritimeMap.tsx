"use client";

import React, { useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  Polyline,
  Marker,
  Popup,
  CircleMarker,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  CADIZ_HUB,
  CableProject,
  CommercialRecommendation,
  DealValuation,
} from "@/lib/cableEngine";
import { formatEUR, formatNumber, formatPercent } from "@/lib/utils";

export interface EvaluatedProject {
  project: CableProject;
  valuation: DealValuation;
}

interface MaritimeMapProps {
  items: EvaluatedProject[];
  selectedIds: Set<string>;
  highlightedId: string | null;
  onSelectProject: (project: CableProject) => void;
  onSimulateProject: (project: CableProject) => void;
}

const REC_COLORS: Record<CommercialRecommendation, string> = {
  BUY: "#10B981", // Circular Green
  HYBRID: "#F59E0B", // Amber
  DAAS: "#EF4444", // Crimson
};

const REC_LABELS: Record<CommercialRecommendation, string> = {
  BUY: "Buy Cable (Asset Purchase)",
  HYBRID: "Hybrid Revenue-Share",
  DAAS: "Charge DaaS Fee",
};

export default function MaritimeMap({
  items,
  selectedIds,
  highlightedId,
  onSelectProject,
  onSimulateProject,
}: MaritimeMapProps) {
  const cadizIcon = useMemo(
    () =>
      L.divIcon({
        className: "custom-cadiz-hub-icon",
        html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;width:30px;height:30px;">
            <span style="position:absolute;width:30px;height:30px;border-radius:9999px;background:rgba(16,185,129,0.28);border:2px solid #10B981;"></span>
            <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:#0B2545;border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(11,37,69,0.5);"></span>
          </div>
        `,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      }),
    []
  );

  return (
    <div className="relative h-[440px] w-full overflow-hidden rounded-xl border border-slate-200">
      <MapContainer
        center={[44.0, 2.0]}
        zoom={4}
        minZoom={3}
        maxZoom={10}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          attribution="Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ"
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
        />
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
          opacity={0.75}
        />

        {/* Cádiz Recycling Hub Marker */}
        <Marker position={CADIZ_HUB.coords} icon={cadizIcon}>
          <Popup>
            <div className="p-3 bg-[#0B2545] text-white rounded-t-xl">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                Proprietary Hub
              </div>
              <div className="text-sm font-bold">{CADIZ_HUB.name}</div>
            </div>
            <div className="p-3 text-xs space-y-1.5 text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-500">Coordinates</span>
                <span className="font-mono font-medium">36.53°N, 6.29°W</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Recycling Rate</span>
                <span className="font-semibold text-emerald-600">99.0%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Dedicated Vessel</span>
                <span className="font-semibold text-[#0B2545]">
                  CS Elli F (4,000t)
                </span>
              </div>
            </div>
          </Popup>
        </Marker>

        {/* Cable routes */}
        {items.map(({ project, valuation }) => {
          const color = REC_COLORS[valuation.recommendation];
          const isSelected = selectedIds.has(project.id);
          const isHighlighted = highlightedId === project.id;
          const weight = isHighlighted ? 6 : isSelected ? 4.5 : 2.5;
          const opacity = isHighlighted ? 1 : isSelected ? 0.92 : 0.42;
          const startCoord = project.coordinates[0];
          const endCoord = project.coordinates[project.coordinates.length - 1];

          return (
            <React.Fragment key={project.id}>
              {/* Subtle transit line to Cádiz when highlighted */}
              {isHighlighted && (
                <Polyline
                  positions={[CADIZ_HUB.coords, startCoord]}
                  pathOptions={{
                    color: "#134074",
                    weight: 2,
                    dashArray: "6 6",
                    opacity: 0.75,
                  }}
                />
              )}

              <Polyline
                positions={project.coordinates}
                pathOptions={{
                  color,
                  weight,
                  opacity,
                }}
                eventHandlers={{
                  click: () => onSelectProject(project),
                }}
              >
                <Popup>
                  <div className="overflow-hidden rounded-xl">
                    <div className="bg-[#0B2545] px-3.5 py-2.5 text-white">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">
                          {project.name}
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: `${color}25`,
                            color: color === "#F59E0B" ? "#FCD34D" : color,
                          }}
                        >
                          {valuation.recommendation}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">
                        {project.routeLabel}
                      </div>
                    </div>
                    <div className="p-3.5 space-y-2 bg-white text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="text-[10px] text-slate-500">
                            Length / Depth
                          </div>
                          <div className="font-semibold tabular-nums text-[#0B2545]">
                            {formatNumber(project.lengthKm)} km ·{" "}
                            {formatNumber(project.avgDepthM)}m
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">
                            Dist. to Cádiz
                          </div>
                          <div className="font-semibold tabular-nums text-[#0B2545]">
                            {formatNumber(project.distanceToCadizKm)} km
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">
                            Operating EBITDA
                          </div>
                          <div
                            className={`font-bold tabular-nums ${
                              valuation.operatingEbitda >= 0
                                ? "text-emerald-600"
                                : "text-red-600"
                            }`}
                          >
                            {formatEUR(valuation.operatingEbitda, true)} (
                            {formatPercent(valuation.operatingMarginPct)})
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">
                            Elli F Vessel-Days
                          </div>
                          <div className="font-semibold tabular-nums text-[#0B2545]">
                            {formatNumber(valuation.totalVesselDays, 1)} days
                          </div>
                        </div>
                      </div>
                      <div className="pt-1 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-[11px] font-medium text-slate-600">
                          {REC_LABELS[valuation.recommendation]}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSimulateProject(project)}
                          className="rounded-md bg-[#0B2545] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#134074] transition-colors"
                        >
                          Simulate →
                        </button>
                      </div>
                    </div>
                  </div>
                </Popup>
              </Polyline>

              <CircleMarker
                center={startCoord}
                radius={isHighlighted ? 5.5 : 3.5}
                pathOptions={{
                  color: "#FFFFFF",
                  weight: 1.5,
                  fillColor: color,
                  fillOpacity: opacity,
                }}
              />
              <CircleMarker
                center={endCoord}
                radius={isHighlighted ? 5.5 : 3.5}
                pathOptions={{
                  color: "#FFFFFF",
                  weight: 1.5,
                  fillColor: color,
                  fillOpacity: opacity,
                }}
              />
            </React.Fragment>
          );
        })}
      </MapContainer>

      {/* Floating Legend */}
      <div className="pointer-events-auto absolute bottom-3 right-3 z-[400] rounded-lg border border-slate-200/90 bg-white/95 px-3 py-2 shadow-md backdrop-blur-sm">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
          Commercial Signal
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#0B2545]">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
            Buy Cable
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
            Hybrid Share
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
            DaaS Required
          </span>
          <span className="flex items-center gap-1.5 pl-1 border-l border-slate-200">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0B2545] ring-2 ring-emerald-400" />
            Cádiz Hub
          </span>
        </div>
      </div>
    </div>
  );
}
