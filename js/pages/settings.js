(function (window) {
  "use strict";

  function render() {
    const container = document.getElementById("page-settings");
    if (!container) return;

    const { state, saveState } = window.VAYU_STATE;
    const s = state.settings;
    const aiStatus = window.VAYU_AI ? window.VAYU_AI.getStatus() : null;
    const aiPrefs = aiStatus ? aiStatus.prefs : { preferredModel: "auto", providerMode: "auto", geminiApiKey: "", openaiBaseUrl: "https://api.openai.com/v1", openaiModel: "gpt-4.1", openaiApiKey: "" };
    const modelOptionsHtml = (aiStatus ? aiStatus.catalog : [])
      .map(function (m) {
        const selected = aiPrefs.preferredModel === m.id ? "selected" : "";
        return `<option value="${m.id}" ${selected}>${m.label}</option>`;
      })
      .join("");

    container.innerHTML = `
      <div class="max-w-[960px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-xl page-enter">
        <header class="flex flex-col gap-space-xs">
          <span class="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-semibold">Preferences &amp; Telemetry</span>
          <h1 class="font-headline-lg text-headline-lg text-on-surface font-bold">Settings</h1>
          <p class="font-body-md text-body-md text-on-surface-variant">
            Configure AI intelligence models, atmospheric alert thresholds, appearance, and measurement standards.
          </p>
        </header>

        <section class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-surface-container pb-space-md">
            <div class="flex flex-col gap-0.5">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-[20px] text-secondary">neurology</span>
                <h2 class="font-headline-sm text-headline-sm font-bold text-on-surface">AI Model &amp; Engine</h2>
              </div>
              <p class="font-body-sm text-body-sm text-on-surface-variant">
                Defaults to frontier Gemini 4 Carbon with automatic fallback across Gemini 4 Neon, Hydrogen, and 2.5 Flash.
              </p>
            </div>
            <span id="settings-ai-status-pill" class="px-3 py-1 rounded-full font-label-sm text-label-sm font-semibold ${aiStatus && aiStatus.lastRun && aiStatus.lastRun.isLiveAi ? "bg-secondary-container text-on-secondary-container" : aiStatus && aiStatus.hasLivePath ? "bg-surface-container-high text-on-surface" : "bg-surface-container-low text-on-surface-variant"}">
              ${aiStatus && aiStatus.lastRun && aiStatus.lastRun.isLiveAi
        ? "Connected: " + aiStatus.lastRun.label
        : aiStatus && aiStatus.hasGeminiKey
          ? "Gemini API Key Ready"
          : aiStatus && aiStatus.hasFirebaseApp
            ? "Firebase AI Logic Standby"
            : "Local Telemetry Protocol"}
            </span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-space-md">
            <div class="flex flex-col gap-1.5 bg-surface-container-low p-space-md rounded-xl">
              <label for="settings-ai-model" class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">Frontier AI Model Tier</label>
              <select id="settings-ai-model" class="w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary">
                ${modelOptionsHtml}
              </select>
              <span class="font-body-sm text-[12px] text-on-surface-variant">
                "Auto Best" automatically selects the highest-tier model unlocked for your key/project.
              </span>
            </div>

            <div class="flex flex-col gap-1.5 bg-surface-container-low p-space-md rounded-xl">
              <label for="settings-ai-provider" class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">AI Provider Route</label>
              <select id="settings-ai-provider" class="w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary">
                <option value="auto" ${aiPrefs.providerMode === "auto" ? "selected" : ""}>Auto (API Key → Firebase AI → Fallback)</option>
                <option value="gemini-key" ${aiPrefs.providerMode === "gemini-key" ? "selected" : ""}>Google AI Studio (Gemini API Key)</option>
                <option value="firebase-ai" ${aiPrefs.providerMode === "firebase-ai" ? "selected" : ""}>Firebase AI Logic SDK (No separate key)</option>
                <option value="openai-compat" ${aiPrefs.providerMode === "openai-compat" ? "selected" : ""}>OpenAI / OpenRouter / Custom</option>
              </select>
              <span class="font-body-sm text-[12px] text-on-surface-variant">
                Credentials stay strictly in your local browser storage and are never synced publicly.
              </span>
            </div>
          </div>

          <div id="settings-gemini-key-box" class="${aiPrefs.providerMode === "openai-compat" ? "hidden" : ""} flex flex-col gap-2 bg-surface-container-low p-space-md rounded-xl">
            <label for="settings-gemini-key" class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">Optional Google AI Studio Gemini API Key (Stored Locally Only)</label>
            <div class="flex flex-col sm:flex-row gap-2">
              <input id="settings-gemini-key" type="password" value="${(aiPrefs.geminiApiKey || "").replace(/"/g, "&quot;")}" placeholder="Paste AIza... key from aistudio.google.com (leave empty to use Firebase AI Logic)" class="flex-1 bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary" />
              <button id="settings-clear-gemini-btn" type="button" class="px-4 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/60 text-on-surface-variant hover:text-on-surface font-label-sm text-label-sm font-semibold">Clear</button>
            </div>
          </div>

          <div id="settings-openai-box" class="${aiPrefs.providerMode === "openai-compat" ? "" : "hidden"} grid grid-cols-1 sm:grid-cols-3 gap-2 bg-surface-container-low p-space-md rounded-xl">
            <div class="flex flex-col gap-1">
              <label for="settings-openai-url" class="font-label-sm text-label-sm font-semibold text-on-surface-variant">Base URL</label>
              <input id="settings-openai-url" type="text" value="${(aiPrefs.openaiBaseUrl || "https://api.openai.com/v1").replace(/"/g, "&quot;")}" class="bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary" />
            </div>
            <div class="flex flex-col gap-1">
              <label for="settings-openai-model" class="font-label-sm text-label-sm font-semibold text-on-surface-variant">Model Name</label>
              <input id="settings-openai-model" type="text" value="${(aiPrefs.openaiModel || "gpt-4.1").replace(/"/g, "&quot;")}" placeholder="gpt-4.1 / claude-sonnet-4" class="bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary" />
            </div>
            <div class="flex flex-col gap-1">
              <label for="settings-openai-key" class="font-label-sm text-label-sm font-semibold text-on-surface-variant">API Key</label>
              <input id="settings-openai-key" type="password" value="${(aiPrefs.openaiApiKey || "").replace(/"/g, "&quot;")}" placeholder="sk-..." class="bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary" />
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span id="settings-ai-feedback" class="font-body-sm text-body-sm text-on-surface-variant">
              ${aiStatus && aiStatus.firebaseAiDisabledReason ? aiStatus.firebaseAiDisabledReason : "Save preferences or test live AI inference directly."}
            </span>
            <div class="flex items-center gap-2">
              <button id="settings-save-ai-btn" type="button" class="px-4 py-2 rounded-full bg-surface-container-high text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container transition-colors">Save Model Settings</button>
              <button id="settings-test-ai-btn" type="button" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-semibold hover:opacity-90 transition-opacity">
                <span class="material-symbols-outlined text-[16px]">bolt</span>
                <span>Save &amp; Test AI</span>
              </button>
            </div>
          </div>
        </section>

        <section class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-lg">
          <div class="flex flex-col gap-space-xs border-b border-surface-container pb-space-md">
            <h2 class="font-headline-sm text-headline-sm font-bold text-on-surface">Alert Thresholds &amp; Notifications</h2>
            <p class="font-body-sm text-body-sm text-on-surface-variant">Receive calm, timely warnings before ground inversions lock particulates.</p>
          </div>

          <div class="flex flex-col gap-space-sm">
            <div class="flex items-center justify-between">
              <span class="font-label-md text-label-md font-semibold text-on-surface">Emergency Smog Alert Threshold</span>
              <span id="settings-threshold-val" class="font-label-md font-bold bg-surface-container-high text-on-surface px-3 py-1 rounded-full tabular-nums">AQI ${s.aqiAlertThreshold}+</span>
            </div>
            <input id="settings-threshold-slider" type="range" min="100" max="400" step="25" value="${s.aqiAlertThreshold}" class="w-full h-2 bg-surface-container-highest rounded-lg appearance-none cursor-pointer accent-primary" />
            <div class="flex justify-between font-label-sm text-label-sm text-on-surface-variant tabular-nums">
              <span>100 (Sensitive)</span>
              <span>200 (Unhealthy)</span>
              <span>300 (Hazardous)</span>
              <span>400 (Severe)</span>
            </div>
          </div>

          <div class="flex flex-col gap-space-md pt-space-xs">
            <label class="flex items-center justify-between gap-space-md p-space-md rounded-xl bg-surface-container-low cursor-pointer">
              <div class="flex flex-col">
                <span class="font-label-md font-semibold text-on-surface">Midday Clean-Window Alert</span>
                <span class="font-body-sm text-body-sm text-on-surface-variant">Notify when convective solar mixing opens safe outdoor pockets</span>
              </div>
              <input id="settings-clean-alert" type="checkbox" ${s.cleanWindowAlerts ? "checked" : ""} class="w-5 h-5 accent-primary cursor-pointer rounded" />
            </label>

            <label class="flex items-center justify-between gap-space-md p-space-md rounded-xl bg-surface-container-low cursor-pointer">
              <div class="flex flex-col">
                <span class="font-label-md font-semibold text-on-surface">Morning Smog Brief Digest</span>
                <span class="font-body-sm text-body-sm text-on-surface-variant">Deliver 7:30 AM commute &amp; school run air protocol summary</span>
              </div>
              <input id="settings-morning-brief" type="checkbox" ${s.morningBriefPush ? "checked" : ""} class="w-5 h-5 accent-primary cursor-pointer rounded" />
            </label>
          </div>
        </section>

        <section class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
          <div class="flex flex-col gap-space-xs border-b border-surface-container pb-space-md">
            <h2 class="font-headline-sm text-headline-sm font-bold text-on-surface">Measurement &amp; Appearance</h2>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
            <div class="flex flex-col gap-2 bg-surface-container-low p-space-md rounded-xl">
              <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Appearance Theme</span>
              <div class="flex flex-wrap gap-2">
                ${[
        { id: "light", label: "Light", icon: "light_mode" },
        { id: "dark", label: "Dark", icon: "dark_mode" }
      ]
        .map(function (tOpt) {
          const active = state.theme === tOpt.id;
          return `
                      <button type="button" data-theme-choice="${tOpt.id}" class="settings-theme-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label-md text-label-md transition-colors ${active ? "bg-primary text-on-primary font-semibold" : "bg-surface-container-lowest text-on-surface"
            }">
                        <span class="material-symbols-outlined text-[16px]">${tOpt.icon}</span>
                        <span>${tOpt.label}</span>
                      </button>
                    `;
        })
        .join("")}
              </div>
            </div>

            <div class="flex flex-col gap-2 bg-surface-container-low p-space-md rounded-xl">
              <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Concentration Unit</span>
              <div class="flex flex-wrap gap-2">
                ${["µg/m³", "ppb eq."]
        .map(function (unit) {
          const active = s.concentrationUnit === unit;
          return `
                      <button type="button" data-unit="${unit}" class="settings-unit-btn px-4 py-1.5 rounded-full font-label-md text-label-md transition-colors ${active ? "bg-primary text-on-primary font-semibold" : "bg-surface-container-lowest text-on-surface"
            }">${unit}</button>
                    `;
        })
        .join("")}
              </div>
            </div>
          </div>
        </section>
      </div>
    `;

    const threshSlider = document.getElementById("settings-threshold-slider");
    const threshVal = document.getElementById("settings-threshold-val");
    if (threshSlider) {
      threshSlider.addEventListener("input", function () {
        s.aqiAlertThreshold = parseInt(threshSlider.value, 10);
        if (threshVal) threshVal.textContent = "AQI " + s.aqiAlertThreshold + "+";
      });
      threshSlider.addEventListener("change", function () {
        saveState();
        window.VayuApp.showToast("Alert threshold saved");
      });
    }

    const cleanCb = document.getElementById("settings-clean-alert");
    if (cleanCb) {
      cleanCb.addEventListener("change", function () {
        s.cleanWindowAlerts = cleanCb.checked;
        saveState();
      });
    }

    const morningCb = document.getElementById("settings-morning-brief");
    if (morningCb) {
      morningCb.addEventListener("change", function () {
        s.morningBriefPush = morningCb.checked;
        saveState();
      });
    }

    container.querySelectorAll(".settings-theme-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const chosen = btn.getAttribute("data-theme-choice");
        window.VayuApp.toggleTheme(chosen);
      });
    });

    container.querySelectorAll(".settings-unit-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        s.concentrationUnit = btn.getAttribute("data-unit");
        saveState();
        render();
        window.VayuApp.showToast("Concentration unit updated");
      });
    });

    // AI Model & Engine Controls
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

    if (aiModelSel) {
      aiModelSel.addEventListener("change", function () {
        persistAiForm();
        window.VayuApp.showToast("AI model preference updated");
      });
    }

    if (clearGeminiBtn && geminiKeyEl) {
      clearGeminiBtn.addEventListener("click", function () {
        geminiKeyEl.value = "";
        persistAiForm();
        render();
        window.VayuApp.showToast("Cleared local Gemini API key");
      });
    }

    if (saveAiBtn) {
      saveAiBtn.addEventListener("click", function () {
        persistAiForm();
        render();
        window.VayuApp.showToast("AI engine settings saved locally");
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
          render();
          const fdbk = document.getElementById("settings-ai-feedback");
          if (fdbk) fdbk.textContent = `Verified live inference via ${res.label} (${res.model}).`;
          window.VayuApp.showToast(`Connected to ${res.label}`);
        } else {
          if (aiFeedback) aiFeedback.textContent = res.error;
          window.VayuApp.showToast("Live AI test failed · See message below");
        }
      });
    }
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.settings = { render };
})(window);
