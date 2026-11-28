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
    const aiPrefs = aiStatus ? aiStatus.prefs : { preferredModel: "auto", providerMode: "auto", geminiApiKey: "", openaiBaseUrl: "https://api.openai.com/v1", openaiModel: "gpt-4.1", openaiApiKey: "" };
    const modelOptionsHtml = (aiStatus ? aiStatus.catalog : [])
      .map(function (m) {
        return `<option value="${m.id}" ${aiPrefs.preferredModel === m.id ? "selected" : ""}>${m.label}</option>`;
      })
      .join("");

    container.innerHTML = `
      <div class="max-w-[880px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        ${window.VAYU_UI.renderSubScreenHeader({
          parentHash: "#settings",
          breadcrumbs: [
            { label: "Settings", href: "#settings" },
            { label: "AI Model & Engine" }
          ],
          title: "AI Model & Engine",
          subtitle: "Defaults to frontier Gemini 4 Carbon with automatic fallback across Gemini 4 Neon, Hydrogen & 2.5 Flash.",
          rightHtml: `<span class="px-3 py-1 rounded-full font-label-sm text-label-sm font-semibold bg-secondary-container/60 text-on-secondary-container">${aiStatus && aiStatus.lastRun && aiStatus.lastRun.isLiveAi ? "Connected: " + aiStatus.lastRun.label : aiStatus && aiStatus.hasGeminiKey ? "Gemini Key Ready" : "Standby / Local Fallback"}</span>`
        })}

        <section class="bg-surface-container-lowest rounded-xl p-space-lg flex flex-col gap-space-md">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-space-md">
            <div class="flex flex-col gap-1.5 bg-surface-container-low p-space-md rounded-xl">
              <label for="settings-ai-model" class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">Frontier AI Model Tier</label>
              <select id="settings-ai-model" class="w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary">${modelOptionsHtml}</select>
              <span class="font-body-sm text-[12px] text-on-surface-variant">"Auto Best" selects the strongest enabled model.</span>
            </div>

            <div class="flex flex-col gap-1.5 bg-surface-container-low p-space-md rounded-xl">
              <label for="settings-ai-provider" class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">AI Provider Route</label>
              <select id="settings-ai-provider" class="w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary">
                <option value="auto" ${aiPrefs.providerMode === "auto" ? "selected" : ""}>Auto (API Key → Firebase AI → Fallback)</option>
                <option value="gemini-key" ${aiPrefs.providerMode === "gemini-key" ? "selected" : ""}>Google AI Studio (Gemini API Key)</option>
                <option value="firebase-ai" ${aiPrefs.providerMode === "firebase-ai" ? "selected" : ""}>Firebase AI Logic SDK (No separate key)</option>
                <option value="openai-compat" ${aiPrefs.providerMode === "openai-compat" ? "selected" : ""}>OpenAI / OpenRouter / Custom</option>
              </select>
              <span class="font-body-sm text-[12px] text-on-surface-variant">Credentials remain strictly in browser storage.</span>
            </div>
          </div>

          <div id="settings-gemini-key-box" class="${aiPrefs.providerMode === "openai-compat" ? "hidden" : ""} flex flex-col gap-2 bg-surface-container-low p-space-md rounded-xl">
            <label for="settings-gemini-key" class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">Optional Google AI Studio Gemini API Key</label>
            <div class="flex flex-col sm:flex-row gap-2">
              <input id="settings-gemini-key" type="password" value="${(aiPrefs.geminiApiKey || "").replace(/"/g, "&quot;")}" placeholder="Paste AIza... key from aistudio.google.com" class="flex-1 bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary" />
              <button id="settings-clear-gemini-btn" type="button" class="px-4 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/60 text-on-surface-variant hover:text-on-surface font-label-sm text-label-sm font-semibold">Clear</button>
            </div>
          </div>

          <div id="settings-openai-box" class="${aiPrefs.providerMode === "openai-compat" ? "" : "hidden"} grid grid-cols-1 sm:grid-cols-3 gap-2 bg-surface-container-low p-space-md rounded-xl">
            <div class="flex flex-col gap-1">
              <label for="settings-openai-url" class="font-label-sm text-label-sm font-semibold text-on-surface-variant">Base URL</label>
              <input id="settings-openai-url" type="text" value="${(aiPrefs.openaiBaseUrl || "https://api.openai.com/v1").replace(/"/g, "&quot;")}" class="bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary" />
            </div>
            <div class="flex flex-col gap-1">
              <label for="settings-openai-model" class="font-label-sm text-label-sm font-semibold text-on-surface-variant">Model Name</label>
              <input id="settings-openai-model" type="text" value="${(aiPrefs.openaiModel || "gpt-4.1").replace(/"/g, "&quot;")}" class="bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary" />
            </div>
            <div class="flex flex-col gap-1">
              <label for="settings-openai-key" class="font-label-sm text-label-sm font-semibold text-on-surface-variant">API Key</label>
              <input id="settings-openai-key" type="password" value="${(aiPrefs.openaiApiKey || "").replace(/"/g, "&quot;")}" placeholder="sk-..." class="bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-secondary" />
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span id="settings-ai-feedback" class="font-body-sm text-body-sm text-on-surface-variant">
              ${aiStatus && aiStatus.firebaseAiDisabledReason ? aiStatus.firebaseAiDisabledReason : "Save preferences or verify live AI inference."}
            </span>
            <div class="flex items-center gap-2">
              <button id="settings-save-ai-btn" type="button" class="px-4 py-2 rounded-full bg-surface-container-high text-on-surface font-label-sm text-label-sm font-semibold">Save Settings</button>
              <button id="settings-test-ai-btn" type="button" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold hover:opacity-90">
                <span class="material-symbols-outlined text-[16px]">bolt</span>
                <span>Save &amp; Test AI</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    `;

    window.VAYU_UI.bindSubScreenBackButtons(container, "#settings");

    const aiModelSel = document.getElementById("settings-ai-model");
    const aiProviderSel = document.getElementById("settings-ai-provider");
    const geminiBox = document.getElementById("settings-gemini-key-box");
    const openaiBox = document.getElementById("settings-openai-box");
    const geminiKeyEl = document.getElementById("settings-gemini-key");
    const clearGeminiBtn = document.getElementById("settings-clear-gemini-btn");
    const openaiUrlEl = document.getElementById("settings-openai-url");
    const openaiModelEl = document.getElementById("settings-openai-model");
    const openaiKeyEl = document.getElementById("settings-openai-key");
    const saveAiBtn = document.getElementById("settings-save-ai-btn");
    const testAiBtn = document.getElementById("settings-test-ai-btn");
    const aiFeedback = document.getElementById("settings-ai-feedback");

    function persistAiForm() {
      if (!window.VAYU_AI) return;
      window.VAYU_AI.savePrefs({
        preferredModel: aiModelSel ? aiModelSel.value : "auto",
        providerMode: aiProviderSel ? aiProviderSel.value : "auto",
        geminiApiKey: geminiKeyEl ? geminiKeyEl.value.trim() : "",
        openaiBaseUrl: openaiUrlEl ? openaiUrlEl.value.trim() : "https://api.openai.com/v1",
        openaiModel: openaiModelEl ? openaiModelEl.value.trim() : "gpt-4.1",
        openaiApiKey: openaiKeyEl ? openaiKeyEl.value.trim() : ""
      });
    }

    if (aiProviderSel) {
      aiProviderSel.addEventListener("change", function () {
        const isOpenAi = aiProviderSel.value === "openai-compat";
        if (geminiBox) geminiBox.classList.toggle("hidden", isOpenAi);
        if (openaiBox) openaiBox.classList.toggle("hidden", !isOpenAi);
        persistAiForm();
      });
    }
    if (aiModelSel) aiModelSel.addEventListener("change", persistAiForm);
    if (clearGeminiBtn && geminiKeyEl) {
      clearGeminiBtn.addEventListener("click", function () {
        geminiKeyEl.value = "";
        persistAiForm();
        window.VayuApp.showToast("Cleared local Gemini API key");
      });
    }
    if (saveAiBtn) {
      saveAiBtn.addEventListener("click", function () {
        persistAiForm();
        window.VayuApp.showToast("AI engine settings saved");
      });
    }
    if (testAiBtn && window.VAYU_AI) {
      testAiBtn.addEventListener("click", async function () {
        persistAiForm();
        testAiBtn.disabled = true;
        if (aiFeedback) aiFeedback.textContent = "Testing live model connectivity...";
        const res = await window.VAYU_AI.testConnection();
        testAiBtn.disabled = false;
        if (res.ok) {
          renderAiEngineSubScreen(container);
          const f = document.getElementById("settings-ai-feedback");
          if (f) f.textContent = `Verified live inference via ${res.label} (${res.model}).`;
          window.VayuApp.showToast(`Connected to ${res.label}`);
        } else {
          if (aiFeedback) aiFeedback.textContent = res.error;
          window.VayuApp.showToast("Live AI test failed");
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
      ? `Connected via ${aiStatus.lastRun.label}`
      : aiStatus && aiStatus.hasGeminiKey
        ? `${aiStatus.activeTargetLabel} · API Key ready`
        : `${aiStatus ? aiStatus.activeTargetLabel : "Auto Best"} · Fallback / Standby`;

    const cardsHtml = [
      window.VAYU_UI.renderSummaryCard({
        tag: "Intelligence",
        badge: aiStatus ? aiStatus.activeTargetLabel : "Gemini 4",
        badgeClass: "bg-secondary-container text-on-secondary-container",
        title: "AI Model & Engine",
        summary: aiSummaryText,
        href: "#settings/ai-engine",
        actionLabel: "Configure AI Model & Keys"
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
