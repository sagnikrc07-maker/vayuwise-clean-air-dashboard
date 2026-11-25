(function (window) {
  "use strict";

  function renderView(targetId, isStandalone) {
    const container = document.getElementById(targetId);
    if (!container) return;

    const {
      state,
      getCity,
      getTelemetry,
      saveState
    } = window.VAYU_STATE;

    const city = getCity();
    const t = getTelemetry();
    const p = state.profile;
    const step = state.onboardingStep || 3;

    const commuteOptions = [
      { label: "Private Car", icon: "directions_car" },
      { label: "Two-Wheeler", icon: "two_wheeler" },
      { label: "Metro / Public Transit", icon: "subway" },
      { label: "Walking / Cycling", icon: "directions_bike" },
      { label: "Work From Home", icon: "home_work" }
    ];

    const homeTypes = ["Apartment", "Independent House"];
    const filtrationOpts = ["Natural Ventilation Only", "AC", "HEPA Purifier"];
    const sourceOpts = ["Gas Stove", "Induction", "Room Heater", "Incense / Candles"];
    const budgetOpts = [
      {
        title: "Zero-Cost Habits Only",
        desc: "Free daily routines & hacks"
      },
      {
        title: "Budget-Friendly Upgrades",
        desc: "Free + affordable swaps like masks/seals"
      },
      {
        title: "All Recommendations",
        desc: "Includes purifiers & appliances"
      }
    ];

    const sensitivityOpts = [
      "Senior: Asthma Sensitive",
      "Child: Allergies / Reactive Airways",
      "Pregnant / Cardiac Sensitive",
      "No Known Respiratory Condition"
    ];

    // Step indicator renderer
    function stepPill(num, label, extraBadge) {
      const done = num < step;
      const active = num === step;
      return `
        <li class="flex items-center gap-space-sm min-w-0 cursor-pointer onb-step-nav" data-step="${num}">
          <span class="w-7 h-7 rounded-full flex items-center justify-center shrink-0 font-label-sm text-label-sm ${
            done
              ? "bg-secondary-container text-on-secondary-container"
              : active
              ? "bg-primary-container text-on-primary"
              : "bg-surface-container-high text-on-surface-variant"
          }">
            ${
              done
                ? '<span class="material-symbols-outlined icon-filled text-[16px]">check</span>'
                : num
            }
          </span>
          <div class="flex items-center gap-space-sm min-w-0">
            <span class="font-label-md text-label-md truncate ${active ? "text-on-surface font-semibold" : "text-on-surface-variant"}">${label}</span>
            ${
              extraBadge
                ? `<span class="hidden sm:inline-flex items-center px-space-sm py-space-xs rounded-full bg-surface-container text-on-surface-variant font-label-sm text-label-sm shrink-0">${extraBadge}</span>`
                : ""
            }
          </div>
        </li>
      `;
    }

    let stepContentHtml = "";

    if (step === 1) {
      stepContentHtml = `
        <div class="flex flex-col gap-space-md">
          <div class="flex flex-col gap-space-xs">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Step 1 of 3 • Personalize Your Clean-Air Plan</span>
            <h1 class="font-headline-md text-headline-md text-on-surface">Select Monitoring Location</h1>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
            ${Object.values(window.VAYU_DATA.CITIES)
              .map(function (c) {
                const ct = state.simulateSevereSmog ? c.severe : c.baseline;
                const selected = c.id === state.cityId;
                return `
                  <button type="button" data-city-id="${c.id}" class="onb-city-card text-left p-space-md rounded-xl transition-all flex flex-col gap-1.5 ${
                    selected
                      ? "bg-primary-container text-on-primary shadow-sm"
                      : "bg-surface-container-low text-on-surface hover:bg-surface-container"
                  }">
                    <div class="flex items-center justify-between">
                      <span class="font-headline-sm text-headline-sm font-bold">${c.name}</span>
                      <span class="px-2 py-0.5 rounded-full font-label-sm text-label-sm font-bold tabular-nums ${
                        selected ? "bg-secondary-container text-on-secondary-container" : "bg-surface-container-lowest text-on-surface"
                      }">AQI ${ct.aqi}</span>
                    </div>
                    <span class="font-body-sm text-body-sm ${selected ? "text-inverse-primary" : "text-on-surface-variant"}">${c.station}</span>
                  </button>
                `;
              })
              .join("")}
          </div>
        </div>
      `;
    } else if (step === 2) {
      stepContentHtml = `
        <div class="flex flex-col gap-space-lg">
          <div class="flex flex-col gap-space-xs">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Step 2 of 3 • Personalize Your Clean-Air Plan</span>
            <h1 class="font-headline-md text-headline-md text-on-surface">Household &amp; Respiratory Health</h1>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
            ${[
              { key: "adults", label: "Adults (18–59)", icon: "person" },
              { key: "kids", label: "Children (<18)", icon: "child_care" },
              { key: "seniors", label: "Seniors (60+)", icon: "elderly" }
            ]
              .map(function (m) {
                const count = p[m.key] || 0;
                return `
                  <div class="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-3">
                    <div class="flex items-center gap-2 text-on-surface">
                      <span class="material-symbols-outlined text-[20px] text-secondary">${m.icon}</span>
                      <span class="font-label-md font-semibold">${m.label}</span>
                    </div>
                    <div class="flex items-center justify-between">
                      <button type="button" data-member="${m.key}" data-delta="-1" class="onb-count-btn w-8 h-8 rounded-full bg-surface-container-lowest text-on-surface hover:bg-surface-container font-bold">−</button>
                      <span class="font-headline-md font-bold text-on-surface tabular-nums">${count}</span>
                      <button type="button" data-member="${m.key}" data-delta="1" class="onb-count-btn w-8 h-8 rounded-full bg-surface-container-lowest text-on-surface hover:bg-surface-container font-bold">+</button>
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>

          <div class="flex flex-col gap-space-sm">
            <span class="font-headline-sm text-headline-sm text-on-surface">Primary Respiratory Sensitivity</span>
            <div class="flex flex-wrap gap-space-sm">
              ${sensitivityOpts
                .map(function (opt) {
                  const selected = p.sensitivity === opt;
                  return `
                    <button type="button" data-sensitivity="${opt}" class="onb-sens-btn px-space-md py-space-sm rounded-full font-label-md text-label-md transition-colors ${
                      selected
                        ? "bg-primary-container text-on-primary"
                        : "bg-surface-container-low text-on-surface hover:bg-surface-container"
                    }">
                      ${opt}
                    </button>
                  `;
                })
                .join("")}
            </div>
          </div>
        </div>
      `;
    } else {
      // Step 3: Home & Lifestyle Profile (exact mockup screen!)
      const summaryGroupText = [
        p.kids > 0 ? "Kids" : null,
        p.adults > 0 ? "Adults" : null,
        p.seniors > 0 ? "Seniors" : null
      ]
        .filter(Boolean)
        .join(", ");

      stepContentHtml = `
        <!-- Header & Compact Summary Bar -->
        <div class="flex flex-col gap-space-md">
          <div class="flex flex-col gap-space-xs">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Step 3 of 3 • Personalize Your Clean-Air Plan</span>
            <h1 class="font-headline-md text-headline-md text-on-surface">Home &amp; Lifestyle Profile</h1>
          </div>
          <div class="flex items-center justify-between gap-space-sm bg-surface-container-low rounded-lg px-space-md py-space-sm">
            <div class="flex items-center gap-space-sm min-w-0">
              <span class="material-symbols-outlined text-secondary text-[18px] shrink-0">verified_user</span>
              <p class="font-body-sm text-body-sm text-on-surface-variant truncate">
                <span class="text-on-surface font-medium">${city.name.replace(", IN", "")} (AQI ${t.aqi})</span> • Household: ${summaryGroupText || "Adults"} • ${p.sensitivity}
              </p>
            </div>
            <button id="onb-edit-summary-btn" class="font-label-sm text-label-sm text-on-surface hover:text-secondary transition-colors px-space-sm py-space-xs rounded-full bg-surface-container-lowest shadow-sm shrink-0" type="button">
              Edit
            </button>
          </div>
        </div>

        <!-- Section A: Primary Daily Commute -->
        <div class="flex flex-col gap-space-md">
          <div class="flex items-baseline justify-between gap-space-sm">
            <h2 class="font-headline-sm text-headline-sm text-on-surface">Primary Daily Commute</h2>
            <span class="font-label-sm text-label-sm text-on-surface-variant">Select all that apply</span>
          </div>
          <div class="flex flex-wrap gap-space-sm">
            ${commuteOptions
              .map(function (c) {
                const selected = (p.commute || []).indexOf(c.label) >= 0;
                return `
                  <button
                    class="onb-commute-btn flex items-center gap-space-sm px-space-md py-space-sm rounded-full transition-all duration-150 ${
                      selected
                        ? "bg-primary-container text-on-primary"
                        : "bg-surface-container-low text-on-surface hover:bg-surface-container"
                    }"
                    data-val="${c.label}"
                    data-selected="${selected}"
                    type="button"
                  >
                    <span class="material-symbols-outlined text-[18px]">${c.icon}</span>
                    <span class="font-label-md text-label-md">${c.label}</span>
                  </button>
                `;
              })
              .join("")}
          </div>
        </div>

        <!-- Section B: Home & Indoor Setup -->
        <div class="flex flex-col gap-space-md">
          <h2 class="font-headline-sm text-headline-sm text-on-surface">Home &amp; Indoor Setup</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
            <!-- Home Type -->
            <div class="flex flex-col gap-space-sm bg-surface-container-low rounded-lg p-space-md">
              <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Home Type</span>
              <div class="flex flex-wrap gap-space-sm">
                ${homeTypes
                  .map(function (ht) {
                    const selected = p.homeType === ht;
                    return `
                      <button
                        class="onb-hometype-btn px-space-md py-space-xs rounded-full font-label-md text-label-md transition-all duration-150 ${
                          selected
                            ? "bg-primary-container text-on-primary"
                            : "bg-surface-container-lowest text-on-surface hover:bg-surface-container"
                        }"
                        data-val="${ht}"
                        type="button"
                      >
                        ${ht}
                      </button>
                    `;
                  })
                  .join("")}
              </div>
            </div>

            <!-- Air Filtration -->
            <div class="flex flex-col gap-space-sm bg-surface-container-low rounded-lg p-space-md">
              <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Air Filtration</span>
              <div class="flex flex-wrap gap-space-sm">
                ${filtrationOpts
                  .map(function (fl) {
                    const selected = (p.filtration || []).indexOf(fl) >= 0;
                    return `
                      <button
                        class="onb-filtration-btn px-space-md py-space-xs rounded-full font-label-md text-label-md transition-all duration-150 ${
                          selected
                            ? "bg-primary-container text-on-primary"
                            : "bg-surface-container-lowest text-on-surface hover:bg-surface-container"
                        }"
                        data-val="${fl}"
                        type="button"
                      >
                        ${fl}
                      </button>
                    `;
                  })
                  .join("")}
              </div>
            </div>

            <!-- Cooking & Indoor Sources -->
            <div class="flex flex-col gap-space-sm bg-surface-container-low rounded-lg p-space-md md:col-span-2">
              <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Cooking &amp; Indoor Sources</span>
              <div class="flex flex-wrap gap-space-sm">
                ${sourceOpts
                  .map(function (src) {
                    const selected = (p.indoorSources || []).indexOf(src) >= 0;
                    return `
                      <button
                        class="onb-source-btn px-space-md py-space-xs rounded-full font-label-md text-label-md transition-all duration-150 ${
                          selected
                            ? "bg-primary-container text-on-primary"
                            : "bg-surface-container-lowest text-on-surface hover:bg-surface-container"
                        }"
                        data-val="${src}"
                        type="button"
                      >
                        ${src}
                      </button>
                    `;
                  })
                  .join("")}
              </div>
            </div>
          </div>
        </div>

        <!-- Section C: Recommendation Budget Preference -->
        <div class="flex flex-col gap-space-md">
          <h2 class="font-headline-sm text-headline-sm text-on-surface">Recommendation Budget Preference</h2>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-space-md">
            ${budgetOpts
              .map(function (b) {
                const selected = p.budget === b.title;
                return `
                  <button
                    class="onb-budget-btn radio-card text-left flex flex-col justify-between gap-space-sm p-space-md rounded-xl transition-all duration-150 ${
                      selected
                        ? "bg-primary-container text-on-primary shadow-sm"
                        : "bg-surface-container-low text-on-surface hover:bg-surface-container"
                    }"
                    data-val="${b.title}"
                    type="button"
                  >
                    <div class="flex items-center justify-between w-full">
                      <span class="font-label-md text-label-md font-semibold">${b.title}</span>
                      <span class="radio-dot w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                        selected ? "bg-secondary-container" : "bg-surface-container-highest"
                      }">
                        ${selected ? '<span class="w-2 h-2 rounded-full bg-on-secondary-container"></span>' : ""}
                      </span>
                    </div>
                    <p class="font-body-sm text-body-sm ${selected ? "text-inverse-primary" : "text-on-surface-variant"}">${b.desc}</p>
                  </button>
                `;
              })
              .join("")}
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="${isStandalone ? "" : "py-space-xl px-space-md sm:px-space-lg"} flex flex-col w-full page-enter">
        <div class="w-full max-w-3xl mx-auto flex flex-col gap-space-lg">
          <!-- 1. Horizontal 3-Step Progress Indicator -->
          <nav aria-label="Onboarding Progress" class="w-full px-space-sm">
            <ol class="flex items-center justify-between gap-space-sm">
              ${stepPill(1, "Location", city.name)}
              <div class="flex-1 h-[2px] ${step > 1 ? "bg-secondary-container" : "bg-surface-container-high"} mx-space-xs"></div>
              ${stepPill(2, "Household &amp; Health", "")}
              <div class="flex-1 h-[2px] ${step > 2 ? "bg-secondary-container" : "bg-surface-container-high"} mx-space-xs"></div>
              ${stepPill(3, "Home &amp; Lifestyle", "")}
            </ol>
          </nav>

          <!-- 2. Main Centered Setup Card -->
          <section class="w-full bg-surface-container-lowest rounded-xl shadow-sm p-space-lg md:p-space-xl flex flex-col gap-space-xl">
            ${stepContentHtml}

            <!-- 3. Clean Card Footer -->
            <div class="flex items-center justify-between pt-space-md border-t border-surface-container">
              <button id="onb-back-btn" class="flex items-center gap-space-xs px-space-md py-space-sm rounded-full font-label-md text-label-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors" type="button">
                <span>← Back</span>
              </button>
              <button id="onb-next-btn" class="flex items-center gap-space-sm px-space-lg py-space-sm rounded-full bg-primary-container text-on-primary font-label-md text-label-md hover:bg-primary transition-colors shadow-sm" type="button">
                <span>${step < 3 ? "Continue →" : "Generate My Clean-Air Plan →"}</span>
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

    // Step indicator clicks
    container.querySelectorAll(".onb-step-nav").forEach(function (el) {
      el.addEventListener("click", function () {
        state.onboardingStep = parseInt(el.getAttribute("data-step"), 10);
        rerenderBoth();
      });
    });

    // Summary Edit button
    const editBtn = document.getElementById("onb-edit-summary-btn");
    if (editBtn) {
      editBtn.addEventListener("click", function () {
        state.onboardingStep = 2;
        rerenderBoth();
      });
    }

    // Step 1 city cards
    container.querySelectorAll(".onb-city-card").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.cityId = btn.getAttribute("data-city-id");
        state.selectedNeighborhood = "All";
        saveState();
        rerenderBoth();
      });
    });

    // Step 2 household steppers & sensitivities
    container.querySelectorAll(".onb-count-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const key = btn.getAttribute("data-member");
        const delta = parseInt(btn.getAttribute("data-delta"), 10);
        const min = key === "adults" ? 1 : 0;
        p[key] = Math.max(min, Math.min(8, (p[key] || 0) + delta));
        saveState();
        rerenderBoth();
      });
    });

    container.querySelectorAll(".onb-sens-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        p.sensitivity = btn.getAttribute("data-sensitivity");
        saveState();
        rerenderBoth();
      });
    });

    // Step 3 multi/single/radio controls
    function toggleArrayValue(arr, val) {
      const copy = (arr || []).slice();
      const idx = copy.indexOf(val);
      if (idx >= 0) {
        if (copy.length > 1) copy.splice(idx, 1);
      } else {
        copy.push(val);
      }
      return copy;
    }

    container.querySelectorAll(".onb-commute-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        p.commute = toggleArrayValue(p.commute, btn.getAttribute("data-val"));
        saveState();
        rerenderBoth();
      });
    });

    container.querySelectorAll(".onb-hometype-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        p.homeType = btn.getAttribute("data-val");
        saveState();
        rerenderBoth();
      });
    });

    container.querySelectorAll(".onb-filtration-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        p.filtration = toggleArrayValue(p.filtration, btn.getAttribute("data-val"));
        saveState();
        rerenderBoth();
      });
    });

    container.querySelectorAll(".onb-source-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        p.indoorSources = toggleArrayValue(p.indoorSources, btn.getAttribute("data-val"));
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

    // Back / Continue CTA
    const backBtn = document.getElementById("onb-back-btn");
    if (backBtn) {
      backBtn.addEventListener("click", function () {
        if (step > 1) {
          state.onboardingStep = step - 1;
          rerenderBoth();
        } else {
          window.location.hash = "#dashboard";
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
          state.onboardingStep = 3;
          saveState();
          window.location.hash = "#action-plan";
          window.VayuApp.showToast("Personalized clean-air plan updated for your household");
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
