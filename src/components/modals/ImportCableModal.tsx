"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  MapPin,
  Upload,
  X,
} from "lucide-react";
import {
  CableProject,
  MarketAndOpexParams,
  SegmentMix,
  computePolylineLengthKm,
  estimateSeaDistanceToCadizKm,
  evaluateCableDeal,
} from "@/lib/cableEngine";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatEUR, formatNumber, formatPercent } from "@/lib/utils";

interface ImportCableModalProps {
  open: boolean;
  params: MarketAndOpexParams;
  onClose: () => void;
  onImport: (project: CableProject) => void;
}

const SAMPLE_RPL_CSV = `lat,lng
36.85,10.32
37.45,11.65
38.10,13.40
39.55,15.80
40.85,14.25`;

const PRESET_MIXES: { label: string; mix: SegmentMix }[] = [
  {
    label: "Legacy Coax (High Copper)",
    mix: { coax: 80, lw: 0, lwp: 5, sa: 10, da: 5 },
  },
  {
    label: "Deep-Sea LW Fiber",
    mix: { coax: 0, lw: 85, lwp: 8, sa: 5, da: 2 },
  },
  {
    label: "Shallow Armored Shelf",
    mix: { coax: 0, lw: 10, lwp: 20, sa: 45, da: 25 },
  },
];

function parseCoordinatesFromText(raw: string): [number, number][] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // 1. Try GeoJSON
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const json = JSON.parse(trimmed);
      const extractLine = (geom: {
        type?: string;
        coordinates?: unknown;
      }): [number, number][] => {
        if (geom.type === "LineString" && Array.isArray(geom.coordinates)) {
          // GeoJSON uses [lng, lat] -> convert to [lat, lng]
          return geom.coordinates
            .filter(
              (pt): pt is [number, number] =>
                Array.isArray(pt) &&
                pt.length >= 2 &&
                typeof pt[0] === "number" &&
                typeof pt[1] === "number"
            )
            .map(([lng, lat]) => [lat, lng]);
        }
        return [];
      };

      if (json.type === "FeatureCollection" && Array.isArray(json.features)) {
        for (const f of json.features) {
          if (f?.geometry) {
            const pts = extractLine(f.geometry);
            if (pts.length >= 2) return pts;
          }
        }
      } else if (json.type === "Feature" && json.geometry) {
        return extractLine(json.geometry);
      } else if (json.type === "LineString") {
        return extractLine(json);
      }
    } catch {
      // fall through to CSV parser
    }
  }

  // 2. Parse CSV / RPL lines (lat,lng or lat;lng)
  const lines = trimmed.split(/\r?\n/);
  const coords: [number, number][] = [];
  for (const line of lines) {
    const parts = line
      .split(/[,;\t]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      const a = Number(parts[0]);
      const b = Number(parts[1]);
      if (
        !Number.isNaN(a) &&
        !Number.isNaN(b) &&
        Math.abs(a) <= 90 &&
        Math.abs(b) <= 180
      ) {
        coords.push([a, b]);
      }
    }
  }
  return coords;
}

export default function ImportCableModal({
  open,
  params,
  onClose,
  onImport,
}: ImportCableModalProps) {
  const [name, setName] = useState("Med-East OOS 1996");
  const [routeLabel, setRouteLabel] = useState("Tunisia (Tunis) – Italy (Naples)");
  const [region, setRegion] = useState<CableProject["region"]>("Mediterranean");
  const [owner, setOwner] = useState("Telecom Operator Consortium");
  const [avgDepthM, setAvgDepthM] = useState(1450);
  const [mix, setMix] = useState<SegmentMix>(PRESET_MIXES[0].mix);
  const [rawCoords, setRawCoords] = useState(SAMPLE_RPL_CSV);
  const [fileError, setFileError] = useState<string | null>(null);

  const parsedCoords = useMemo(
    () => parseCoordinatesFromText(rawCoords),
    [rawCoords]
  );

  const lengthKm = useMemo(() => {
    const computed = computePolylineLengthKm(parsedCoords);
    return computed > 0 ? computed : 680;
  }, [parsedCoords]);

  const distanceToCadizKm = useMemo(
    () => estimateSeaDistanceToCadizKm(parsedCoords),
    [parsedCoords]
  );

  const previewValuation = useMemo(
    () =>
      evaluateCableDeal(
        {
          lengthKm,
          avgDepthM,
          distanceToCadizKm,
          mix,
        },
        params
      ),
    [lengthKm, avgDepthM, distanceToCadizKm, mix, params]
  );

  if (!open) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const coords = parseCoordinatesFromText(text);
      if (coords.length < 2) {
        setFileError(
          "Could not detect at least 2 valid coordinates. Use CSV (lat,lng) or GeoJSON LineString."
        );
      } else {
        setRawCoords(text);
        const cleanName = file.name.replace(/\.(csv|geojson|json)$/i, "");
        if (cleanName) setName(cleanName);
      }
    };
    reader.readAsText(file);
  };

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_RPL_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "OEC_Sample_RPL_Route.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmImport = () => {
    const coordsToUse: [number, number][] =
      parsedCoords.length >= 2
        ? parsedCoords
        : [
            [36.85, 10.32],
            [38.1, 13.4],
            [40.85, 14.25],
          ];

    const newProject: CableProject = {
      id: `custom-${Date.now()}`,
      name: name.trim() || "Imported OOS Cable",
      routeLabel: routeLabel.trim() || "Custom Imported Route",
      region,
      owner: owner.trim() || "External Telecom Client",
      yearDecommissioned: 2025,
      lengthKm,
      avgDepthM,
      mix: { ...mix },
      coordinates: coordsToUse,
      distanceToCadizKm,
      notes: "Imported via RPL / GeoJSON Cable Importer.",
      isCustom: true,
    };
    onImport(newProject);
    onClose();
  };

  const recVariant =
    previewValuation.recommendation === "BUY"
      ? "buy"
      : previewValuation.recommendation === "HYBRID"
      ? "hybrid"
      : "daas";

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#0B2545]/60 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#0B2545] px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-[#10B981]" />
            <div>
              <h2 className="text-base font-bold">
                Import Submarine Cable Route (RPL / CSV / GeoJSON)
              </h2>
              <p className="text-xs text-slate-300">
                Upload a telecom Route Position List or paste GPS waypoints for
                instant Buy vs. DaaS valuation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Upload Bar */}
          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#134074]/10 text-[#134074]">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#0B2545]">
                  Upload .CSV (lat,lng) or .GeoJSON LineString
                </div>
                <div className="text-xs text-slate-500">
                  Route length &amp; sea distance to Cádiz Hub are calculated
                  automatically
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDownloadSample}
              >
                <Download className="h-3.5 w-3.5" />
                Sample CSV
              </Button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0B2545] px-3 py-2 text-xs font-semibold text-white hover:bg-[#134074] transition-colors">
                <Upload className="h-3.5 w-3.5" />
                Choose File
                <input
                  type="file"
                  accept=".csv,.geojson,.json,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {fileError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
              {fileError}
            </div>
          )}

          {/* Metadata Form */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cable System Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#0B2545] focus:border-[#134074] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Landing Route
              </label>
              <input
                type="text"
                value={routeLabel}
                onChange={(e) => setRouteLabel(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#0B2545] focus:border-[#134074] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Maritime Basin
              </label>
              <select
                value={region}
                onChange={(e) =>
                  setRegion(e.target.value as CableProject["region"])
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#0B2545] focus:border-[#134074] focus:outline-none"
              >
                <option value="Mediterranean">Mediterranean</option>
                <option value="North Atlantic">North Atlantic</option>
                <option value="North Sea">North Sea</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Average Water Depth (m)
              </label>
              <input
                type="number"
                min={50}
                max={5000}
                step={50}
                value={avgDepthM}
                onChange={(e) => setAvgDepthM(Number(e.target.value) || 1000)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums text-[#0B2545] focus:border-[#134074] focus:outline-none"
              />
            </div>
          </div>

          {/* Typology Preset */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Cable Typology Profile
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {PRESET_MIXES.map((preset) => {
                const active =
                  preset.mix.coax === mix.coax && preset.mix.lw === mix.lw;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setMix(preset.mix)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-all ${
                      active
                        ? "border-[#0B2545] bg-[#0B2545] text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Waypoints textarea */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                Route Waypoints (CSV lat,lng or GeoJSON)
              </label>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                <MapPin className="h-3 w-3" />
                {parsedCoords.length} waypoints detected
              </span>
            </div>
            <textarea
              rows={6}
              value={rawCoords}
              onChange={(e) => setRawCoords(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-xs text-[#0B2545] focus:border-[#134074] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Live Valuation Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Instant Valuation Preview
              </span>
              <Badge variant={recVariant}>
                {previewValuation.recommendationTitle}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              <div>
                <div className="text-slate-500">Computed Length</div>
                <div className="font-bold tabular-nums text-[#0B2545]">
                  {formatNumber(lengthKm)} km
                </div>
              </div>
              <div>
                <div className="text-slate-500">Dist. to Cádiz</div>
                <div className="font-bold tabular-nums text-[#0B2545]">
                  {formatNumber(distanceToCadizKm)} km
                </div>
              </div>
              <div>
                <div className="text-slate-500">Operating EBITDA</div>
                <div
                  className={`font-bold tabular-nums ${
                    previewValuation.operatingEbitda >= 0
                      ? "text-emerald-700"
                      : "text-red-600"
                  }`}
                >
                  {formatEUR(previewValuation.operatingEbitda, true)} (
                  {formatPercent(previewValuation.operatingMarginPct)})
                </div>
              </div>
              <div>
                <div className="text-slate-500">Elli F Days</div>
                <div className="font-bold tabular-nums text-[#0B2545]">
                  {formatNumber(previewValuation.totalVesselDays, 1)} days
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="circular" onClick={handleConfirmImport}>
            <CheckCircle2 className="h-4 w-4" />
            Add to Map &amp; Backlog
          </Button>
        </div>
      </div>
    </div>
  );
}
