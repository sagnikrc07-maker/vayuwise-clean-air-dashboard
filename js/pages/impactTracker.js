(function (window) {
  "use strict";

  function valToY(val) {
    // Align precisely with Y-axis gridlines: 300->36, 200->88, 100->140, 50->192
    if (val >= 300) {
      return Math.max(14, Math.round(36 - ((val - 300) / 100) * 22));
    }
    if (val >= 200) {
      return Math.round(88 - ((val - 200) / 100) * 52);
    }
    if (val >= 100) {
      return Math.round(140 - ((val - 100) / 100) * 52);
    }
    return Math.min(208, Math.round(192 - ((val - 50) / 50) * 52));
  }

  function renderChartSvg(rangeObj) {
    const xs = [75, 175, 275, 375, 475, 575, 675];
    const outdoorCoords = rangeObj.outdoorPts.map(function (v, idx) {
      return { x: xs[idx], y: valToY(v), val: v };
    });
    const indoorCoords = rangeObj.indoorPts.map(function (v, idx) {
      return { x: xs[idx], y: valToY(v), val: v };
    });

    const outdoorPointsStr = outdoorCoords.map(function (p) { return `${p.x},${p.y}`; }).join(" ");
    const indoorPointsStr = indoorCoords.map(function (p) { return `${p.x},${p.y}`; }).join(" ");

    const annotationsHtml = rangeObj.annotations
      .map(function (ann) {
        const pt = indoorCoords[ann.idx];
        const pillWidth = Math.max(90, ann.label.length * 7.2 + 20);
        const boxX = pt.x - pillWidth / 2;
        const boxY = Math.max(22, pt.y - 46);
        return `
          <g>
            <line class="text-secondary" stroke="currentColor" stroke-dasharray="2 2" stroke-width="1" x1="${pt.x}" x2="${pt.x}" y1="${pt.y}" y2="${boxY + 20}"></line>
            <rect class="fill-current text-secondary-container" height="20" rx="10" width="${pillWidth}" x="${boxX}" y="${boxY}"></rect>
            <text class="fill-current text-on-secondary-container font-label-sm text-[11px] font-semibold" text-anchor="middle" x="${pt.x}" y="${boxY + 13}">${ann.label}</text>
          </g>
        `;
      })
      .join("");

    return `
      <svg aria-label="Comparison of outdoor smog versus estimated household exposure" class="w-full h-auto min-w-[540px]" role="img" viewBox="0 0 720 260">
        <!-- Horizontal Gridlines -->
        <g class="text-surface-container-highest" stroke="currentColor" stroke-dasharray="4 4" stroke-width="1">
          <line x1="48" x2="690" y1="36" y2="36"></line>
          <line x1="48" x2="690" y1="88" y2="88"></line>
          <line x1="48" x2="690" y1="140" y2="140"></line>
          <line x1="48" x2="690" y1="192" y2="192"></line>
        </g>
        <!-- Y-Axis Labels -->
        <g class="fill-current text-on-surface-variant font-label-sm text-label-sm tabular-nums" text-anchor="end">
          <text x="38" y="40">300</text>
          <text x="38" y="92">200</text>
          <text x="38" y="144">100</text>
          <text x="38" y="196">50</text>
        </g>
        <!-- X-Axis Labels -->
        <g class="fill-current text-on-surface-variant font-label-sm text-label-sm" text-anchor="middle">
          ${rangeObj.xLabels
            .map(function (lbl, idx) {
              return `<text x="${xs[idx]}" y="232">${lbl}</text>`;
            })
            .join("")}
        </g>

        <!-- Outdoor Ambient Line -->
        <polyline class="text-error" fill="none" points="${outdoorPointsStr}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"></polyline>
        <g class="fill-current text-error">
          ${outdoorCoords
            .map(function (p, idx) {
              return `
                <circle class="impact-pt cursor-pointer" data-idx="${idx}" cx="${p.x}" cy="${p.y}" r="4.5">
                  <title>${rangeObj.xLabels[idx]} Outdoor: ${p.val} µg/m³</title>
                </circle>
              `;
            })
            .join("")}
        </g>

        <!-- Estimated Indoor Exposure Line -->
        <polyline class="text-secondary" fill="none" points="${indoorPointsStr}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"></polyline>
        <g class="fill-current text-secondary">
          ${indoorCoords
            .map(function (p, idx) {
              return `
                <circle class="impact-pt cursor-pointer" data-idx="${idx}" cx="${p.x}" cy="${p.y}" r="4.5">
                  <title>${rangeObj.xLabels[idx]} Indoor: ${p.val} µg/m³</title>
                </circle>
              `;
            })
            .join("")}
        </g>

        ${annotationsHtml}
      </svg>
    `;
  }

  function render() {
    const container = document.getElementById("page-impact-tracker");
    if (!container) return;

    const { state, isActionDone, saveState } = window.VAYU_STATE;
    const rangeKey = state.impactRange || "week";
    const rangeData = window.VAYU_DATA.IMPACT_RANGES[rangeKey] || window.VAYU_DATA.IMPACT_RANGES.week;

    // Include newly completed actions in ledger dynamically
    const dynamicEntries = window.VAYU_DATA.ACTION_PLAN_ITEMS.filter(function (item) {
      return isActionDone(item.id);
    }).map(function (item) {
      return {
        date: "Today",
        action: item.title,
        category: item.topic.split(" ")[0],
        impact: item.impactBadge
      };
    });

    const ledgerRows = dynamicEntries.concat(window.VAYU_DATA.BASE_LEDGER).slice(0, rangeData.ledgerLimit);
    const totalLoggedCount = Math.max(ledgerRows.length, rangeKey === "today" ? dynamicEntries.length : rangeKey === "week" ? 6 : 24);

    // Extra CO2 from completed tasks today
    const extraCo2 = window.VAYU_DATA.ACTION_PLAN_ITEMS.reduce(function (acc, item) {
      return acc + (isActionDone(item.id) ? item.co2Kg : 0);
    }, 0);
    const baseCo2 = parseFloat(rangeData.co2Num);
    const displayCo2 = rangeKey === "today" ? Math.max(baseCo2, extraCo2).toFixed(1) : rangeData.co2Num;

    container.innerHTML = `
      <div class="max-w-[1280px] w-full mx-auto px-space-md sm:px-margin-lg py-space-xl flex flex-col gap-space-xl page-enter">
        <!-- Page Header -->
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
          <div class="flex flex-col gap-space-xs">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-secondary">Atmospheric Impact Ledger</span>
            <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg text-on-surface">Your Direct Impact</h1>
            <p class="font-body-md text-body-md text-on-surface-variant max-w-2xl">
              See how your daily habits protect your family's lungs and cut local winter emissions
            </p>
          </div>
          <!-- Segmented Date-Range Selector -->
          <div aria-label="Date range" class="inline-flex items-center bg-surface-container-low p-1 rounded-full self-start md:self-auto" role="tablist">
            ${[
              { id: "today", label: "Today" },
              { id: "week", label: "This Week" },
              { id: "month", label: "This Month" }
            ]
              .map(function (tab) {
                const active = rangeKey === tab.id;
                return `
                  <button
                    class="range-btn px-space-md py-space-xs rounded-full font-label-md text-label-md transition-colors ${
                      active ? "bg-primary text-on-primary" : "text-on-surface-variant hover:text-on-surface"
                    }"
                    data-range="${tab.id}"
                    role="tab"
                    aria-selected="${active}"
                    type="button"
                  >
                    ${tab.label}
                  </button>
                `;
              })
              .join("")}
          </div>
        </div>

        <!-- Top KPI Metric Row -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-space-lg">
          <div class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between">
              <span class="font-label-md text-label-md text-on-surface-variant">Est. PM2.5 Exposure Reduced</span>
              <span class="material-symbols-outlined text-[20px] text-secondary">pulmonology</span>
            </div>
            <div class="mt-space-md flex items-baseline gap-space-sm">
              <span class="font-metric-large text-metric-large text-secondary tabular-nums">${rangeData.pm25}</span>
            </div>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-space-sm">${rangeData.pm25Sub}</p>
          </div>

          <div class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between">
              <span class="font-label-md text-label-md text-on-surface-variant">Emissions Avoided</span>
              <span class="material-symbols-outlined text-[20px] text-on-surface-variant">co2</span>
            </div>
            <div class="mt-space-md flex items-baseline gap-space-sm">
              <span class="font-metric-large text-metric-large text-on-surface tabular-nums">${displayCo2} <span class="font-headline-md text-headline-md font-semibold text-on-surface-variant">kg CO₂e</span></span>
            </div>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-space-sm">Plus reduced local NO₂ &amp; exhaust particulates</p>
          </div>

          <div class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between">
              <span class="font-label-md text-label-md text-on-surface-variant">Real-World Equivalent</span>
              <div class="w-9 h-9 rounded-lg bg-secondary-container text-on-secondary-container flex items-center justify-center">
                <span class="material-symbols-outlined text-[20px]">directions_car</span>
              </div>
            </div>
            <p class="font-headline-sm text-headline-sm text-on-surface mt-space-md leading-snug">${rangeData.equiv}</p>
            <div class="mt-space-md flex items-center gap-space-xs text-secondary">
              <span class="material-symbols-outlined text-[16px]">eco</span>
              <span class="font-label-sm text-label-sm">Verified urban transit offset</span>
            </div>
          </div>
        </div>

        <!-- Main 2-Column Layout -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
          <!-- Left Column (8 cols) -->
          <div class="lg:col-span-8 flex flex-col gap-space-lg min-w-0">
            <!-- Chart Card -->
            <div class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
                <div>
                  <h2 class="font-headline-sm text-headline-sm text-on-surface">${rangeData.chartTitle}</h2>
                  <p class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                    Daily average PM2.5 concentration (µg/m³) with active habit interventions
                  </p>
                </div>
                <div class="flex items-center gap-space-md shrink-0">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2.5 h-2.5 rounded-full bg-error"></span>
                    <span class="font-label-sm text-label-sm text-on-surface-variant">Outdoor Ambient</span>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span class="w-2.5 h-2.5 rounded-full bg-secondary"></span>
                    <span class="font-label-sm text-label-sm text-on-surface-variant">Est. Indoor</span>
                  </div>
                </div>
              </div>
              <div id="impact-chart-readout" class="hidden text-label-sm font-label-sm bg-surface-container-low px-3 py-1.5 rounded-lg text-on-surface self-start"></div>
              <div class="w-full overflow-x-auto">
                ${renderChartSvg(rangeData)}
              </div>
            </div>

            <!-- Completed Actions Ledger -->
            <div class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div class="flex items-center justify-between">
                <h2 class="font-headline-sm text-headline-sm text-on-surface">Completed Actions Ledger</h2>
                <span class="font-label-sm text-label-sm px-space-sm py-space-xs rounded-full bg-surface-container-low text-on-surface-variant">
                  ${totalLoggedCount} logged ${rangeKey === "today" ? "today" : rangeKey === "week" ? "this week" : "this month"}
                </span>
              </div>
              <div class="flex flex-col gap-space-xs">
                <div class="hidden sm:grid sm:grid-cols-12 gap-space-sm px-space-md py-space-xs font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                  <div class="col-span-2">Date</div>
                  <div class="col-span-5">Action Name</div>
                  <div class="col-span-2">Category</div>
                  <div class="col-span-3 text-right">Quantified Impact</div>
                </div>
                ${ledgerRows
                  .map(function (row) {
                    return `
                      <div class="grid grid-cols-1 sm:grid-cols-12 gap-space-sm items-center px-space-md py-space-sm rounded-lg bg-surface-container-low/60 hover:bg-surface-container-low transition-colors">
                        <div class="sm:col-span-2 font-body-sm text-body-sm text-on-surface-variant">${row.date}</div>
                        <div class="sm:col-span-5 font-body-sm text-body-sm font-medium text-on-surface">${row.action}</div>
                        <div class="sm:col-span-2">
                          <span class="inline-flex px-space-sm py-0.5 rounded-full font-label-sm text-label-sm bg-surface-container-high text-on-surface-variant">${row.category}</span>
                        </div>
                        <div class="sm:col-span-3 sm:text-right">
                          <span class="inline-flex px-space-sm py-0.5 rounded-full font-label-sm text-label-sm bg-secondary-container text-on-secondary-container">${row.impact}</span>
                        </div>
                      </div>
                    `;
                  })
                  .join("")}
              </div>
            </div>
          </div>

          <!-- Right Column (4 cols) -->
          <div class="lg:col-span-4 flex flex-col gap-space-lg">
            <div class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div class="flex items-center gap-space-sm">
                <span class="material-symbols-outlined text-[20px] text-on-surface-variant">info</span>
                <h2 class="font-headline-sm text-headline-sm text-on-surface">How We Calculate This</h2>
              </div>
              <div class="flex flex-col gap-space-sm">
                <div class="bg-surface-container-low rounded-lg p-space-md flex flex-col gap-space-xs">
                  <span class="font-label-md text-label-md font-semibold text-on-surface">Kitchen Exhaust &amp; Induction Swap</span>
                  <p class="font-body-sm text-body-sm text-on-surface-variant">
                    Reduces cooking PM2.5/NO₂ peaks by 30–50% based on indoor air studies.
                  </p>
                </div>
                <div class="bg-surface-container-low rounded-lg p-space-md flex flex-col gap-space-xs">
                  <span class="font-label-md text-label-md font-semibold text-on-surface">Wet-Mopping vs. Dry Sweeping</span>
                  <p class="font-body-sm text-body-sm text-on-surface-variant">
                    Avoids 15–25% fine dust resuspension.
                  </p>
                </div>
                <div class="bg-surface-container-low rounded-lg p-space-md flex flex-col gap-space-xs">
                  <span class="font-label-md text-label-md font-semibold text-on-surface">Transit / Carpool Shift</span>
                  <p class="font-body-sm text-body-sm text-on-surface-variant">
                    Calculated at ~190g CO₂/km for average urban petrol hatchback.
                  </p>
                </div>
              </div>
              <p class="font-label-sm text-label-sm text-on-surface-variant pt-space-xs">
                Estimates use WHO/EPA baseline ranges tailored to your home setup.
              </p>
            </div>
          </div>
        </div>
      </div>
    `;

    // Bind range buttons
    container.querySelectorAll(".range-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.impactRange = btn.getAttribute("data-range");
        saveState();
        render();
      });
    });

    // Bind chart point hover/click readout
    const readout = document.getElementById("impact-chart-readout");
    container.querySelectorAll(".impact-pt").forEach(function (circle) {
      circle.addEventListener("mouseenter", function () {
        const idx = parseInt(circle.getAttribute("data-idx"), 10);
        if (readout && rangeData.xLabels[idx]) {
          const outVal = rangeData.outdoorPts[idx];
          const inVal = rangeData.indoorPts[idx];
          const reduction = Math.round(((outVal - inVal) / outVal) * 100);
          readout.textContent = `${rangeData.xLabels[idx]}: Outdoor ${outVal} µg/m³ vs. Est. Indoor ${inVal} µg/m³ (-${reduction}% exposure)`;
          readout.classList.remove("hidden");
        }
      });
    });
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES["impact-tracker"] = { render };
})(window);
