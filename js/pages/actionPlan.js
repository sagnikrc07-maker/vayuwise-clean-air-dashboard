(function (window) {
  "use strict";

  function render() {
    const container = document.getElementById("page-action-plan");
    if (!container) return;

    const {
      state,
      getTelemetry,
      isActionDone,
      toggleActionDone,
      getHouseholdCount,
      getCommuteShortLabel,
      getBudgetShortLabel,
      saveState
    } = window.VAYU_STATE;

    const t = getTelemetry();
    const allItems = window.VAYU_DATA.ACTION_PLAN_ITEMS.concat(state.customActions || []);

    // Progress calculation across all 6 core + any added custom actions
    const totalTasks = allItems.length;
    const completedTasks = allItems.filter(function (item) {
      return isActionDone(item.id);
    }).length;
    const percentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const circumference = 2 * Math.PI * 42;
    const dashOffset = (circumference - (percentage / 100) * circumference).toFixed(2);

    // Cumulative metrics derived from completed actions
    let totalCo2 = 0;
    let totalPm25Pct = 0;
    let totalCleanHrs = 0;
    allItems.forEach(function (item) {
      if (isActionDone(item.id)) {
        totalCo2 += item.co2Kg || 0.5;
        totalPm25Pct += item.pm25ReductionPct || 8;
        totalCleanHrs += item.cleanAirHrs || 0.8;
      }
    });

    // Apply tab and cost filters
    const filteredItems = allItems.filter(function (item) {
      const tabMatch = state.actionTab === "all" || item.category === state.actionTab;
      const costMatch = state.actionCostFilter === "All" || item.cost === state.actionCostFilter;
      return tabMatch && costMatch;
    });

    const blocks = [
      {
        key: "morning",
        dot: "bg-error",
        title: "Morning • Peak Inversion & Ground Smog",
        time: "7:00 AM – 11:30 AM",
        timeBadgeClass: "text-on-surface-variant bg-surface-container font-medium"
      },
      {
        key: "midday",
        dot: "bg-secondary",
        title: "Midday • Convective Clean Window",
        time: t.cleanWindowRange,
        timeBadgeClass: "text-secondary bg-secondary-container/40 font-semibold"
      },
      {
        key: "evening",
        dot: "bg-on-tertiary-container",
        title: "Evening • Radiation Inversion Returns",
        time: "5:30 PM – 10:00 PM",
        timeBadgeClass: "text-on-surface-variant bg-surface-container font-medium"
      }
    ];

    function renderCard(item) {
      const checked = isActionDone(item.id);
      const costBadgeClass =
        item.cost === "Low Cost"
          ? "bg-surface-container-high text-on-surface"
          : item.cost === "Upgrade"
          ? "bg-tertiary-fixed text-on-tertiary-fixed"
          : "bg-surface-container-low text-on-surface-variant";

      return `
        <article class="p-space-lg rounded-xl bg-surface-container-lowest shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-md transition-all flex flex-col md:flex-row md:items-start justify-between gap-space-md" data-card-id="${item.id}">
          <div class="flex flex-col gap-space-sm flex-1 min-w-0">
            <div class="flex items-center gap-space-xs flex-wrap">
              <span class="px-2 py-0.5 rounded-md ${costBadgeClass} font-label-sm text-label-sm font-medium">${item.cost}</span>
              <span class="text-outline-variant">•</span>
              <span class="font-label-sm text-label-sm text-on-surface-variant">${item.topic}</span>
            </div>
            <h3 class="font-headline-sm text-headline-sm font-semibold text-on-surface tracking-tight ${checked ? "opacity-60" : ""}">
              ${item.title}
            </h3>
            <p class="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
              <span class="font-semibold text-on-surface">Why it works:</span> ${item.why}
            </p>
            <div class="pt-1">
              <span class="inline-flex items-center gap-1.5 px-space-md py-1 rounded-full bg-secondary-container/50 text-on-secondary-fixed-variant font-label-sm text-label-sm font-semibold">
                <span class="material-symbols-outlined text-[16px]">${item.impactIcon || "eco"}</span>
                ${item.impactBadge}
              </span>
            </div>
          </div>
          <div class="shrink-0 flex items-center md:items-start pt-1">
            <button
              aria-pressed="${checked ? "true" : "false"}"
              class="action-toggle-btn flex items-center gap-2 px-3.5 py-2 rounded-lg transition-colors font-label-md text-label-md font-semibold ${
                checked
                  ? "bg-surface-container-low text-on-surface hover:bg-surface-container"
                  : "bg-surface-container-lowest hover:bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-outline-variant/40"
              }"
              data-action-id="${item.id}"
              type="button"
            >
              <span class="material-symbols-outlined text-[20px] ${checked ? "text-secondary font-bold" : "text-outline-variant"}">
                ${checked ? "check_box" : "check_box_outline_blank"}
              </span>
              <span>${checked ? "Done Today" : "Mark Done"}</span>
            </button>
          </div>
        </article>
      `;
    }

    const blocksHtml = blocks
      .map(function (b) {
        const itemsInBlock = filteredItems.filter(function (i) {
          return i.timeBlock === b.key;
        });
        if (itemsInBlock.length === 0) return "";
        return `
          <div class="flex flex-col gap-space-md">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-space-sm">
                <span class="w-2.5 h-2.5 rounded-full ${b.dot}"></span>
                <h2 class="font-headline-sm text-headline-sm font-bold text-on-surface">${b.title}</h2>
              </div>
              <span class="font-label-sm text-label-sm ${b.timeBadgeClass} px-2.5 py-0.5 rounded-full">${b.time}</span>
            </div>
            <div class="flex flex-col gap-space-md">
              ${itemsInBlock.map(renderCard).join("")}
            </div>
          </div>
        `;
      })
      .join("");

    const emptyStateHtml = `
      <div class="bg-surface-container-lowest rounded-xl p-space-xl text-center flex flex-col items-center gap-2">
        <span class="material-symbols-outlined text-[32px] text-on-surface-variant">filter_list_off</span>
        <p class="font-headline-sm text-headline-sm text-on-surface">No actions match the selected filter</p>
        <p class="font-body-sm text-body-sm text-on-surface-variant">Try switching back to "All" or another category tab.</p>
        <button id="reset-action-filters-btn" type="button" class="mt-2 px-4 py-1.5 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-semibold">Reset Filters</button>
      </div>
    `;

    const tabs = [
      { id: "all", label: "Low-Emission Daily Routines", dot: true },
      { id: "indoor", label: "Indoor Air Quality Hacks", dot: false },
      { id: "alternatives", label: "Sustainable Alternatives", dot: false }
    ];

    const costFilters = ["All", "Free", "Low Cost", "Upgrade"];

    const hasSeniors = (state.profile.seniors || 0) > 0;
    const hasKids = (state.profile.kids || 0) > 0;
    const vulnLabel =
      hasKids && hasSeniors
        ? "Kids & Seniors"
        : hasKids
        ? "Kids in Home"
        : hasSeniors
        ? "Seniors in Home"
        : "Adults Only";

    const hasPurifier = (state.profile.filtration || []).includes("HEPA Purifier");
    const aiTipText = hasPurifier
      ? `Because your home includes ${hasSeniors ? "seniors" : "family members"} and a HEPA purifier, running sleep mode throughout the night will prevent midnight PM2.5 infiltration spikes caused by dropping thermal boundary layers.`
      : `Because your home currently relies on natural ventilation without a HEPA purifier, sealing bedroom door gaps with a damp towel after 8:00 PM prevents midnight PM2.5 spikes for ${
          hasSeniors ? "seniors and kids" : "your household"
        }.`;

    const statusBadge =
      percentage >= 100
        ? "Plan Complete"
        : percentage >= 50
        ? "Great Progress"
        : "On Track";

    container.innerHTML = `
      <div class="max-w-[1280px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-xl page-enter">
        <!-- PAGE HEADER SECTION -->
        <header class="flex flex-col lg:flex-row lg:items-end justify-between gap-space-lg">
          <div class="flex flex-col gap-space-sm max-w-2xl">
            <div class="flex items-center gap-space-xs text-on-surface-variant">
              <span class="font-label-sm text-label-sm tracking-wider uppercase text-secondary font-semibold">Action Intelligence</span>
              <span class="text-outline-variant">•</span>
              <span class="font-label-sm text-label-sm text-on-surface-variant font-medium">Household Custom Protocol</span>
            </div>
            <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg font-bold text-on-surface tracking-tight">
              Today's Personalized Action Plan
            </h1>
            <div class="flex flex-wrap items-center gap-space-xs mt-1">
              <span class="inline-flex items-center gap-1.5 px-space-md py-1 rounded-full bg-surface-container-high text-on-surface font-label-md text-label-md">
                <span class="material-symbols-outlined text-[15px] text-on-surface-variant">group</span>
                ${getHouseholdCount()} Member${getHouseholdCount() > 1 ? "s" : ""}
              </span>
              <span class="inline-flex items-center gap-1.5 px-space-md py-1 rounded-full bg-surface-container-high text-on-surface font-label-md text-label-md">
                <span class="material-symbols-outlined text-[15px] text-on-surface-variant">escalator_warning</span>
                ${vulnLabel}
              </span>
              <span class="inline-flex items-center gap-1.5 px-space-md py-1 rounded-full bg-surface-container-high text-on-surface font-label-md text-label-md">
                <span class="material-symbols-outlined text-[15px] text-on-surface-variant">directions_subway</span>
                ${getCommuteShortLabel()}
              </span>
              <span class="inline-flex items-center gap-1.5 px-space-md py-1 rounded-full bg-surface-container-high text-on-surface font-label-md text-label-md">
                <span class="material-symbols-outlined text-[15px] text-on-surface-variant">local_fire_department</span>
                ${window.VAYU_STATE.getAllEnergyFossilRoutines().length} Fuel/Energy Routine${window.VAYU_STATE.getAllEnergyFossilRoutines().length === 1 ? "" : "s"}
              </span>
            </div>
          </div>

          <div class="flex flex-col lg:items-end gap-1.5 shrink-0">
            <button id="regenerate-plan-btn" type="button" class="inline-flex items-center gap-space-sm px-space-md py-2.5 rounded-full bg-surface-container-lowest text-on-surface font-label-md text-label-md font-semibold shadow-[0_1px_4px_rgba(0,0,0,0.04)] hover:bg-surface-container transition-colors group">
              <span class="material-symbols-outlined text-[18px] group-hover:rotate-180 transition-transform duration-500 text-on-surface-variant">autorenew</span>
              <span>Regenerate Plan</span>
            </button>
            <span class="font-label-sm text-label-sm text-on-surface-variant flex items-center gap-1">
              <span class="w-1.5 h-1.5 rounded-full bg-secondary"></span>
              Calibrated to ECMWF Inversion Model (AQI ${t.aqi})
            </span>
          </div>
        </header>

        <!-- TABS & FILTER BAR -->
        <div class="flex flex-wrap items-center justify-between gap-2 bg-surface-container-low p-1.5 rounded-xl">
          <nav aria-label="Action Categories" class="flex flex-wrap items-center gap-1 shrink-0">
            ${tabs
              .map(function (tab) {
                const active = state.actionTab === tab.id;
                return `
                  <button
                    type="button"
                    data-tab="${tab.id}"
                    class="action-tab-btn px-3 py-2 rounded-lg font-label-md text-label-md transition-all whitespace-nowrap flex items-center gap-2 ${
                      active
                        ? "bg-surface-container-lowest text-on-surface font-semibold shadow-sm"
                        : "text-on-surface-variant hover:text-on-surface font-medium"
                    }"
                  >
                    <span>${tab.label}</span>
                    ${tab.dot && active ? '<span class="w-2 h-2 rounded-full bg-secondary"></span>' : ""}
                  </button>
                `;
              })
              .join("")}
          </nav>

          <div class="flex items-center gap-1 px-1 flex-wrap shrink-0">
            ${costFilters
              .map(function (cost) {
                const active = state.actionCostFilter === cost;
                return `
                  <button
                    type="button"
                    data-cost="${cost}"
                    class="action-cost-btn px-3 py-1.5 rounded-full font-label-sm text-label-sm whitespace-nowrap transition-all ${
                      active
                        ? "bg-primary text-on-primary font-semibold"
                        : "bg-surface-container-lowest text-on-surface-variant hover:text-on-surface font-medium"
                    }"
                  >
                    ${cost}
                  </button>
                `;
              })
              .join("")}
          </div>
        </div>

        <!-- MAIN 2-COLUMN GRID -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
          <section class="lg:col-span-8 flex flex-col gap-space-xl">
            ${blocksHtml || emptyStateHtml}
          </section>

          <!-- RIGHT COLUMN: SUMMARY & REAL-TIME IMPACT SIDEBAR -->
          <aside class="lg:col-span-4 flex flex-col gap-space-lg lg:sticky lg:top-24">
            <div class="bg-surface-container-lowest rounded-xl p-space-lg shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col gap-space-lg">
              <div class="flex items-center justify-between">
                <span class="font-headline-sm text-headline-sm font-bold text-on-surface">Today's Progress</span>
                <span class="font-label-sm text-label-sm text-secondary font-semibold bg-secondary-container/40 px-2.5 py-0.5 rounded-full">${statusBadge}</span>
              </div>

              <!-- Radial Progress Gauge -->
              <div class="flex items-center justify-center py-space-sm">
                <div class="relative w-40 h-40 flex items-center justify-center">
                  <svg class="w-full h-full -rotate-90 transform" viewBox="0 0 100 100">
                    <circle class="text-surface-container-high" cx="50" cy="50" fill="none" r="42" stroke="currentColor" stroke-width="8"></circle>
                    <circle
                      class="text-secondary transition-all duration-700 ease-out"
                      cx="50"
                      cy="50"
                      fill="none"
                      id="progress-circle"
                      r="42"
                      stroke="currentColor"
                      stroke-dasharray="${circumference.toFixed(2)}"
                      stroke-dashoffset="${dashOffset}"
                      stroke-linecap="round"
                      stroke-width="8"
                    ></circle>
                  </svg>
                  <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span class="font-metric-large text-headline-lg font-bold text-on-surface leading-none tabular-nums" id="completed-count">
                      ${completedTasks} <span class="text-on-surface-variant text-headline-sm font-normal">of ${totalTasks}</span>
                    </span>
                    <span class="font-label-sm text-label-sm text-on-surface-variant font-medium mt-1 tabular-nums" id="percentage-label">${percentage}% Completed</span>
                  </div>
                </div>
              </div>

              <!-- Cumulative Real-Time Metrics -->
              <div class="grid grid-cols-3 gap-2 py-space-sm border-t border-surface-container-low pt-space-md">
                <div class="flex flex-col text-center">
                  <span class="font-headline-md text-headline-md font-bold text-on-surface tracking-tight tabular-nums">-${Math.min(68, totalPm25Pct)}%</span>
                  <span class="font-label-sm text-label-sm text-on-surface-variant leading-tight mt-0.5">Est. Indoor PM2.5 Load</span>
                </div>
                <div class="flex flex-col text-center">
                  <span class="font-headline-md text-headline-md font-bold text-on-surface tracking-tight tabular-nums">${totalCo2.toFixed(1)} kg</span>
                  <span class="font-label-sm text-label-sm text-on-surface-variant leading-tight mt-0.5">Carbon Avoided</span>
                </div>
                <div class="flex flex-col text-center">
                  <span class="font-headline-md text-headline-md font-bold text-on-surface tracking-tight tabular-nums">${totalCleanHrs.toFixed(1)} hrs</span>
                  <span class="font-label-sm text-label-sm text-on-surface-variant leading-tight mt-0.5">Clean Air Gained</span>
                </div>
              </div>
            </div>

            <!-- AI HOUSEHOLD RECOMMENDATION CALLOUT -->
            <div class="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-space-sm relative overflow-hidden">
              <div class="flex items-center gap-space-xs text-secondary font-semibold">
                <span class="material-symbols-outlined text-[18px]">neurology</span>
                <span class="font-label-md text-label-md">Household AI Tip</span>
              </div>
              <p class="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
                ${aiTipText}
              </p>
              <div class="flex items-center justify-between pt-1">
                <span class="font-label-sm text-label-sm text-on-surface-variant font-medium">Confidence: 94%</span>
                <a href="#household-profile" class="text-secondary hover:text-on-secondary-container font-label-sm text-label-sm font-semibold transition-colors">Adjust Profile</a>
              </div>
            </div>

            <!-- FOOTER LINK TO IMPACT TRACKER -->
            <a class="group flex items-center justify-between p-space-md bg-surface-container-lowest rounded-xl shadow-[0_1px_4px_rgba(0,0,0,0.02)] hover:bg-surface-container-low transition-all" href="#impact-tracker">
              <div class="flex items-center gap-space-sm">
                <div class="w-8 h-8 rounded-full bg-secondary-container/40 flex items-center justify-center text-secondary">
                  <span class="material-symbols-outlined text-[18px]">vital_signs</span>
                </div>
                <div class="flex flex-col">
                  <span class="font-label-md text-label-md font-semibold text-on-surface group-hover:text-secondary transition-colors">See Full Impact Breakdown</span>
                  <span class="font-label-sm text-label-sm text-on-surface-variant">Historical trends &amp; community ranking</span>
                </div>
              </div>
              <span class="material-symbols-outlined text-[18px] text-on-surface-variant group-hover:translate-x-1 group-hover:text-on-surface transition-transform">arrow_forward</span>
            </a>
          </aside>
        </div>
      </div>
    `;

    // Bind toggle buttons
    container.querySelectorAll(".action-toggle-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const actionId = btn.getAttribute("data-action-id");
        toggleActionDone(actionId);
        render();
        window.VayuApp.showToast(
          isActionDone(actionId) ? "Marked done · Progress updated" : "Moved back to active tasks"
        );
      });
    });

    // Bind tabs
    container.querySelectorAll(".action-tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.actionTab = btn.getAttribute("data-tab");
        saveState();
        render();
      });
    });

    // Bind cost filters
    container.querySelectorAll(".action-cost-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.actionCostFilter = btn.getAttribute("data-cost");
        saveState();
        render();
      });
    });

    // Bind reset filters
    const resetFiltersBtn = document.getElementById("reset-action-filters-btn");
    if (resetFiltersBtn) {
      resetFiltersBtn.addEventListener("click", function () {
        state.actionTab = "all";
        state.actionCostFilter = "All";
        saveState();
        render();
      });
    }

    // Bind Regenerate Plan button
    const regenBtn = document.getElementById("regenerate-plan-btn");
    if (regenBtn) {
      regenBtn.addEventListener("click", function () {
        const icon = regenBtn.querySelector(".material-symbols-outlined");
        if (icon) icon.classList.add("animate-spin");
        setTimeout(function () {
          if (icon) icon.classList.remove("animate-spin");
          window.VayuApp.showToast("Action plan recalibrated to latest atmospheric telemetry");
        }, 650);
      });
    }
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES["action-plan"] = { render };
})(window);
