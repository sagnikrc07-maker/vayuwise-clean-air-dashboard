(function (window) {
  "use strict";

  function getGaugePointerPercent(aqi) {
    return Math.min(97, Math.max(3, (aqi / 500) * 100));
  }

  function getTierClasses(aqi) {
    if (aqi == null) {
      return {
        badgeBg: "bg-surface-container-high text-on-surface-variant",
        bannerBg: "bg-surface-container-low",
        bannerIconBg: "bg-surface-container text-on-surface-variant",
        bannerTitle: "text-on-surface-variant",
        bannerSub: "text-on-surface-variant",
        ctaBg: "bg-primary text-on-primary",
        dotBg: "bg-outline",
        pointerBg: "bg-on-surface text-surface",
        pointerArrow: "text-on-surface"
      };
    }
    if (aqi <= 50) {
      return {
        badgeBg: "bg-secondary text-on-secondary",
        bannerBg: "bg-secondary-container/40",
        bannerIconBg: "bg-secondary-container text-secondary",
        bannerTitle: "text-secondary",
        bannerSub: "text-on-secondary-container",
        ctaBg: "bg-secondary text-on-secondary",
        dotBg: "bg-secondary",
        pointerBg: "bg-secondary text-on-secondary",
        pointerArrow: "text-secondary"
      };
    }
    if (aqi <= 100) {
      return {
        badgeBg: "bg-secondary text-on-secondary",
        bannerBg: "bg-secondary-container/35",
        bannerIconBg: "bg-secondary-container text-secondary",
        bannerTitle: "text-secondary",
        bannerSub: "text-on-secondary-container",
        ctaBg: "bg-secondary text-on-secondary",
        dotBg: "bg-secondary",
        pointerBg: "bg-secondary text-on-secondary",
        pointerArrow: "text-secondary"
      };
    }
    if (aqi <= 200) {
      return {
        badgeBg: "bg-on-tertiary-container text-on-tertiary",
        bannerBg: "bg-tertiary-fixed/50",
        bannerIconBg: "bg-tertiary-fixed text-on-tertiary-container",
        bannerTitle: "text-on-tertiary-container",
        bannerSub: "text-on-tertiary-fixed-variant",
        ctaBg: "bg-on-tertiary-container text-on-tertiary",
        dotBg: "bg-on-tertiary-container",
        pointerBg: "bg-on-tertiary-container text-on-tertiary",
        pointerArrow: "text-on-tertiary-container"
      };
    }
    return {
      badgeBg: "bg-error text-on-error",
      bannerBg: "bg-error-container/40",
      bannerIconBg: "bg-error-container text-error",
      bannerTitle: "text-error",
      bannerSub: "text-on-error-container",
      ctaBg: "bg-error text-on-error",
      dotBg: "bg-error",
      pointerBg: "bg-error text-on-error",
      pointerArrow: "text-error"
    };
  }

  function getBarColorClass(aqi, isClean) {
    if (isClean || aqi <= 100) return "bg-secondary";
    if (aqi <= 250) return "bg-on-tertiary-container";
    if (aqi <= 300) return "bg-error/80";
    return "bg-error";
  }

  function render() {
    const container = document.getElementById("page-dashboard");
    if (!container) return;

    const { state, getCity, getTelemetry, getTraffic, isActionDone } = window.VAYU_STATE;
    const city = getCity();
    const t = getTelemetry();
    const traffic = getTraffic(city.id);
    const liveStatus = window.VAYU_LIVE ? window.VAYU_LIVE.getStatus() : { isLive: false, lastUpdatedText: "Baseline" };
    const tier = getTierClasses(t.aqi);
    const hasAqi = t.aqi != null;
    const pointerPct = hasAqi ? getGaugePointerPercent(t.aqi).toFixed(1) : "3.0";

    const hasHourly = Array.isArray(t.hourly) && t.hourly.length > 0;
    const activeHourIdx = hasHourly
      ? (state.selectedHourIdx !== null && t.hourly[state.selectedHourIdx]
        ? state.selectedHourIdx
        : Math.min(t.bestHourIdx || 0, t.hourly.length - 1))
      : 0;
    const activeHour = hasHourly ? t.hourly[activeHourIdx] : null;

    // Clean window band positioning based on cleanIndices
    const firstClean = hasHourly ? (t.cleanIndices[0] || 0) : 13;
    const cleanCount = hasHourly ? (t.cleanIndices.length || 3) : 3;
    const bandLeftPct = ((firstClean / 24) * 100).toFixed(2);
    const bandWidthPct = ((cleanCount / 24) * 100).toFixed(2);

    const top3Items = window.VAYU_RECO
      ? window.VAYU_RECO.getDashboardPriorityActions(city, t, state.profile)
      : window.VAYU_DATA.ACTION_PLAN_ITEMS.filter(function (item) {
        return Boolean(item.dashboardPriority);
      });

    const barsHtml = hasHourly
      ? t.hourly
        .map(function (h, idx) {
                const heightPct = Math.min(92, Math.max(16, Math.round((h.aqi / 480) * 100)));
                const isClean = t.cleanIndices.indexOf(idx) >= 0;
                const barColor = getBarColorClass(h.aqi, isClean);
                const isSelected = idx === activeHourIdx;
                const labelColor = isClean
                  ? "text-secondary font-bold"
                  : h.isNow
                    ? "text-on-surface font-bold"
                    : "text-on-surface-variant font-medium";
                const ringClass = h.isNow
                  ? "ring-2 ring-on-surface"
                  : isSelected
                    ? "ring-2 ring-secondary"
                    : "";

          return `
            <button
              type="button"
              data-hour-idx="${idx}"
              class="dash-hour-bar flex-1 flex flex-col items-center h-full justify-end group cursor-pointer z-10 relative focus:outline-none"
              aria-label="${h.full}: AQI ${h.aqi}"
            >
              ${h.isNow
                ? `<span class="mb-1 px-1.5 py-0.5 bg-on-surface text-on-primary font-label-sm text-[10px] rounded font-bold shadow-sm whitespace-nowrap">Now</span>`
                : `<span class="font-label-sm text-[10px] ${isSelected ? "opacity-100 font-bold text-secondary" : "opacity-0 group-hover:opacity-100 text-on-surface-variant"
                  } transition-opacity mb-1 tabular-nums">${h.aqi}</span>`
              }
              <div class="w-4/5 max-w-[20px] ${barColor} ${ringClass} rounded-t-sm transition-all group-hover:opacity-85" style="height: ${heightPct}%;"></div>
              <span class="font-label-sm text-[11px] ${labelColor} mt-2">${h.label}</span>
            </button>
          `;
        })
        .join("")
      : `<div class="w-full h-full flex items-center justify-center font-body-sm text-body-sm text-on-surface-variant">Fetching 24-hour Open-Meteo hourly forecast...</div>`;

    const priorityCardsHtml = top3Items
      .map(function (item) {
        const checked = isActionDone(item.id);
        const meta = item.dashboardPriority;
        return `
          <label class="group relative flex flex-col p-space-md bg-surface-container-lowest rounded-xl shadow-sm cursor-pointer hover:bg-surface-container-low transition-all border border-outline-variant/20">
            <div class="flex items-start justify-between gap-space-sm">
              <div class="flex items-center gap-space-sm">
                <input
                  type="checkbox"
                  class="dash-priority-cb w-5 h-5 rounded text-primary focus:ring-0 accent-on-surface cursor-pointer shrink-0"
                  data-action-id="${item.id}"
                  ${checked ? "checked" : ""}
                />
                <span class="task-text font-label-md text-label-md font-semibold ${checked ? "line-through text-on-surface-variant" : "text-on-surface"}">
                  ${meta.title}
                </span>
              </div>
              <span class="px-space-xs py-0.5 ${meta.tagClass} font-label-sm text-[11px] font-bold rounded shrink-0">
                ${meta.tag}
              </span>
            </div>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-space-sm pl-7">
              ${meta.desc}
            </p>
          </label>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="max-w-[1440px] mx-auto p-space-md sm:p-space-lg page-enter">
      <div class="flex flex-col w-full gap-space-lg">
        <!-- 1. Top Section Greeting & Time Context -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pb-space-xs">
          <div class="flex flex-col">
            <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg text-on-surface tracking-tight">
              Live Smog &amp; Clean-Window Intelligence
            </h1>
          </div>
          <div class="flex items-center gap-space-xs self-start sm:self-center px-space-md py-space-xs bg-surface-container-low rounded-full">
            <span class="material-symbols-outlined text-[16px] text-on-surface-variant">schedule</span>
            <span class="font-label-md text-label-md text-on-surface-variant">
              ${state.simulateSevereSmog ? "Simulated Severe Smog" : liveStatus.lastUpdatedText} <span class="text-outline-variant">·</span> ${city.station}
            </span>
            <button id="dash-refresh-live-btn" type="button" title="Refresh live web AQI &amp; traffic data" class="ml-1 p-1 rounded-full hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors">
              <span class="material-symbols-outlined text-[16px]">refresh</span>
            </button>
          </div>
        </div>

        <!-- 2. Priority Alert Banner -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-space-md p-space-md ${tier.bannerBg} rounded-xl shadow-sm">
          <div class="flex items-start gap-space-md min-w-0">
            <div class="flex-shrink-0 w-10 h-10 rounded-lg ${tier.bannerIconBg} flex items-center justify-center">
              <span class="material-symbols-outlined text-[24px]">shield_with_heart</span>
            </div>
            <div class="flex flex-col min-w-0">
              <div class="flex items-center gap-space-xs flex-wrap">
                <span class="font-label-sm text-label-sm uppercase font-bold tracking-wider ${tier.bannerTitle}">${t.alertTitle}</span>
                <span class="${tier.bannerSub} text-label-sm">•</span>
                <span class="font-label-sm text-label-sm ${tier.bannerSub} font-medium">${t.alertTag}</span>
              </div>
              <p class="font-body-md text-body-md text-on-surface mt-0.5 font-medium leading-snug">
                ${t.alertMsg}
              </p>
            </div>
          </div>
          <div class="flex items-center gap-space-sm flex-shrink-0 self-end md:self-center">
            <button id="dash-share-advisory-btn" class="px-space-md py-space-xs bg-surface-container-lowest text-on-surface hover:bg-surface-container font-label-md text-label-md font-semibold rounded-full shadow-sm transition-all duration-150 flex items-center gap-1.5" type="button">
              <span class="material-symbols-outlined text-[16px]">ios_share</span>
              <span>Share Advisory</span>
            </button>
            <a href="#ai-assistant" class="px-space-md py-space-xs ${tier.ctaBg} hover:opacity-90 font-label-md text-label-md font-semibold rounded-full shadow-sm transition-all duration-150 flex items-center gap-1">
              <span>View Guidance</span>
              <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
            </a>
          </div>
        </div>

        <!-- 3. Hero Air Status Card (2-Column Split) -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-space-md bg-surface-container-lowest p-space-lg rounded-xl shadow-sm">
          <!-- Left Column: Primary Telemetry -->
          <div class="lg:col-span-7 flex flex-col justify-between gap-space-lg pr-0 lg:pr-space-md">
            <div class="flex flex-col">
              <div class="flex items-center justify-between">
                <span class="font-label-sm text-label-sm tracking-wider uppercase font-semibold text-on-surface-variant">Current Outdoor Air Quality</span>
                <span class="font-label-sm text-label-sm text-on-surface-variant flex items-center gap-1.5 font-medium">
                  <span class="inline-block w-2 h-2 rounded-full ${tier.dotBg} animate-pulse"></span>
                  ${t.isLiveWeb ? "Open-Meteo Live" : state.simulateSevereSmog ? "Simulation Mode" : "Syncing Web API"}
                </span>
              </div>

              <!-- Huge Metric Callout -->
              <div class="flex flex-wrap items-baseline gap-space-md mt-space-sm">
                <span class="font-metric-large text-metric-large font-extrabold text-on-surface tracking-tighter leading-none tabular-nums">${hasAqi ? t.aqi : "—"}</span>
                <div class="flex flex-col gap-1">
                  <div class="flex items-center gap-space-xs">
                    <span class="px-space-sm py-0.5 ${tier.badgeBg} font-label-md text-label-md font-bold rounded">
                      ${t.category}
                    </span>
                    <span class="font-label-sm text-label-sm text-on-surface-variant font-medium">${t.standard}</span>
                  </div>
                  <span class="font-body-sm text-body-sm text-on-surface-variant">${t.categoryDesc}</span>
                </div>
              </div>

              <!-- AQI Gauge Indicator Bar -->
              <div class="mt-space-md flex flex-col gap-2">
                <div class="relative w-full h-2.5 bg-surface-container rounded-full overflow-hidden flex">
                  <div class="h-full w-[10%] bg-secondary" title="Good (0-50)"></div>
                  <div class="h-full w-[10%] bg-secondary-fixed-dim" title="Moderate (51-100)"></div>
                  <div class="h-full w-[10%] bg-tertiary-fixed-dim" title="Unhealthy for Sensitive (101-150)"></div>
                  <div class="h-full w-[10%] bg-on-tertiary-container" title="Unhealthy (151-200)"></div>
                  <div class="h-full w-[20%] bg-on-error-container" title="Very Unhealthy (201-300)"></div>
                  <div class="h-full w-[40%] bg-error" title="Hazardous (301-500)"></div>
                </div>
                <!-- Gauge Pointer Marker -->
                <div class="relative w-full flex justify-between font-label-sm text-label-sm text-on-surface-variant pt-1">
                  <span>0 Good</span>
                  <span class="text-tertiary-fixed-dim hidden sm:inline">100</span>
                  <span class="text-on-tertiary-container hidden sm:inline">200</span>
                    ${hasAqi
                        ? `<div class="absolute -top-2 -translate-x-1/2 flex flex-col items-center transition-all duration-300" style="left: ${pointerPct}%">
                            <span class="material-symbols-outlined text-[16px] ${tier.pointerArrow} font-bold leading-none">arrow_drop_down</span>
                            <span class="px-1.5 py-0.5 ${tier.pointerBg} font-label-sm text-[10px] rounded font-bold shadow-xs tabular-nums leading-none">${t.aqi}</span>
                          </div>`
        : ""
      }
                    <span class="text-error font-bold">500 Hazardous</span>
                  </div>
                </div>
              </div>

              <!-- Particulate Breakdown Micro-Cards -->
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-space-sm pt-space-xs">
                <div class="flex flex-col p-space-sm bg-surface-container-low rounded-lg transition-transform hover:-translate-y-0.5">
                  <div class="flex items-center justify-between text-on-surface-variant">
                    <span class="font-label-sm text-label-sm font-semibold">PM2.5</span>
                    <span class="material-symbols-outlined text-[16px] ${hasAqi && t.aqi > 150 ? "text-error" : "text-secondary"}">grain</span>
                  </div>
                  <span class="font-headline-sm text-headline-sm font-bold text-on-surface mt-1 tabular-nums">${t.pm25 != null ? t.pm25 : "—"} <span class="font-body-sm text-body-sm font-normal text-on-surface-variant">${state.settings.concentrationUnit}</span></span>
                  <span class="font-label-sm text-[11px] ${hasAqi && t.aqi > 150 ? "text-error" : "text-secondary"} font-medium mt-0.5">${t.pm25Note}</span>
                </div>
                <div class="flex flex-col p-space-sm bg-surface-container-low rounded-lg transition-transform hover:-translate-y-0.5">
                  <div class="flex items-center justify-between text-on-surface-variant">
                    <span class="font-label-sm text-label-sm font-semibold">PM10</span>
                    <span class="material-symbols-outlined text-[16px] ${hasAqi && t.aqi > 150 ? "text-error" : "text-secondary"}">blur_on</span>
                  </div>
                  <span class="font-headline-sm text-headline-sm font-bold text-on-surface mt-1 tabular-nums">${t.pm10 != null ? t.pm10 : "—"} <span class="font-body-sm text-body-sm font-normal text-on-surface-variant">${state.settings.concentrationUnit}</span></span>
                  <span class="font-label-sm text-[11px] ${hasAqi && t.aqi > 150 ? "text-error" : "text-secondary"} font-medium mt-0.5">${t.pm10Note}</span>
                </div>
                <div class="flex flex-col p-space-sm bg-surface-container-low rounded-lg transition-transform hover:-translate-y-0.5">
                  <div class="flex items-center justify-between text-on-surface-variant">
                    <span class="font-label-sm text-label-sm font-semibold">NO₂</span>
                    <span class="material-symbols-outlined text-[16px] text-on-tertiary-container">commute</span>
                  </div>
                  <span class="font-headline-sm text-headline-sm font-bold text-on-surface mt-1 tabular-nums">${t.no2 != null ? t.no2 : "—"} <span class="font-body-sm text-body-sm font-normal text-on-surface-variant">ppb</span></span>
                  <span class="font-label-sm text-[11px] text-on-tertiary-container font-medium mt-0.5">${t.no2Note}</span>
                </div>
              </div>

              <!-- Secondary Gases & Meteorological Dispersion Strip -->
              <div class="flex flex-wrap items-center gap-2 pt-1 text-on-surface-variant font-label-sm text-label-sm">
                <span class="bg-surface-container-low px-2.5 py-1 rounded-md tabular-nums">CO: <strong class="text-on-surface">${t.co != null ? t.co : "—"}</strong> µg/m³</span>
                <span class="bg-surface-container-low px-2.5 py-1 rounded-md tabular-nums">O₃: <strong class="text-on-surface">${t.o3 != null ? t.o3 : "—"}</strong> µg/m³</span>
                <span class="bg-surface-container-low px-2.5 py-1 rounded-md tabular-nums">SO₂: <strong class="text-on-surface">${t.so2 != null ? t.so2 : "—"}</strong> µg/m³</span>
                <span class="bg-surface-container-low px-2.5 py-1 rounded-md tabular-nums">Wind: <strong class="text-on-surface">${t.windKmh != null ? t.windKmh : "—"}</strong> km/h</span>
                <span class="bg-surface-container-low px-2.5 py-1 rounded-md tabular-nums">Temp: <strong class="text-on-surface">${t.tempC != null ? t.tempC + "°C" : "—"}</strong> · ${t.humidity != null ? t.humidity + "% RH" : "—"}</span>
              </div>
            </div>

            <!-- Right Column: AI Plain-English Brief -->
            ${(function () {
              const aiBrief = t.aqi != null && window.VAYU_AI ? window.VAYU_AI.getCachedDashboardBrief(city, t, state.profile) : null;
              const briefModelLabel = aiBrief ? aiBrief.label : "Inversion Model";
              const briefText = aiBrief ? aiBrief.briefText : t.briefText;
              const infRisk = aiBrief ? aiBrief.infiltrationRisk : t.infiltrationRisk;
              const infDesc = aiBrief ? aiBrief.infiltrationDesc : t.infiltrationDesc;
              const shiftTitle = aiBrief ? aiBrief.nextShiftTitle : t.nextShiftTitle;
              const shiftDesc = aiBrief ? aiBrief.nextShiftDesc : t.nextShiftDesc;
              return `
            <div class="lg:col-span-5 flex flex-col justify-between bg-surface-container-low rounded-lg p-space-md">
              <div class="flex flex-col gap-space-sm">
                <div class="flex items-center justify-between pb-space-xs">
                  <div class="flex items-center gap-space-xs">
                    <div class="w-6 h-6 rounded-full bg-surface-container-highest flex items-center justify-center text-on-surface">
                      <span class="material-symbols-outlined text-[16px]">neurology</span>
                    </div>
                    <span class="font-headline-sm text-headline-sm font-semibold text-on-surface">AI Plain-English Brief</span>
                  </div>
                  <span class="px-space-xs py-0.5 ${aiBrief ? "bg-secondary-container text-on-secondary-container" : "bg-surface-container-highest text-on-surface"} font-label-sm text-[11px] rounded font-semibold">
                    ${briefModelLabel}
                  </span>
                </div>
                <p class="font-body-md text-body-md text-on-surface leading-relaxed">
                  ${briefText}
                </p>
                <div class="flex flex-col gap-space-xs pt-space-xs">
                  <div class="flex items-start gap-space-xs p-space-xs bg-surface-container-lowest rounded-md">
                    <span class="material-symbols-outlined text-[18px] ${hasAqi && t.aqi > 150 ? "text-error" : "text-secondary"} flex-shrink-0 mt-0.5">air</span>
                    <div class="flex flex-col">
                      <span class="font-label-md text-label-md font-semibold text-on-surface">${infRisk}</span>
                      <span class="font-body-sm text-body-sm text-on-surface-variant">${infDesc}</span>
                    </div>
                  </div>
                  <div class="flex items-start gap-space-xs p-space-xs bg-surface-container-lowest rounded-md">
                    <span class="material-symbols-outlined text-[18px] text-secondary flex-shrink-0 mt-0.5">sunny</span>
                    <div class="flex flex-col">
                      <span class="font-label-md text-label-md font-semibold text-on-surface">${shiftTitle}</span>
                      <span class="font-body-sm text-body-sm text-on-surface-variant">${shiftDesc}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div class="flex items-center justify-between gap-3 pt-space-sm text-on-surface-variant">
                <span class="font-label-sm text-label-sm">${t.confidence}</span>
                <a href="#household-profile" class="text-on-surface font-label-sm text-label-sm font-semibold flex items-center shrink-0 hover:opacity-75 transition-opacity">
                  Household Calibration <span class="material-symbols-outlined text-[16px] ml-0.5">arrow_forward</span>
                </a>
              </div>
            </div>`;
            })()}
          </div>

          <!-- 4. 24-Hour Clean-Window Timeline Card -->
          <div class="flex flex-col bg-surface-container-lowest p-space-lg rounded-xl shadow-sm gap-space-md">
            <!-- Timeline Header -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-xs">
              <div class="flex flex-col">
                <span class="font-label-sm text-label-sm uppercase tracking-wider font-semibold text-on-surface-variant">Temporal Dispersion Model</span>
                <h2 class="font-headline-md text-headline-md font-bold text-on-surface">24-Hour Smog &amp; Clean-Window Forecast</h2>
                <p class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                  Hourly particulate projection with automated detection of boundary layer mixing windows. Click any bar to inspect.
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-space-md self-start sm:self-center font-label-sm text-label-sm text-on-surface-variant">
                <div class="flex items-center gap-1.5">
                  <span class="w-3 h-3 rounded-xs bg-error"></span>
                  <span>Severe (&gt;300)</span>
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="w-3 h-3 rounded-xs bg-on-tertiary-container"></span>
                  <span>Unhealthy (150-300)</span>
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="w-3 h-3 rounded-xs bg-secondary"></span>
                  <span>Clean Pocket (&lt;200)</span>
                </div>
              </div>
            </div>

            <!-- Safe Window & Selected Hour Summary Pill Strip (cleanly separated above chart so nothing overlaps) -->
            <div class="flex flex-wrap items-center justify-between gap-space-sm pt-1">
              <div class="flex flex-wrap items-center gap-2">
                <div class="inline-flex items-center gap-1.5 px-space-md py-1 bg-secondary text-on-secondary rounded-full shadow-xs font-label-sm text-label-sm font-bold tracking-tight">
                  <span class="material-symbols-outlined text-[16px]">check_circle</span>
                  <span>Safest Outdoor Window: ${t.cleanWindowRange} (AQI ${t.cleanWindowAqi})</span>
                </div>
                <span class="font-label-sm text-[11px] text-secondary font-semibold bg-secondary-container/60 px-2.5 py-1 rounded-full">
                  ${t.cleanWindowSummary}
                </span>
              </div>

              <!-- Active Selected Hour Inspector Card -->
              <div id="dash-hour-inspector" class="inline-flex items-center gap-2.5 bg-on-surface text-surface-container-lowest px-3.5 py-1.5 rounded-xl shadow-sm">
                <span class="w-2 h-2 rounded-full ${activeHour && (activeHourIdx === t.bestHourIdx || t.cleanIndices.indexOf(activeHourIdx) >= 0) ? "bg-secondary-fixed" : "bg-error-container"} shrink-0"></span>
                <div class="flex flex-col sm:flex-row sm:items-center sm:gap-2">
                  <span class="font-label-sm text-[11px] font-bold tabular-nums">${activeHour ? `${activeHour.full} · AQI ${activeHour.aqi}${activeHourIdx === t.bestHourIdx ? " (Cleanest)" : ""}` : "Syncing hourly data..."}</span>
                  <span class="font-body-sm text-[11px] text-surface-container-highest">${activeHour ? activeHour.note : "Connecting to Open-Meteo"}</span>
                </div>
              </div>
            </div>

            <!-- 24 Columns Grid with Shaded Clean-Window Band -->
            <div class="relative w-full pt-4 pb-2 overflow-x-auto">
              <div class="relative min-w-[760px] h-72 flex items-end justify-between px-space-xs">
                ${hasHourly
                          ? `<div class="absolute top-1 bottom-7 bg-secondary-container/40 rounded-xl pointer-events-none z-0 flex flex-col justify-start items-center pt-2 px-1.5 gap-1" style="left: ${bandLeftPct}%; width: ${bandWidthPct}%;">
                        <span class="font-label-sm text-[11px] font-bold text-on-secondary-container uppercase tracking-wider text-center leading-tight">Optimal Run &amp; Walk</span>
                        <span class="font-label-sm text-[10px] text-secondary font-semibold bg-surface-container-lowest/85 px-2 py-0.5 rounded-full whitespace-nowrap">Ventilation Active</span>
                      </div>`
        : ""
      }
                ${barsHtml}
              </div>
            </div>
          </div>

          <!-- 5. Live Traffic & Major Indian Cities Pollution Matrix -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
            <!-- Traffic & Vehicular Pollution Card (5 cols) -->
            <div class="lg:col-span-5 bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col justify-between gap-space-md">
              <div class="flex flex-col gap-space-xs">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-label-sm text-label-sm uppercase tracking-wider font-semibold text-on-surface-variant">Mobility &amp; Exhaust Pulse</span>
                  <span class="px-2.5 py-0.5 rounded-full font-label-sm text-[11px] font-bold ${traffic && traffic.tone === "error"
                          ? "bg-error-container text-on-error-container"
                          : traffic && traffic.tone === "tertiary"
                            ? "bg-tertiary-fixed text-on-tertiary-fixed"
                            : "bg-secondary-container text-on-secondary-container"
                        }">${traffic ? traffic.level : "Syncing"}</span>
                </div>
                <div class="flex items-baseline justify-between pt-1">
                  <h3 class="font-headline-sm text-headline-sm font-bold text-on-surface">${city.shortName} Arterial Traffic</h3>
                  <span class="font-headline-md text-headline-md font-extrabold text-on-surface tabular-nums">${traffic ? traffic.congestionPct + "%" : "—"} <span class="font-label-sm text-label-sm font-normal text-on-surface-variant">load</span></span>
                </div>
                <p class="font-body-sm text-body-sm text-on-surface-variant">
                  ${traffic && traffic.mode === "tomtom-live"
                          ? `Live arterial flow: <strong>${traffic.currentSpeedKmh} km/h</strong> vs ${traffic.freeFlowSpeedKmh} km/h free-flow.`
                          : `Derived from live tailpipe NO₂ (<strong>${t.no2Ug != null ? t.no2Ug : "—"} µg/m³</strong>), CO (<strong>${t.co != null ? t.co : "—"} µg/m³</strong>) &amp; IST rush curve.`
                        }
                </p>
              </div>

              <div class="flex flex-col gap-space-sm">
                ${(traffic ? traffic.corridors : []).map(function (cor) {
                          const barCls = cor.congestionPct >= 70 ? "bg-error" : cor.congestionPct >= 45 ? "bg-on-tertiary-container" : "bg-secondary";
                          return `
                    <div class="flex flex-col gap-1 bg-surface-container-low p-2.5 rounded-lg">
                      <div class="flex items-center justify-between font-label-sm text-label-sm">
                        <span class="font-semibold text-on-surface truncate">${cor.name}</span>
                        <span class="text-on-surface-variant tabular-nums shrink-0">${cor.estSpeedKmh} km/h · ${cor.status}</span>
                      </div>
                      <div class="w-full h-1.5 bg-surface-container-high rounded-full overflow-hidden">
                        <div class="${barCls} h-full rounded-full" style="width: ${cor.congestionPct}%;"></div>
                      </div>
                    </div>
                  `;
                        }).join("")}
              </div>

              <div class="flex items-center justify-between gap-2 pt-space-xs border-t border-surface-container text-on-surface-variant font-label-sm text-[11px]">
                <span class="truncate">${traffic ? traffic.sourceLabel : "Live NO₂/CO Proxy"}</span>
                <span class="shrink-0">${liveStatus.hasTomTomKey ? "TomTom Live" : "Open-Meteo Stream"}</span>
              </div>
            </div>

            <!-- All-India Major Cities Live Board (7 cols) -->
            <div class="lg:col-span-7 bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span class="font-label-sm text-label-sm uppercase tracking-wider font-semibold text-on-surface-variant">National Live Telemetry</span>
                  <h3 class="font-headline-sm text-headline-sm font-bold text-on-surface">Major Indian Cities — Live AQI &amp; Pollution</h3>
                </div>
                <span class="font-label-sm text-[11px] bg-secondary-container/40 text-on-secondary-container px-2.5 py-1 rounded-full font-semibold">
                  Click any city to inspect
                </span>
              </div>

              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                  <thead>
                    <tr class="border-b border-surface-container font-label-sm text-[11px] uppercase tracking-wider text-on-surface-variant">
                      <th class="py-2 pr-3 font-semibold">City</th>
                      <th class="py-2 px-2 font-semibold">US AQI</th>
                      <th class="py-2 px-2 font-semibold">PM2.5 <span class="normal-case font-normal">µg/m³</span></th>
                      <th class="py-2 px-2 font-semibold">PM10 <span class="normal-case font-normal">µg/m³</span></th>
                      <th class="py-2 px-2 font-semibold">NO₂ <span class="normal-case font-normal">µg/m³</span></th>
                      <th class="py-2 pl-2 text-right font-semibold">Traffic</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-surface-container text-body-sm">
                    ${((state.liveLocation ? [state.liveLocation] : []).concat(Object.values(window.VAYU_DATA.CITIES)))
                    .map(function (c) {
                      const ct = window.VAYU_STATE.getTelemetry(c.id);
                      const tr = window.VAYU_STATE.getTraffic(c.id);
                      const isActive = c.id === city.id;
                      const aqiBadge =
                        ct.aqi == null
                          ? "bg-surface-container-high text-on-surface-variant"
                          : ct.aqi > 200
                            ? "bg-error-container text-on-error-container"
                            : ct.aqi > 100
                              ? "bg-tertiary-fixed text-on-tertiary-fixed"
                              : "bg-secondary-container text-on-secondary-container";
                      return `
                          <tr data-city-row="${c.id}" class="dash-city-row cursor-pointer transition-colors ${isActive ? "bg-surface-container-low font-semibold" : "hover:bg-surface-container-low/60"
                        }">
                            <td class="py-2 pr-3">
                              <div class="flex items-center gap-2">
                                <span class="w-2 h-2 rounded-full ${isActive ? "bg-secondary" : "bg-outline-variant"}"></span>
                                <span class="text-on-surface font-medium">${c.shortName}${c.isLiveLocation ? ' <span class="text-[10px] font-bold text-secondary uppercase">(You)</span>' : ""}</span>
                              </div>
                            </td>
                            <td class="py-2 px-2">
                              <span class="px-2 py-0.5 rounded-full font-label-sm text-[11px] font-bold tabular-nums ${aqiBadge}">${ct.aqi != null ? ct.aqi : "—"}</span>
                            </td>
                            <td class="py-2 px-2 text-on-surface-variant tabular-nums">${ct.pm25 != null ? ct.pm25 : "—"}</td>
                            <td class="py-2 px-2 text-on-surface-variant tabular-nums">${ct.pm10 != null ? ct.pm10 : "—"}</td>
                            <td class="py-2 px-2 text-on-surface-variant tabular-nums">${ct.no2Ug != null ? ct.no2Ug : (ct.no2 != null ? Math.round(ct.no2 * 1.88) : "—")}</td>
                            <td class="py-2 pl-2 text-right tabular-nums text-on-surface-variant">${tr ? tr.congestionPct + "%" : "—"}</td>
                          </tr>
                        `;
                    })
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- 6. Bottom Strip ("Today's Top 3 Priority Actions") -->
        <div class="flex flex-col gap-space-sm pt-space-xs">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-space-xs">
              <span class="material-symbols-outlined text-[20px] text-secondary">task_alt</span>
              <h3 class="font-headline-sm text-headline-sm font-bold text-on-surface">
                ${state.profile.onboardingCompleted ? "Today's Top 3 Priority Actions (Indoor & Routines)" : "Suggested Starter Actions"}
              </h3>
            </div>
            <a class="font-label-md text-label-md font-semibold text-secondary hover:text-on-secondary-fixed-variant transition-colors flex items-center gap-1" href="${state.profile.onboardingCompleted ? "#action-plan" : "#onboarding"}">
              <span>${state.profile.onboardingCompleted ? "View Full Action Plan & Custom Plans" : "Personalize Location & Lifestyle"}</span>
              <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
            </a>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-space-md">
            ${priorityCardsHtml}
          </div>
        </div>
      </div>
      </div>
    `;

    // Bind bar inspection clicks
    container.querySelectorAll(".dash-hour-bar").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = parseInt(btn.getAttribute("data-hour-idx"), 10);
        state.selectedHourIdx = idx;
        render();
      });
    });

    // Bind priority checkboxes
    container.querySelectorAll(".dash-priority-cb").forEach(function (cb) {
      cb.addEventListener("change", function () {
        const actionId = cb.getAttribute("data-action-id");
        window.VAYU_STATE.toggleActionDone(actionId);
        const textSpan = cb.closest("label").querySelector(".task-text");
        if (textSpan) {
          textSpan.classList.toggle("line-through", cb.checked);
          textSpan.classList.toggle("text-on-surface-variant", cb.checked);
          textSpan.classList.toggle("text-on-surface", !cb.checked);
        }
        window.VayuApp.showToast(
          cb.checked ? "Action marked completed · Impact updated" : "Action unmarked"
        );
      });
    });

    // Bind Refresh Live Feed button
    const refreshBtn = document.getElementById("dash-refresh-live-btn");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", function () {
        const icon = refreshBtn.querySelector(".material-symbols-outlined");
        if (icon) icon.classList.add("animate-spin");
        window.VayuApp.refreshLiveTelemetry(true).finally(function () {
          if (icon) icon.classList.remove("animate-spin");
        });
      });
    }

    // Bind clickable Indian Cities board rows
    container.querySelectorAll(".dash-city-row").forEach(function (row) {
      row.addEventListener("click", function () {
        const cid = row.getAttribute("data-city-row");
        if (cid) window.VayuApp.selectCity(cid);
      });
    });

    // Bind Share Advisory button
    const shareBtn = document.getElementById("dash-share-advisory-btn");
    if (shareBtn) {
      shareBtn.addEventListener("click", function () {
        const summary = `VayuWise Advisory(${ city.name }): AQI ${ t.aqi != null ? t.aqi : "—" } (${ t.category }). Safest Outdoor Window: ${ t.cleanWindowRange } (${ t.cleanWindowAqi }). ${ t.alertMsg } `;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(summary).catch(function () { });
        }
        window.VayuApp.showToast("Advisory copied to clipboard for sharing");
      });
    }

    // Hydrate AI Plain-English Brief when live AI provider is configured
    if (
      t.aqi != null &&
      window.VAYU_AI &&
      window.VAYU_AI.hasLiveCredentials() &&
      !window.VAYU_AI.getCachedDashboardBrief(city, t, state.profile)
    ) {
      const renderCityId = city.id;
      const renderAqi = t.aqi;
      window.VAYU_AI.generateDashboardBrief(city, t, state.profile, false).then(function (brief) {
        if (!brief) return;
        const hash = (window.location.hash || "").replace(/^#\/?/, "").trim() || "dashboard";
        const curCity = window.VAYU_STATE.getCity();
        const curTel = window.VAYU_STATE.getTelemetry();
        if (hash === "dashboard" && curCity.id === renderCityId && curTel.aqi === renderAqi) {
          render();
        }
      });
    }
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.dashboard = { render };
})(window);
