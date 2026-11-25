(function (window) {
  "use strict";

  function render() {
    const container = document.getElementById("page-settings");
    if (!container) return;

    const { state, saveState, resetAll } = window.VAYU_STATE;
    const s = state.settings;
    const dbStatus = window.VAYU_DB ? window.VAYU_DB.getStatus() : { mode: "local", householdId: "local", note: "Local browser storage" };

    const dbBadge =
      dbStatus.mode === "connected"
        ? { cls: "bg-secondary-container text-on-secondary-container", label: "Firestore Connected" }
        : dbStatus.mode === "awaiting-db"
        ? { cls: "bg-tertiary-fixed text-on-tertiary-fixed", label: "Ready (Create Firestore DB in Console)" }
        : dbStatus.mode === "connecting"
        ? { cls: "bg-surface-container-high text-on-surface", label: "Connecting..." }
        : { cls: "bg-surface-container-high text-on-surface-variant", label: "Local Storage Mode" };

    container.innerHTML = `
      <div class="max-w-[960px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-xl page-enter">
        <header class="flex flex-col gap-space-xs">
          <span class="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-semibold">Preferences &amp; Telemetry</span>
          <h1 class="font-headline-lg text-headline-lg text-on-surface font-bold">Settings</h1>
          <p class="font-body-md text-body-md text-on-surface-variant">
            Configure atmospheric alert thresholds, measurement standards, and demo state calibration.
          </p>
        </header>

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
            <h2 class="font-headline-sm text-headline-sm font-bold text-on-surface">Measurement, Appearance &amp; Calibration</h2>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
            <div class="flex flex-col gap-2 bg-surface-container-low p-space-md rounded-xl">
              <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Appearance Theme</span>
              <div class="flex gap-2">
                ${[
                  { id: "light", label: "Light", icon: "light_mode" },
                  { id: "dark", label: "Dark", icon: "dark_mode" }
                ]
                  .map(function (tOpt) {
                    const active = state.theme === tOpt.id;
                    return `
                      <button type="button" data-theme-choice="${tOpt.id}" class="settings-theme-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label-md text-label-md transition-colors ${
                        active ? "bg-primary text-on-primary font-semibold" : "bg-surface-container-lowest text-on-surface"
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
              <div class="flex gap-2">
                ${["µg/m³", "ppb eq."]
                  .map(function (unit) {
                    const active = s.concentrationUnit === unit;
                    return `
                      <button type="button" data-unit="${unit}" class="settings-unit-btn px-4 py-1.5 rounded-full font-label-md text-label-md transition-colors ${
                        active ? "bg-primary text-on-primary font-semibold" : "bg-surface-container-lowest text-on-surface"
                      }">${unit}</button>
                    `;
                  })
                  .join("")}
              </div>
            </div>

            <div class="flex flex-col justify-between gap-2 bg-surface-container-low p-space-md rounded-xl">
              <div>
                <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Workspace Data</span>
                <p class="font-body-sm text-body-sm text-on-surface-variant mt-1">Restore default New Delhi winter inversion scenario.</p>
              </div>
              <button id="settings-reset-btn" type="button" class="self-start px-4 py-2 rounded-full bg-error-container text-on-error-container font-label-sm text-label-sm font-bold hover:opacity-90 transition-opacity">
                Reset Demo Defaults
              </button>
            </div>
          </div>
        </section>

        <section class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-surface-container pb-space-md">
            <div>
              <h2 class="font-headline-sm text-headline-sm font-bold text-on-surface">Cloud Database Sync (Firebase Firestore)</h2>
              <p class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">${dbStatus.note}</p>
            </div>
            <span class="px-3 py-1 rounded-full font-label-sm text-label-sm font-semibold ${dbBadge.cls}">${dbBadge.label}</span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-space-md">
            <div class="bg-surface-container-low p-space-md rounded-xl flex flex-col gap-1">
              <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Firebase Project</span>
              <span class="font-label-md font-semibold text-on-surface">${dbStatus.projectId || "Not configured locally"}</span>
              <span class="font-body-sm text-body-sm text-on-surface-variant">
                ${dbStatus.lastSyncedAt ? "Last synced at " + dbStatus.lastSyncedAt : "Auto-syncs household profile, action checklist & pledges"}
              </span>
            </div>

            <div class="bg-surface-container-low p-space-md rounded-xl flex flex-col gap-2">
              <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Household Sync ID</span>
              <div class="flex items-center gap-2">
                <input id="settings-household-id" type="text" value="${dbStatus.householdId}" class="flex-1 min-w-0 bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-1.5 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary" />
                <button id="settings-sync-btn" type="button" class="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold hover:opacity-90 shrink-0">
                  Sync Now
                </button>
              </div>
            </div>
          </div>
        </section>

        <section class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-surface-container pb-space-md">
            <div>
              <h2 class="font-headline-sm text-headline-sm font-bold text-on-surface">Live Web Pollution &amp; Traffic Sources</h2>
              <p class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                Real-time AQI, PM2.5, PM10, NO₂, CO, O₃, SO₂ &amp; wind data streams via Open-Meteo (no API key needed). Optionally add a free TomTom Traffic key for live GPS road speeds.
              </p>
            </div>
            <span class="px-3 py-1 rounded-full font-label-sm text-label-sm font-semibold ${
              window.VAYU_LIVE && window.VAYU_LIVE.getTomTomKey()
                ? "bg-secondary-container text-on-secondary-container"
                : "bg-surface-container-high text-on-surface-variant"
            }">${window.VAYU_LIVE && window.VAYU_LIVE.getTomTomKey() ? "TomTom Key Active" : "NO₂/CO Emission Proxy"}</span>
          </div>

          <div class="bg-surface-container-low p-space-md rounded-xl flex flex-col gap-2">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">Optional TomTom Traffic API Key (Stored Locally Only)</span>
            <div class="flex items-center gap-2">
              <input id="settings-tomtom-key" type="password" placeholder="Paste optional free TomTom API key..." value="${
                window.VAYU_LIVE && window.VAYU_LIVE.getTomTomKey() ? window.VAYU_LIVE.getTomTomKey() : ""
              }" class="flex-1 min-w-0 bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-3 py-1.5 font-body-sm text-body-sm text-on-surface outline-none focus:border-primary" />
              <button id="settings-tomtom-save" type="button" class="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold hover:opacity-90 shrink-0">
                Save &amp; Fetch
              </button>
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

    const resetBtn = document.getElementById("settings-reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        resetAll();
        window.VayuApp.syncHeader();
        render();
        window.VayuApp.showToast("Restored default New Delhi Severe Inversion scenario");
      });
    }

    const syncBtn = document.getElementById("settings-sync-btn");
    const hhInput = document.getElementById("settings-household-id");
    if (syncBtn && hhInput && window.VAYU_DB) {
      syncBtn.addEventListener("click", async function () {
        const ok = window.VAYU_DB.setHouseholdId(hhInput.value);
        if (!ok) {
          window.VayuApp.showToast("Household ID must be 6–64 letters/numbers");
          return;
        }
        await window.VAYU_DB.pushStateImmediate();
        render();
        const st = window.VAYU_DB.getStatus();
        window.VayuApp.showToast(
          st.mode === "connected" ? "Synced household state with Firestore" : "Saved locally (" + st.note + ")"
        );
      });
    }

    const tomtomSaveBtn = document.getElementById("settings-tomtom-save");
    const tomtomInput = document.getElementById("settings-tomtom-key");
    if (tomtomSaveBtn && tomtomInput && window.VAYU_LIVE) {
      tomtomSaveBtn.addEventListener("click", async function () {
        window.VAYU_LIVE.setTomTomKey(tomtomInput.value);
        await window.VayuApp.refreshLiveTelemetry(false);
        render();
        window.VayuApp.showToast(
          tomtomInput.value.trim() ? "TomTom key saved locally & live traffic refreshed" : "Cleared TomTom key; using NO₂/CO proxy"
        );
      });
    }
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.settings = { render };
})(window);
