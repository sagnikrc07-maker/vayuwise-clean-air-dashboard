# VayuWise — Atmospheric Intelligence & Clean-Air Dashboard

A zero-build, multi-view air quality intelligence web application built with HTML5, Tailwind CSS, Vanilla ES6 JavaScript, and optional Firebase Firestore + Analytics synchronization.

## Features
- **Live Smog & Clean-Window Dashboard (`#dashboard`)**: Real-time web AQI, `PM2.5`, `PM10`, `NO₂`, `CO`, `O₃`, `SO₂`, wind/boundary-layer meteorology (via Open-Meteo CAMS & Weather API), arterial traffic & exhaust pulse (with optional TomTom Live Traffic Flow API key), 11-city live India telemetry board (`New Delhi`, `Mumbai`, `Bengaluru`, `Hyderabad`, `Chennai`, `Kolkata`, `Pune`, `Ahmedabad`, `Jaipur`, `Lucknow`, `Gurugram`), interactive 24-hour dispersion timeline, and Top 3 Priority Actions.
- **Light / Dark Theme**: Zero-flash CSS custom property theme toggle in the header, onboarding bar, and Settings.
- **Personalized Action Plan (`#action-plan`)**: Time-blocked routines (Morning / Midday / Evening), category & cost filters, live SVG radial progress tracker, and custom household tips.
- **Impact Tracker (`#impact-tracker`)**: Date-range KPIs, interactive dual-line exposure SVG chart, Completed Actions Ledger, and calculation methodology.
- **AI Smog Copilot (`#ai-assistant`)**: Context-grounded conversational assistant with quick-prompt chips, structured protocols, and one-click routine additions.
- **Community Clean-Air Hub (`#community`)**: Collective Impact Simulator, neighborhood pledge campaigns, and PNG brief export.
- **Firebase Google Authentication (`#auth`) & First-Time Household Setup (`#onboarding`)**: Sign in with Google via Firebase Auth (with optional guest session fallback) to persist each user's household profile (`vayuwise_households/user_<uid>`). First-time users configure household member count, member names, individual daily commute modes, and daily routines involving electricity appliances, gas burners, or fossil fuel burning.
- **Cloud Database Sync (`js/firebase-db.js`)**: Automatically syncs household profile, action checklist, simulator habits, copilot threads, and community pledges with Cloud Firestore (`vayuwise_households`, `vayuwise_community`, `vayuwise_telemetry`), with seamless `localStorage` fallback.

## Environment & Firebase Setup
1. Copy `.env.example` to `.env` and fill in your Firebase project keys (`.env` is gitignored).
2. Run `powershell -ExecutionPolicy Bypass -File .\sync-env.ps1` to generate `js/firebase-config.local.js` (also gitignored).
3. In the [Firebase Console](https://console.firebase.google.com/):
   - Enable **Authentication → Sign-in method → Google** and authorize your hosting/local domain (`localhost` / `127.0.0.1` / GitHub Pages domain).
   - Ensure **Cloud Firestore** is created in your project and deploy [firestore.rules](firestore.rules).
4. Open `index.html` in your browser or serve the folder over HTTP.

## GitHub Actions Deployment
The workflow at `.github/workflows/deploy.yml` generates `js/firebase-config.local.js` at build time from GitHub Repository Secrets (`FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID`, `FIREBASE_MEASUREMENT_ID`) without committing any credentials.
