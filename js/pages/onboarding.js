(function (window) {
  "use strict";

  const COMMUTE_MODES = [
    "Private Car (Petrol/Diesel)",
    "Electric Vehicle (EV)",
    "Two-Wheeler",
    "Metro / Public Transit",
    "School Bus / Carpool",
    "Walking / Cycling",
    "Work From Home"
  ];

  const ELECTRICITY_ROUTINES = [
    "Air Conditioning (Split/Window AC)",
    "Electric Water Geyser / Room Heater",
    "Induction / Electric Kettle Cooking",
    "HEPA Purifier / Kitchen Exhaust Fan",
    "EV Home Charging"
  ];

  const GAS_BURNER_ROUTINES = [
    "Daily Gas Stove Cooking (LPG / PNG)",
    "High-Flame Frying / Long Simmering",
    "Gas Water Heater / Auxiliary Burner"
  ];

  const FOSSIL_FUEL_ROUTINES = [
    "Daily Petrol / Diesel Vehicle Commute",
    "Diesel Backup Generator (DG Set)",
    "Wood / Coal / Charcoal / Biomass Heating",
    "Incense Sticks / Mosquito Coils / Candles",
    "Outdoor Leaf / Garden Waste Burning"
  ];

  const HOME_TYPES = ["Apartment", "Independent House"];
  const FILTRATION_OPTS = ["Natural Ventilation Only", "AC", "HEPA Purifier"];
  const VENTILATION_HABITS = ["Afternoon Clean-Window Only", "Morning & Evening Open", "Closed w/ Mechanical AC"];
  const OUTDOOR_ACTIVITY_OPTS = ["Morning Outdoor Routine", "Midday Commute/Errands", "Evening Outdoor Walks", "Mainly Indoors"];
  const BUDGET_OPTS = [
    { title: "Zero-Cost Habits Only", desc: "Free daily routines & hacks" },
    { title: "Budget-Friendly Upgrades", desc: "Free + affordable swaps like masks/seals" },
    { title: "All Recommendations", desc: "Includes purifiers & appliances" }
  ];
  const SENSITIVITY_OPTS = [
    "No Known Respiratory Condition",
    "Asthma / Reactive Airways",
    "Senior Respiratory Sensitivity",
    "Child Allergies / Sensitivity"
  ];

  function renderView(targetId, isStandalone) {
    const container = document.getElementById(targetId);
    if (!container) return;

    const {
      state,
      getCity,
      getTelemetry,
      saveState,
      setHouseholdMemberCount
    } = window.VAYU_STATE;

    const city = getCity();
    const t = getTelemetry();
    const p = state.profile;
    const step = state.onboardingStep || 1;
    const memberCount = (p.members || []).length || 1;

    function stepPill(num, label, extraBadge) {
      const done = num < step;
      const active = num === step;
      return `
        <li class="flex items-center gap-space-sm min-w-0 cursor-pointer onb-step-nav" data-step="${num}">
          <span class="w-7 h-7 rounded-full flex items-center justify-center shrink-0 font-label-sm text-label-sm ${done
          ? "bg-secondary-container text-on-secondary-container"
          : active
            ? "bg-primary-container text-on-primary"
            : "bg-surface-container-high text-on-surface-variant"
        }">
            ${done ? '<span class="material-symbols-outlined icon-filled text-[16px]">check</span>' : num}
          </span>
          <div class="flex items-center gap-space-sm min-w-0">
            <span class="font-label-md text-label-md truncate ${active ? "text-on-surface font-semibold" : "text-on-surface-variant"}">${label}</span>
            ${extraBadge
          ? `<span class="hidden sm:inline-flex items-center px-space-sm py-space-xs rounded-full bg-surface-container text-on-surface-variant font-label-sm text-label-sm shrink-0">${extraBadge}</span>`
          : ""
        }
          </div>
        </li>
      `;
    }

    let stepContentHtml = "";

    if (step === 1) {
      const liveLoc = state.liveLocation;
      const liveTelemetry = liveLoc ? window.VAYU_STATE.getTelemetry("live") : null;
      const liveSelected = state.cityId === "live" && liveLoc;
      stepContentHtml = `
        <div class="flex flex-col gap-space-md">
          <div class="flex flex-col gap-space-xs">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Step 1 of 3 • Your Location</span>
            <h1 class="font-headline-md text-headline-md text-on-surface font-bold">Confirm Your Live Location</h1>
            <p class="font-body-sm text-body-sm text-on-surface-variant">
              ${state.user ? `Signed in as <strong class="text-on-surface">${state.user.displayName || state.user.email}</strong>. ` : ""}We detect your live location to pull real-time local AQI, pollutant gases, and clean windows—or choose an Indian city below.
            </p>
          </div>

          <div class="p-space-md rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm border ${liveSelected
          ? "bg-primary-container text-on-primary border-primary-container shadow-sm"
          : "bg-secondary-container/30 text-on-surface border-secondary/30"
        }">
            <button type="button" data-city-id="live" class="onb-city-card text-left flex-1 flex flex-col gap-0.5 min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="material-symbols-outlined text-[18px] ${liveSelected ? "text-secondary-fixed" : "text-secondary"}">my_location</span>
                <span class="font-headline-sm text-headline-sm font-bold truncate">${liveLoc ? `${liveLoc.name} (My Live Location)` : "Auto-Detecting Live Location..."}</span>
                ${liveTelemetry && liveTelemetry.aqi != null
          ? `<span class="px-2 py-0.5 rounded-full font-label-sm text-[11px] font-bold tabular-nums ${liveSelected ? "bg-secondary-container text-on-secondary-container" : "bg-surface-container-lowest text-on-surface"
          }">AQI ${liveTelemetry.aqi}</span>`
          : ""
        }
              </div>
              <span class="font-body-sm text-body-sm ${liveSelected ? "text-inverse-primary" : "text-on-surface-variant"} truncate">
                ${liveLoc ? liveLoc.station : "Grant location access or detect via web coordinates"}
              </span>
            </button>
            <button id="onb-detect-gps-btn" type="button" class="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container-lowest text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container transition-colors shadow-xs">
              <span class="material-symbols-outlined text-[16px]">gps_fixed</span>
              <span>${liveLoc ? "Refresh GPS" : "Detect GPS"}</span>
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
            ${Object.values(window.VAYU_DATA.CITIES)
          .map(function (c) {
            const ct = window.VAYU_STATE.getTelemetry(c.id);
            const selected = c.id === state.cityId;
            return `
                  <button type="button" data-city-id="${c.id}" class="onb-city-card text-left p-space-md rounded-xl transition-all flex flex-col gap-1 ${selected
                ? "bg-primary-container text-on-primary shadow-sm"
                : "bg-surface-container-low text-on-surface hover:bg-surface-container"
              }">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-headline-sm text-headline-sm font-bold">${c.name}</span>
                      <span class="px-2 py-0.5 rounded-full font-label-sm text-label-sm font-bold tabular-nums ${selected ? "bg-secondary-container text-on-secondary-container" : "bg-surface-container-lowest text-on-surface"
              }">${ct.aqi != null ? "AQI " + ct.aqi : "Syncing"}</span>
                    </div>
                    <span class="font-body-sm text-body-sm ${selected ? "text-inverse-primary" : "text-on-surface-variant"} truncate">${c.station}</span>
                  </button>
                `;
          })
          .join("")}
          </div>
        </div>
      `;
    } else if (step === 2) {
      const membersHtml = (p.members || [])
        .map(function (m, idx) {
          return `
            <div class="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-3">
              <div class="flex items-center justify-between">
                <span class="font-label-sm text-label-sm uppercase tracking-wider font-bold text-on-surface-variant">Member ${idx + 1}</span>
                <div class="flex items-center gap-1">
                  ${["Adult", "Child", "Senior"]
              .map(function (r) {
                const active = m.role === r;
                return `
                        <button type="button" data-member-idx="${idx}" data-role="${r}" class="onb-member-role px-2.5 py-0.5 rounded-full font-label-sm text-[11px] transition-colors ${active ? "bg-primary-container text-on-primary font-semibold" : "bg-surface-container-lowest text-on-surface-variant hover:text-on-surface"
                  }">${r}</button>
                      `;
              })
              .join("")}
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
                <div class="flex flex-col gap-1">
                  <label class="font-label-sm text-[11px] text-on-surface-variant font-medium">Member Name</label>
                  <input
                    type="text"
                    data-member-idx="${idx}"
                    value="${(m.name || "").replace(/"/g, "&quot;")}"
                    placeholder="Enter member name..."
                    class="onb-member-name w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary"
                  />
                </div>
                <div class="flex flex-col gap-1">
                  <label class="font-label-sm text-[11px] text-on-surface-variant font-medium">Daily Mode of Commute</label>
                  <select
                    data-member-idx="${idx}"
                    class="onb-member-commute w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary"
                  >
                    ${COMMUTE_MODES.map(function (cm) {
                return `<option value="${cm}" ${m.commute === cm ? "selected" : ""}>${cm}</option>`;
              }).join("")}
                  </select>
                </div>
              </div>
            </div>
          `;
        })
        .join("");

      stepContentHtml = `
        <div class="flex flex-col gap-space-lg">
          <div class="flex flex-col gap-space-xs">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Step 2 of 3 • Household Roster &amp; Commutes</span>
            <h1 class="font-headline-md text-headline-md text-on-surface font-bold">Household Members &amp; Daily Commute</h1>
            <p class="font-body-sm text-body-sm text-on-surface-variant">
              Add how many members live in your household, their names, and how each person commutes daily.
            </p>
          </div>

          <!-- Household Label & Member Count Selector -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
            <div class="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-2">
              <label class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Household Name (Optional)</label>
              <input
                id="onb-household-name"
                type="text"
                value="${(p.householdName || "").replace(/"/g, "&quot;")}"
                placeholder="e.g. Sharma Residence / Apt 4B"
                class="w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary"
              />
            </div>

            <div class="bg-surface-container-low rounded-xl p-space-md flex flex-col justify-between gap-2">
              <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Number of Household Members</span>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1">
                  ${[1, 2, 3, 4, 5, 6]
          .map(function (n) {
            const active = memberCount === n;
            return `
                        <button type="button" data-quick-count="${n}" class="onb-quick-count w-7 h-7 rounded-full font-label-sm font-bold transition-colors ${active ? "bg-primary-container text-on-primary" : "bg-surface-container-lowest text-on-surface hover:bg-surface-container"
              }">${n}</button>
                      `;
          })
          .join("")}
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" data-delta="-1" class="onb-total-count-btn w-7 h-7 rounded-full bg-surface-container-lowest text-on-surface hover:bg-surface-container font-bold">−</button>
                  <span class="font-headline-sm font-bold text-on-surface tabular-nums w-5 text-center">${memberCount}</span>
                  <button type="button" data-delta="1" class="onb-total-count-btn w-7 h-7 rounded-full bg-surface-container-lowest text-on-surface hover:bg-surface-container font-bold">+</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Per-Member Name & Commute Inputs -->
          <div class="flex flex-col gap-space-sm">
            ${membersHtml}
          </div>

          <!-- Primary Respiratory Sensitivity -->
          <div class="flex flex-col gap-space-sm">
            <span class="font-headline-sm text-headline-sm text-on-surface">Respiratory Sensitivity</span>
            <div class="flex flex-wrap gap-space-sm">
              ${SENSITIVITY_OPTS.map(function (opt) {
            const selected = p.sensitivity === opt;
            return `
                  <button type="button" data-sensitivity="${opt}" class="onb-sens-btn px-space-md py-space-xs rounded-full font-label-md text-label-md transition-colors ${selected
                ? "bg-primary-container text-on-primary"
                : "bg-surface-container-low text-on-surface hover:bg-surface-container"
              }">${opt}</button>
                `;
          }).join("")}
            </div>
          </div>
        </div>
      `;
    } else {
      // Step 3: Daily Routines involving Electricity, Gas Burners & Fossil Fuel Burning + Home Setup
      const memberPreview = (p.members || [])
        .map(function (m, i) { return (m.name && m.name.trim()) ? m.name.trim() : "Member " + (i + 1); })
        .join(", ");

      function renderRoutineChipGroup(title, icon, groupKey, options, selectedArr) {
        return `
          <div class="flex flex-col gap-space-sm bg-surface-container-low rounded-xl p-space-md">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-[18px] text-secondary">${icon}</span>
              <span class="font-label-sm text-label-sm uppercase tracking-wider font-bold text-on-surface">${title}</span>
            </div>
            <div class="flex flex-wrap gap-space-xs">
              ${options
            .map(function (opt) {
              const selected = (selectedArr || []).indexOf(opt) >= 0;
              return `
                    <button
                      type="button"
                      data-routine-group="${groupKey}"
                      data-val="${opt}"
                      class="onb-routine-btn px-3 py-1.5 rounded-full font-label-md text-label-md transition-all ${selected
                  ? "bg-primary-container text-on-primary font-semibold"
                  : "bg-surface-container-lowest text-on-surface hover:bg-surface-container"
                }"
                    >
                      ${opt}
                    </button>
                  `;
            })
            .join("")}
            </div>
          </div>
        `;
      }

      stepContentHtml = `
        <div class="flex flex-col gap-space-md">
          <div class="flex flex-col gap-space-xs">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Step 3 of 3 • Energy &amp; Combustion Routines</span>
            <h1 class="font-headline-md text-headline-md text-on-surface font-bold">Daily Routines, Fuel &amp; Home Setup</h1>
            <p class="font-body-sm text-body-sm text-on-surface-variant">
              Select daily routines involving electricity appliances, gas burners, or burning of fossil fuels so we can compute your exposure &amp; emissions savings.
            </p>
          </div>
          <div class="flex items-center justify-between gap-space-sm bg-surface-container-low rounded-lg px-space-md py-space-sm">
            <div class="flex items-center gap-space-sm min-w-0">
              <span class="material-symbols-outlined text-secondary text-[18px] shrink-0">verified_user</span>
              <p class="font-body-sm text-body-sm text-on-surface-variant truncate">
                <span class="text-on-surface font-medium">${city.shortName} (${t.aqi != null ? "AQI " + t.aqi : "Syncing AQI"})</span> • ${memberCount} Member${memberCount > 1 ? "s" : ""}: ${memberPreview}
              </p>
            </div>
            <button id="onb-edit-summary-btn" class="font-label-sm text-label-sm text-on-surface hover:text-secondary transition-colors px-space-sm py-space-xs rounded-full bg-surface-container-lowest shadow-sm shrink-0" type="button">
              Edit
            </button>
          </div>
        </div>

        <!-- Daily Energy, Gas Burner & Fossil Fuel Routines -->
        <div class="flex flex-col gap-space-md">
          ${renderRoutineChipGroup("Electricity Use Routines", "bolt", "electricityRoutines", ELECTRICITY_ROUTINES, p.electricityRoutines)}
          ${renderRoutineChipGroup("Gas Burner / LPG / PNG Routines", "gas_meter", "gasBurnerRoutines", GAS_BURNER_ROUTINES, p.gasBurnerRoutines)}
          ${renderRoutineChipGroup("Fossil Fuel Burning & Combustion Routines", "local_fire_department", "fossilFuelRoutines", FOSSIL_FUEL_ROUTINES, p.fossilFuelRoutines)}

          <div class="flex flex-col gap-1.5 bg-surface-container-low rounded-xl p-space-md">
            <label class="font-label-sm text-label-sm uppercase tracking-wider font-bold text-on-surface-variant">Custom Daily Routine Note (Optional)</label>
            <input
              id="onb-custom-routine"
              type="text"
              value="${(p.customRoutineNote || "").replace(/"/g, "&quot;")}"
              placeholder="e.g. Morning LPG gas cooking 7:30 AM, 20 km petrol car commute, evening AC 4 hrs..."
              class="w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary"
            />
          </div>
        </div>

        <!-- Home & Filtration Setup -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-space-md">
          <div class="flex flex-col gap-space-sm bg-surface-container-low rounded-lg p-space-md">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Home Type</span>
            <div class="flex flex-wrap gap-space-sm">
              ${HOME_TYPES.map(function (ht) {
        const selected = p.homeType === ht;
        return `
                  <button class="onb-hometype-btn px-space-md py-space-xs rounded-full font-label-md text-label-md transition-all ${selected ? "bg-primary-container text-on-primary" : "bg-surface-container-lowest text-on-surface hover:bg-surface-container"
          }" data-val="${ht}" type="button">${ht}</button>
                `;
      }).join("")}
            </div>
          </div>

          <div class="flex flex-col gap-space-sm bg-surface-container-low rounded-lg p-space-md">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Air Filtration</span>
            <div class="flex flex-wrap gap-space-sm">
              ${FILTRATION_OPTS.map(function (fl) {
        const selected = (p.filtration || []).indexOf(fl) >= 0;
        return `
                  <button class="onb-filtration-btn px-space-md py-space-xs rounded-full font-label-md text-label-md transition-all ${selected ? "bg-primary-container text-on-primary" : "bg-surface-container-lowest text-on-surface hover:bg-surface-container"
          }" data-val="${fl}" type="button">${fl}</button>
                `;
      }).join("")}
            </div>
          </div>
        </div>

        <!-- Daily Lifestyle Habits (Asked before tailored suggestions) -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-space-md">
          <div class="flex flex-col gap-space-sm bg-surface-container-low rounded-lg p-space-md">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Daily Window Ventilation Habit</span>
            <div class="flex flex-wrap gap-space-sm">
              ${VENTILATION_HABITS.map(function (vh) {
        const selected = (p.ventilationHabit || "Afternoon Clean-Window Only") === vh;
        return `
                  <button class="onb-vent-btn px-3 py-1 rounded-full font-label-sm text-label-sm transition-all ${selected ? "bg-primary-container text-on-primary font-semibold" : "bg-surface-container-lowest text-on-surface hover:bg-surface-container"
          }" data-val="${vh}" type="button">${vh}</button>
                `;
      }).join("")}
            </div>
          </div>

          <div class="flex flex-col gap-space-sm bg-surface-container-low rounded-lg p-space-md">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Typical Outdoor Routine</span>
            <div class="flex flex-wrap gap-space-sm">
              ${OUTDOOR_ACTIVITY_OPTS.map(function (oa) {
        const selected = (p.outdoorActivity || "Evening Outdoor Walks") === oa;
        return `
                  <button class="onb-outdoor-btn px-3 py-1 rounded-full font-label-sm text-label-sm transition-all ${selected ? "bg-primary-container text-on-primary font-semibold" : "bg-surface-container-lowest text-on-surface hover:bg-surface-container"
          }" data-val="${oa}" type="button">${oa}</button>
                `;
      }).join("")}
            </div>
          </div>
        </div>

        <!-- Recommendation Budget Preference -->
        <div class="flex flex-col gap-space-md">
          <h2 class="font-headline-sm text-headline-sm text-on-surface">Recommendation Budget Preference</h2>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-space-md">
            ${BUDGET_OPTS.map(function (b) {
        const selected = p.budget === b.title;
        return `
                <button class="onb-budget-btn radio-card text-left flex flex-col justify-between gap-space-sm p-space-md rounded-xl transition-all ${selected ? "bg-primary-container text-on-primary shadow-sm" : "bg-surface-container-low text-on-surface hover:bg-surface-container"
          }" data-val="${b.title}" type="button">
                  <div class="flex items-center justify-between w-full">
                    <span class="font-label-md text-label-md font-semibold">${b.title}</span>
                    <span class="radio-dot w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${selected ? "bg-secondary-container" : "bg-surface-container-highest"
          }">
                      ${selected ? '<span class="w-2 h-2 rounded-full bg-on-secondary-container"></span>' : ""}
                    </span>
                  </div>
                  <p class="font-body-sm text-body-sm ${selected ? "text-inverse-primary" : "text-on-surface-variant"}">${b.desc}</p>
                </button>
              `;
      }).join("")}
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="${isStandalone ? "" : "py-space-xl px-space-md sm:px-space-lg"} flex flex-col w-full page-enter">
        <div class="w-full max-w-3xl mx-auto flex flex-col gap-space-lg">
          <nav aria-label="Onboarding Progress" class="w-full px-space-sm">
            <ol class="flex items-center justify-between gap-space-sm">
              ${stepPill(1, "Location", city.shortName)}
              <div class="flex-1 h-[2px] ${step > 1 ? "bg-secondary-container" : "bg-surface-container-high"} mx-space-xs"></div>
              ${stepPill(2, "Members &amp; Commute", memberCount + " Member" + (memberCount > 1 ? "s" : ""))}
              <div class="flex-1 h-[2px] ${step > 2 ? "bg-secondary-container" : "bg-surface-container-high"} mx-space-xs"></div>
              ${stepPill(3, "Routines &amp; Fuel", "")}
            </ol>
          </nav>

          <section class="w-full bg-surface-container-lowest rounded-xl shadow-sm p-space-lg md:p-space-xl flex flex-col gap-space-xl">
            ${stepContentHtml}

            <div class="flex items-center justify-between pt-space-md border-t border-surface-container">
              <button id="onb-back-btn" class="flex items-center gap-space-xs px-space-md py-space-sm rounded-full font-label-md text-label-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors" type="button">
                <span>← Back</span>
              </button>
              <button id="onb-next-btn" class="flex items-center gap-space-sm px-space-lg py-space-sm rounded-full bg-primary-container text-on-primary font-label-md text-label-md hover:bg-primary transition-colors shadow-sm" type="button">
                <span>${step < 3 ? "Continue →" : "Save &amp; Generate Clean-Air Plan →"}</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    `;

    function rerenderBoth() {
      renderView("page-onboarding", true);
      renderView("page-household-profile", false);
      window.VayuApp.syncHeader();
    }

    container.querySelectorAll(".onb-step-nav").forEach(function (el) {
      el.addEventListener("click", function () {
        state.onboardingStep = parseInt(el.getAttribute("data-step"), 10);
        rerenderBoth();
      });
    });

    const editBtn = document.getElementById("onb-edit-summary-btn");
    if (editBtn) {
      editBtn.addEventListener("click", function () {
        state.onboardingStep = 2;
        rerenderBoth();
      });
    }

    const detectGpsBtn = document.getElementById("onb-detect-gps-btn");
    if (detectGpsBtn) {
      detectGpsBtn.addEventListener("click", async function (e) {
        e.stopPropagation();
        detectGpsBtn.disabled = true;
        window.VayuApp.showToast("Detecting live location...");
        if (window.VAYU_LIVE && window.VAYU_LIVE.detectAndSyncUserLocation) {
          const res = await window.VAYU_LIVE.detectAndSyncUserLocation({ promptGps: true, switchActive: true });
          window.VayuApp.showToast(res.ok ? `Detected ${res.city.name}` : "Could not access live GPS");
        }
        rerenderBoth();
      });
    }

    container.querySelectorAll(".onb-city-card").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const chosenId = btn.getAttribute("data-city-id");
        if (chosenId === "live" && !state.liveLocation) return;
        state.cityId = chosenId;
        state.locationMode = chosenId === "live" ? "auto" : "manual";
        state.selectedNeighborhood = "All";
        saveState();
        if (window.VAYU_LIVE && window.VAYU_LIVE.fetchCityHourlyLive) {
          window.VAYU_LIVE.fetchCityHourlyLive(chosenId, true).then(function () {
            rerenderBoth();
          });
        }
        rerenderBoth();
      });
    });

    const hhNameInput = document.getElementById("onb-household-name");
    if (hhNameInput) {
      hhNameInput.addEventListener("input", function () {
        p.householdName = hhNameInput.value;
        saveState();
      });
    }

    container.querySelectorAll(".onb-quick-count").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setHouseholdMemberCount(parseInt(btn.getAttribute("data-quick-count"), 10));
        rerenderBoth();
      });
    });

    container.querySelectorAll(".onb-total-count-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const delta = parseInt(btn.getAttribute("data-delta"), 10);
        setHouseholdMemberCount(memberCount + delta);
        rerenderBoth();
      });
    });

    container.querySelectorAll(".onb-member-role").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = parseInt(btn.getAttribute("data-member-idx"), 10);
        if (p.members[idx]) {
          p.members[idx].role = btn.getAttribute("data-role");
          saveState();
          rerenderBoth();
        }
      });
    });

    container.querySelectorAll(".onb-member-name").forEach(function (inp) {
      inp.addEventListener("input", function () {
        const idx = parseInt(inp.getAttribute("data-member-idx"), 10);
        if (p.members[idx]) {
          p.members[idx].name = inp.value;
          saveState();
        }
      });
    });

    container.querySelectorAll(".onb-member-commute").forEach(function (sel) {
      sel.addEventListener("change", function () {
        const idx = parseInt(sel.getAttribute("data-member-idx"), 10);
        if (p.members[idx]) {
          p.members[idx].commute = sel.value;
          saveState();
        }
      });
    });

    container.querySelectorAll(".onb-sens-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        p.sensitivity = btn.getAttribute("data-sensitivity");
        saveState();
        rerenderBoth();
      });
    });

    function toggleRoutineValue(groupKey, val) {
      const arr = (p[groupKey] || []).slice();
      const idx = arr.indexOf(val);
      if (idx >= 0) arr.splice(idx, 1);
      else arr.push(val);
      p[groupKey] = arr;
    }

    container.querySelectorAll(".onb-routine-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        toggleRoutineValue(btn.getAttribute("data-routine-group"), btn.getAttribute("data-val"));
        saveState();
        rerenderBoth();
      });
    });

    const customRoutineInput = document.getElementById("onb-custom-routine");
    if (customRoutineInput) {
      customRoutineInput.addEventListener("input", function () {
        p.customRoutineNote = customRoutineInput.value;
        saveState();
      });
    }

    container.querySelectorAll(".onb-hometype-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        p.homeType = btn.getAttribute("data-val");
        saveState();
        rerenderBoth();
      });
    });

    container.querySelectorAll(".onb-filtration-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const arr = (p.filtration || []).slice();
        const val = btn.getAttribute("data-val");
        const idx = arr.indexOf(val);
        if (idx >= 0) {
          if (arr.length > 1) arr.splice(idx, 1);
        } else {
          arr.push(val);
        }
        p.filtration = arr;
        saveState();
        rerenderBoth();
      });
    });

    container.querySelectorAll(".onb-budget-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        p.budget = btn.getAttribute("data-val");
        saveState();
        rerenderBoth();
      });
    });

    container.querySelectorAll(".onb-vent-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        p.ventilationHabit = btn.getAttribute("data-val");
        saveState();
        rerenderBoth();
      });
    });

    container.querySelectorAll(".onb-outdoor-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        p.outdoorActivity = btn.getAttribute("data-val");
        saveState();
        rerenderBoth();
      });
    });

    const backBtn = document.getElementById("onb-back-btn");
    if (backBtn) {
      backBtn.addEventListener("click", function () {
        if (step > 1) {
          state.onboardingStep = step - 1;
          rerenderBoth();
        } else {
          window.location.hash = state.user || state.guestMode ? "#dashboard" : "#auth";
        }
      });
    }

    const nextBtn = document.getElementById("onb-next-btn");
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        if (step < 3) {
          state.onboardingStep = step + 1;
          rerenderBoth();
        } else {
          p.onboardingCompleted = true;
          state.onboardingStep = 1;
          const dest = state.postOnboardingRoute || "action-plan";
          state.postOnboardingRoute = null;
          saveState();
          window.VayuApp.syncHeader();
          window.location.hash = "#" + dest;
          window.VayuApp.showToast("Location & lifestyle saved · Personalized plans ready");
        }
      });
    }
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.onboarding = {
    render: function () {
      renderView("page-onboarding", true);
    }
  };
  window.VAYU_PAGES["household-profile"] = {
    render: function () {
      renderView("page-household-profile", false);
    }
  };
})(window);
