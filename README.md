# OEC-IQ | CableVal AI (v2.0)

Executive financial valuation, Decommissioning-as-a-Service (DaaS) pricing, and maritime fleet optimization platform for **Oceanic Environmental Cables GmbH (OEC)**.

## Key Modules & V2 Capabilities
1. **Backlog Prioritizer (Map + Live Inspector)** — Portfolio health decision strip (`Buy` / `Hybrid` / `DaaS`), interactive Leaflet maritime GIS map (Cádiz Recycling Hub + OOS cable routes), right-side **Selected System Inspector**, and sortable prioritization table.
2. **RPL / CSV / GeoJSON Cable Importer (V2)** — Upload telecom Route Position Lists (`.csv` `lat,lng`) or `.geojson` `LineString` files to automatically compute route length, sea distance to Cádiz, and instant Buy vs. DaaS valuation.
3. **Deal Pricing Simulator & LME Stress-Test (V2)** — Compact tabbed controls (`Cable Mix`, `LME Prices`, `Vessel & Plant`) with 1-click cable archetype presets, 3-step visual decision formula, Margin Waterfall chart, **Bear / Base / Bull LME & MGO Stress-Test**, **LME Copper Break-Even & Hedge Floor**, and Investment Committee Deal Memo export (CSV / Print PDF).
4. **Fleet Utilization & 24-Month Gantt Route Optimizer (V2)** — Visual vessel-time split (`Recovery` vs. `Deadhead Transit` vs. `Port`), **Basin-Clustered Route Optimizer** (Mediterranean → North Atlantic → North Sea) quantifying deadhead days & € saved, and interactive 24-month campaign Gantt timeline.

## Quick Start
```bash
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.
