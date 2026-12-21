export type CableTypeKey = "coax" | "lw" | "lwp" | "sa" | "da";

export type CommercialRecommendation = "BUY" | "HYBRID" | "DAAS";

export interface MaterialComposition {
  key: CableTypeKey;
  label: string;
  shortLabel: string;
  copper: number; // tonnes per km
  steel: number; // tonnes per km
  hdpe: number; // tonnes per km (HDPE/LDPE)
  aluminum: number; // tonnes per km
}

export const CABLE_COMPOSITIONS: Record<CableTypeKey, MaterialComposition> = {
  coax: {
    key: "coax",
    label: "Coaxial Deep-Sea",
    shortLabel: "Coax",
    copper: 0.45,
    steel: 0.85,
    hdpe: 0.9,
    aluminum: 0.1,
  },
  lw: {
    key: "lw",
    label: "Fiber LW (Lightweight)",
    shortLabel: "Fiber LW",
    copper: 0.18,
    steel: 0.35,
    hdpe: 0.8,
    aluminum: 0.05,
  },
  lwp: {
    key: "lwp",
    label: "Fiber LWP (LW Protected)",
    shortLabel: "Fiber LWP",
    copper: 0.2,
    steel: 0.95,
    hdpe: 0.95,
    aluminum: 0.06,
  },
  sa: {
    key: "sa",
    label: "Fiber SA (Single Armored)",
    shortLabel: "Fiber SA",
    copper: 0.22,
    steel: 2.4,
    hdpe: 1.1,
    aluminum: 0.08,
  },
  da: {
    key: "da",
    label: "Fiber DA (Double Armored)",
    shortLabel: "Fiber DA",
    copper: 0.25,
    steel: 4.8,
    hdpe: 1.4,
    aluminum: 0.1,
  },
};

export const CADIZ_HUB = {
  name: "OEC Recycling Hub — Port of Cádiz",
  coords: [36.5271, -6.2886] as [number, number],
  country: "Spain",
};

export interface MarketAndOpexParams {
  copperPriceEurT: number; // €/t LME default 8,900
  aluminumPriceEurT: number; // €/t default 2,300
  steelPriceEurT: number; // €/t default 420
  hdpePriceEurT: number; // €/t rHDPE/rLDPE default 1,150
  elliFDayRateEur: number; // €/day default 38,000
  mgoFuelPerDayEur: number; // €/day MGO fuel default 4,800
  cadizProcessingEurT: number; // €/t default 180
  recyclingYieldPct: number; // default 0.99 (99%)
  targetEbitdaMargin: number; // default 0.25 (25%)
  weatherContingencyPct: number; // default 0.12 (12% maritime/grapnel buffer)
  vesselCapacityTonnes: number; // default 4,000 t per voyage
  transitSpeedKmPerDay: number; // default 533 km/day (~12 knots)
}

export const DEFAULT_PARAMS: MarketAndOpexParams = {
  copperPriceEurT: 8900,
  aluminumPriceEurT: 2300,
  steelPriceEurT: 420,
  hdpePriceEurT: 1150,
  elliFDayRateEur: 38000,
  mgoFuelPerDayEur: 4800,
  cadizProcessingEurT: 180,
  recyclingYieldPct: 0.99,
  targetEbitdaMargin: 0.25,
  weatherContingencyPct: 0.12,
  vesselCapacityTonnes: 4000,
  transitSpeedKmPerDay: 533,
};

export interface SegmentMix {
  coax: number; // percentage 0..100
  lw: number;
  lwp: number;
  sa: number;
  da: number;
}

export interface CableProject {
  id: string;
  name: string;
  routeLabel: string;
  region: "Mediterranean" | "North Atlantic" | "North Sea";
  owner: string;
  yearDecommissioned: number;
  lengthKm: number;
  avgDepthM: number;
  mix: SegmentMix;
  coordinates: [number, number][]; // simplified [lat, lng] polyline
  distanceToCadizKm: number; // maritime sea-lane distance to Cádiz Hub
  notes: string;
  isCustom?: boolean;
}

export interface MaterialBreakdown {
  copperTonnes: number;
  steelTonnes: number;
  hdpeTonnes: number;
  aluminumTonnes: number;
  totalTonnes: number;
  tonnesPerKm: number;
  copperRevenue: number;
  steelRevenue: number;
  hdpeRevenue: number;
  aluminumRevenue: number;
  grossMaterialRevenue: number;
  co2AvoidedTonnes: number; // circular economy ESG metric
}

export interface DealValuation {
  lengthKm: number;
  avgDepthM: number;
  distanceToCadizKm: number;
  recoverySpeedKmPerDay: number;
  voyages: number;
  recoveryDays: number;
  transitDays: number;
  portDays: number;
  totalVesselDays: number;
  materials: MaterialBreakdown;
  maritimeRecoveryCost: number;
  transitAndFuelCost: number;
  cadizProcessingCost: number;
  totalOpex: number;
  operatingEbitda: number; // Gross Material Revenue - Total OpEx (before buy/DaaS)
  operatingMarginPct: number;
  netValuePerKm: number;
  netValuePerVesselDay: number;
  revenuePerKm: number;
  opexPerKm: number;
  recommendation: CommercialRecommendation;
  recommendationTitle: string;
  recommendationSummary: string;
  maxAcquisitionPrice: number; // Max € OEC can pay to still hit target EBITDA margin
  maxAcquisitionPricePerKm: number;
  minDaasFee: number; // Min € OEC must charge telecom client to hit target EBITDA margin
  minDaasFeePerKm: number;
  projectedDealEbitda: number;
  projectedDealMarginPct: number;
}

export interface StressScenario {
  id: "bear" | "base" | "bull";
  label: string;
  subtitle: string;
  copperPriceEurT: number;
  mgoFuelPerDayEur: number;
  valuation: DealValuation;
}

export interface HedgeMetrics {
  breakEvenCopperEurT: number; // LME Copper €/t where Operating EBITDA = 0
  targetHedgeCopperEurT: number; // LME Copper €/t where Operating Margin = target EBITDA margin
  copperExposureTonnes: number;
  currentCopperHeadroomEurT: number; // current LME - breakEven
}

/**
 * Haversine distance in km between two [lat, lng] points.
 */
export function haversineKm(
  a: [number, number],
  b: [number, number]
): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Computes total polyline length (km) with a 1.05 seabed slack factor.
 */
export function computePolylineLengthKm(coords: [number, number][]): number {
  if (coords.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    total += haversineKm(coords[i], coords[i + 1]);
  }
  return Math.round(total * 1.05);
}

/**
 * Estimates sea-lane distance from nearest cable endpoint to Cádiz Hub (1.22x maritime routing factor).
 */
export function estimateSeaDistanceToCadizKm(
  coords: [number, number][]
): number {
  if (coords.length === 0) return 1500;
  const distances = coords.map((c) => haversineKm(CADIZ_HUB.coords, c));
  const minStraight = Math.min(...distances);
  return Math.max(120, Math.round(minStraight * 1.22));
}

/**
 * Computes realistic recovery speed (18 to 35 km/day) based on average seabed depth.
 */
export function computeRecoverySpeed(avgDepthM: number): number {
  const minDepth = 100;
  const maxDepth = 4000;
  const clamped = Math.max(minDepth, Math.min(maxDepth, avgDepthM));
  const ratio = (clamped - minDepth) / (maxDepth - minDepth);
  return Number((35 - ratio * 17).toFixed(1));
}

/**
 * Normalizes a SegmentMix so percentages sum to 100%.
 */
export function normalizeMix(mix: SegmentMix): SegmentMix {
  const total = mix.coax + mix.lw + mix.lwp + mix.sa + mix.da;
  if (total <= 0) {
    return { coax: 0, lw: 100, lwp: 0, sa: 0, da: 0 };
  }
  return {
    coax: (mix.coax / total) * 100,
    lw: (mix.lw / total) * 100,
    lwp: (mix.lwp / total) * 100,
    sa: (mix.sa / total) * 100,
    da: (mix.da / total) * 100,
  };
}

export interface ValuationInput {
  lengthKm: number;
  avgDepthM: number;
  distanceToCadizKm: number;
  mix: SegmentMix;
  recoverySpeedOverride?: number;
}

/**
 * Core financial & maritime valuation engine for a submarine cable recovery campaign.
 */
export function evaluateCableDeal(
  input: ValuationInput,
  params: MarketAndOpexParams = DEFAULT_PARAMS
): DealValuation {
  const norm = normalizeMix(input.mix);
  const weights: Record<CableTypeKey, number> = {
    coax: norm.coax / 100,
    lw: norm.lw / 100,
    lwp: norm.lwp / 100,
    sa: norm.sa / 100,
    da: norm.da / 100,
  };

  let copperPerKm = 0;
  let steelPerKm = 0;
  let hdpePerKm = 0;
  let aluminumPerKm = 0;

  (Object.keys(weights) as CableTypeKey[]).forEach((key) => {
    const w = weights[key];
    const comp = CABLE_COMPOSITIONS[key];
    copperPerKm += w * comp.copper;
    steelPerKm += w * comp.steel;
    hdpePerKm += w * comp.hdpe;
    aluminumPerKm += w * comp.aluminum;
  });

  const copperTonnes = copperPerKm * input.lengthKm;
  const steelTonnes = steelPerKm * input.lengthKm;
  const hdpeTonnes = hdpePerKm * input.lengthKm;
  const aluminumTonnes = aluminumPerKm * input.lengthKm;
  const totalTonnes = copperTonnes + steelTonnes + hdpeTonnes + aluminumTonnes;
  const tonnesPerKm = input.lengthKm > 0 ? totalTonnes / input.lengthKm : 0;

  const y = params.recyclingYieldPct;
  const copperRevenue = copperTonnes * y * params.copperPriceEurT;
  const steelRevenue = steelTonnes * y * params.steelPriceEurT;
  const hdpeRevenue = hdpeTonnes * y * params.hdpePriceEurT;
  const aluminumRevenue = aluminumTonnes * y * params.aluminumPriceEurT;
  const grossMaterialRevenue =
    copperRevenue + steelRevenue + hdpeRevenue + aluminumRevenue;

  const co2AvoidedTonnes =
    (copperTonnes * 3.5 +
      steelTonnes * 1.8 +
      hdpeTonnes * 1.9 +
      aluminumTonnes * 9.0) *
    y;

  const recoverySpeedKmPerDay =
    input.recoverySpeedOverride ?? computeRecoverySpeed(input.avgDepthM);

  const voyages = Math.max(
    1,
    Math.ceil(totalTonnes / params.vesselCapacityTonnes)
  );
  const rawRecoveryDays = input.lengthKm / recoverySpeedKmPerDay;
  const recoveryDays = rawRecoveryDays * (1 + params.weatherContingencyPct);
  const transitDays =
    (input.distanceToCadizKm * 2 * voyages) / params.transitSpeedKmPerDay;
  const portDays = voyages * 2.5;
  const totalVesselDays = recoveryDays + transitDays + portDays;

  const maritimeRecoveryCost =
    recoveryDays * (params.elliFDayRateEur + params.mgoFuelPerDayEur * 0.65);
  const transitAndFuelCost =
    transitDays * (params.elliFDayRateEur + params.mgoFuelPerDayEur) +
    portDays * (params.elliFDayRateEur * 0.85 + params.mgoFuelPerDayEur * 0.2);
  const cadizProcessingCost = totalTonnes * params.cadizProcessingEurT;

  const totalOpex =
    maritimeRecoveryCost + transitAndFuelCost + cadizProcessingCost;
  const operatingEbitda = grossMaterialRevenue - totalOpex;
  const operatingMarginPct =
    grossMaterialRevenue > 0 ? operatingEbitda / grossMaterialRevenue : -1;

  const netValuePerKm = input.lengthKm > 0 ? operatingEbitda / input.lengthKm : 0;
  const netValuePerVesselDay =
    totalVesselDays > 0 ? operatingEbitda / totalVesselDays : 0;
  const revenuePerKm =
    input.lengthKm > 0 ? grossMaterialRevenue / input.lengthKm : 0;
  const opexPerKm = input.lengthKm > 0 ? totalOpex / input.lengthKm : 0;

  const m = params.targetEbitdaMargin;
  const rawMaxBuy = grossMaterialRevenue * (1 - m) - totalOpex;
  const rawMinDaas = totalOpex / (1 - m) - grossMaterialRevenue;

  let recommendation: CommercialRecommendation;
  let recommendationTitle: string;
  let recommendationSummary: string;
  let maxAcquisitionPrice = 0;
  let minDaasFee = 0;

  if (rawMaxBuy > 75_000 && operatingMarginPct >= m + 0.02) {
    recommendation = "BUY";
    recommendationTitle = "Buy Cable (Asset Purchase)";
    maxAcquisitionPrice = rawMaxBuy;
    recommendationSummary =
      "High copper and armor density creates a strong surplus above OEC's EBITDA hurdle. OEC can acquire cable ownership outright while protecting margin.";
  } else if (operatingMarginPct >= 0.05) {
    recommendation = "HYBRID";
    recommendationTitle = "Hybrid Revenue-Share";
    maxAcquisitionPrice = Math.max(0, rawMaxBuy);
    minDaasFee = Math.max(0, rawMinDaas);
    recommendationSummary =
      "Operationally cash-positive, but below target return or exposed to LME copper swings. Offer zero upfront fee with LME-indexed profit share or light DaaS co-funding.";
  } else {
    recommendation = "DAAS";
    recommendationTitle = "Charge DaaS Fee (Decommissioning-as-a-Service)";
    minDaasFee = Math.max(0, rawMinDaas);
    recommendationSummary =
      "Low-copper LW fiber or deep-water transit makes standalone scrap recovery unprofitable. Contract as paid Decommissioning-as-a-Service (DaaS) to protect CS Elli F margin.";
  }

  const projectedDealEbitda =
    recommendation === "BUY"
      ? grossMaterialRevenue - totalOpex - maxAcquisitionPrice * 0.6
      : grossMaterialRevenue + minDaasFee - totalOpex;
  const projectedDealRevenue =
    recommendation === "BUY"
      ? grossMaterialRevenue
      : grossMaterialRevenue + minDaasFee;
  const projectedDealMarginPct =
    projectedDealRevenue > 0 ? projectedDealEbitda / projectedDealRevenue : 0;

  return {
    lengthKm: input.lengthKm,
    avgDepthM: input.avgDepthM,
    distanceToCadizKm: input.distanceToCadizKm,
    recoverySpeedKmPerDay,
    voyages,
    recoveryDays,
    transitDays,
    portDays,
    totalVesselDays,
    materials: {
      copperTonnes,
      steelTonnes,
      hdpeTonnes,
      aluminumTonnes,
      totalTonnes,
      tonnesPerKm,
      copperRevenue,
      steelRevenue,
      hdpeRevenue,
      aluminumRevenue,
      grossMaterialRevenue,
      co2AvoidedTonnes,
    },
    maritimeRecoveryCost,
    transitAndFuelCost,
    cadizProcessingCost,
    totalOpex,
    operatingEbitda,
    operatingMarginPct,
    netValuePerKm,
    netValuePerVesselDay,
    revenuePerKm,
    opexPerKm,
    recommendation,
    recommendationTitle,
    recommendationSummary,
    maxAcquisitionPrice,
    maxAcquisitionPricePerKm:
      input.lengthKm > 0 ? maxAcquisitionPrice / input.lengthKm : 0,
    minDaasFee,
    minDaasFeePerKm: input.lengthKm > 0 ? minDaasFee / input.lengthKm : 0,
    projectedDealEbitda,
    projectedDealMarginPct,
  };
}

/**
 * Generates LME Copper sensitivity series from €6,000/t to €12,000/t.
 */
export function buildCopperSensitivity(
  input: ValuationInput,
  params: MarketAndOpexParams
) {
  const prices = [6000, 7000, 8000, 8900, 10000, 11000, 12000];
  return prices.map((cuPrice) => {
    const val = evaluateCableDeal(input, {
      ...params,
      copperPriceEurT: cuPrice,
    });
    return {
      copperPrice: cuPrice,
      label: `€${(cuPrice / 1000).toFixed(1)}k`,
      netValuePerKm: Math.round(val.netValuePerKm),
      ebitdaPerDay: Math.round(val.netValuePerVesselDay),
      marginPct: Number((val.operatingMarginPct * 100).toFixed(1)),
      recommendation: val.recommendation,
    };
  });
}

/**
 * V2: Computes Bear / Base / Bull LME & MGO Fuel stress-test scenarios.
 */
export function buildStressTestScenarios(
  input: ValuationInput,
  params: MarketAndOpexParams
): StressScenario[] {
  const bearCu = Math.round(params.copperPriceEurT * 0.8);
  const bearFuel = Math.round(params.mgoFuelPerDayEur * 1.25);
  const bullCu = Math.round(params.copperPriceEurT * 1.2);
  const bullFuel = Math.round(params.mgoFuelPerDayEur * 0.9);

  return [
    {
      id: "bear",
      label: "Bear Stress Case",
      subtitle: "Copper -20% · MGO Fuel +25%",
      copperPriceEurT: bearCu,
      mgoFuelPerDayEur: bearFuel,
      valuation: evaluateCableDeal(input, {
        ...params,
        copperPriceEurT: bearCu,
        mgoFuelPerDayEur: bearFuel,
      }),
    },
    {
      id: "base",
      label: "Base Case (Current)",
      subtitle: "Current LME & OpEx sliders",
      copperPriceEurT: params.copperPriceEurT,
      mgoFuelPerDayEur: params.mgoFuelPerDayEur,
      valuation: evaluateCableDeal(input, params),
    },
    {
      id: "bull",
      label: "Bull Upside Case",
      subtitle: "Copper +20% · MGO Fuel -10%",
      copperPriceEurT: bullCu,
      mgoFuelPerDayEur: bullFuel,
      valuation: evaluateCableDeal(input, {
        ...params,
        copperPriceEurT: bullCu,
        mgoFuelPerDayEur: bullFuel,
      }),
    },
  ];
}

/**
 * V2: Computes exact LME Copper break-even & target-EBITDA hedge floor (€/t).
 */
export function computeCopperHedgeMetrics(
  valuation: DealValuation,
  params: MarketAndOpexParams
): HedgeMetrics {
  const recoverableCu = valuation.materials.copperTonnes * params.recyclingYieldPct;
  const nonCopperRev =
    valuation.materials.grossMaterialRevenue - valuation.materials.copperRevenue;

  if (recoverableCu <= 0) {
    return {
      breakEvenCopperEurT: 0,
      targetHedgeCopperEurT: 0,
      copperExposureTonnes: 0,
      currentCopperHeadroomEurT: 0,
    };
  }

  // Break-even: Cu * P_be + nonCopperRev = totalOpex
  const breakEvenCopperEurT = Math.max(
    0,
    (valuation.totalOpex - nonCopperRev) / recoverableCu
  );

  // Target EBITDA margin m: (R - C) / R = m => R = C / (1 - m)
  const requiredRev = valuation.totalOpex / (1 - params.targetEbitdaMargin);
  const targetHedgeCopperEurT = Math.max(
    0,
    (requiredRev - nonCopperRev) / recoverableCu
  );

  return {
    breakEvenCopperEurT: Math.round(breakEvenCopperEurT),
    targetHedgeCopperEurT: Math.round(targetHedgeCopperEurT),
    copperExposureTonnes: Number(recoverableCu.toFixed(1)),
    currentCopperHeadroomEurT: Math.round(
      params.copperPriceEurT - breakEvenCopperEurT
    ),
  };
}

export interface ScheduledCampaign {
  project: CableProject;
  valuation: DealValuation;
  adjustedTransitDays: number;
  adjustedTotalDays: number;
  adjustedTransitCost: number;
  startDay: number;
  endDay: number;
  year: number;
  chainedFromPrevious: boolean;
}

/**
 * V2: Sequences Elli F campaigns either unoptimized (highest EBITDA/day first, jumping basins)
 * or basin-clustered (Mediterranean -> North Atlantic -> North Sea) to minimize deadhead transit.
 */
export function buildElliFSchedule(
  projects: CableProject[],
  params: MarketAndOpexParams,
  optimized: boolean
): {
  campaigns: ScheduledCampaign[];
  totalDays: number;
  totalRecoveryDays: number;
  totalTransitDays: number;
  totalPortDays: number;
  totalTransitCost: number;
  totalEbitda: number;
} {
  const evaluated = projects.map((project) => ({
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
  }));

  const basinOrder: Record<CableProject["region"], number> = {
    Mediterranean: 1,
    "North Atlantic": 2,
    "North Sea": 3,
  };

  const ordered = [...evaluated].sort((a, b) => {
    if (optimized) {
      const basinDiff =
        basinOrder[a.project.region] - basinOrder[b.project.region];
      if (basinDiff !== 0) return basinDiff;
    }
    return b.valuation.netValuePerVesselDay - a.valuation.netValuePerVesselDay;
  });

  let cursor = 0;
  let prevRegion: CableProject["region"] | null = null;
  let totalRecoveryDays = 0;
  let totalTransitDays = 0;
  let totalPortDays = 0;
  let totalTransitCost = 0;
  let totalEbitda = 0;

  const campaigns: ScheduledCampaign[] = ordered.map(
    ({ project, valuation }) => {
      // If optimized and consecutive campaign is in the same sea basin, vessel chains without full deadhead reset (~34% transit reduction)
      const chainedFromPrevious = optimized && prevRegion === project.region;
      const transitMultiplier = chainedFromPrevious ? 0.66 : 1.0;
      const adjustedTransitDays = valuation.transitDays * transitMultiplier;
      const savedTransitDays = valuation.transitDays - adjustedTransitDays;
      const savedTransitCost =
        savedTransitDays * (params.elliFDayRateEur + params.mgoFuelPerDayEur);

      const adjustedTransitCost =
        valuation.transitAndFuelCost - savedTransitCost;
      const adjustedTotalDays =
        valuation.recoveryDays + adjustedTransitDays + valuation.portDays;

      const startDay = cursor;
      cursor += adjustedTotalDays;
      const endDay = cursor;
      const year = Math.floor(startDay / 330) + 1;

      prevRegion = project.region;
      totalRecoveryDays += valuation.recoveryDays;
      totalTransitDays += adjustedTransitDays;
      totalPortDays += valuation.portDays;
      totalTransitCost += adjustedTransitCost;
      totalEbitda += valuation.operatingEbitda + savedTransitCost;

      return {
        project,
        valuation,
        adjustedTransitDays,
        adjustedTotalDays,
        adjustedTransitCost,
        startDay,
        endDay,
        year,
        chainedFromPrevious,
      };
    }
  );

  return {
    campaigns,
    totalDays: cursor,
    totalRecoveryDays,
    totalTransitDays,
    totalPortDays,
    totalTransitCost,
    totalEbitda,
  };
}
