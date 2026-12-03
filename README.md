# VayuWise — Atmospheric Intelligence & Clean-Air Dashboard

VayuWise is an atmospheric intelligence and personal clean-air decision support web application designed for urban households experiencing seasonal smog, high particulate loads (`PM2.5`, `PM10`, `NO₂`), and diurnal temperature inversions.

---

## Chosen Vertical

**Environmental HealthTech, Urban Climate Resilience & Personal Exposure Intelligence**

Urban air-quality tools typically stop at showing a single static AQI number. VayuWise operates specifically in the preventive environmental-health vertical—translating live pollutant concentrations, planetary boundary-layer mixing, corridor traffic emissions, and individual household sensitivities into concrete scheduling, route selection, and indoor mitigation actions.

---

## Approach and Logic

1. **Diurnal Dispersion & Clean-Window Logic:**
   - Rather than treating an entire day as uniformly unsafe or safe, VayuWise pulls 24-hour hourly Open-Meteo `us_aqi`, `PM2.5`, boundary-layer height, and wind speed series (`js/live-telemetry.js`).
   - It scans daytime thermal-mixing hours (9 AM – 5 PM) to isolate the lowest-AQI 3-hour contiguous clean-air pocket for cross-ventilation, errands, and exercise.
   - Where an hourly feed omits `us_aqi`, `computeUsAqiFromPm25` derives AQI deterministically using official US EPA 7-tier PM2.5 concentration breakpoints.

2. **Household Sensitivity Calibration (`js/recommendations.js`, `js/custom-plan-advisor.js`):**
   - Authenticated users complete a 4-step household footprint profile (`#onboarding`) capturing family size, children `<12`, seniors `60+`, electricity/fuel consumption, commute modes, outdoor routines, and respiratory conditions (`Asthma`, `COPD`, allergies, `Sinusitis`).
   - Outdoor timing and route avoidance logic tightens alert thresholds dynamically from `AQI 150+` down to `AQI 100+` when sensitive age groups or respiratory conditions are saved, while calculating PM2.5 and `CO₂e` savings based on actual appliance/commute mix.

3. **Multi-Source Traffic & Route Breathability Telemetry:**
   - Corridor congestion and speed combine live `NO₂`/`CO` pollutant ratios with IST rush-hour curves by default, upgrading automatically to live road flow telemetry when `/api/traffic` (TomTom) and `/api/geocode` (Google Maps) server proxies are enabled, with OpenStreetMap Nominatim and BigDataCloud fallbacks for zero-config reliability.
   - `forwardGeocodePlace` caches recent resolved queries (`<= 60` entries) and uses `8s` `AbortController` timeouts across all upstream requests.

4. **Dual-Layer AI Guidance (`Gemini` Server Proxy Cascade + Deterministic Telemetry Protocol):**
   - `js/ai-engine.js` calls the same-origin `/api/gemini` serverless proxy, routing through a fast multi-model Gemini cascade (`gemini-3.1-flash-lite` → `gemini-flash-lite-latest` → `gemini-4-hydrogen` with bounded `low` thinking) so questions return distinct, low-latency (~2–4s) JSON advisories (`Smog Copilot`) and 3-category plans (`#action-plan/ai-suggestions`) even during single-model demand spikes.
   - Whenever offline, unconfigured, or on static hosts, VayuWise falls back cleanly to its deterministic **Telemetry Protocol** with time-slot parsing (`6:00 AM`, `5:00 PM`, etc.) and intent-specific guidance grounded in live hourly AQI readings and user profile variables.

5. **Security & Privacy Model:**
   - **No Private Secrets in Browser Assets:** `GEMINI_API_KEY`, `TOMTOM_API_KEY`, and `GOOGLE_MAPS_API_KEY` stay strictly on the server inside `/api/*` proxies (`scripts/vercel-build.js` emits only non-secret boolean `VAYU_PROXY_CAPS` flags; Google Tasks OAuth bearer tokens live strictly in closure memory, never Web Storage).
   - **Zero-Auth Local Storage:** All household preferences, custom plans, action completion history, and chat state persist locally in browser `localStorage` with zero sign-in walls and zero cloud database dependencies.
   - **XSS & Prototype-Pollution Defense:** All user/external strings pass through `VAYU_UTILS.escapeHtml`, image/link URLs pass strict protocol allowlists (`https:` / `assets/` / `#`), JSON hydration strips `__proto__` / `constructor` / `prototype` keys and bounds stored arrays, and `vercel.json` enforces strict CSP (no inline scripts) and transport/frame security headers.

---

## How the Solution Works

```text
Browser Client (index.html + modular css/ & js/)
  ├── Boot & Pre-Paint Theme Guard (js/boot.js, css/styles.css)
  ├── Telemetry Layer (js/live-telemetry.js) ──> Open-Meteo AQ/Weather + Nominatim
  │                                            └── Optional same-origin /api/traffic & /api/geocode
  ├── AI Engine (js/ai-engine.js) ─────────────> /api/gemini (Gemini 4 Hydrogen) or Telemetry Protocol
  ├── State & Persistence (js/state.js) ────────> Local Browser Storage (Auth-Free)
  └── Feature Views (js/pages/*) ──────────────> Dashboard, Custom Plan & Route Advisor, Routines,
                                                 Impact Tracker, Smog Copilot, Community Hub, Settings
```

1. **Open-Access Entry & Background Location (`#dashboard`, `#onboarding`):**
   - Opens directly into the live dashboard without requiring sign-in, requesting browser geolocation in the background (falling back gracefully to New Delhi / 11 metro stations) while letting any user run the optional 4-step household wizard (`#onboarding`) or customize **My Footprint & Profile** (`#household-profile`) anytime.
2. **Core Command Center (`#dashboard`):**
   - Displays the color-coded live **AQI Hero Card** over atmospheric condition animations, compact `+ Add Custom Plan` advisor pill, full-width **24h Forecast** dispersion chart highlighting the clean window, side-by-side **Traffic & Details** (with instant reload and `Start → End` corridor route checker) and **Pollutant Details** (`PM2.5`, `PM10`, `NO₂`, `CO`, `O₃`, `SO₂`, wind, infiltration risk, AI plain-English brief).
3. **Custom Plan & Route AQI Advisor (`js/custom-plan-advisor.js`):**
   - Evaluates an activity's start time and duration against hourly pollution forecasts, optionally geocodes and samples Start/Midpoint/End points along a user route, and outputs an explicit verdict (`Breathable`, `Caution`, `Avoid Timing`, `Avoid Route`, or `Avoid Both`).
4. **Actionable Mitigation & Tracking (`#action-plan`, `#impact-tracker`, `#community`, `#ai-assistant`, `#settings`):**
   - **Suggestive Routines & Hacks (`#action-plan`):** Priority time-blocked tasks, AI plan generator, custom tasks, and tailored **Articles & Guides**.
   - **Impact Tracker (`#impact-tracker`):** Daily/weekly/monthly `PM2.5`, `CO₂e`, and petrol-offset KPIs backed by an `O(1)` completion ledger and Outdoor vs. Indoor exposure SVG trend chart.
   - **Smog Copilot (`#ai-assistant`):** Context-aware Q&A with transparent *View Sent Context*, 3-step mitigation protocols, and 1-click plan insertion.
   - **Community & Notifications (`#community`, `#settings`):** Neighborhood impact simulator, 9:16 PNG smog brief export, custom AQI alert thresholds, and optional Google Tasks alert sync.

---

## Assumptions Made

- **Regional Focus & Preset Stations:** Built-in fallback monitoring stations and corridor emission curves are calibrated primarily for 11 major Indian metropolitan areas (Delhi NCR, Gurugram, Mumbai, Bengaluru, Hyderabad, Chennai, Kolkata, Pune, Ahmedabad, Jaipur, Lucknow), though GPS detection and route checking operate globally where Open-Meteo/Nominatim coverage exists.
- **US EPA AQI Scale:** All AQI scores and category bands standardize on the US EPA `0–500` AQI breakpoints so cross-city and hourly forecasts remain comparable across sources.
- **Traffic Proxy Estimation Without Paid Flow Keys:** When `TOMTOM_API_KEY` is not configured in Vercel environment variables, arterial speeds and congestion indices are estimated from live Open-Meteo roadside `NO₂`/`CO` concentrations weighted by IST peak hours and OSM road classes (`arterial`, `local`, `park`).
- **WHO/EPA Impact Constants:** Estimated indoor PM2.5 reduction percentages, `CO₂e` savings, and fuel-equivalent offsets use generalized residential exposure and transport baseline factors calibrated to household appliances and commute choices rather than physical indoor air sensors.
- **Telemetry Freshness & Caching:** City-level air quality and weather telemetry assume a `10-minute` freshness window (`CACHE_TTL_MS`), balancing live responsiveness with upstream rate limits.
- **Hosting Runtime Capabilities:** Static-only hosts (such as GitHub Pages or `file://`) run client-side Open-Meteo, Nominatim, local personalization, and the deterministic Telemetry Protocol, while `/api/gemini`, `/api/traffic`, and `/api/geocode` require Node/Vercel serverless execution with environment variables configured (`GEMINI_API_KEY`, `TOMTOM_API_KEY`, `GOOGLE_MAPS_API_KEY`).

---

## Project Structure & Testing

```text
├── api/                     # Vercel serverless proxies (_utils.js, gemini.js, traffic.js, geocode.js)
├── assets/                  # App icons & favicon
├── css/                     # Extracted design-system stylesheets (styles.css)
├── js/                      # Client boot, Tailwind config, state, telemetry, AI, UI & route modules
├── scripts/                 # Build config generator (vercel-build.js) & quality audit (quality-check.js)
├── tests/                   # Automated syntax, security, API proxy & unit test suite
├── .github/workflows/       # GitHub Actions CI tests & Pages deploy workflows
├── vercel.json              # Static headers + Content-Security-Policy (no unsafe-inline scripts)
└── package.json             # Zero-dependency test & build scripts
```

### Running Tests Locally / CI

```bash
# Run syntax checks and all unit/security tests (Node.js >= 18)
npm test
```

### Deploying to Vercel

1. Set server-only keys in **Vercel Project Environment Variables**: `GEMINI_API_KEY`, `TOMTOM_API_KEY`, `GOOGLE_MAPS_API_KEY`.
2. `scripts/vercel-build.js` automatically generates `js/proxy-caps.local.js` at build time with non-secret boolean capability flags only.
