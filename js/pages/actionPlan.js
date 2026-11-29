(function (window) {
  "use strict";

  let pendingAiSuggestions = [];
  let aiFocusQuery = "";
  let isGeneratingAiPlans = false;
  let lastAiPlanMeta = null;

  function categoryTagLabel(cat) {
    if (cat === "indoor") return "Indoor Hack";
    if (cat === "routines") return "Low-Emission Routine";
    if (cat === "alternatives") return "Clean Alternative";
    return "Clean-Air Action";
  }

  function openActionDetailsDialog(item, city, triggerEl, onMutate) {
    if (!window.VAYU_UI) return;
    const esc = window.VAYU_UI.escapeHtml || function (x) { return String(x || ""); };
    const { isActionDone, toggleActionDone, removeCustomAction } = window.VAYU_STATE;
    const checked = isActionDone(item.id);
    const directImpact =
      item.directImpactHeadline ||
      `${item.impactBadge}${item.co2Kg ? ` (${item.co2Kg} kg CO₂e saved)` : ""}`;

    const bodyHtml = `
      <div class="flex flex-wrap items-center gap-2">
        <span class="px-2.5 py-0.5 rounded-full bg-secondary-container/60 text-on-secondary-container font-label-sm text-[11px] font-semibold">${esc(categoryTagLabel(item.category))}</span>
        <span class="px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-sm text-[11px] font-medium">${esc(item.cost)}</span>
        <span class="px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-sm text-[11px] font-medium capitalize">${esc(item.timeBlock)}</span>
      </div>

      <p class="font-body-md text-body-md text-on-surface leading-relaxed">
        <strong class="text-on-surface">Why for ${esc(city.shortName)}:</strong> ${esc(item.why)}
      </p>

      <div class="p-3.5 rounded-xl bg-secondary-container/25 border border-secondary/20 flex flex-col gap-1">
        <span class="font-label-md text-label-md font-bold text-on-secondary-container">Direct Impact of Your Choice</span>
        <span class="font-body-sm text-body-sm text-on-surface">${esc(directImpact)}</span>
        ${item.directImpactDetail ? `<span class="font-body-sm text-[12px] text-on-surface-variant">${esc(item.directImpactDetail)}</span>` : ""}
      </div>
    `;

    const footerHtml = `
      ${item.isCustom
        ? `<button id="dlg-delete-action-btn" type="button" class="px-4 py-2 rounded-full bg-surface-container-low text-error font-label-sm text-label-sm font-semibold hover:bg-error-container/40">Remove Custom Plan</button>`
        : ""
      }
      <button id="dlg-toggle-done-btn" type="button" class="px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold hover:opacity-90">
        ${checked ? "Unmark Completed" : "Mark Done Today"}
      </button>
    `;

    window.VAYU_UI.openDialog({
      title: item.title,
      subtitle: item.topic,
      returnFocusTo: triggerEl,
      bodyHtml,
      footerHtml,
      onMount: function (ctx) {
        const toggleBtn = document.getElementById("dlg-toggle-done-btn");
        if (toggleBtn) {
          toggleBtn.addEventListener("click", function () {
            toggleActionDone(item.id);
            ctx.close();
            if (onMutate) onMutate();
            window.VayuApp.showToast(isActionDone(item.id) ? "Marked done · Direct impact updated" : "Moved back to active tasks");
          });
        }
        const delBtn = document.getElementById("dlg-delete-action-btn");
        if (delBtn) {
          delBtn.addEventListener("click", function () {
            removeCustomAction(item.id);
            ctx.close();
            if (onMutate) onMutate();
            window.VayuApp.showToast("Custom action removed");
          });
        }
      }
    });
  }

  function openCustomPlanDialog(city, t, triggerEl, onCreated) {
    if (!window.VAYU_UI) return;
    const { addCustomAction } = window.VAYU_STATE;

    const bodyHtml = `
      <form id="dlg-custom-action-form" class="flex flex-col gap-3.5">
        <div class="flex flex-col gap-1">
          <label for="ap-custom-title" class="font-label-sm text-label-sm text-on-surface-variant font-semibold">Action Title</label>
          <input id="ap-custom-title" required type="text" placeholder="e.g. Boil drinking water in covered electric kettle instead of gas" class="w-full bg-surface-container-low border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div class="flex flex-col gap-1">
            <label for="ap-custom-cat" class="font-label-sm text-label-sm text-on-surface-variant font-semibold">Category</label>
            <select id="ap-custom-cat" class="w-full bg-surface-container-low border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary">
              <option value="indoor">Indoor Air Hack</option>
              <option value="routines">Low-Emission Routine</option>
              <option value="alternatives">Clean Alternative</option>
            </select>
          </div>
          <div class="flex flex-col gap-1">
            <label for="ap-custom-time" class="font-label-sm text-label-sm text-on-surface-variant font-semibold">Time Block</label>
            <select id="ap-custom-time" class="w-full bg-surface-container-low border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary">
              <option value="morning">Morning</option>
              <option value="midday">Midday</option>
              <option value="evening">Evening</option>
            </select>
          </div>
          <div class="flex flex-col gap-1">
            <label for="ap-custom-cost" class="font-label-sm text-label-sm text-on-surface-variant font-semibold">Cost Tier</label>
            <select id="ap-custom-cost" class="w-full bg-surface-container-low border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary">
              <option value="Free">Free</option>
              <option value="Low Cost">Low Cost</option>
              <option value="Upgrade">Upgrade</option>
            </select>
          </div>
        </div>
        <div class="flex flex-col gap-1">
          <label for="ap-custom-impact" class="font-label-sm text-label-sm text-on-surface-variant font-semibold">Direct Impact Summary</label>
          <input id="ap-custom-impact" type="text" placeholder="e.g. Cuts kitchen NO₂ & avoids ~0.8 kg CO₂e/day" class="w-full bg-surface-container-low border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary" />
        </div>
      </form>
    `;

    window.VAYU_UI.openDialog({
      title: `Create Custom Action Plan`,
      subtitle: `Tailored to ${city.shortName} (${t.aqi != null ? "Live AQI " + t.aqi : "Telemetry"})`,
      trackDirty: true,
      returnFocusTo: triggerEl,
      bodyHtml,
      footerHtml: `<button type="submit" form="dlg-custom-action-form" class="px-5 py-2 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90">Save Custom Plan</button>`,
      onMount: function (ctx) {
        const form = document.getElementById("dlg-custom-action-form");
        if (form) {
          form.addEventListener("submit", function (e) {
            e.preventDefault();
            const title = (document.getElementById("ap-custom-title").value || "").trim();
            if (!title) return;
            const cat = document.getElementById("ap-custom-cat").value;
            const timeBlock = document.getElementById("ap-custom-time").value;
            const cost = document.getElementById("ap-custom-cost").value;
            const impactVal = (document.getElementById("ap-custom-impact").value || "").trim() || "Reduces household emissions & particulate exposure";
            addCustomAction({
              title,
              category: cat,
              timeBlock,
              cost,
              topic: categoryTagLabel(cat),
              why: `Custom plan created for ${city.shortName} (${t.aqi != null ? "AQI " + t.aqi : "live conditions"}).`,
              directImpactHeadline: impactVal,
              impactBadge: impactVal.slice(0, 40),
              co2Kg: cat === "routines" ? 1.2 : 0.6,
              pm25ReductionPct: cat === "indoor" ? 16 : 10,
              cleanAirHrs: 1.5,
              isCustom: true
            });
            ctx.markClean();
            ctx.close();
            if (onCreated) onCreated();
            window.VayuApp.showToast("Custom action plan saved");
          });
        }
      }
    });
  }

  function openHouseholdContextDialog(city, t, state, triggerEl) {
    if (!window.VAYU_UI) return;
    const { getHouseholdCount, getCommuteShortLabel } = window.VAYU_STATE;
    const hasPurifier = (state.profile.filtration || []).includes("HEPA Purifier");
    const coreShield = hasPurifier
      ? `Run your HEPA Purifier in sealed rooms after dusk and restrict window opening strictly to ${t.cleanWindowRange}.`
      : `Without a HEPA purifier, Indoor Air Quality Hacks are your highest-leverage protection—seal bedroom door gaps tonight, wet-mop floors, and ventilate only during ${t.cleanWindowRange}.`;

    window.VAYU_UI.openDialog({
      title: "Household Context & Core Shield",
      subtitle: `${city.name} · Tailored plan variables`,
      returnFocusTo: triggerEl,
      bodyHtml: `
        <div class="p-3.5 rounded-xl bg-secondary-container/25 border border-secondary/25">
          <span class="font-label-sm text-label-sm uppercase tracking-wider font-bold text-on-secondary-container">Primary Indoor Air Shield</span>
          <p class="font-body-sm text-body-sm text-on-surface mt-1 leading-relaxed">${coreShield}</p>
        </div>
        <div class="grid grid-cols-2 gap-2.5 text-body-sm">
          <div class="p-3 rounded-xl bg-surface-container-low"><span class="font-label-sm text-[11px] text-on-surface-variant block">Members</span><strong>${getHouseholdCount()}</strong></div>
          <div class="p-3 rounded-xl bg-surface-container-low"><span class="font-label-sm text-[11px] text-on-surface-variant block">Primary Commute</span><strong>${getCommuteShortLabel()}</strong></div>
          <div class="p-3 rounded-xl bg-surface-container-low"><span class="font-label-sm text-[11px] text-on-surface-variant block">Fuel / Energy Habits</span><strong>${window.VAYU_STATE.getAllEnergyFossilRoutines().length} logged</strong></div>
          <div class="p-3 rounded-xl bg-surface-container-low"><span class="font-label-sm text-[11px] text-on-surface-variant block">Sensitivity</span><strong>${state.profile.sensitivity}</strong></div>
        </div>
      `,
      footerHtml: `<a href="#household-profile" id="dlg-ap-hh-link" class="px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold hover:opacity-90">Edit Household Profile →</a>`,
      onMount: function (ctx) {
        const lnk = document.getElementById("dlg-ap-hh-link");
        if (lnk) lnk.addEventListener("click", ctx.close);
      }
    });
  }

  function openArticleReaderDialog(art, triggerEl) {
    if (!window.VAYU_UI || !art) return;
    const esc = window.VAYU_UI.escapeHtml || function (x) { return String(x || ""); };
    const sectionsHtml = (art.sections || [])
      .map(function (sec) {
        return `
          <div class="flex flex-col gap-1">
            <h4 class="font-label-md text-label-md font-bold text-on-surface">${esc(sec.heading)}</h4>
            <p class="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">${esc(sec.body)}</p>
          </div>
        `;
      })
      .join("");
    window.VAYU_UI.openDialog({
      title: art.title,
      subtitle: `${art.tag} · ${art.readTime}`,
      size: "lg",
      returnFocusTo: triggerEl,
      bodyHtml: `
        <div class="flex flex-col gap-4 page-enter">
          <div class="p-3.5 rounded-xl bg-secondary-container/45 border border-secondary/20">
            <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-secondary-container block mb-1">Key Takeaway</span>
            <p class="font-body-sm text-body-sm font-medium text-on-surface leading-relaxed">${esc(art.takeaway)}</p>
          </div>
          <div class="flex flex-col gap-3.5">${sectionsHtml}</div>
        </div>
      `,
      footerHtml: `<button id="dlg-art-close-btn" type="button" class="px-4 py-2 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold">Close</button>`,
      onMount: function (ctx) {
        const cBtn = document.getElementById("dlg-art-close-btn");
        if (cBtn) cBtn.addEventListener("click", ctx.close);
      }
    });
  }

  function renderScheduleSubScreen(container, allItems, city, t, state) {
    const { isActionDone, toggleActionDone, saveState } = window.VAYU_STATE;
    const costFilters = ["All", "Free", "Low Cost", "Upgrade"];
    const filtered = allItems.filter(function (i) {
      const tabMatch = state.actionTab === "all" || i.category === state.actionTab;
      const costMatch = state.actionCostFilter === "All" || i.cost === state.actionCostFilter;
      return tabMatch && costMatch;
    });

    const blocks = [
      { key: "morning", title: "Morning • Peak Inversion & Commute", time: "7:00 AM – 11:30 AM" },
      { key: "midday", title: "Midday • Cleanest Dispersion Window", time: t.cleanWindowRange },
      { key: "evening", title: "Evening • Indoor Shield & Cooking Peak", time: "5:30 PM – 10:00 PM" }
    ];

    const sectionsHtml = blocks
      .map(function (b) {
        const list = filtered.filter(function (i) { return i.timeBlock === b.key; });
        if (list.length === 0) return "";
        return `
          <div class="flex flex-col gap-space-sm">
            <div class="flex items-center justify-between gap-2">
              <h2 class="font-headline-sm text-headline-sm font-bold text-on-surface">${b.title}</h2>
              <span class="px-2.5 py-0.5 rounded-full bg-surface-container font-label-sm text-[11px] text-on-surface-variant">${b.time}</span>
            </div>
            <div class="flex flex-col gap-2.5">
              ${list.map(function (item) {
                const esc = (window.VAYU_UI && window.VAYU_UI.escapeHtml) || function (x) { return String(x || ""); };
                const done = isActionDone(item.id);
                return `
                  <div class="bg-surface-container-lowest rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="flex items-start gap-3 min-w-0">
                      <input type="checkbox" ${done ? "checked" : ""} data-action-id="${esc(item.id)}" class="action-toggle-cb mt-1 w-5 h-5 accent-secondary rounded cursor-pointer shrink-0" />
                      <div class="flex flex-col gap-0.5 min-w-0">
                        <span class="font-label-sm text-[11px] text-secondary font-semibold">${esc(categoryTagLabel(item.category))} · ${esc(item.cost)}</span>
                        <span class="font-headline-sm text-headline-sm font-semibold ${done ? "line-through text-on-surface-variant" : "text-on-surface"}">${esc(item.title)}</span>
                        <span class="font-body-sm text-body-sm text-on-surface-variant">${esc(item.directImpactHeadline || item.impactBadge)}</span>
                      </div>
                    </div>
                    <button type="button" data-detail-id="${esc(item.id)}" class="action-detail-btn shrink-0 px-3.5 py-1.5 rounded-full bg-surface-container-low text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container">
                      View Details
                    </button>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="max-w-[980px] mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        ${window.VAYU_UI.renderSubScreenHeader({
          parentHash: "#action-plan",
          breadcrumbs: [
            { label: "Actions", href: "#action-plan" },
            { label: "Full Day Schedule" }
          ],
          title: "Full Day Clean-Air Schedule",
          subtitle: `${filtered.length} tailored plans across morning, midday clean window, and evening.`
        })}

        <div class="flex flex-wrap items-center gap-1.5">
          ${costFilters.map(function (cost) {
            const active = state.actionCostFilter === cost;
            return `<button type="button" data-cost="${cost}" class="action-cost-btn px-3 py-1.5 rounded-full font-label-sm text-label-sm ${active ? "bg-secondary text-on-secondary font-semibold" : "bg-surface-container-lowest text-on-surface-variant hover:text-on-surface"}">${cost}</button>`;
          }).join("")}
        </div>

        <div class="flex flex-col gap-space-lg">
          ${sectionsHtml || `<div class="p-8 rounded-xl bg-surface-container-lowest text-center text-on-surface-variant font-body-sm">No plans match this filter.</div>`}
        </div>
      </div>
    `;

    window.VAYU_UI.bindSubScreenBackButtons(container, "#action-plan");
    container.querySelectorAll(".action-cost-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.actionCostFilter = btn.getAttribute("data-cost");
        saveState();
        render("schedule");
      });
    });
    container.querySelectorAll(".action-toggle-cb").forEach(function (cb) {
      cb.addEventListener("change", function () {
        const aid = cb.getAttribute("data-action-id");
        toggleActionDone(aid);
        render("schedule");
        window.VayuApp.showToast(isActionDone(aid) ? "Marked done · Direct impact updated" : "Unmarked");
      });
    });
    container.querySelectorAll(".action-detail-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const aid = btn.getAttribute("data-detail-id");
        const found = allItems.find(function (i) { return i.id === aid; });
        if (found) openActionDetailsDialog(found, city, btn, function () { render("schedule"); });
      });
    });
  }

  function renderAiSuggestionsSubScreen(container, city, t, state) {
    const { addCustomAction } = window.VAYU_STATE;
    const esc = (window.VAYU_UI && window.VAYU_UI.escapeHtml) || function (x) { return String(x || ""); };
    const aiStatus = window.VAYU_AI ? window.VAYU_AI.getStatus() : null;
    const modelLabel = lastAiPlanMeta ? lastAiPlanMeta.label : (aiStatus ? aiStatus.activeTargetLabel : "Telemetry");

    async function runGen() {
      if (isGeneratingAiPlans || !window.VAYU_RECO) return;
      const fallback = window.VAYU_RECO.generateAiSuggestions(aiFocusQuery, city, t, state.profile);
      if (!window.VAYU_AI) {
        pendingAiSuggestions = fallback;
        render("ai-suggestions");
        return;
      }
      isGeneratingAiPlans = true;
      render("ai-suggestions");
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
        render("ai-suggestions");
      }
    }

    if (!isGeneratingAiPlans && pendingAiSuggestions.length === 0 && window.VAYU_RECO) {
      runGen();
    }

    container.innerHTML = `
      <div class="max-w-[880px] mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        ${window.VAYU_UI.renderSubScreenHeader({
          parentHash: "#action-plan",
          breadcrumbs: [
            { label: "Actions", href: "#action-plan" },
            { label: "AI Suggestion Plans" }
          ],
          title: "AI Suggestion Plans",
          subtitle: `Generate tailored Indoor Hacks, Low-Emission Routines & Alternatives for ${esc(city.shortName)} (${t.aqi != null ? "AQI " + t.aqi : "Live"}).`,
          rightHtml: `<span class="px-3 py-1 rounded-full bg-secondary-container/60 text-on-secondary-container font-label-sm text-label-sm font-semibold">${esc(modelLabel)}</span>`
        })}

        <section class="bg-surface-container-lowest rounded-xl p-space-lg flex flex-col gap-space-md">
          <div class="flex flex-col sm:flex-row gap-2">
            <input id="ap-ai-focus" type="text" value="${esc(aiFocusQuery)}" placeholder="Optional focus (e.g. evening cooking, bedroom sleep, school run)..." class="flex-1 bg-surface-container-low border border-outline-variant/60 rounded-full px-4 py-2.5 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary" />
            <button id="ap-ai-gen-btn" type="button" ${isGeneratingAiPlans ? "disabled" : ""} class="px-5 py-2.5 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90 disabled:opacity-60 shrink-0">
              ${isGeneratingAiPlans ? "Generating..." : "Generate 3 Plans"}
            </button>
          </div>

          ${isGeneratingAiPlans
            ? `<div class="p-4 rounded-xl bg-surface-container-low flex items-center gap-3 text-on-surface-variant font-body-sm"><span class="material-symbols-outlined text-secondary animate-spin">progress_activity</span><span>Crafting tailored plans with ${esc(modelLabel)}...</span></div>`
            : pendingAiSuggestions.length > 0
              ? `
                <div class="flex flex-col gap-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-label-sm text-label-sm text-on-surface-variant">Suggested plans ready to add:</span>
                    <button id="ap-add-all-ai-btn" type="button" class="px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label-sm text-[11px] font-semibold">Add All ${pendingAiSuggestions.length} to Plan</button>
                  </div>
                  ${pendingAiSuggestions.map(function (sg, idx) {
                    return `
                      <div class="p-4 rounded-xl bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div class="flex flex-col gap-0.5 min-w-0">
                          <span class="font-label-sm text-[11px] font-bold text-secondary">${esc(categoryTagLabel(sg.category))}</span>
                          <span class="font-headline-sm text-headline-sm font-semibold text-on-surface">${esc(sg.title)}</span>
                          <span class="font-body-sm text-body-sm text-on-surface-variant">${esc(sg.directImpactHeadline)}</span>
                        </div>
                        <button type="button" data-ai-idx="${idx}" class="ap-add-ai-item-btn shrink-0 px-3.5 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/60 text-on-surface font-label-sm text-label-sm font-semibold hover:bg-secondary hover:text-on-secondary transition-colors">
                          + Add Plan
                        </button>
                      </div>
                    `;
                  }).join("")}
                </div>
              `
              : ""
          }
        </section>
      </div>
    `;

    window.VAYU_UI.bindSubScreenBackButtons(container, "#action-plan");
    const focusEl = document.getElementById("ap-ai-focus");
    if (focusEl) focusEl.addEventListener("input", function () { aiFocusQuery = focusEl.value; });
    const genBtn = document.getElementById("ap-ai-gen-btn");
    if (genBtn) genBtn.addEventListener("click", runGen);
    container.querySelectorAll(".ap-add-ai-item-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = parseInt(btn.getAttribute("data-ai-idx"), 10);
        const sg = pendingAiSuggestions[idx];
        if (!sg) return;
        addCustomAction(sg);
        pendingAiSuggestions.splice(idx, 1);
        render("ai-suggestions");
        window.VayuApp.showToast("Added to Today's Clean-Air Plan");
      });
    });
    const addAllBtn = document.getElementById("ap-add-all-ai-btn");
    if (addAllBtn) {
      addAllBtn.addEventListener("click", function () {
        pendingAiSuggestions.forEach(function (sg) { addCustomAction(sg); });
        pendingAiSuggestions = [];
        window.VayuApp.showToast("Added all AI plans");
        window.location.hash = "#action-plan";
      });
    }
  }

  function render(subRoute) {
    const container = document.getElementById("page-action-plan");
    if (!container) return;

    const {
      state,
      getCity,
      getTelemetry,
      isActionDone,
      toggleActionDone,
      saveState
    } = window.VAYU_STATE;

    const city = getCity();
    const t = getTelemetry();
    const isPersonalized = Boolean(state.profile.onboardingCompleted);

    const tailoredItems = window.VAYU_RECO
      ? window.VAYU_RECO.getTailoredActions(city, t, state.profile)
      : window.VAYU_DATA.ACTION_PLAN_ITEMS;
    const allItems = tailoredItems.concat(state.customActions || []);

    if (subRoute === "schedule") {
      renderScheduleSubScreen(container, allItems, city, t, state);
      return;
    }
    if (subRoute === "ai-suggestions") {
      renderAiSuggestionsSubScreen(container, city, t, state);
      return;
    }

    const completedTasks = allItems.filter(function (item) { return isActionDone(item.id); }).length;
    const percentage = allItems.length > 0 ? Math.round((completedTasks / allItems.length) * 100) : 0;

    const filteredItems = allItems.filter(function (item) {
      return state.actionTab === "all" || item.category === state.actionTab;
    });

    // Keep main view clean: show up to 6 highlights on main screen, linking full list to sub-screen
    const visibleItems = filteredItems.slice(0, 6);
    const hasMore = filteredItems.length > 6;

    const tabs = [
      { id: "all", label: "All Plans" },
      { id: "indoor", label: "Indoor Hacks" },
      { id: "routines", label: "Routines" },
      { id: "alternatives", label: "Alternatives" }
    ];

    const articles = window.VAYU_RECO
      ? window.VAYU_RECO.getCuratedArticles(city, t, state.profile, isPersonalized)
      : [];
    const esc = (window.VAYU_UI && window.VAYU_UI.escapeHtml) || function (x) { return String(x || ""); };

    const articlesHtml = articles
      .map(function (art, idx) {
        return `
          <button type="button" data-ap-article-idx="${idx}" class="ap-article-card vayu-sweep-card group bg-surface-container-lowest/92 border border-outline-variant/45 rounded-2xl p-space-lg text-left flex flex-col gap-2 shadow-[0_2px_8px_rgba(0,0,0,0.03)] focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary">
            <div class="flex items-center justify-between gap-2 w-full">
              <span class="font-label-sm text-[11px] font-bold uppercase tracking-wider text-secondary">${esc(art.tag)}</span>
              <span class="font-label-sm text-[11px] text-on-surface-variant">${esc(art.readTime)}</span>
            </div>
            <h3 class="vayu-invert-title font-headline-sm text-headline-sm font-bold text-on-surface leading-snug transition-colors">${esc(art.title)}</h3>
            <p class="vayu-invert-sub font-body-sm text-body-sm text-on-surface-variant leading-relaxed line-clamp-2 transition-colors">${esc(art.summary)}</p>
            <span class="inline-flex items-center gap-1 font-label-sm text-label-sm font-semibold text-secondary pt-1 mt-auto">
              <span>Read Guide</span>
              <span class="vayu-arrow-cue material-symbols-outlined text-[15px]" aria-hidden="true">arrow_outward</span>
            </span>
          </button>
        `;
      })
      .join("");

    const cardsHtml = visibleItems
      .map(function (item) {
        const checked = isActionDone(item.id);
        return `
          <div class="bg-surface-container-lowest rounded-xl p-space-lg flex flex-col gap-space-sm justify-between" data-card-id="${esc(item.id)}">
            <div class="flex items-start justify-between gap-2">
              <span class="font-label-sm text-[11px] font-semibold uppercase tracking-wider text-secondary">${esc(categoryTagLabel(item.category))}</span>
              <input
                type="checkbox"
                ${checked ? "checked" : ""}
                aria-label="Mark ${esc(item.title)} done"
                data-action-id="${esc(item.id)}"
                class="action-toggle-cb w-5 h-5 accent-secondary rounded cursor-pointer shrink-0"
              />
            </div>
            <h2 class="font-headline-sm text-headline-sm font-bold leading-snug ${checked ? "line-through text-on-surface-variant opacity-70" : "text-on-surface"}">
              ${esc(item.title)}
            </h2>
            <p class="font-body-sm text-body-sm text-on-surface-variant line-clamp-2">
              ${esc(item.directImpactHeadline || item.impactBadge)}
            </p>
            <button type="button" data-detail-id="${esc(item.id)}" class="action-detail-btn inline-flex items-center gap-1 font-label-sm text-label-sm font-semibold text-secondary hover:underline mt-auto pt-1 self-start">
              <span>View Why &amp; Impact</span>
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
            </button>
          </div>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="max-w-[1200px] w-full mx-auto px-space-md sm:px-space-lg pt-4 sm:pt-6 pb-space-xl flex flex-col gap-space-lg page-enter">
        <header class="flex flex-col sm:flex-row sm:items-end justify-between gap-space-md">
          <div class="flex items-start gap-3 min-w-0">
            ${window.VAYU_UI.renderBackIconButton("#dashboard", "Back")}
            <div class="flex flex-col gap-1 min-w-0">
              <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg font-bold text-on-surface tracking-tight">
                Suggestive Routines &amp; Hacks
              </h1>
              <p class="font-body-md text-body-md text-on-surface-variant">
                <strong class="text-on-surface tabular-nums">${completedTasks} of ${allItems.length}</strong> completed (${percentage}%) · ${city.shortName}${!isPersonalized ? ` · <a href="#household-profile" class="text-secondary font-semibold hover:underline">Personalize profile</a>` : ""}
              </p>
            </div>
          </div>

          <button id="ap-custom-toggle-btn" type="button" class="inline-flex items-center justify-center gap-1.5 px-space-lg py-2.5 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90 transition-opacity self-start sm:self-auto shrink-0 shadow-xs">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
            <span>Add Custom Plan</span>
          </button>
        </header>

        <div class="flex flex-wrap items-center justify-between gap-space-sm">
          <div class="flex flex-wrap items-center gap-1 bg-surface-container-low p-1 rounded-full">
            ${tabs.map(function (tab) {
              const active = state.actionTab === tab.id;
              return `<button type="button" data-tab="${tab.id}" class="action-tab-btn px-3.5 py-1.5 rounded-full font-label-sm text-label-sm transition-colors ${active ? "bg-surface-container-lowest text-on-surface font-semibold shadow-xs" : "text-on-surface-variant hover:text-on-surface"}">${tab.label}</button>`;
            }).join("")}
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <button id="ap-context-dlg-btn" type="button" class="inline-flex items-center gap-1 font-label-sm text-label-sm font-semibold text-on-surface-variant hover:text-on-surface">
              <span>View Household Context</span>
            </button>
            <a href="#action-plan/ai-suggestions" class="inline-flex items-center gap-1 font-label-sm text-label-sm font-semibold text-secondary hover:underline">
              <span>Generate AI Plans</span>
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
            </a>
            <a href="#action-plan/schedule" class="inline-flex items-center gap-1 font-label-sm text-label-sm font-semibold text-secondary hover:underline">
              <span>View Full Schedule (${allItems.length})</span>
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
            </a>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-lg">
          ${cardsHtml || `<div class="md:col-span-3 p-8 rounded-xl bg-surface-container-lowest text-center font-body-sm text-on-surface-variant">No plans match this category.</div>`}
        </div>

        ${hasMore
          ? `<div class="flex justify-center pt-1">
               <a href="#action-plan/schedule" class="px-5 py-2 rounded-full bg-surface-container-lowest border border-outline-variant/60 font-label-md text-label-md font-semibold text-on-surface hover:bg-surface-container-low transition-colors">
                 View All ${filteredItems.length} Scheduled Plans →
               </a>
             </div>`
          : ""
        }

        <!-- Articles & Guides under Suggestive Routines & Hacks -->
        <section id="ap-articles-section" class="flex flex-col gap-space-md pt-space-md border-t border-outline-variant/25">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div class="flex flex-col gap-0.5">
              <h2 class="font-headline-md text-headline-md font-bold text-on-surface tracking-tight">Articles &amp; Guides</h2>
              <p class="font-body-sm text-body-sm text-on-surface-variant">
                ${isPersonalized ? "Curated clean-air reading around your household & respiratory profile" : "Essential air-quality science and smog protection guides"}
              </p>
            </div>
            <span class="px-3 py-1 rounded-full bg-surface-container-low font-label-sm text-[11px] font-semibold text-on-surface-variant self-start sm:self-auto shrink-0">${articles.length} Guides</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-space-md">${articlesHtml}</div>
        </section>
      </div>
    `;

    const customBtn = document.getElementById("ap-custom-toggle-btn");
    if (customBtn) {
      customBtn.addEventListener("click", function () {
        openCustomPlanDialog(city, t, customBtn, function () { render(""); });
      });
    }

    const ctxBtn = document.getElementById("ap-context-dlg-btn");
    if (ctxBtn) {
      ctxBtn.addEventListener("click", function () {
        openHouseholdContextDialog(city, t, state, ctxBtn);
      });
    }

    container.querySelectorAll(".action-tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.actionTab = btn.getAttribute("data-tab");
        saveState();
        render("");
      });
    });

    container.querySelectorAll(".action-toggle-cb").forEach(function (cb) {
      cb.addEventListener("change", function () {
        const actionId = cb.getAttribute("data-action-id");
        toggleActionDone(actionId);
        render("");
        window.VayuApp.showToast(isActionDone(actionId) ? "Marked done · Direct impact updated" : "Moved back to active tasks");
      });
    });

    container.querySelectorAll(".action-detail-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const aid = btn.getAttribute("data-detail-id");
        const found = allItems.find(function (i) { return i.id === aid; });
        if (found) openActionDetailsDialog(found, city, btn, function () { render(""); });
      });
    });

    container.querySelectorAll(".ap-article-card").forEach(function (card) {
      card.addEventListener("click", function () {
        const idx = parseInt(card.getAttribute("data-ap-article-idx"), 10);
        if (articles[idx]) openArticleReaderDialog(articles[idx], card);
      });
    });
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES["action-plan"] = { render };
})(window);
