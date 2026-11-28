(function (window) {
  "use strict";

  function openAlertsSettingsDialog(state, saveState, triggerEl, onDone) {
    if (!window.VAYU_UI) return;
    const s = state.settings;

    window.VAYU_UI.openDialog({
      title: "Alert Thresholds & Digests",
      subtitle: "Configure smog warning triggers and schedule notices.",
      trackDirty: true,
      returnFocusTo: triggerEl,
      bodyHtml: `
        <div class="flex flex-col gap-4">
          <div class="flex flex-col gap-2">
            <div class="flex items-center justify-between">
              <span class="font-label-md font-semibold text-on-surface">Emergency Smog Threshold</span>
              <span id="settings-threshold-val" class="font-label-sm font-bold bg-secondary-container text-on-secondary-container px-3 py-0.5 rounded-full tabular-nums">AQI ${s.aqiAlertThreshold}+</span>
            </div>
            <input id="settings-threshold-slider" type="range" min="100" max="400" step="25" value="${s.aqiAlertThreshold}" class="w-full h-2 bg-surface-container-highest rounded-lg appearance-none cursor-pointer accent-secondary" />
            <div class="flex justify-between font-label-sm text-[11px] text-on-surface-variant tabular-nums">
              <span>100 Sensitive</span><span>200 Unhealthy</span><span>300 Hazardous</span><span>400 Severe</span>
            </div>
          </div>

          <label class="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container-low cursor-pointer">
            <div>
              <span class="font-label-md font-semibold text-on-surface block">Midday Clean-Window Alert</span>
              <span class="font-body-sm text-[12px] text-on-surface-variant">Notify when solar mixing opens safer outdoor pockets</span>
            </div>
            <input id="settings-clean-alert" type="checkbox" ${s.cleanWindowAlerts ? "checked" : ""} class="w-5 h-5 accent-secondary rounded cursor-pointer" />
          </label>

          <label class="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container-low cursor-pointer">
            <div>
              <span class="font-label-md font-semibold text-on-surface block">Morning Smog Brief Digest</span>
              <span class="font-body-sm text-[12px] text-on-surface-variant">7:30 AM commute &amp; school run summary</span>
            </div>
            <input id="settings-morning-brief" type="checkbox" ${s.morningBriefPush ? "checked" : ""} class="w-5 h-5 accent-secondary rounded cursor-pointer" />
          </label>
        </div>
      `,
      footerHtml: `<button id="dlg-save-alerts-btn" type="button" class="px-5 py-2 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90">Save Preferences</button>`,
      onMount: function (ctx) {
        const slider = document.getElementById("settings-threshold-slider");
        const valEl = document.getElementById("settings-threshold-val");
        if (slider && valEl) {
          slider.addEventListener("input", function () {
            valEl.textContent = "AQI " + slider.value + "+";
          });
        }
        const saveBtn = document.getElementById("dlg-save-alerts-btn");
        if (saveBtn) {
          saveBtn.addEventListener("click", function () {
            if (slider) s.aqiAlertThreshold = parseInt(slider.value, 10);
            const cEl = document.getElementById("settings-clean-alert");
            const mEl = document.getElementById("settings-morning-brief");
            if (cEl) s.cleanWindowAlerts = cEl.checked;
            if (mEl) s.morningBriefPush = mEl.checked;
            saveState();
            ctx.markClean();
            ctx.close();
            if (onDone) onDone();
            window.VayuApp.showToast("Alert preferences saved");
          });
        }
      }
    });
  }

  function openAppearanceDialog(state, saveState, triggerEl, onDone) {
    if (!window.VAYU_UI) return;
    window.VAYU_UI.openDialog({
      title: "Appearance & Measurement Units",
      subtitle: "Adjust color mode and pollutant concentration display.",
      size: "sm",
      returnFocusTo: triggerEl,
      bodyHtml: `
        <div class="flex flex-col gap-4">
          <div class="flex flex-col gap-2">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">Theme Mode</span>
            <div class="flex gap-2">
              ${[
                { id: "light", label: "Light" },
                { id: "dark", label: "Dark" }
              ].map(function (opt) {
                const active = state.theme === opt.id;
                return `<button type="button" data-theme-pick="${opt.id}" class="dlg-theme-btn flex-1 py-2 rounded-full font-label-md font-semibold ${active ? "bg-secondary text-on-secondary" : "bg-surface-container-low text-on-surface hover:bg-surface-container"}">${opt.label}</button>`;
              }).join("")}
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">Concentration Unit</span>
            <div class="flex gap-2">
              ${["µg/m³", "ppb eq."].map(function (unit) {
                const active = state.settings.concentrationUnit === unit;
                return `<button type="button" data-unit-pick="${unit}" class="dlg-unit-btn flex-1 py-2 rounded-full font-label-md font-semibold ${active ? "bg-secondary text-on-secondary" : "bg-surface-container-low text-on-surface hover:bg-surface-container"}">${unit}</button>`;
              }).join("")}
            </div>
          </div>
        </div>
      `,
      onMount: function (ctx) {
        ctx.bodyEl.querySelectorAll(".dlg-theme-btn").forEach(function (btn) {
          btn.addEventListener("click", function () {
            window.VayuApp.toggleTheme(btn.getAttribute("data-theme-pick"));
            ctx.close();
            if (onDone) onDone();
          });
        });
        ctx.bodyEl.querySelectorAll(".dlg-unit-btn").forEach(function (btn) {
          btn.addEventListener("click", function () {
            state.settings.concentrationUnit = btn.getAttribute("data-unit-pick");
            saveState();
            ctx.close();
            if (onDone) onDone();
            window.VayuApp.showToast("Concentration unit updated");
          });
        });
      }
    });
  }

  function renderAiEngineSubScreen(container) {
    const aiStatus = window.VAYU_AI ? window.VAYU_AI.getStatus() : null;
    const aiPrefs = aiStatus ? aiStatus.prefs : { preferredModel: "gemini-4-hydrogen", providerMode: "gemini-key", geminiApiKey: "" };
    const keyBadge = aiStatus && aiStatus.hasCustomKey
      ? "Browser Override Key Active"
      : aiStatus && aiStatus.hasEnvGeminiKey
        ? "Environment Key Active"
        : "API Key Missing";

    container.innerHTML = `
      <div class="max-w-[880px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        ${window.VAYU_UI.renderSubScreenHeader({
          parentHash: "#settings",
          breadcrumbs: [
            { label: "Settings", href: "#settings" },
            { label: "AI Agent" }
          ],
          title: "AI Agent · Gemini 4 Hydrogen",
          subtitle: "VayuWise uses Gemini 4 Hydrogen exclusively for live Copilot guidance, environmental briefs, and action planning.",
          rightHtml: `<span class="px-3 py-1 rounded-full font-label-sm text-label-sm font-semibold bg-secondary-container/60 text-on-secondary-container">${aiStatus && aiStatus.lastRun && aiStatus.lastRun.isLiveAi ? "Connected: Gemini 4 Hydrogen" : aiStatus && aiStatus.hasGeminiKey ? "Gemini 4 Hydrogen · Ready" : "API Key Required"}</span>`
        })}

        <section class="bg-surface-container-lowest rounded-xl p-space-lg flex flex-col gap-space-md">
          <div class="flex flex-wrap items-center justify-between gap-3 bg-surface-container-low p-space-md rounded-xl border border-secondary/25">
            <div class="flex flex-col gap-0.5">
              <span class="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-bold">Exclusive Model Locked</span>
              <span class="font-headline-sm text-headline-sm font-bold text-on-surface">Gemini 4 Hydrogen <span class="font-body-sm text-on-surface-variant font-normal">(gemini-4-hydrogen)</span></span>
              <span class="font-body-sm text-[12px] text-on-surface-variant">All Copilot replies, air briefs &amp; tailored plans route directly to Gemini 4 Hydrogen.</span>
            </div>
            <span class="px-3 py-1 rounded-full bg-secondary text-on-secondary font-label-sm text-[11px] font-bold shrink-0">${keyBadge}</span>
          </div>

          <div id="settings-gemini-key-box" class="flex flex-col gap-2 bg-surface-container-low p-space-md rounded-xl">
            <label for="settings-gemini-key" class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">Optional Browser Key Override</label>
            <div class="flex flex-col sm:flex-row gap-2">
              <input id="settings-gemini-key" type="password" value="${(aiPrefs.geminiApiKey || "").replace(/"/g, "&quot;")}" placeholder="${aiStatus && aiStatus.hasEnvGeminiKey ? "Environment key loaded automatically (leave blank or paste override)" : "Paste Gemini API key (AQ... / AIza...)"}" class="flex-1 bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary" />
              <button id="settings-clear-gemini-btn" type="button" class="px-4 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/60 text-on-surface-variant hover:text-on-surface font-label-sm text-label-sm font-semibold">Reset to Env Key</button>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span id="settings-ai-feedback" class="font-body-sm text-body-sm text-on-surface-variant">
              Test live Gemini 4 Hydrogen inference anytime.
            </span>
            <div class="flex items-center gap-2">
              <button id="settings-save-ai-btn" type="button" class="px-4 py-2 rounded-full bg-surface-container-high text-on-surface font-label-sm text-label-sm font-semibold">Save Key</button>
              <button id="settings-test-ai-btn" type="button" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold hover:opacity-90">
                <span class="material-symbols-outlined text-[16px]">bolt</span>
                <span>Test Gemini 4 Hydrogen</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    `;

    window.VAYU_UI.bindSubScreenBackButtons(container, "#settings");

    const geminiKeyEl = document.getElementById("settings-gemini-key");
    const clearGeminiBtn = document.getElementById("settings-clear-gemini-btn");
    const saveAiBtn = document.getElementById("settings-save-ai-btn");
    const testAiBtn = document.getElementById("settings-test-ai-btn");
    const aiFeedback = document.getElementById("settings-ai-feedback");

    function persistAiForm() {
      if (!window.VAYU_AI) return;
      window.VAYU_AI.savePrefs({
        geminiApiKey: geminiKeyEl ? geminiKeyEl.value.trim() : ""
      });
    }

    if (clearGeminiBtn && geminiKeyEl) {
      clearGeminiBtn.addEventListener("click", function () {
        geminiKeyEl.value = "";
        persistAiForm();
        renderAiEngineSubScreen(container);
        window.VayuApp.showToast("Using configured Gemini 4 Hydrogen environment key");
      });
    }
    if (saveAiBtn) {
      saveAiBtn.addEventListener("click", function () {
        persistAiForm();
        window.VayuApp.showToast("Gemini 4 Hydrogen key saved");
      });
    }
    if (testAiBtn && window.VAYU_AI) {
      testAiBtn.addEventListener("click", async function () {
        persistAiForm();
        testAiBtn.disabled = true;
        if (aiFeedback) aiFeedback.textContent = "Testing live Gemini 4 Hydrogen inference...";
        const res = await window.VAYU_AI.testConnection();
        testAiBtn.disabled = false;
        if (res.ok) {
          renderAiEngineSubScreen(container);
          const f = document.getElementById("settings-ai-feedback");
          if (f) f.textContent = `Verified live inference via ${res.label} (${res.model}).`;
          window.VayuApp.showToast("Connected to Gemini 4 Hydrogen");
        } else {
          if (aiFeedback) aiFeedback.textContent = res.error;
          window.VayuApp.showToast("Gemini 4 Hydrogen test failed");
        }
      });
    }
  }

  function render(subRoute) {
    const container = document.getElementById("page-settings");
    if (!container) return;

    const { state, saveState } = window.VAYU_STATE;
    const s = state.settings;
    const aiStatus = window.VAYU_AI ? window.VAYU_AI.getStatus() : null;

    if (subRoute === "ai-engine") {
      renderAiEngineSubScreen(container);
      return;
    }

    const aiSummaryText = aiStatus && aiStatus.lastRun && aiStatus.lastRun.isLiveAi
      ? `Connected via Gemini 4 Hydrogen`
      : aiStatus && aiStatus.hasGeminiKey
        ? `Gemini 4 Hydrogen · API Key active`
        : `Gemini 4 Hydrogen · Configure Key`;

    const cardsHtml = [
      window.VAYU_UI.renderSummaryCard({
        tag: "Intelligence",
        badge: "Gemini 4 Hydrogen",
        badgeClass: "bg-secondary-container text-on-secondary-container",
        title: "AI Agent & Engine",
        summary: aiSummaryText,
        href: "#settings/ai-engine",
        actionLabel: "Manage Key & Test Agent"
      }),
      window.VAYU_UI.renderSummaryCard({
        tag: "Notifications",
        badge: `AQI ${s.aqiAlertThreshold}+`,
        title: "Alert Thresholds & Digests",
        summary: `${s.cleanWindowAlerts ? "Clean-window" : "Silent"} & ${s.morningBriefPush ? "Morning brief" : "Manual"} digests active.`,
        actionLabel: "Edit Alert Thresholds",
        attrs: 'id="settings-alerts-card"'
      }),
      window.VAYU_UI.renderSummaryCard({
        tag: "Display",
        badge: state.theme === "dark" ? "Dark" : "Light",
        title: "Appearance & Units",
        summary: `${state.theme === "dark" ? "Dark" : "Neutral Light"} theme · ${s.concentrationUnit} particulate units.`,
        actionLabel: "Change Theme & Units",
        attrs: 'id="settings-display-card"'
      })
    ].join("");

    container.innerHTML = `
      <div class="max-w-[1040px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        <header class="flex flex-col sm:flex-row sm:items-end justify-between gap-space-md">
          <div class="flex flex-col gap-1">
            <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg text-on-surface font-bold tracking-tight">Settings</h1>
            <p class="font-body-md text-body-md text-on-surface-variant">Configure AI models, alert thresholds, and display units.</p>
          </div>
          <a href="#settings/ai-engine" class="inline-flex items-center justify-center gap-1.5 px-space-lg py-2.5 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90 self-start sm:self-auto shrink-0 shadow-xs">
            <span>Configure AI Model</span>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
          </a>
        </header>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-space-lg">${cardsHtml}</div>
      </div>
    `;

    const alertsCard = document.getElementById("settings-alerts-card");
    if (alertsCard) {
      alertsCard.addEventListener("click", function () {
        openAlertsSettingsDialog(state, saveState, alertsCard, function () { render(""); });
      });
    }
    const displayCard = document.getElementById("settings-display-card");
    if (displayCard) {
      displayCard.addEventListener("click", function () {
        openAppearanceDialog(state, saveState, displayCard, function () { render(""); });
      });
    }
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.settings = { render };
})(window);
