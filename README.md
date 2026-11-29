# VayuWise — Atmospheric Intelligence & Clean-Air Dashboard

VayuWise is a minimalist, progressive-disclosure air quality intelligence web application built around live hyper-local telemetry, conversational smog guidance powered by **Gemini 4 Hydrogen**, and personalized daily clean-air planning.

---

## How It Works

1. **First-Visit Detection & Live Location Resolution:**
   - On first launch, VayuWise presents the Welcome Gate (`#auth`) over an ambient drifting-sky canvas while requesting browser geolocation in the background (`navigator.geolocation.getCurrentPosition`).
   - Coordinates are reverse-geocoded (Google Maps Geocoding API when configured, with BigDataCloud and OpenStreetMap Nominatim fallbacks) to fetch live air quality and meteorological telemetry from **Open-Meteo** (`us_aqi`, `PM2.5`, `PM10`, `NO₂`, `CO`, `O₃`, `SO₂`, wind speed, temperature, humidity, boundary-layer height, and 24-hour hourly forecasts).
   - If location access is denied or unavailable, VayuWise falls back seamlessly to **New Delhi** (or lets users switch across 11 preset Indian metro stations at any time). Returning visitors skip the gate and load straight into `#dashboard`.

2. **Guest Mode vs. Google Personalization Branching:**
   - **Continue as Guest:** Routes immediately to the minimal dashboard with general city-wide air advisories, standard US AQI / WHO thresholds, and zero login friction.
   - **Sign in with Google (`Firebase Auth`):** Loads an existing cloud profile directly to `#dashboard`, or walks first-time users through a 4-step **Personalization Wizard** (`#onboarding`) covering:
     1. Household size, children `<12` / seniors `60+`, daily electricity tier, and high-load appliances.
     2. Fuel consumption, fuel types, commute modes, and commute time windows.
     3. Regular outdoor routines and preferred outdoor time window.
     4. Respiratory & smog sensitivities (`Asthma / Wheezing`, allergies, `Sinusitis`, `COPD`, etc.).

3. **Progressive-Disclosure Architecture & Sync:**
   - Primary screens surface only essential status signals and clear actions, moving detailed breakdowns into responsive desktop dialogs / mobile bottom sheets and sub-screens with breadcrumbs and browser Back-button history support.
   - State (`localStorage` + Cloud Firestore sync when signed in) persists settings, completed habits, chat transcripts, joined pledges, and saved custom plans—automatically re-evaluating active plans whenever you switch cities or refresh telemetry.

---

## Features

### 1. Minimalist Dashboard (`#dashboard`)
- **Persistent Capsule Navigation Bar:** Always anchored cleanly at the top of every app window with three capsule links—**Impact Tracker** (`#impact-tracker`), **Suggestive Routines & Hacks** (`#action-plan`), and **My Footprint & Profile** (`#household-profile`)—paired with a top-right **Settings** gear button next to the menu drawer and a floating bottom-right VayuWise icon button launching **Smog Copilot** (`#ai-assistant`).
- **Color-Coded Live AQI Hero Card:** Displays the live US AQI readout, category severity badge, single-line neighborhood advisory, and 0–500 segmented scale pointer layered over tier-matched atmospheric CSS/SVG animations (*Good*, *Moderate*, *Sensitive*, *Unhealthy*, *Very Unhealthy*, and *Hazardous*).
- **Full-Content Telemetry Sections Directly Below the Hero (`#dashboard`):**
  - **24h Forecast (Landscape):** Full-width interactive hourly dispersion chart highlighting the cleanest 3-hour outdoor window and clickable hour-by-hour AQI inspection (`#dashboard/forecast` expanded view included).
  - **Traffic & Details (Side-by-Side):** Tracks real-time congestion, speed, and tailpipe `NO₂/CO` corridor metrics with an instant **Reload** icon button, 11-city live comparison modal, and an inline **Location or Route (`Start → End`)** checker powered by TomTom Live Traffic Flow / OpenStreetMap Nominatim + Open-Meteo.
  - **Pollutant Details (Side-by-Side):** Displays live `PM2.5`, `PM10`, `NO₂`, `CO`, `O₃`, `SO₂`, wind, temperature/humidity, indoor infiltration risk, and an automated **Gemini 4 Hydrogen** plain-English air brief.

### 2. Custom Plan & Route AQI Advisor
- **Compact Main-Screen Trigger:** Houses only a **`+ Add Custom Plan`** pill button (and a single color-coded status chip once saved, such as `Evening Walk · 6:00 PM · Avoid Both`) directly below the hero card.
- **Stage 1 — Timing & Air Check:** Quick-fill activity chips (`Evening Walk`, `Morning Run`, `Cycling`, `Commute`, `Kids Park`), free-text input, start time picker, and duration pills evaluate forecasted hourly AQI (`PM2.5`, `PM10`, `NO₂`, wind dispersion) and return a plain-English verdict (`Breathable`, `Caution`, or `Dense Pollution — Avoid This Time`) naming cleaner windows when needed.
- **Stage 2 — Route Breathability Check:** Inline follow-up prompts for a park, road, landmark, or `Start → End` route, geocodes points via Google Maps or OpenStreetMap Nominatim, batch-samples AQI and roadside `NO₂` exposure across Start/Midpoint/End segments, and advises explicitly whether to **avoid the route**, **avoid the timing**, or **avoid both** (with indoor-swap or N95 guidance).
- **Sensitivity & Plan Management:** Tightens avoidance thresholds from `AQI 150+` down to `AQI 100+` for signed-in profiles with saved respiratory conditions, children `<12`, or seniors `60+`, and lets users edit, re-check, or delete today's plans inside the modal.

### 3. Gemini 4 Hydrogen AI Engine (`#ai-assistant` & `#action-plan/ai-suggestions`)
- Exclusively integrates **`gemini-4-hydrogen`** (`Gemini 4 Hydrogen`) with structured JSON parsing, automatic transient-error retries, and deterministic telemetry fallbacks when offline or rate-limited:
  - **Smog Copilot (`#ai-assistant`):** Environmental Q&A grounded in live AQI telemetry and user context (viewable via *View Sent Context*), returning 3-step protocols, quantified direct impact, copy-to-clipboard, and 1-click `+ Add to Today's Plan`.
  - **AI Suggestion Plans (`#action-plan/ai-suggestions`):** Generates 3 custom household actions (*Indoor Hack*, *Low-Emission Routine*, and *Clean Alternative*) tailored to an optional user focus query.

### 4. Action Plan (`#action-plan`), Impact Tracker (`#impact-tracker`) & Community Hub (`#community`)
- **Suggestive Routines & Hacks (`#action-plan`):** Time-blocked daily tasks (`#action-plan/schedule`), category filters (*All*, *Indoor Hacks*, *Routines*, *Alternatives*), custom plan creation, completion ring, and curated **Articles & Guides** with an interactive guide reader directly underneath.
- **Impact Tracker (`#impact-tracker`):** Date-range filters (*Today*, *This Week*, *This Month*), CO₂e and petrol-km offset KPIs, **Outdoor vs. Indoor Exposure SVG Chart** (`#impact-tracker/chart`), **Completed Actions Ledger** (`#impact-tracker/ledger`), and EPA/WHO calculation methodology dialog.
- **Community Clean-Air (`#community`):** Locality campaign filters, joinable mitigation pledges, **Collective Impact Simulator** (`#community/simulator`), and downloadable 900×1120 shareable **PNG Smog Brief** export.

### 5. Adaptive UI, Motion & Settings (`#settings`)
- **Editorial Motion & Surface Design:** Drifting atmospheric mist canvas, hollow outline watermark headers on hero & sub-screens, dark obsidian hover curtain sweeps with cursor-tracked radial spotlighting, and diagonal `↗` micro-motion (respecting `prefers-reduced-motion: reduce`).
- **Light / Dark Theme & Controls (`#settings`):** Instant theme switching (`Neutral Light` and `Dark Charcoal`), unit preferences (`µg/m³`), customizable AQI alert thresholds (`AQI 100+` to `400+`), Severe Winter Smog simulation toggle, and **Google Tasks API (`tasks.googleapis.com`) Notification Sync** for smog threshold alerts, clean-window reminders, morning digests, and custom plan advisories (`VayuWise Alerts` task list).
