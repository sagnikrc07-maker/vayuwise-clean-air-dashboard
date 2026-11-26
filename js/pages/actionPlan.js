(function (window) {
  "use strict";

  let showCustomDrawer = false;
  let showAiDrawer = false;
  let pendingAiSuggestions = [];
  let aiFocusQuery = "";
  let isGeneratingAiPlans = false;
  let lastAiPlanMeta = null;

  function renderOnboardingGate(city, t) {
    return `
      <div class="max-w-[920px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl page-enter">
        <section class="bg-surface-container-lowest rounded-2xl p-space-lg sm:p-space-xl shadow-sm flex flex-col gap-space-lg">
          <div class="flex flex-col gap-space-xs">
            <div class="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-secondary-container/40 text-on-secondary-container font-label-sm text-label-sm font-semibold">
              <span class="material-symbols-outlined text-[16px]">my_location</span>
              <span>${city.name} • ${t.aqi != null ? "Live AQI " + t.aqi : "Syncing Live AQI..."}</span>
            </div>
            <h1 class="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight mt-1">
              Tell Us Your Location &amp; Lifestyle First
            </h1>
            <p class="font-body-md text-body-md text-on-surface-variant max-w-2xl leading-relaxed">
              Before suggesting specific clean-air routines, priority indoor air quality hacks, or sustainable swaps, VayuWise asks a few quick questions about your household and daily habits so every solution reflects real local conditions and shows the direct impact of your choices.
            </p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-space-md">
            <div class="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-1.5">
              <span class="material-symbols-outlined text-[20px] text-secondary">location_on</span>
              <span class="font-label-md text-label-md font-bold text-on-surface">1. Live Location</span>
              <p class="font-body-sm text-body-sm text-on-surface-variant">Confirm your GPS / city telemetry (${city.shortName}) for accurate AQI &amp; clean-window hours.</p>
            </div>
            <div class="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-1.5">
              <span class="material-symbols-outlined text-[20px] text-secondary">group</span>
              <span class="font-label-md text-label-md font-bold text-on-surface">2. Members &amp; Commutes</span>
              <p class="font-body-sm text-body-sm text-on-surface-variant">Household size, member names, respiratory sensitivity, and daily transport modes.</p>
            </div>
            <div class="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-1.5">
              <span class="material-symbols-outlined text-[20px] text-secondary">air</span>
              <span class="font-label-md text-label-md font-bold text-on-surface">3. Lifestyle &amp; Fuel</span>
              <p class="font-body-sm text-body-sm text-on-surface-variant">Electricity appliances, gas burners, fossil-fuel habits, indoor filtration, and window timing.</p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-space-md pt-1">
            <button id="ap-start-setup-btn" type="button" class="inline-flex items-center gap-2 px-space-lg py-3 rounded-full bg-primary text-on-primary font-label-md text-label-md font-semibold hover:opacity-90 transition-opacity shadow-sm">
              <span>Answer Location &amp; Lifestyle Questions</span>
              <span class="material-symbols-outlined text-[18px]">arrow_forward</span>
            </button>
            <a href="#dashboard" class="px-space-md py-2.5 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface font-label-md text-label-md font-medium transition-colors">
              View Live AQI Dashboard First
            </a>
          </div>
        </section>
      </div>
    `;
  }

  function render() {
    const container = document.getElementById("page-action-plan");
    if (!container) return;

    const {
      state,
      getCity,
      getTelemetry,
      isActionDone,
      toggleActionDone,
      getHouseholdCount,
      getCommuteShortLabel,
      addCustomAction,
      removeCustomAction,
      saveState
    } = window.VAYU_STATE;

    const city = getCity();
    const t = getTelemetry();

    // Ask user for location & lifestyle BEFORE providing specific action suggestions
    if (!state.profile.onboardingCompleted) {
      container.innerHTML = renderOnboardingGate(city, t);
      const startBtn = document.getElementById("ap-start-setup-btn");
      if (startBtn) {
        startBtn.addEventListener("click", function () {
          state.postOnboardingRoute = "action-plan";
          state.onboardingStep = 1;
          saveState();
          window.location.hash = "#onboarding";
        });
      }
      return;
    }

    const tailoredItems = window.VAYU_RECO
      ? window.VAYU_RECO.getTailoredActions(city, t, state.profile)
      : window.VAYU_DATA.ACTION_PLAN_ITEMS;
    const allItems = tailoredItems.concat(state.customActions || []);

    const totalTasks = allItems.length;
    const completedTasks = allItems.filter(function (item) {
      return isActionDone(item.id);
    }).length;
    const percentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const circumference = 2 * Math.PI * 42;
    const dashOffset = (circumference - (percentage / 100) * circumference).toFixed(2);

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

    const filteredItems = allItems.filter(function (item) {
      const tabMatch = state.actionTab === "all" || item.category === state.actionTab;
      const costMatch = state.actionCostFilter === "All" || item.cost === state.actionCostFilter;
      return tabMatch && costMatch;
    });

    const blocks = [
      {
        key: "morning",
        dot: "bg-error",
        title: "Morning • Peak Inversion & Commute Exposure",
        time: "7:00 AM – 11:30 AM",
        timeBadgeClass: "text-on-surface-variant bg-surface-container font-medium"
      },
      {
        key: "midday",
        dot: "bg-secondary",
        title: "Midday • Cleanest Dispersion Window",
        time: t.cleanWindowRange,
        timeBadgeClass: "text-secondary bg-secondary-container/40 font-semibold"
      },
      {
        key: "evening",
        dot: "bg-on-tertiary-container",
        title: "Evening • Indoor Shield & Cooking Peak",
        time: "5:30 PM – 10:00 PM",
        timeBadgeClass: "text-on-surface-variant bg-surface-container font-medium"
      }
    ];

    function categoryTagLabel(cat) {
      if (cat === "indoor") return "Indoor Air Hack (Core)";
      if (cat === "routines") return "Low-Emission Routine";
      if (cat === "alternatives") return "Sustainable Alternative";
      return "Clean-Air Action";
    }

    function renderCard(item) {
      const checked = isActionDone(item.id);
      const isIndoor = item.category === "indoor";
      const costBadgeClass =
        item.cost === "Low Cost"
          ? "bg-surface-container-high text-on-surface"
          : item.cost === "Upgrade"
            ? "bg-tertiary-fixed text-on-tertiary-fixed"
            : "bg-surface-container-low text-on-surface-variant";

      const directImpactText =
        item.directImpactHeadline ||
        `Direct Impact: ${item.impactBadge}${item.co2Kg ? ` (${item.co2Kg} kg CO₂e saved)` : ""}`;
      const directDetailText = item.directImpactDetail || "";

      return `
        <article class="p-space-lg rounded-xl bg-surface-container-lowest shadow-[0_2px_8px_rgba(0,0,0,0.03)] ${isIndoor ? "border-l-4 border-secondary" : ""
        } hover:shadow-md transition-all flex flex-col gap-space-sm" data-card-id="${item.id}">
          <div class="flex flex-col md:flex-row md:items-start justify-between gap-space-md">
            <div class="flex flex-col gap-space-xs flex-1 min-w-0">
              <div class="flex items-center gap-space-xs flex-wrap">
                <span class="px-2 py-0.5 rounded-md font-label-sm text-[11px] font-semibold ${isIndoor ? "bg-secondary-container/60 text-on-secondary-container" : "bg-surface-container text-on-surface-variant"
        }">${categoryTagLabel(item.category)}</span>
                <span class="px-2 py-0.5 rounded-md ${costBadgeClass} font-label-sm text-[11px] font-medium">${item.cost}</span>
                ${item.isAiGenerated ? '<span class="px-2 py-0.5 rounded-md bg-tertiary-fixed text-on-tertiary-fixed font-label-sm text-[11px] font-semibold">AI Suggested</span>' : ""}
                ${item.isCustom && !item.isAiGenerated ? '<span class="px-2 py-0.5 rounded-md bg-surface-container-high text-on-surface font-label-sm text-[11px] font-semibold">Custom Plan</span>' : ""}
              </div>
              <h3 class="font-headline-sm text-headline-sm font-semibold text-on-surface tracking-tight ${checked ? "opacity-60 line-through" : ""}">
                ${item.title}
              </h3>
              <p class="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
                <span class="font-semibold text-on-surface">Why for ${city.shortName}:</span> ${item.why}
              </p>
            </div>
            <div class="shrink-0 flex items-center gap-2 pt-1">
              <button
                aria-pressed="${checked ? "true" : "false"}"
                class="action-toggle-btn flex items-center gap-2 px-3.5 py-2 rounded-lg transition-colors font-label-md text-label-md font-semibold ${checked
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
              ${item.isCustom
          ? `<button type="button" data-delete-id="${item.id}" title="Remove custom action" class="action-delete-btn p-2 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/30 transition-colors">
                      <span class="material-symbols-outlined text-[18px]">delete</span>
                    </button>`
          : ""
        }
            </div>
          </div>

          <div class="mt-1 bg-secondary-container/25 border border-secondary/20 rounded-lg px-3 py-2 flex flex-col gap-0.5">
            <div class="flex items-center gap-1.5 text-on-secondary-container font-label-sm text-label-sm font-bold">
              <span class="material-symbols-outlined text-[16px] text-secondary">${item.impactIcon || "eco"}</span>
              <span>Direct Impact of Your Choice: ${directImpactText}</span>
            </div>
            ${directDetailText ? `<p class="font-body-sm text-[12px] text-on-surface-variant pl-5">${directDetailText}</p>` : ""}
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
        <p class="font-body-sm text-body-sm text-on-surface-variant">Try switching back to "All Plans" or another cost tier.</p>
        <button id="reset-action-filters-btn" type="button" class="mt-2 px-4 py-1.5 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-semibold">Reset Filters</button>
      </div>
    `;

    const tabs = [
      { id: "all", label: "All Tailored Plans", dot: true },
      { id: "indoor", label: "Indoor Air Quality Hacks", dot: true },
      { id: "routines", label: "Low-Emission Daily Routines", dot: false },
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
    const indoorHackSummary = hasPurifier
      ? `Core Shield for ${city.shortName}: Run your HEPA Purifier in sealed rooms after dusk and restrict window opening strictly to ${t.cleanWindowRange}.`
      : `Core Shield for ${city.shortName}: Without a HEPA purifier, Indoor Air Quality Hacks are your highest-leverage protection—seal bedroom door gaps tonight, wet-mop floors, and ventilate only during ${t.cleanWindowRange}.`;

    const statusBadge =
      percentage >= 100 ? "Plan Complete" : percentage >= 50 ? "Great Progress" : "Active";

    const customDrawerHtml = showCustomDrawer
      ? `
        <form id="ap-custom-form" class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm border border-outline-variant/60 flex flex-col gap-space-md">
          <div class="flex items-center justify-between">
            <h3 class="font-headline-sm text-headline-sm font-bold text-on-surface">Add Custom Action Plan for ${city.shortName}</h3>
            <button id="ap-close-custom-btn" type="button" class="text-on-surface-variant hover:text-on-surface font-label-sm font-semibold">Cancel</button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-space-sm">
            <div class="flex flex-col gap-1 md:col-span-2">
              <label class="font-label-sm text-label-sm text-on-surface-variant font-semibold">Action Title</label>
              <input id="ap-custom-title" required type="text" placeholder="e.g. Boil drinking water in covered electric kettle instead of gas burner" class="w-full bg-surface-container-low border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary" />
            </div>
            <div class="flex flex-col gap-1">
              <label class="font-label-sm text-label-sm text-on-surface-variant font-semibold">Pillar</label>
              <select id="ap-custom-cat" class="w-full bg-surface-container-low border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary">
                <option value="indoor">Indoor Air Quality Hack (Core)</option>
                <option value="routines">Low-Emission Daily Routine</option>
                <option value="alternatives">Sustainable Alternative</option>
              </select>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div class="flex flex-col gap-1">
                <label class="font-label-sm text-label-sm text-on-surface-variant font-semibold">Time Block</label>
                <select id="ap-custom-time" class="w-full bg-surface-container-low border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary">
                  <option value="morning">Morning</option>
                  <option value="midday">Midday</option>
                  <option value="evening">Evening</option>
                </select>
              </div>
              <div class="flex flex-col gap-1">
                <label class="font-label-sm text-label-sm text-on-surface-variant font-semibold">Cost Tier</label>
                <select id="ap-custom-cost" class="w-full bg-surface-container-low border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary">
                  <option value="Free">Free</option>
                  <option value="Low Cost">Low Cost</option>
                  <option value="Upgrade">Upgrade</option>
                </select>
              </div>
            </div>
            <div class="flex flex-col gap-1 md:col-span-2">
              <label class="font-label-sm text-label-sm text-on-surface-variant font-semibold">Direct Impact of This Choice</label>
              <input id="ap-custom-impact" type="text" placeholder="e.g. Cuts indoor kitchen NO₂ & avoids ~0.8 kg CO₂e daily" class="w-full bg-surface-container-low border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary" />
            </div>
          </div>
          <div class="flex justify-end">
            <button type="submit" class="px-space-lg py-2 rounded-full bg-primary text-on-primary font-label-md text-label-md font-semibold hover:opacity-90">Save Custom Action</button>
          </div>
        </form>
      `
      : "";

    const aiModelStatus = window.VAYU_AI ? window.VAYU_AI.getStatus() : null;
    const aiBadgeLabel = lastAiPlanMeta ? lastAiPlanMeta.label : (aiModelStatus ? aiModelStatus.activeTargetLabel : "Telemetry");
    const aiDrawerHtml = showAiDrawer
      ? `
        <section class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm border border-secondary/30 flex flex-col gap-space-md">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="material-symbols-outlined text-[20px] text-secondary">auto_awesome</span>
              <h3 class="font-headline-sm text-headline-sm font-bold text-on-surface">AI Suggestion Plans for Current Environment (${city.shortName} • ${t.aqi != null ? "AQI " + t.aqi : "Live"})</h3>
              <span class="px-2 py-0.5 rounded-full bg-secondary-container/50 text-on-secondary-container font-label-sm text-[11px] font-semibold">${aiBadgeLabel}</span>
            </div>
            <button id="ap-close-ai-btn" type="button" class="text-on-surface-variant hover:text-on-surface font-label-sm font-semibold">Close</button>
          </div>
          <div class="flex flex-col sm:flex-row gap-2">
            <input id="ap-ai-focus" type="text" value="${aiFocusQuery.replace(/"/g, "&quot;")}" placeholder="Optional focus (e.g. evening cooking, bedroom sleep, morning school run)..." class="flex-1 bg-surface-container-low border border-outline-variant/60 rounded-full px-4 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary" />
            <button id="ap-ai-gen-btn" type="button" ${isGeneratingAiPlans ? "disabled" : ""} class="px-space-md py-2 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90 disabled:opacity-60 shrink-0 flex items-center gap-1.5">
              ${isGeneratingAiPlans ? '<span class="material-symbols-outlined text-[16px] animate-spin">progress_activity</span><span>Generating...</span>' : "Generate 3 Plans"}
            </button>
          </div>
          ${isGeneratingAiPlans
        ? `<div class="p-4 rounded-xl bg-surface-container-low flex items-center gap-3 text-on-surface-variant font-body-sm">
             <span class="material-symbols-outlined text-secondary animate-spin">progress_activity</span>
             <span>Synthesizing live ${city.shortName} air quality, home setup &amp; commute profile with ${aiModelStatus ? aiModelStatus.activeTargetLabel : "AI"}...</span>
           </div>`
        : pendingAiSuggestions.length > 0
        ? `
                <div class="flex flex-col gap-space-sm">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="font-label-sm text-label-sm text-on-surface-variant">Tailored across Indoor Hacks, Low-Emission Routines &amp; Sustainable Alternatives:</span>
                    <button id="ap-add-all-ai-btn" type="button" class="px-3 py-1 rounded-full bg-primary text-on-primary font-label-sm text-[11px] font-semibold">Add All 3 to My Plan</button>
                  </div>
                  ${pendingAiSuggestions
          .map(function (sg, idx) {
            return `
                        <div class="p-3 rounded-xl bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div class="flex flex-col gap-0.5 min-w-0">
                            <span class="font-label-sm text-[11px] font-bold text-secondary">${categoryTagLabel(sg.category)}</span>
                            <span class="font-label-md text-label-md font-semibold text-on-surface">${sg.title}</span>
                            <span class="font-body-sm text-[12px] text-on-surface-variant">${sg.directImpactHeadline}</span>
                          </div>
                          <button type="button" data-ai-idx="${idx}" class="ap-add-ai-item-btn shrink-0 px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/60 text-on-surface font-label-sm text-label-sm font-semibold hover:bg-primary hover:text-on-primary transition-colors">
                            + Add Plan
                          </button>
                        </div>
                      `;
          })
          .join("")}
                </div>
              `
        : ""
      }
        </section>
      `
      : "";

    container.innerHTML = `
      <div class="max-w-[1280px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        <!-- PAGE HEADER -->
        <header class="flex flex-col lg:flex-row lg:items-end justify-between gap-space-lg">
          <div class="flex flex-col gap-space-sm max-w-2xl">
            <div class="flex items-center gap-space-xs text-on-surface-variant">
              <span class="font-label-sm text-label-sm tracking-wider uppercase text-secondary font-semibold">Location &amp; Lifestyle Protocol</span>
              <span class="text-outline-variant">•</span>
              <span class="font-label-sm text-label-sm text-on-surface-variant font-medium">${city.name}</span>
            </div>
            <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg font-bold text-on-surface tracking-tight">
              Your Personalized Clean-Air Plan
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

          <div class="flex flex-col lg:items-end gap-2 shrink-0">
            <div class="flex flex-wrap items-center gap-2">
              <button id="ap-custom-toggle-btn" type="button" class="inline-flex items-center gap-1.5 px-space-md py-2 rounded-full bg-surface-container-lowest text-on-surface font-label-sm text-label-sm font-semibold shadow-xs hover:bg-surface-container transition-colors">
                <span class="material-symbols-outlined text-[17px]">add_circle</span>
                <span>Add Custom Plan</span>
              </button>
              <button id="ap-ai-toggle-btn" type="button" class="inline-flex items-center gap-1.5 px-space-md py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold shadow-xs hover:opacity-90 transition-opacity">
                <span class="material-symbols-outlined text-[17px]">auto_awesome</span>
                <span>AI Suggestion Plans</span>
              </button>
            </div>
            <span class="font-label-sm text-label-sm text-on-surface-variant flex items-center gap-1">
              <span class="w-1.5 h-1.5 rounded-full bg-secondary"></span>
              Tailored to ${city.shortName} (${t.aqi != null ? "Live AQI " + t.aqi : "Syncing"})
            </span>
          </div>
        </header>

        <!-- CORE PRIORITY BANNER: INDOOR AIR QUALITY HACKS -->
        <div class="bg-secondary-container/30 border border-secondary/25 rounded-xl p-space-md flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div class="flex items-start gap-2.5">
            <span class="material-symbols-outlined text-[20px] text-secondary mt-0.5">shield_with_heart</span>
            <div>
              <span class="font-label-sm text-label-sm uppercase tracking-wider font-bold text-on-secondary-container">Primary Shield • Indoor Air Quality Hacks</span>
              <p class="font-body-sm text-body-sm text-on-surface mt-0.5">${indoorHackSummary}</p>
            </div>
          </div>
          <a href="#household-profile" class="shrink-0 font-label-sm text-label-sm font-semibold text-secondary hover:underline">Edit Location &amp; Lifestyle →</a>
        </div>

        ${customDrawerHtml}
        ${aiDrawerHtml}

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
                    class="action-tab-btn px-3 py-2 rounded-lg font-label-md text-label-md transition-all whitespace-nowrap flex items-center gap-2 ${active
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
                    class="action-cost-btn px-3 py-1.5 rounded-full font-label-sm text-label-sm whitespace-nowrap transition-all ${active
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

          <aside class="lg:col-span-4 flex flex-col gap-space-lg lg:sticky lg:top-24">
            <div class="bg-surface-container-lowest rounded-xl p-space-lg shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col gap-space-lg">
              <div class="flex items-center justify-between">
                <span class="font-headline-sm text-headline-sm font-bold text-on-surface">Today's Progress</span>
                <span class="font-label-sm text-label-sm text-secondary font-semibold bg-secondary-container/40 px-2.5 py-0.5 rounded-full">${statusBadge}</span>
              </div>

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

              <div class="grid grid-cols-3 gap-2 py-space-sm border-t border-surface-container-low pt-space-md">
                <div class="flex flex-col text-center">
                  <span class="font-headline-md text-headline-md font-bold text-on-surface tracking-tight tabular-nums">${totalPm25Pct > 0 ? "-" + Math.min(68, totalPm25Pct) + "%" : "0%"}</span>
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

            <a class="group flex items-center justify-between p-space-md bg-surface-container-lowest rounded-xl shadow-[0_1px_4px_rgba(0,0,0,0.02)] hover:bg-surface-container-low transition-all" href="#impact-tracker">
              <div class="flex items-center gap-space-sm">
                <div class="w-8 h-8 rounded-full bg-secondary-container/40 flex items-center justify-center text-secondary">
                  <span class="material-symbols-outlined text-[18px]">vital_signs</span>
                </div>
                <div class="flex flex-col">
                  <span class="font-label-md text-label-md font-semibold text-on-surface group-hover:text-secondary transition-colors">See Direct Impact Tracker</span>
                  <span class="font-label-sm text-label-sm text-on-surface-variant">Real exposure &amp; emission ledger</span>
                </div>
              </div>
              <span class="material-symbols-outlined text-[18px] text-on-surface-variant group-hover:translate-x-1 group-hover:text-on-surface transition-transform">arrow_forward</span>
            </a>
          </aside>
        </div>
      </div>
    `;

    // Toggle Custom Action Form
    const customToggleBtn = document.getElementById("ap-custom-toggle-btn");
    if (customToggleBtn) {
      customToggleBtn.addEventListener("click", function () {
        showCustomDrawer = !showCustomDrawer;
        render();
      });
    }
    const closeCustomBtn = document.getElementById("ap-close-custom-btn");
    if (closeCustomBtn) {
      closeCustomBtn.addEventListener("click", function () {
        showCustomDrawer = false;
        render();
      });
    }

    const customForm = document.getElementById("ap-custom-form");
    if (customForm) {
      customForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const title = (document.getElementById("ap-custom-title").value || "").trim();
        if (!title) return;
        const cat = document.getElementById("ap-custom-cat").value;
        const timeBlock = document.getElementById("ap-custom-time").value;
        const cost = document.getElementById("ap-custom-cost").value;
        const impactVal = (document.getElementById("ap-custom-impact").value || "").trim() || "Reduces direct household emissions & particulate exposure";
        addCustomAction({
          title,
          category: cat,
          timeBlock,
          cost,
          topic: cat === "indoor" ? "Custom Indoor Hack" : cat === "routines" ? "Custom Routine" : "Custom Alternative",
          why: `Custom plan created for ${city.shortName} (${t.aqi != null ? "AQI " + t.aqi : "live environment"}).`,
          directImpactHeadline: impactVal,
          impactBadge: impactVal.slice(0, 40),
          co2Kg: cat === "routines" ? 1.2 : 0.6,
          pm25ReductionPct: cat === "indoor" ? 16 : 10,
          cleanAirHrs: 1.5,
          isCustom: true
        });
        showCustomDrawer = false;
        render();
        window.VayuApp.showToast("Custom action plan added");
      });
    }

    async function runAiPlanGeneration() {
      if (isGeneratingAiPlans || !window.VAYU_RECO) return;
      const fallback = window.VAYU_RECO.generateAiSuggestions(aiFocusQuery, city, t, state.profile);
      if (!window.VAYU_AI) {
        pendingAiSuggestions = fallback;
        render();
        return;
      }
      isGeneratingAiPlans = true;
      render();
      try {
        const res = await window.VAYU_AI.generatePlans(aiFocusQuery, city, t, state.profile, fallback);
        pendingAiSuggestions = res.items || fallback;
        lastAiPlanMeta = res.aiMeta || null;
        window.VayuApp.showToast(
          lastAiPlanMeta && lastAiPlanMeta.isLiveAi
            ? `Generated 3 plans for ${city.shortName} via ${lastAiPlanMeta.label}`
            : `Generated 3 tailored environment plans for ${city.shortName}`
        );
      } finally {
        isGeneratingAiPlans = false;
        render();
      }
    }

    // Toggle AI Suggestion Drawer
    const aiToggleBtn = document.getElementById("ap-ai-toggle-btn");
    if (aiToggleBtn) {
      aiToggleBtn.addEventListener("click", function () {
        showAiDrawer = !showAiDrawer;
        if (showAiDrawer && pendingAiSuggestions.length === 0) {
          runAiPlanGeneration();
          return;
        }
        render();
      });
    }
    const closeAiBtn = document.getElementById("ap-close-ai-btn");
    if (closeAiBtn) {
      closeAiBtn.addEventListener("click", function () {
        showAiDrawer = false;
        render();
      });
    }

    const aiFocusEl = document.getElementById("ap-ai-focus");
    if (aiFocusEl) {
      aiFocusEl.addEventListener("input", function () {
        aiFocusQuery = aiFocusEl.value;
      });
    }

    const aiGenBtn = document.getElementById("ap-ai-gen-btn");
    if (aiGenBtn) {
      aiGenBtn.addEventListener("click", function () {
        runAiPlanGeneration();
      });
    }

    container.querySelectorAll(".ap-add-ai-item-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = parseInt(btn.getAttribute("data-ai-idx"), 10);
        const sg = pendingAiSuggestions[idx];
        if (!sg) return;
        addCustomAction(sg);
        pendingAiSuggestions.splice(idx, 1);
        render();
        window.VayuApp.showToast("AI plan added to Today's Action Plan");
      });
    });

    const addAllAiBtn = document.getElementById("ap-add-all-ai-btn");
    if (addAllAiBtn) {
      addAllAiBtn.addEventListener("click", function () {
        pendingAiSuggestions.forEach(function (sg) {
          addCustomAction(sg);
        });
        pendingAiSuggestions = [];
        showAiDrawer = false;
        render();
        window.VayuApp.showToast("Added all 3 AI suggestion plans");
      });
    }

    container.querySelectorAll(".action-toggle-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const actionId = btn.getAttribute("data-action-id");
        toggleActionDone(actionId);
        render();
        window.VayuApp.showToast(
          isActionDone(actionId) ? "Marked done · Direct impact updated" : "Moved back to active tasks"
        );
      });
    });

    container.querySelectorAll(".action-delete-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const actionId = btn.getAttribute("data-delete-id");
        removeCustomAction(actionId);
        render();
        window.VayuApp.showToast("Custom action removed");
      });
    });

    container.querySelectorAll(".action-tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.actionTab = btn.getAttribute("data-tab");
        saveState();
        render();
      });
    });

    container.querySelectorAll(".action-cost-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.actionCostFilter = btn.getAttribute("data-cost");
        saveState();
        render();
      });
    });

    const resetFiltersBtn = document.getElementById("reset-action-filters-btn");
    if (resetFiltersBtn) {
      resetFiltersBtn.addEventListener("click", function () {
        state.actionTab = "all";
        state.actionCostFilter = "All";
        saveState();
        render();
      });
    }
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES["action-plan"] = { render };
})(window);
