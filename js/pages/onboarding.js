(function (window) {
  "use strict";

  const FAMILY_SIZE_TIERS = ["1", "2-3", "4-5", "6+"];
  const ELECTRICITY_TIERS = ["<5 kWh/day", "5-12 kWh/day", "12-25 kWh/day", "25+ kWh/day"];
  const APPLIANCE_OPTS = ["ACs", "Air Purifier", "Electric Geyser"];

  const FUEL_TIERS = ["None / EV", "Light <1L/day", "Moderate 1-3L/day", "Heavy 3L+/day"];
  const FUEL_TYPES = ["Petrol", "Diesel", "CNG", "LPG/Generator"];
  const COMMUTE_MODES = ["Walking / Cycling", "Two-Wheeler", "Car (AC)", "Metro / Train", "Bus / Auto", "Work from Home"];
  const COMMUTE_TIMINGS = ["Morning 7–10 AM", "Midday", "Evening 5–9 PM"];

  const OUTDOOR_ROUTINES = [
    "Morning Run / Jog",
    "Evening Walk",
    "Outdoor Sports / Gym",
    "School Drop-off / Kids Play",
    "Outdoor Field Work",
    "Mostly Indoors"
  ];
  const OUTDOOR_WINDOWS = ["Early Morning", "Afternoon", "Evening", "Flexible"];

  const HEALTH_CONDITIONS = [
    "Asthma / Wheezing",
    "Cold / Dust / Pollen Allergies",
    "Sinusitis / Chronic Cough",
    "COPD / Breathing Sensitivity",
    "Eye / Throat Irritation in Smog",
    "None of the above"
  ];

  function chipClass(active) {
    return active
      ? "bg-secondary text-on-secondary font-semibold border border-secondary shadow-xs"
      : "bg-surface-container-low text-on-surface border border-outline-variant/45 hover:bg-surface-container";
  }

  function renderChipGroup(opts, selectedVal, attrName, extraClass, isMulti) {
    const arr = Array.isArray(selectedVal) ? selectedVal : [selectedVal];
    return opts
      .map(function (opt) {
        const active = arr.indexOf(opt) >= 0;
        return `<button type="button" ${attrName}="${opt}" class="${extraClass} px-3.5 py-2 rounded-full font-label-sm text-[12px] transition-all cursor-pointer ${chipClass(active)}" aria-pressed="${active ? "true" : "false"}">${opt}</button>`;
      })
      .join("");
  }

  function buildStep1Html(p) {
    const elecIdx = Math.max(0, ELECTRICITY_TIERS.indexOf(p.dailyElectricityTier || "5-12 kWh/day"));
    return `
      <div class="flex flex-col gap-5">
        <div class="flex flex-col gap-2">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Household Family Size</span>
          <div class="grid grid-cols-4 gap-2">
            ${FAMILY_SIZE_TIERS.map(function (tier) {
              const active = (p.familySizeTier || "2-3") === tier;
              return `<button type="button" data-wiz-single="familySizeTier" data-val="${tier}" class="wiz-chip-btn py-2.5 rounded-xl font-label-md text-label-md transition-all ${chipClass(active)}">${tier}</button>`;
            }).join("")}
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Sensitive Age Groups Present</span>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label class="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/40 cursor-pointer">
              <span class="font-label-md text-label-md font-semibold text-on-surface">Children &lt;12</span>
              <input type="checkbox" data-wiz-bool="hasChildrenUnder12" ${p.hasChildrenUnder12 ? "checked" : ""} class="wiz-bool-cb w-4 h-4 accent-secondary rounded cursor-pointer" />
            </label>
            <label class="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/40 cursor-pointer">
              <span class="font-label-md text-label-md font-semibold text-on-surface">Seniors 60+</span>
              <input type="checkbox" data-wiz-bool="hasSeniorsOver60" ${p.hasSeniorsOver60 ? "checked" : ""} class="wiz-bool-cb w-4 h-4 accent-secondary rounded cursor-pointer" />
            </label>
          </div>
        </div>

        <div class="flex flex-col gap-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Daily Electricity Consumption</span>
            <span class="font-label-sm text-[12px] font-bold text-secondary">${ELECTRICITY_TIERS[elecIdx]}</span>
          </div>
          <input id="wiz-elec-slider" type="range" min="0" max="3" step="1" value="${elecIdx}" class="w-full h-2 bg-surface-container-high rounded-lg appearance-none cursor-pointer accent-secondary" />
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            ${ELECTRICITY_TIERS.map(function (et) {
              const active = (p.dailyElectricityTier || "5-12 kWh/day") === et;
              return `<button type="button" data-wiz-single="dailyElectricityTier" data-val="${et}" class="wiz-chip-btn py-2 px-2.5 rounded-xl font-label-sm text-[12px] transition-all ${chipClass(active)}">${et}</button>`;
            }).join("")}
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">High-Load Appliances Used</span>
          <div class="flex flex-wrap gap-2">
            ${renderChipGroup(APPLIANCE_OPTS, p.appliances || [], "data-wiz-multi=\"appliances\" data-val", "wiz-multi-btn", true)}
          </div>
        </div>
      </div>
    `;
  }

  function buildStep2Html(p) {
    return `
      <div class="flex flex-col gap-5">
        <div class="flex flex-col gap-2">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Daily Fuel Consumption (Transport &amp; Backup)</span>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            ${FUEL_TIERS.map(function (ft) {
              const active = (p.dailyFuelTier || "Light <1L/day") === ft;
              return `<button type="button" data-wiz-single="dailyFuelTier" data-val="${ft}" class="wiz-chip-btn py-2.5 px-2.5 rounded-xl font-label-sm text-[12px] transition-all ${chipClass(active)}">${ft}</button>`;
            }).join("")}
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Fuel Types</span>
          <div class="flex flex-wrap gap-2">
            ${renderChipGroup(FUEL_TYPES, p.fuelTypes || [], "data-wiz-multi=\"fuelTypes\" data-val", "wiz-multi-btn", true)}
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Primary Mode of Commute (Multi-select)</span>
          <div class="flex flex-wrap gap-2">
            ${renderChipGroup(COMMUTE_MODES, p.commuteModes || p.commute || [], "data-wiz-multi=\"commuteModes\" data-val", "wiz-multi-btn", true)}
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Daily Commute Timing</span>
          <div class="flex flex-wrap gap-2">
            ${renderChipGroup(COMMUTE_TIMINGS, p.commuteTiming || ["Morning 7–10 AM"], "data-wiz-multi=\"commuteTiming\" data-val", "wiz-multi-btn", true)}
          </div>
        </div>
      </div>
    `;
  }

  function buildStep3Html(p) {
    return `
      <div class="flex flex-col gap-5">
        <div class="flex flex-col gap-2">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Regular Outdoor Routines (Multi-select)</span>
          <div class="flex flex-wrap gap-2">
            ${renderChipGroup(OUTDOOR_ROUTINES, p.outdoorRoutines || ["Evening Walk"], "data-wiz-multi=\"outdoorRoutines\" data-val", "wiz-multi-btn", true)}
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Preferred Activity Window</span>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            ${OUTDOOR_WINDOWS.map(function (w) {
              const active = (p.preferredOutdoorWindow || "Evening") === w;
              return `<button type="button" data-wiz-single="preferredOutdoorWindow" data-val="${w}" class="wiz-chip-btn py-2.5 px-3 rounded-xl font-label-sm text-[12px] transition-all ${chipClass(active)}">${w}</button>`;
            }).join("")}
          </div>
        </div>
      </div>
    `;
  }

  function buildStep4Html(p) {
    return `
      <div class="flex flex-col gap-4">
        <div class="flex flex-col gap-2">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Health Conditions Related to High AQI (User &amp; Family)</span>
          <div class="flex flex-wrap gap-2">
            ${renderChipGroup(HEALTH_CONDITIONS, p.healthConditions || ["None of the above"], "data-wiz-health", "wiz-health-btn", true)}
          </div>
        </div>
        <p class="font-body-sm text-[12px] text-on-surface-variant bg-surface-container-low/80 px-3.5 py-2.5 rounded-xl flex items-center gap-2">
          <span class="material-symbols-outlined text-[16px] text-secondary shrink-0" aria-hidden="true">lock</span>
          <span>Used only to tailor your air-quality alerts and daily routines.</span>
        </p>
      </div>
    `;
  }

  function bindPersonalizationControls(container, rerender) {
    const { state, saveState } = window.VAYU_STATE;
    const p = state.profile;

    container.querySelectorAll(".wiz-chip-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const key = btn.getAttribute("data-wiz-single");
        const val = btn.getAttribute("data-val");
        if (key && val) {
          p[key] = val;
          saveState();
          rerender();
        }
      });
    });

    const elecSlider = container.querySelector("#wiz-elec-slider");
    if (elecSlider) {
      elecSlider.addEventListener("input", function () {
        const idx = parseInt(elecSlider.value, 10);
        if (ELECTRICITY_TIERS[idx]) {
          p.dailyElectricityTier = ELECTRICITY_TIERS[idx];
          saveState();
          rerender();
        }
      });
    }

    container.querySelectorAll(".wiz-bool-cb").forEach(function (cb) {
      cb.addEventListener("change", function () {
        const key = cb.getAttribute("data-wiz-bool");
        if (key) {
          p[key] = cb.checked;
          saveState();
        }
      });
    });

    container.querySelectorAll(".wiz-multi-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const key = btn.getAttribute("data-wiz-multi");
        const val = btn.getAttribute("data-val");
        if (!key || !val) return;
        const arr = (Array.isArray(p[key]) ? p[key] : []).slice();
        const idx = arr.indexOf(val);
        if (idx >= 0) {
          arr.splice(idx, 1);
        } else {
          arr.push(val);
        }
        if (key === "outdoorRoutines" && val === "Mostly Indoors" && arr.indexOf("Mostly Indoors") >= 0) {
          p[key] = ["Mostly Indoors"];
        } else if (key === "outdoorRoutines" && val !== "Mostly Indoors") {
          p[key] = arr.filter(function (x) { return x !== "Mostly Indoors"; });
        } else {
          p[key] = arr;
        }
        saveState();
        rerender();
      });
    });

    container.querySelectorAll(".wiz-health-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const val = btn.getAttribute("data-wiz-health");
        if (!val) return;
        let arr = (Array.isArray(p.healthConditions) ? p.healthConditions : []).slice();
        if (val === "None of the above") {
          arr = ["None of the above"];
        } else {
          arr = arr.filter(function (x) { return x !== "None of the above"; });
          const idx = arr.indexOf(val);
          if (idx >= 0) arr.splice(idx, 1);
          else arr.push(val);
          if (arr.length === 0) arr = ["None of the above"];
        }
        p.healthConditions = arr;
        saveState();
        rerender();
      });
    });
  }

  function completeWizardAndEnterDashboard() {
    const { state, setOnboarded, saveState } = window.VAYU_STATE;
    state.profile.onboardingCompleted = true;
    state.onboardingStep = 1;
    setOnboarded(true);
    saveState();
    if (window.VayuApp && window.VayuApp.syncHeader) {
      window.VayuApp.syncHeader();
    }
    window.location.hash = "#dashboard";
    if (window.VayuApp && window.VayuApp.showToast) {
      window.VayuApp.showToast("Personalized clean-air profile ready");
    }
  }

  function renderOnboardingWizard() {
    const container = document.getElementById("page-onboarding");
    if (!container) return;

    const { state } = window.VAYU_STATE;
    const p = state.profile;
    const step = Math.min(4, Math.max(1, state.onboardingStep || 1));

    const stepsMeta = [
      { title: "Household & Daily Energy Footprint", short: "Household", body: buildStep1Html(p) },
      { title: "Fuel Consumption & Commute Routine", short: "Commute", body: buildStep2Html(p) },
      { title: "Outdoor Activities", short: "Outdoor", body: buildStep3Html(p) },
      { title: "Respiratory & Pollution Sensitivity", short: "Sensitivity", body: buildStep4Html(p) }
    ];
    const current = stepsMeta[step - 1];

    const progressHtml = stepsMeta
      .map(function (s, idx) {
        const num = idx + 1;
        const done = num < step;
        const active = num === step;
        return `
          <button type="button" data-wiz-step="${num}" class="wiz-step-dot flex items-center gap-1.5 text-left focus:outline-none">
            <span class="w-7 h-7 rounded-full flex items-center justify-center font-label-sm text-[12px] ${done ? "bg-secondary-container text-on-secondary-container font-bold" : active ? "bg-secondary text-on-secondary font-bold" : "bg-surface-container-high text-on-surface-variant"}">${done ? "✓" : num}</span>
            <span class="hidden sm:inline font-label-sm text-[12px] ${active ? "text-on-surface font-semibold" : "text-on-surface-variant"}">${s.short}</span>
          </button>
        `;
      })
      .join('<div class="flex-1 h-[2px] bg-surface-container-high mx-1"></div>');

    container.innerHTML = `
      <div class="w-full max-w-2xl mx-auto flex flex-col gap-space-lg page-enter">
        <div class="flex items-center justify-between gap-2 px-1">
          <div class="flex items-center flex-1">${progressHtml}</div>
          <button id="wiz-skip-btn" type="button" class="ml-3 px-3 py-1 rounded-full font-label-sm text-[12px] font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low shrink-0">
            Skip for now
          </button>
        </div>

        <section class="w-full bg-surface-container-lowest rounded-2xl border border-outline-variant/45 shadow-sm p-space-lg sm:p-space-xl flex flex-col gap-5">
          <div class="flex flex-col gap-1">
            <span class="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-bold">Step ${step} of 4 · Personalize VayuWise</span>
            <h1 class="font-headline-md text-headline-md text-on-surface font-bold">${current.title}</h1>
          </div>

          ${current.body}

          <div class="flex items-center justify-between pt-4 border-t border-surface-container">
            <button id="wiz-back-btn" type="button" class="px-4 py-2 rounded-full font-label-md text-label-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low">
              ${step > 1 ? "← Back" : "← Sign in Options"}
            </button>
            <button id="wiz-next-btn" type="button" class="px-5 py-2.5 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90">
              ${step < 4 ? "Continue →" : "Finish & Open Dashboard →"}
            </button>
          </div>
        </section>
      </div>
    `;

    bindPersonalizationControls(container, renderOnboardingWizard);

    container.querySelectorAll(".wiz-step-dot").forEach(function (dot) {
      dot.addEventListener("click", function () {
        state.onboardingStep = parseInt(dot.getAttribute("data-wiz-step"), 10);
        renderOnboardingWizard();
      });
    });

    const skipBtn = document.getElementById("wiz-skip-btn");
    if (skipBtn) {
      skipBtn.addEventListener("click", completeWizardAndEnterDashboard);
    }

    const backBtn = document.getElementById("wiz-back-btn");
    if (backBtn) {
      backBtn.addEventListener("click", function () {
        if (step > 1) {
          state.onboardingStep = step - 1;
          renderOnboardingWizard();
        } else {
          window.location.hash = "#auth";
        }
      });
    }

    const nextBtn = document.getElementById("wiz-next-btn");
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        if (step < 4) {
          state.onboardingStep = step + 1;
          renderOnboardingWizard();
        } else {
          completeWizardAndEnterDashboard();
        }
      });
    }
  }

  function openMyProfileDialog(triggerEl, onSaved) {
    if (!window.VAYU_UI || !window.VAYU_STATE) return;
    const { state, saveState } = window.VAYU_STATE;
    const p = state.profile;
    let activeTab = 1;

    function buildDialogInner() {
      const tabs = [
        { id: 1, label: "Household & Energy" },
        { id: 2, label: "Fuel & Commute" },
        { id: 3, label: "Outdoor" },
        { id: 4, label: "Sensitivity" }
      ];
      const nav = tabs
        .map(function (t) {
          const active = t.id === activeTab;
          return `<button type="button" data-prof-tab="${t.id}" class="prof-dlg-tab px-3 py-1.5 rounded-full font-label-sm text-[12px] transition-colors ${active ? "bg-secondary text-on-secondary font-semibold" : "bg-surface-container-low text-on-surface-variant hover:text-on-surface"}">${t.label}</button>`;
        })
        .join("");
      const content =
        activeTab === 1
          ? buildStep1Html(p)
          : activeTab === 2
            ? buildStep2Html(p)
            : activeTab === 3
              ? buildStep3Html(p)
              : buildStep4Html(p);
      return `<div class="flex flex-col gap-4"><div class="flex flex-wrap gap-1.5">${nav}</div><div>${content}</div></div>`;
    }

    const dlg = window.VAYU_UI.openDialog({
      title: "My Footprint & Profile",
      subtitle: "Changes immediately recalibrate your hero advisory, routines & guides.",
      size: "lg",
      returnFocusTo: triggerEl,
      bodyHtml: buildDialogInner(),
      footerHtml: `<button id="dlg-prof-done-btn" type="button" class="px-5 py-2 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90">Done</button>`,
      onMount: function (ctx) {
        function wire() {
          ctx.bodyEl.querySelectorAll(".prof-dlg-tab").forEach(function (tabBtn) {
            tabBtn.addEventListener("click", function () {
              activeTab = parseInt(tabBtn.getAttribute("data-prof-tab"), 10);
              ctx.setBody(buildDialogInner());
              wire();
            });
          });
          bindPersonalizationControls(ctx.bodyEl, function () {
            ctx.setBody(buildDialogInner());
            wire();
            if (typeof onSaved === "function") onSaved();
          });
        }
        wire();
        const doneBtn = document.getElementById("dlg-prof-done-btn");
        if (doneBtn) {
          doneBtn.addEventListener("click", function () {
            p.onboardingCompleted = true;
            saveState();
            ctx.close();
            if (typeof onSaved === "function") onSaved();
            if (window.VayuApp && window.VayuApp.showToast) {
              window.VayuApp.showToast("Profile updated");
            }
          });
        }
      }
    });
    return dlg;
  }

  function renderHouseholdProfile(subRoute) {
    const container = document.getElementById("page-household-profile");
    if (!container) return;

    const { state, getCity, saveState } = window.VAYU_STATE;
    const city = getCity();
    const p = state.profile;

    if (subRoute === "location" || subRoute === "members" || subRoute === "routines") {
      const content =
        subRoute === "members"
          ? `${buildStep1Html(p)}<div class="pt-4 border-t border-surface-container">${buildStep4Html(p)}</div>`
          : `${buildStep2Html(p)}<div class="pt-4 border-t border-surface-container">${buildStep3Html(p)}</div>`;
      const esc = (window.VAYU_UI && window.VAYU_UI.escapeHtml) || function (x) { return String(x || ""); };
      const meta = {
        location: { crumb: "Location", title: "Monitoring Location", html: `<p class="font-body-sm text-body-sm text-on-surface-variant">Active monitoring station: <strong>${esc(city.name)}</strong>. Use the top location pill or button below to change stations.</p><button id="hh-open-station-btn" type="button" class="self-start px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-md font-semibold">Choose Monitoring Station</button>` },
        members: { crumb: "Household & Sensitivity", title: "Household & Health Sensitivity", html: content },
        routines: { crumb: "Fuel, Commute & Outdoor", title: "Fuel, Commute & Outdoor Routines", html: content }
      }[subRoute];

      container.innerHTML = `
        <div class="max-w-[880px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
          ${window.VAYU_UI.renderSubScreenHeader({
            parentHash: "#household-profile",
            breadcrumbs: [{ label: "My Profile", href: "#household-profile" }, { label: meta.crumb }],
            title: meta.title,
            subtitle: "Updates apply immediately across your personalized advisories."
          })}
          <section class="bg-surface-container-lowest rounded-xl p-space-lg flex flex-col gap-space-lg">
            ${meta.html}
            <div class="flex justify-end pt-2 border-t border-surface-container">
              <button id="hh-sub-done-btn" type="button" class="px-5 py-2 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90">Done &amp; Save</button>
            </div>
          </section>
        </div>
      `;
      window.VAYU_UI.bindSubScreenBackButtons(container, "#household-profile");
      bindPersonalizationControls(container, function () { renderHouseholdProfile(subRoute); });
      const stBtn = document.getElementById("hh-open-station-btn");
      if (stBtn) stBtn.addEventListener("click", function () { window.VayuApp.openStationDialog(stBtn); });
      const doneBtn = document.getElementById("hh-sub-done-btn");
      if (doneBtn) {
        doneBtn.addEventListener("click", function () {
          p.onboardingCompleted = true;
          saveState();
          window.location.hash = "#household-profile";
        });
      }
      return;
    }

    const cardsHtml = [
      window.VAYU_UI.renderSummaryCard({
        tag: "Household & Energy",
        badge: `${p.familySizeTier || "2-3"} Members`,
        title: `${p.dailyElectricityTier || "5-12 kWh/day"}`,
        summary: `${(p.appliances || []).join(", ") || "Standard home"} · ${p.hasChildrenUnder12 ? "Children <12 · " : ""}${p.hasSeniorsOver60 ? "Seniors 60+" : "Adult household"}`,
        href: "#household-profile/members",
        actionLabel: "Edit Household & Energy"
      }),
      window.VAYU_UI.renderSummaryCard({
        tag: "Fuel & Commute",
        badge: p.dailyFuelTier || "Light <1L/day",
        title: (p.commuteModes || p.commute || ["Metro"]).slice(0, 2).join(", "),
        summary: `Timing: ${(p.commuteTiming || ["Morning 7–10 AM"]).join(", ")} · Fuel: ${(p.fuelTypes || ["Petrol"]).join(", ")}`,
        href: "#household-profile/routines",
        actionLabel: "Edit Commute & Fuel"
      }),
      window.VAYU_UI.renderSummaryCard({
        tag: "Outdoor Routines",
        badge: p.preferredOutdoorWindow || "Evening",
        title: (p.outdoorRoutines || ["Evening Walk"]).slice(0, 2).join(", "),
        summary: `Preferred outdoor window: ${p.preferredOutdoorWindow || "Evening"}`,
        href: "#household-profile/routines",
        actionLabel: "Edit Outdoor Preferences"
      }),
      window.VAYU_UI.renderSummaryCard({
        tag: "Health Sensitivity",
        title: (p.healthConditions || ["None of the above"]).slice(0, 2).join(", "),
        summary: "Calibrates AQI alert thresholds, masks, and indoor air-sealing reminders.",
        href: "#household-profile/members",
        actionLabel: "Edit Sensitivity"
      })
    ].join("");

    container.innerHTML = `
      <div class="max-w-[960px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        <header class="flex flex-col sm:flex-row sm:items-end justify-between gap-space-md">
          <div class="flex items-start gap-3 min-w-0">
            ${window.VAYU_UI.renderBackIconButton("#dashboard", "Back")}
            <div class="flex flex-col gap-1 min-w-0">
              <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg font-bold text-on-surface tracking-tight">My Footprint &amp; Profile</h1>
              <p class="font-body-md text-body-md text-on-surface-variant">Manage your household size, electricity/fuel footprint, commute, outdoor habits, and respiratory sensitivities.</p>
            </div>
          </div>
          <a href="#onboarding" class="inline-flex items-center justify-center gap-1.5 px-space-lg py-2.5 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90 self-start sm:self-auto shrink-0">
            <span>Run 4-Step Wizard</span>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
          </a>
        </header>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-space-lg">${cardsHtml}</div>
      </div>
    `;
  }

  window.VAYU_PROFILE_MODAL = {
    openMyProfileDialog
  };
  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.onboarding = { render: renderOnboardingWizard };
  window.VAYU_PAGES["household-profile"] = { render: renderHouseholdProfile };
})(window);
