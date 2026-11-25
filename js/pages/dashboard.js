(function (window) {
  "use strict";

  function getGaugePointerPercent(aqi) {
    return Math.min(97, Math.max(3, (aqi / 500) * 100));
  }

  function getTierClasses(aqi) {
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
    if (aqi <= 300) return "bg-on-error-container";
    return "bg-error";
  }

  function render() {
    const container = document.getElementById("page-dashboard");
    if (!container) return;

    const { state, getCity, getTelemetry, isActionDone } = window.VAYU_STATE;
    const city = getCity();
    const t = getTelemetry();
    const tier = getTierClasses(t.aqi);
    const pointerPct = getGaugePointerPercent(t.aqi).toFixed(1);

    const activeHourIdx =
      state.selectedHourIdx !== null && t.hourly[state.selectedHourIdx]
        ? state.selectedHourIdx
        : t.bestHourIdx;
    const activeHour = t.hourly[activeHourIdx];

    // Clean window band positioning based on cleanIndices
    const firstClean = t.cleanIndices[0];
    const cleanCount = t.cleanIndices.length;
    const bandLeftPct = ((firstClean / 24) * 100).toFixed(2);
    const bandWidthPct = ((cleanCount / 24) * 100).toFixed(2);
    const calloutCenterPct = Math.min(82, Math.max(20, ((firstClean + cleanCount / 2) / 24) * 100)).toFixed(2);

    const top3Items = window.VAYU_DATA.ACTION_PLAN_ITEMS.filter(function (item) {
      return Boolean(item.dashboardPriority);
    });

    const barsHtml = t.hourly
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
            ${
              h.isNow
                ? `<span class="mb-1 px-1.5 py-0.5 bg-on-surface text-on-primary font-label-sm text-[10px] rounded font-bold shadow-sm whitespace-nowrap">Now</span>`
                : `<span class="font-label-sm text-[10px] ${
                    isSelected ? "opacity-100 font-bold text-secondary" : "opacity-0 group-hover:opacity-100 text-on-surface-variant"
                  } transition-opacity mb-1 tabular-nums">${h.aqi}</span>`
            }
            <div class="w-4/5 max-w-[20px] ${barColor} ${ringClass} rounded-t-sm transition-all group-hover:opacity-85" style="height: ${heightPct}%;"></div>
            <span class="font-label-sm text-[11px] ${labelColor} mt-2">${h.label}</span>
          </button>
        `;
      })
      .join("");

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
                <span class="task-text font-label-md text-label-md font-semibold ${
                  checked ? "line-through text-on-surface-variant" : "text-on-surface"
                }">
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
              <div class="flex items-center gap-space-xs flex-wrap">
                <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">Telemetry &amp; Prognosis</span>
                <span class="text-on-surface-variant text-label-sm">•</span>
                <span class="inline-flex items-center gap-1 font-label-sm text-label-sm text-secondary font-medium">
                  <span class="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                  Inversion Model v4.2
                </span>
              </div>
              <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg text-on-surface tracking-tight mt-0.5">
                Live Smog &amp; Clean-Window Intelligence
              </h1>
            </div>
            <div class="flex items-center gap-space-xs self-start sm:self-center px-space-md py-space-xs bg-surface-container-low rounded-full">
              <span class="material-symbols-outlined text-[16px] text-on-surface-variant">schedule</span>
              <span class="font-label-md text-label-md text-on-surface-variant">
                Updated 4 mins ago <span class="text-outline-variant">·</span> ${city.station}
              </span>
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
                    Sensor Live
                  </span>
                </div>

                <!-- Huge Metric Callout -->
                <div class="flex flex-wrap items-baseline gap-space-md mt-space-sm">
                  <span class="font-metric-large text-metric-large font-extrabold text-on-surface tracking-tighter leading-none tabular-nums">${t.aqi}</span>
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
                    <div class="absolute -top-2 -translate-x-1/2 flex flex-col items-center transition-all duration-300" style="left: ${pointerPct}%">
                      <span class="material-symbols-outlined text-[16px] ${tier.pointerArrow} font-bold leading-none">arrow_drop_down</span>
                      <span class="px-1.5 py-0.5 ${tier.pointerBg} font-label-sm text-[10px] rounded font-bold shadow-xs tabular-nums leading-none">${t.aqi}</span>
                    </div>
                    <span class="text-error font-bold">500 Hazardous</span>
                  </div>
                </div>
              </div>

              <!-- Particulate Breakdown Micro-Cards -->
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-space-sm pt-space-xs">
                <div class="flex flex-col p-space-sm bg-surface-container-low rounded-lg transition-transform hover:-translate-y-0.5">
                  <div class="flex items-center justify-between text-on-surface-variant">
                    <span class="font-label-sm text-label-sm font-semibold">PM2.5</span>
                    <span class="material-symbols-outlined text-[16px] ${t.aqi > 150 ? "text-error" : "text-secondary"}">grain</span>
                  </div>
                  <span class="font-headline-sm text-headline-sm font-bold text-on-surface mt-1 tabular-nums">${t.pm25} <span class="font-body-sm text-body-sm font-normal text-on-surface-variant">${state.settings.concentrationUnit}</span></span>
                  <span class="font-label-sm text-[11px] ${t.aqi > 150 ? "text-error" : "text-secondary"} font-medium mt-0.5">${t.pm25Note}</span>
                </div>
                <div class="flex flex-col p-space-sm bg-surface-container-low rounded-lg transition-transform hover:-translate-y-0.5">
                  <div class="flex items-center justify-between text-on-surface-variant">
                    <span class="font-label-sm text-label-sm font-semibold">PM10</span>
                    <span class="material-symbols-outlined text-[16px] ${t.aqi > 150 ? "text-error" : "text-secondary"}">blur_on</span>
                  </div>
                  <span class="font-headline-sm text-headline-sm font-bold text-on-surface mt-1 tabular-nums">${t.pm10} <span class="font-body-sm text-body-sm font-normal text-on-surface-variant">${state.settings.concentrationUnit}</span></span>
                  <span class="font-label-sm text-[11px] ${t.aqi > 150 ? "text-error" : "text-secondary"} font-medium mt-0.5">${t.pm10Note}</span>
                </div>
                <div class="flex flex-col p-space-sm bg-surface-container-low rounded-lg transition-transform hover:-translate-y-0.5">
                  <div class="flex items-center justify-between text-on-surface-variant">
                    <span class="font-label-sm text-label-sm font-semibold">NO₂</span>
                    <span class="material-symbols-outlined text-[16px] text-on-tertiary-container">commute</span>
                  </div>
                  <span class="font-headline-sm text-headline-sm font-bold text-on-surface mt-1 tabular-nums">${t.no2} <span class="font-body-sm text-body-sm font-normal text-on-surface-variant">ppb</span></span>
                  <span class="font-label-sm text-[11px] text-on-tertiary-container font-medium mt-0.5">${t.no2Note}</span>
                </div>
              </div>
            </div>

            <!-- Right Column: AI Plain-English Brief -->
            <div class="lg:col-span-5 flex flex-col justify-between bg-surface-container-low rounded-lg p-space-md">
              <div class="flex flex-col gap-space-sm">
                <div class="flex items-center justify-between pb-space-xs">
                  <div class="flex items-center gap-space-xs">
                    <div class="w-6 h-6 rounded-full bg-surface-container-highest flex items-center justify-center text-on-surface">
                      <span class="material-symbols-outlined text-[16px]">neurology</span>
                    </div>
                    <span class="font-headline-sm text-headline-sm font-semibold text-on-surface">AI Plain-English Brief</span>
                  </div>
                  <span class="px-space-xs py-0.5 bg-surface-container-highest text-on-surface font-label-sm text-[11px] rounded font-medium">
                    Inversion Model
                  </span>
                </div>
                <p class="font-body-md text-body-md text-on-surface leading-relaxed">
                  ${t.briefText}
                </p>
                <div class="flex flex-col gap-space-xs pt-space-xs">
                  <div class="flex items-start gap-space-xs p-space-xs bg-surface-container-lowest rounded-md">
                    <span class="material-symbols-outlined text-[18px] ${t.aqi > 150 ? "text-error" : "text-secondary"} flex-shrink-0 mt-0.5">air</span>
                    <div class="flex flex-col">
                      <span class="font-label-md text-label-md font-semibold text-on-surface">${t.infiltrationRisk}</span>
                      <span class="font-body-sm text-body-sm text-on-surface-variant">${t.infiltrationDesc}</span>
                    </div>
                  </div>
                  <div class="flex items-start gap-space-xs p-space-xs bg-surface-container-lowest rounded-md">
                    <span class="material-symbols-outlined text-[18px] text-secondary flex-shrink-0 mt-0.5">sunny</span>
                    <div class="flex flex-col">
                      <span class="font-label-md text-label-md font-semibold text-on-surface">${t.nextShiftTitle}</span>
                      <span class="font-body-sm text-body-sm text-on-surface-variant">${t.nextShiftDesc}</span>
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
            </div>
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
                <span class="w-2 h-2 rounded-full ${activeHourIdx === t.bestHourIdx || t.cleanIndices.indexOf(activeHourIdx) >= 0 ? "bg-secondary-fixed" : "bg-error-container"} shrink-0"></span>
                <div class="flex flex-col sm:flex-row sm:items-center sm:gap-2">
                  <span class="font-label-sm text-[11px] font-bold tabular-nums">${activeHour.full} · AQI ${activeHour.aqi}${activeHourIdx === t.bestHourIdx ? " (Cleanest)" : ""}</span>
                  <span class="font-body-sm text-[11px] text-surface-container-highest">${activeHour.note}</span>
                </div>
              </div>
            </div>

            <!-- 24 Columns Grid with Shaded Clean-Window Band -->
            <div class="relative w-full pt-4 pb-2 overflow-x-auto">
              <div class="relative min-w-[760px] h-72 flex items-end justify-between px-space-xs">
                <!-- Background Safe Window Highlight Area -->
                <div class="absolute top-1 bottom-7 bg-secondary-container/40 rounded-xl pointer-events-none z-0 flex flex-col justify-start items-center pt-2 px-1.5 gap-1" style="left: ${bandLeftPct}%; width: ${bandWidthPct}%;">
                  <span class="font-label-sm text-[11px] font-bold text-on-secondary-container uppercase tracking-wider text-center leading-tight">Optimal Run &amp; Walk</span>
                  <span class="font-label-sm text-[10px] text-secondary font-semibold bg-surface-container-lowest/85 px-2 py-0.5 rounded-full whitespace-nowrap">Ventilation Active</span>
                </div>
                ${barsHtml}
              </div>
            </div>
          </div>

          <!-- 5. Bottom Strip ("Today's Top 3 Priority Actions") -->
          <div class="flex flex-col gap-space-sm pt-space-xs">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-space-xs">
                <span class="material-symbols-outlined text-[20px] text-secondary">task_alt</span>
                <h3 class="font-headline-sm text-headline-sm font-bold text-on-surface">Today's Top 3 Priority Actions</h3>
              </div>
              <a class="font-label-md text-label-md font-semibold text-secondary hover:text-on-secondary-fixed-variant transition-colors flex items-center gap-1" href="#action-plan">
                <span>View Full Action Plan</span>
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

    // Bind Share Advisory button
    const shareBtn = document.getElementById("dash-share-advisory-btn");
    if (shareBtn) {
      shareBtn.addEventListener("click", function () {
        const summary = `VayuWise Advisory (${city.name}): AQI ${t.aqi} (${t.category}). Safest Outdoor Window: ${t.cleanWindowRange} (${t.cleanWindowAqi}). ${t.alertMsg}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(summary).catch(function () {});
        }
        window.VayuApp.showToast("Advisory copied to clipboard for sharing");
      });
    }
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.dashboard = { render };
})(window);
