(function (window) {
  "use strict";

  function openAlertsSettingsDialog(state, saveState, triggerEl, onDone) {
    if (!window.VAYU_UI) return;
    const s = state.settings;
    const gtStatus = window.VAYU_TASKS ? window.VAYU_TASKS.getStatus() : { connected: false, email: "" };

    window.VAYU_UI.openDialog({
      title: "Alert Thresholds & Digests",
      subtitle: "Configure smog warning triggers, digests, and Google Tasks sync.",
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

          <div class="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/45 flex flex-col gap-2.5">
            <label class="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <span class="font-label-md font-semibold text-on-surface block">Auto-Sync Alerts to Google Tasks</span>
                <span class="font-body-sm text-[12px] text-on-surface-variant">Create tasks automatically in "VayuWise Alerts" when thresholds or digests fire</span>
              </div>
              <input id="settings-gtasks-auto" type="checkbox" ${s.googleTasksAutoSync ? "checked" : ""} class="w-5 h-5 accent-secondary rounded cursor-pointer" />
            </label>
            <div class="flex items-center justify-between gap-2 pt-1 border-t border-surface-container">
              <span id="settings-gtasks-status-txt" class="font-body-sm text-[12px] text-on-surface-variant">
                ${gtStatus.connected ? `Connected${gtStatus.email ? " (" + gtStatus.email + ")" : ""}` : "Google Tasks not authorized yet"}
              </span>
              <button id="settings-connect-gtasks-btn" type="button" class="px-3 py-1 rounded-full bg-surface-container-lowest border border-outline-variant/60 hover:border-secondary/60 font-label-sm text-[11.5px] font-semibold text-on-surface">
                ${gtStatus.connected ? "Sync Alerts Now" : "Connect Google Tasks"}
              </button>
            </div>
          </div>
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
        const gBtn = document.getElementById("settings-connect-gtasks-btn");
        const gTxt = document.getElementById("settings-gtasks-status-txt");
        if (gBtn) {
          gBtn.addEventListener("click", async function () {
            gBtn.disabled = true;
            if (window.VAYU_TASKS && window.VAYU_TASKS.isConnected()) {
              const res = await window.VAYU_TASKS.syncEligibleSituationAlerts({ syncAll: true });
              gBtn.disabled = false;
              if (res.ok) {
                window.VayuApp.showToast(res.createdCount > 0 ? `Synced ${res.createdCount} alert(s) to Google Tasks` : "Alerts already up to date in Google Tasks");
              } else if (gTxt && res.error) {
                gTxt.textContent = res.error;
              }
              return;
            }
            if (!window.VAYU_DB || !window.VAYU_DB.connectGoogleTasks) {
              gBtn.disabled = false;
              return;
            }
            const authRes = await window.VAYU_DB.connectGoogleTasks();
            gBtn.disabled = false;
            if (authRes && authRes.ok) {
              const autoCb = document.getElementById("settings-gtasks-auto");
              if (autoCb) autoCb.checked = true;
              if (gTxt) gTxt.textContent = `Connected${authRes.email ? " (" + authRes.email + ")" : ""}`;
              gBtn.textContent = "Sync Alerts Now";
              if (window.VAYU_TASKS) {
                await window.VAYU_TASKS.syncEligibleSituationAlerts();
              }
              window.VayuApp.showToast("Connected & synced alerts to Google Tasks");
            } else if (gTxt && authRes && authRes.error) {
              gTxt.textContent = authRes.error;
            }
          });
        }
        const saveBtn = document.getElementById("dlg-save-alerts-btn");
        if (saveBtn) {
          saveBtn.addEventListener("click", function () {
            if (slider) s.aqiAlertThreshold = parseInt(slider.value, 10);
            const cEl = document.getElementById("settings-clean-alert");
            const mEl = document.getElementById("settings-morning-brief");
            const gEl = document.getElementById("settings-gtasks-auto");
            if (cEl) s.cleanWindowAlerts = cEl.checked;
            if (mEl) s.morningBriefPush = mEl.checked;
            if (gEl) s.googleTasksAutoSync = gEl.checked;
            saveState();
            if (s.googleTasksAutoSync && window.VAYU_TASKS && window.VAYU_TASKS.isConnected()) {
              window.VAYU_TASKS.syncEligibleSituationAlerts();
            }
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

  function render() {
    const container = document.getElementById("page-settings");
    if (!container) return;

    const { state, saveState } = window.VAYU_STATE;
    const s = state.settings;

    const cardsHtml = [
      window.VAYU_UI.renderSummaryCard({
        tag: "Notifications",
        badge: `AQI ${s.aqiAlertThreshold}+`,
        title: "Alert Thresholds & Digests",
        summary: `${s.cleanWindowAlerts ? "Clean-window" : "Silent"} · ${s.morningBriefPush ? "Morning brief" : "Manual"} · Google Tasks ${s.googleTasksAutoSync ? "Auto-Sync" : "Ready"}.`,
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
          <div class="flex items-start gap-3 min-w-0">
            ${window.VAYU_UI.renderBackIconButton("#dashboard", "Back")}
            <div class="flex flex-col gap-1 min-w-0">
              <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg text-on-surface font-bold tracking-tight">Settings</h1>
              <p class="font-body-md text-body-md text-on-surface-variant">Configure alert thresholds, digests, and display units.</p>
            </div>
          </div>
        </header>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-space-lg">${cardsHtml}</div>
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
