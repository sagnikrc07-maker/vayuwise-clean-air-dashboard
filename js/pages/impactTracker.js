(function (window) {
  "use strict";

  const U = window.VAYU_UTILS;

  const RANGE_TABS = [
    { id: "today", label: "Today" },
    { id: "week", label: "This Week" },
    { id: "month", label: "This Month" }
  ];

  function valToY(val) {
    if (val >= 300) return Math.max(14, Math.round(36 - ((val - 300) / 100) * 22));
    if (val >= 200) return Math.round(88 - ((val - 200) / 100) * 52);
    if (val >= 100) return Math.round(140 - ((val - 100) / 100) * 52);
    return Math.min(208, Math.round(192 - ((val - 50) / 50) * 52));
  }

  /** Compute live outdoor vs. estimated indoor PM2.5 curves for a range preset. */
  function buildLiveRangeSeries(rangeKey, t, profile, extraReductionPct) {
    const meta = window.VAYU_DATA.IMPACT_RANGES[rangeKey] || window.VAYU_DATA.IMPACT_RANGES.week;
    const hourly = Array.isArray(t.hourly) && t.hourly.length > 0 ? t.hourly : [];
    const hasLiveData = t.aqi != null && t.aqi > 0;
    const baseRatio = hasLiveData && t.pm25 != null ? Math.max(0.25, Math.min(0.95, t.pm25 / t.aqi)) : 0.65;
    const hasHepa = (profile.filtration || []).includes("HEPA Purifier");
    const indoorRatio = (hasHepa ? 0.42 : 0.68) * Math.max(0.35, 1 - extraReductionPct / 100);

    const outdoorPts = hasLiveData
      ? meta.hourIndices.map(function (idx) {
        const aqiPt = hourly[idx] ? hourly[idx].aqi : t.aqi;
        return Math.max(8, Math.round(aqiPt * baseRatio));
      })
      : [];
    const indoorPts = outdoorPts.map(function (outVal) {
      return Math.max(5, Math.round(outVal * indoorRatio));
    });

    const annotations = [];
    if (hasLiveData && hasHepa) annotations.push({ idx: 1, label: "HEPA Filtration" });
    if (hasLiveData && extraReductionPct > 0) annotations.push({ idx: 3, label: `-${Math.min(68, extraReductionPct)}% Actions` });

    return {
      hasLiveData,
      chartTitle: meta.chartTitle,
      xLabels: meta.xLabels,
      outdoorPts,
      indoorPts,
      annotations
    };
  }

  /** Compute household CO2e, PM2.5 reduction, petrol offset, and ledger rows from completed actions. */
  function computeImpactSummary(allItems, doneIds, t) {
    const doneSet = new Set(Array.isArray(doneIds) ? doneIds : []);
    const doneItems = allItems.filter(function (item) { return doneSet.has(item.id); });
    const ledgerRows = doneItems.map(function (item) {
      return {
        date: "Today",
        action: item.title,
        category: item.topic.split(" ")[0],
        impact: item.impactBadge
      };
    });

    const totalCo2 = doneItems.reduce(function (acc, item) { return acc + (item.co2Kg || 0); }, 0);
    const displayReductionPct = Math.min(68, doneItems.reduce(function (acc, item) {
      return acc + (item.pm25ReductionPct || 0);
    }, 0));

    return {
      ledgerRows,
      totalCo2,
      displayReductionPct,
      avgIndoorSavedUg: t.pm25 != null ? Math.round((t.pm25 * displayReductionPct) / 100) : 0,
      equivKm: totalCo2 > 0 ? Math.max(1, Math.round(totalCo2 / 0.19)) : 0
    };
  }

  function renderChartSvg(rangeObj) {
    if (!rangeObj.hasLiveData) {
      return '<div class="py-space-xl text-center font-body-sm text-body-sm text-on-surface-variant">Waiting for live Open-Meteo hourly telemetry to plot outdoor vs. indoor exposure...</div>';
    }
    const xs = [75, 175, 275, 375, 475, 575, 675];
    const outdoorCoords = rangeObj.outdoorPts.map(function (v, idx) { return { x: xs[idx], y: valToY(v), val: v }; });
    const indoorCoords = rangeObj.indoorPts.map(function (v, idx) { return { x: xs[idx], y: valToY(v), val: v }; });

    const annotationsHtml = rangeObj.annotations.map(function (ann) {
      const pt = indoorCoords[ann.idx];
      const pillWidth = Math.max(90, ann.label.length * 7.2 + 20);
      const boxY = Math.max(22, pt.y - 46);
      return `
        <g>
          <line class="text-secondary" stroke="currentColor" stroke-dasharray="2 2" stroke-width="1" x1="${pt.x}" x2="${pt.x}" y1="${pt.y}" y2="${boxY + 20}"></line>
          <rect class="fill-current text-secondary-container" height="20" rx="10" width="${pillWidth}" x="${pt.x - pillWidth / 2}" y="${boxY}"></rect>
          <text class="fill-current text-on-secondary-container font-label-sm text-[11px] font-semibold" text-anchor="middle" x="${pt.x}" y="${boxY + 13}">${U.escapeHtml(ann.label)}</text>
        </g>
      `;
    }).join("");

    const xLabelsHtml = rangeObj.xLabels.map(function (lbl, idx) {
      return `<text x="${xs[idx]}" y="232">${U.escapeHtml(lbl)}</text>`;
    }).join("");
    const outdoorCircles = outdoorCoords.map(function (p, idx) {
      return `<circle class="impact-pt cursor-pointer" data-idx="${idx}" cx="${p.x}" cy="${p.y}" r="4.5"><title>${U.escapeHtml(rangeObj.xLabels[idx])} Outdoor: ${p.val} µg/m³</title></circle>`;
    }).join("");
    const indoorCircles = indoorCoords.map(function (p, idx) {
      return `<circle class="impact-pt cursor-pointer" data-idx="${idx}" cx="${p.x}" cy="${p.y}" r="4.5"><title>${U.escapeHtml(rangeObj.xLabels[idx])} Indoor: ${p.val} µg/m³</title></circle>`;
    }).join("");

    return `
      <svg aria-label="Comparison of outdoor smog versus estimated household exposure" class="w-full h-auto min-w-[540px]" role="img" viewBox="0 0 720 260">
        <g class="text-surface-container-highest" stroke="currentColor" stroke-dasharray="4 4" stroke-width="1">
          <line x1="48" x2="690" y1="36" y2="36"></line><line x1="48" x2="690" y1="88" y2="88"></line>
          <line x1="48" x2="690" y1="140" y2="140"></line><line x1="48" x2="690" y1="192" y2="192"></line>
        </g>
        <g class="fill-current text-on-surface-variant font-label-sm text-label-sm tabular-nums" text-anchor="end">
          <text x="38" y="40">300</text><text x="38" y="92">200</text><text x="38" y="144">100</text><text x="38" y="196">50</text>
        </g>
        <g class="fill-current text-on-surface-variant font-label-sm text-label-sm" text-anchor="middle">${xLabelsHtml}</g>
        <polyline class="text-error" fill="none" points="${outdoorCoords.map(function (p) { return `${p.x},${p.y}`; }).join(" ")}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"></polyline>
        <g class="fill-current text-error">${outdoorCircles}</g>
        <polyline class="text-secondary" fill="none" points="${indoorCoords.map(function (p) { return `${p.x},${p.y}`; }).join(" ")}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"></polyline>
        <g class="fill-current text-secondary">${indoorCircles}</g>
        ${annotationsHtml}
      </svg>
    `;
  }

  function openMethodologyDialog(triggerEl) {
    if (!window.VAYU_UI) return;
    const rows = [
      { title: "Kitchen Exhaust & Induction Swap", desc: "Reduces cooking PM2.5/NO₂ peaks by 30–50% based on indoor air studies." },
      { title: "Wet-Mopping vs. Dry Sweeping", desc: "Avoids 15–25% fine dust resuspension at breathing height." },
      { title: "Transit / Carpool Shift", desc: "Calculated at ~190g CO₂/km for average urban petrol hatchback." }
    ].map(function (r) {
      return `<div class="p-3.5 rounded-xl bg-surface-container-low"><span class="font-label-md font-semibold text-on-surface block">${U.escapeHtml(r.title)}</span><p class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">${U.escapeHtml(r.desc)}</p></div>`;
    }).join("");

    window.VAYU_UI.openDialog({
      title: "How We Calculate Your Impact",
      subtitle: "WHO/EPA baseline ranges calibrated to your home setup.",
      returnFocusTo: triggerEl,
      bodyHtml: `<div class="flex flex-col gap-2.5">${rows}</div>`
    });
  }

  function buildRangeTabsHtml(rangeKey, activeClass, inactiveClass) {
    return RANGE_TABS.map(function (tab) {
      const active = rangeKey === tab.id;
      return `<button type="button" data-range="${tab.id}" role="tab" aria-selected="${active}" class="range-btn ${active ? activeClass : inactiveClass}">${tab.label}</button>`;
    }).join("");
  }

  function renderChartSubScreen(container, rangeKey, rangeData, state) {
    const { saveState } = window.VAYU_STATE;
    const tabsHtml = buildRangeTabsHtml(
      rangeKey,
      "px-3 py-1 rounded-full font-label-sm text-label-sm bg-secondary text-on-secondary font-semibold",
      "px-3 py-1 rounded-full font-label-sm text-label-sm text-on-surface-variant hover:text-on-surface"
    );

    container.innerHTML = `
      <div class="max-w-[1040px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        ${window.VAYU_UI.renderSubScreenHeader({
          parentHash: "#impact-tracker",
          breadcrumbs: [{ label: "Impact", href: "#impact-tracker" }, { label: "Exposure Chart" }],
          title: rangeData.chartTitle,
          subtitle: "Daily average PM2.5 (µg/m³) outdoors vs. estimated household indoor exposure.",
          rightHtml: `<div class="inline-flex items-center bg-surface-container-low p-1 rounded-full" role="tablist" aria-label="Date range">${tabsHtml}</div>`
        })}
        <section class="bg-surface-container-lowest rounded-xl p-space-lg flex flex-col gap-space-md">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-4 text-label-sm font-label-sm text-on-surface-variant">
              <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-error" aria-hidden="true"></span>Outdoor Ambient</span>
              <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-secondary" aria-hidden="true"></span>Est. Indoor</span>
            </div>
            <div id="impact-chart-readout" class="hidden text-label-sm font-label-sm bg-surface-container-low px-3 py-1 rounded-lg text-on-surface"></div>
          </div>
          <div class="w-full overflow-x-auto">${renderChartSvg(rangeData)}</div>
        </section>
      </div>
    `;

    window.VAYU_UI.bindSubScreenBackButtons(container, "#impact-tracker");
    container.querySelectorAll(".range-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.impactRange = btn.getAttribute("data-range");
        saveState();
        render("chart");
      });
    });

    const readout = document.getElementById("impact-chart-readout");
    container.querySelectorAll(".impact-pt").forEach(function (circle) {
      circle.addEventListener("mouseenter", function () {
        const idx = parseInt(circle.getAttribute("data-idx"), 10);
        if (!readout || !rangeData.xLabels[idx]) return;
        const outVal = rangeData.outdoorPts[idx];
        const inVal = rangeData.indoorPts[idx];
        const reduction = Math.round(((outVal - inVal) / outVal) * 100);
        readout.textContent = `${rangeData.xLabels[idx]}: Outdoor ${outVal} µg/m³ vs. Indoor ${inVal} µg/m³ (-${reduction}%)`;
        readout.classList.remove("hidden");
      });
    });
  }

  function renderLedgerSubScreen(container, ledgerRows, rangeKey) {
    const rowsHtml = ledgerRows.length > 0
      ? ledgerRows.map(function (row) {
        return `
          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center px-4 py-3 rounded-xl bg-surface-container-low/60">
            <div class="sm:col-span-2 font-body-sm text-body-sm text-on-surface-variant">${U.escapeHtml(row.date)}</div>
            <div class="sm:col-span-5 font-body-sm text-body-sm font-medium text-on-surface">${U.escapeHtml(row.action)}</div>
            <div class="sm:col-span-2"><span class="px-2.5 py-0.5 rounded-full font-label-sm text-[11px] bg-surface-container text-on-surface-variant">${U.escapeHtml(row.category)}</span></div>
            <div class="sm:col-span-3 sm:text-right"><span class="px-2.5 py-0.5 rounded-full font-label-sm text-[11px] bg-secondary-container text-on-secondary-container">${U.escapeHtml(row.impact)}</span></div>
          </div>
        `;
      }).join("")
      : '<div class="p-8 rounded-xl bg-surface-container-low/50 text-center flex flex-col items-center gap-3"><p class="font-body-sm text-body-sm text-on-surface-variant">No completed actions logged yet. Check off tasks on Today\'s Clean-Air Plan to log real impact here.</p><a href="#action-plan" class="px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold">Go to Action Plan →</a></div>';

    const rangeSuffix = rangeKey === "today" ? "today" : rangeKey === "week" ? "this week" : "this month";
    container.innerHTML = `
      <div class="max-w-[980px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        ${window.VAYU_UI.renderSubScreenHeader({
          parentHash: "#impact-tracker",
          breadcrumbs: [{ label: "Impact", href: "#impact-tracker" }, { label: "Completed Actions Ledger" }],
          title: "Completed Actions Ledger",
          subtitle: `${ledgerRows.length} action${ledgerRows.length === 1 ? "" : "s"} logged for ${rangeSuffix}.`
        })}
        <section class="bg-surface-container-lowest rounded-xl p-space-lg flex flex-col gap-2">${rowsHtml}</section>
      </div>
    `;
    window.VAYU_UI.bindSubScreenBackButtons(container, "#impact-tracker");
  }

  function buildImpactSummaryCards(summary, rangeData, t) {
    const kpiPm25 = summary.displayReductionPct > 0 ? `-${summary.displayReductionPct}%` : "0%";
    const displayCo2 = summary.totalCo2.toFixed(1);
    const equivText = summary.equivKm > 0 ? `${summary.equivKm} km car travel` : "0 km yet";
    return [
      window.VAYU_UI.renderSummaryCard({
        tag: "Indoor Exposure",
        metricHtml: `<span class="font-metric-large text-[2.25rem] font-extrabold text-secondary tabular-nums">${kpiPm25}</span>`,
        title: "Est. PM2.5 Reduced",
        summary: summary.displayReductionPct > 0 && t.pm25 != null
          ? `~${summary.avgIndoorSavedUg} µg/m³ lower indoors vs outside.`
          : "Complete actions on Action Plan to lower exposure.",
        isButton: false
      }),
      window.VAYU_UI.renderSummaryCard({
        tag: "Carbon Avoided",
        metricHtml: `<span class="font-metric-large text-[2.25rem] font-extrabold text-on-surface tabular-nums">${displayCo2} kg</span>`,
        title: "CO₂e Emissions Saved",
        summary: "Derived strictly from completed daily habits.",
        isButton: false
      }),
      window.VAYU_UI.renderSummaryCard({
        tag: "Fuel Equivalent",
        metricHtml: `<span class="font-headline-md text-headline-md font-bold text-on-surface tabular-nums">${equivText}</span>`,
        title: "Real-World Petrol Offset",
        summary: "Estimated at ~190g CO₂/km urban petrol driving.",
        isButton: false
      }),
      window.VAYU_UI.renderSummaryCard({
        tag: "Trend Model",
        title: "Outdoor vs. Indoor Exposure",
        summary: rangeData.hasLiveData ? `${rangeData.chartTitle} ready to inspect.` : "Syncing hourly exposure baseline.",
        href: "#impact-tracker/chart",
        actionLabel: "View Exposure Chart"
      }),
      window.VAYU_UI.renderSummaryCard({
        tag: "Activity Log",
        badge: `${summary.ledgerRows.length} Logged`,
        title: "Completed Actions Ledger",
        summary: summary.ledgerRows.length > 0 ? `Latest: ${summary.ledgerRows[0].action}` : "No completed actions logged yet.",
        href: "#impact-tracker/ledger",
        actionLabel: "View Actions Ledger"
      }),
      window.VAYU_UI.renderSummaryCard({
        tag: "Methodology",
        title: "How We Calculate This",
        summary: "WHO & EPA exposure factors calibrated to your setup.",
        actionLabel: "View Calculation Details",
        attrs: 'id="impact-method-card"'
      })
    ].join("");
  }

  function render(subRoute) {
    const container = document.getElementById("page-impact-tracker");
    if (!container) return;

    const { state, getCity, getTelemetry, saveState } = window.VAYU_STATE;
    const city = getCity();
    const t = getTelemetry();
    const rangeKey = state.impactRange || "today";
    const baseItems = window.VAYU_RECO ? window.VAYU_RECO.getTailoredActions(city, t, state.profile) : window.VAYU_DATA.ACTION_PLAN_ITEMS;
    const allItems = baseItems.concat(state.customActions || []);
    const summary = computeImpactSummary(allItems, state.doneActionIds, t);
    const rangeData = buildLiveRangeSeries(rangeKey, t, state.profile, summary.displayReductionPct);

    if (subRoute === "chart") { renderChartSubScreen(container, rangeKey, rangeData, state); return; }
    if (subRoute === "ledger") { renderLedgerSubScreen(container, summary.ledgerRows, rangeKey); return; }

    const tabsHtml = buildRangeTabsHtml(
      rangeKey,
      "px-3.5 py-1.5 rounded-full font-label-sm text-label-sm transition-colors bg-surface-container-lowest text-on-surface font-semibold shadow-xs",
      "px-3.5 py-1.5 rounded-full font-label-sm text-label-sm transition-colors text-on-surface-variant hover:text-on-surface"
    );

    container.innerHTML = `
      <div class="max-w-[1200px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        <header class="flex flex-col sm:flex-row sm:items-end justify-between gap-space-md">
          <div class="flex items-start gap-3 min-w-0">
            ${window.VAYU_UI.renderBackIconButton("#dashboard", "Back")}
            <div class="flex flex-col gap-1 min-w-0">
              <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg font-bold text-on-surface tracking-tight">Your Direct Impact</h1>
              <p class="font-body-md text-body-md text-on-surface-variant">See how daily actions cut indoor PM2.5 and neighborhood emissions.</p>
            </div>
          </div>
          <a href="#action-plan" class="inline-flex items-center justify-center gap-1.5 px-space-lg py-2.5 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90 transition-opacity self-start sm:self-auto shrink-0 shadow-xs">
            <span>Open Action Plan</span>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
          </a>
        </header>
        <div class="inline-flex items-center bg-surface-container-low p-1 rounded-full self-start" role="tablist" aria-label="Date range">${tabsHtml}</div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-lg">${buildImpactSummaryCards(summary, rangeData, t)}</div>
      </div>
    `;

    container.querySelectorAll(".range-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.impactRange = btn.getAttribute("data-range");
        saveState();
        render("");
      });
    });
    const methodCard = document.getElementById("impact-method-card");
    if (methodCard) methodCard.addEventListener("click", function () { openMethodologyDialog(methodCard); });
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES["impact-tracker"] = { render, valToY, buildLiveRangeSeries, computeImpactSummary };
})(window);
