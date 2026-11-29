(function (window) {
  "use strict";

  const ROUTE_CONFIG = {
    auth: [],
    onboarding: [],
    dashboard: ["forecast", "traffic", "cities"],
    "action-plan": ["schedule", "ai-suggestions"],
    "impact-tracker": ["chart", "ledger"],
    "ai-assistant": [],
    community: ["simulator"],
    "household-profile": ["location", "members", "routines"],
    settings: []
  };

  let currentRoute = "auth";
  let currentSubRoute = "";
  let toastTimer = null;
  const navHistory = [];
  let isNavigatingBack = false;

  function parseRoute() {
    const raw = (window.location.hash || "").replace(/^#\/?/, "").trim();
    const parts = raw ? raw.split("/") : [];
    const base = parts[0] || "";
    const sub = parts[1] || "";

    if (!base || !Object.prototype.hasOwnProperty.call(ROUTE_CONFIG, base)) {
      if (!window.VAYU_STATE.isOnboarded()) {
        return { base: "auth", sub: "" };
      }
      return { base: "dashboard", sub: "" };
    }

    const allowedSubs = ROUTE_CONFIG[base] || [];
    const validSub = sub && allowedSubs.indexOf(sub) >= 0 ? sub : "";
    if (sub && !validSub) {
      // Redirect unknown sub-routes back to valid parent URL cleanly
      window.history.replaceState(null, "", "#" + base);
    }
    return { base, sub: validSub };
  }

  function showToast(msg) {
    const toast = document.getElementById("vayu-toast");
    const msgEl = document.getElementById("vayu-toast-msg");
    if (!toast || !msgEl) return;
    msgEl.textContent = msg;
    toast.classList.remove("hidden");
    toast.classList.add("flex");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.add("hidden");
      toast.classList.remove("flex");
    }, 2600);
  }

  function openMobileNav() { }
  function closeMobileNav() { }

  function syncThemeUI() {
    const isDark = window.VAYU_STATE.state.theme === "dark";
    document.documentElement.classList.toggle("dark", isDark);
    try {
      window.localStorage.setItem("vayuwise_theme", isDark ? "dark" : "light");
    } catch (e) { }

    [
      {
        btn: document.getElementById("theme-toggle-btn"),
        icon: document.getElementById("theme-toggle-icon"),
        text: document.getElementById("theme-toggle-text")
      },
      {
        btn: document.getElementById("onboarding-theme-toggle-btn"),
        icon: document.getElementById("onboarding-theme-toggle-icon"),
        text: document.getElementById("onboarding-theme-toggle-text")
      },
      {
        btn: document.getElementById("auth-theme-toggle-btn"),
        icon: document.getElementById("auth-theme-toggle-icon"),
        text: document.getElementById("auth-theme-toggle-text")
      }
    ].forEach(function (item) {
      if (item.icon) item.icon.textContent = isDark ? "light_mode" : "dark_mode";
      if (item.text) item.text.textContent = isDark ? "Light" : "Dark";
      if (item.btn) {
        item.btn.setAttribute("aria-pressed", isDark ? "true" : "false");
        item.btn.setAttribute("title", isDark ? "Switch to Light Theme" : "Switch to Dark Theme");
      }
    });
  }

  function toggleTheme(explicitTheme) {
    const { state, saveState } = window.VAYU_STATE;
    state.theme =
      explicitTheme === "dark" || explicitTheme === "light"
        ? explicitTheme
        : state.theme === "dark"
          ? "light"
          : "dark";
    saveState();
    syncThemeUI();
    if (currentRoute === "settings" && window.VAYU_PAGES && window.VAYU_PAGES.settings) {
      window.VAYU_PAGES.settings.render(currentSubRoute);
    }
    showToast(state.theme === "dark" ? "Dark theme enabled" : "Light theme enabled");
  }

  function syncHeader() {
    syncThemeUI();
    const {
      state,
      getTelemetry,
      getHeaderLocationLabel,
      getUserInitials
    } = window.VAYU_STATE;
    const t = getTelemetry();
    const locMeta = getHeaderLocationLabel();

    const cityNameEl = document.getElementById("header-city-name");
    if (cityNameEl) {
      cityNameEl.textContent = locMeta.text;
      cityNameEl.classList.toggle("animate-pulse", locMeta.isLocating);
    }

    const livePing = document.getElementById("header-live-ping");
    const liveDot = document.getElementById("header-live-dot");
    const isSevere = t.aqi != null && t.aqi > 200;
    const dotTone = locMeta.isLocating
      ? "bg-secondary"
      : locMeta.mode === "live"
        ? (isSevere ? "bg-error" : "bg-secondary")
        : locMeta.mode === "default"
          ? "bg-outline"
          : (t.aqi == null ? "bg-outline" : isSevere ? "bg-error" : "bg-secondary");

    if (livePing) {
      livePing.className = `${(locMeta.isLocating || locMeta.mode === "live") ? "animate-ping" : "hidden"} absolute inline-flex h-full w-full rounded-full opacity-75 ${dotTone}`;
    }
    if (liveDot) {
      liveDot.className = `relative inline-flex rounded-full h-2 w-2 ${dotTone}`;
    }

    const simBadge = document.getElementById("smog-sim-active-badge");
    if (simBadge) {
      simBadge.classList.toggle("hidden", !state.simulateSevereSmog);
      simBadge.classList.toggle("inline-flex", Boolean(state.simulateSevereSmog));
    }

    const notifDot = document.getElementById("notif-badge-dot");
    if (notifDot) {
      notifDot.classList.toggle("hidden", state.notificationsRead);
    }

    const userPhotoEl = document.getElementById("header-user-photo");
    const userInitEl = document.getElementById("header-user-initials");
    const authDotEl = document.getElementById("header-auth-dot");
    const signedIn = Boolean(state.user);
    const initials = getUserInitials();
    const esc = (window.VAYU_UI && window.VAYU_UI.escapeHtml) || function (x) { return String(x || ""); };
    const safePhotoUrl = (signedIn && window.VAYU_UI && window.VAYU_UI.safeImageUrl)
      ? window.VAYU_UI.safeImageUrl(state.user.photoURL)
      : "";

    if (authDotEl) authDotEl.classList.toggle("hidden", !signedIn);
    if (userPhotoEl && userInitEl) {
      if (signedIn && safePhotoUrl) {
        userPhotoEl.src = safePhotoUrl;
        userPhotoEl.classList.remove("hidden");
        userInitEl.classList.add("hidden");
      } else {
        userPhotoEl.removeAttribute("src");
        userPhotoEl.classList.add("hidden");
        userInitEl.classList.remove("hidden");
        userInitEl.textContent = initials;
      }
    }

    const standaloneBadge = document.getElementById("standalone-avatar-badge");
    if (standaloneBadge) {
      if (signedIn && safePhotoUrl) {
        standaloneBadge.innerHTML = `<img src="${esc(safePhotoUrl)}" alt="User" class="w-8 h-8 rounded-full object-cover" />`;
      } else if (signedIn) {
        standaloneBadge.innerHTML = `<span class="font-label-sm font-bold text-on-primary">${esc(initials)}</span>`;
      } else {
        standaloneBadge.innerHTML = '<span class="material-symbols-outlined text-on-primary text-[18px]">person</span>';
      }
    }
  }

  function openStationDialog(triggerEl) {
    if (!window.VAYU_UI) return;
    const { state } = window.VAYU_STATE;
    const liveActive = state.cityId === "live" && state.liveLocation;
    const liveHtml = `
      <button id="dlg-detect-gps-btn" type="button" class="w-full flex items-center justify-between p-3.5 rounded-xl bg-secondary-container/35 border border-secondary/25 text-left hover:bg-secondary-container/55 transition-colors">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="material-symbols-outlined text-[20px] text-secondary shrink-0">my_location</span>
          <div class="flex flex-col min-w-0">
            <span class="font-label-md text-label-md font-bold text-on-surface">Use my current location</span>
            <span class="font-body-sm text-[12px] text-on-surface-variant truncate">${liveActive ? `${state.liveLocation.name} · Tap to refresh live GPS` : "Detect live GPS & local Open-Meteo AQI"}</span>
          </div>
        </div>
        <span class="px-2.5 py-0.5 rounded-full bg-secondary text-on-secondary font-label-sm text-[11px] font-bold shrink-0">${liveActive ? "Live" : "GPS"}</span>
      </button>
    `;

    const citiesHtml = Object.values(window.VAYU_DATA.CITIES)
      .map(function (c) {
        const ct = window.VAYU_STATE.getTelemetry(c.id);
        const active = c.id === state.cityId;
        const isDefaultTag = c.id === "delhi" && state.locationMode === "default";
        return `
          <button type="button" data-city-pick="${c.id}" class="dlg-city-option w-full flex items-center justify-between p-3 rounded-xl text-left transition-colors ${active ? "bg-secondary-container/45 font-semibold" : "bg-surface-container-low/60 hover:bg-surface-container-low"
          }">
            <div class="flex flex-col min-w-0">
              <span class="font-label-md text-label-md text-on-surface">${c.name}${isDefaultTag ? " (Default)" : ""}</span>
              <span class="font-body-sm text-[12px] text-on-surface-variant truncate">${c.station}</span>
            </div>
            <span class="px-2.5 py-0.5 rounded-full font-label-sm text-[11px] font-bold tabular-nums shrink-0 ${active ? "bg-secondary text-on-secondary" : "bg-surface-container-lowest text-on-surface-variant"
          }">${ct.aqi != null ? "AQI " + ct.aqi : "Syncing"}</span>
          </button>
        `;
      })
      .join("");

    window.VAYU_UI.openDialog({
      title: "Choose Monitoring Station",
      subtitle: "Switch between your current GPS location or Indian city stations.",
      returnFocusTo: triggerEl,
      bodyHtml: `<div class="flex flex-col gap-2">${liveHtml}${citiesHtml}</div>`,
      onMount: function (ctx) {
        const gpsBtn = document.getElementById("dlg-detect-gps-btn");
        if (gpsBtn) {
          gpsBtn.addEventListener("click", async function () {
            ctx.close();
            state.locationStatus = "locating";
            syncHeader();
            if (window.VAYU_LIVE && window.VAYU_LIVE.detectAndSyncUserLocation) {
              const res = await window.VAYU_LIVE.detectAndSyncUserLocation({ timeoutMs: 8000, switchActive: true });
              syncHeader();
              renderActiveRoute();
              showToast(
                res.ok
                  ? `Location set to ${res.city.name} (Live)`
                  : "Location unavailable — using New Delhi (Default)"
              );
            }
          });
        }
        ctx.bodyEl.querySelectorAll(".dlg-city-option").forEach(function (btn) {
          btn.addEventListener("click", function () {
            const chosen = btn.getAttribute("data-city-pick");
            ctx.close();
            selectCity(chosen);
          });
        });
      }
    });
  }

  function openAlertsDialog(triggerEl) {
    if (!window.VAYU_UI) return;
    const { state, getCity, getTelemetry } = window.VAYU_STATE;
    const esc = window.VAYU_UI.escapeHtml;
    let remoteTasksState = { loading: false, listId: "", items: [], error: "" };

    async function ensureTasksConnected() {
      if (window.VAYU_TASKS && window.VAYU_TASKS.isConnected()) return true;
      if (!window.VAYU_DB || !window.VAYU_DB.connectGoogleTasks) {
        showToast("Google Tasks authorization unavailable.");
        return false;
      }
      const res = await window.VAYU_DB.connectGoogleTasks();
      if (!res || !res.ok) {
        remoteTasksState.error = (res && res.error) || "Unable to connect Google Tasks.";
        return false;
      }
      showToast("Connected to Google Tasks");
      return true;
    }

    async function fetchRemoteTasks(silent) {
      if (!window.VAYU_TASKS || !window.VAYU_TASKS.isConnected()) return;
      remoteTasksState.loading = true;
      remoteTasksState.error = "";
      try {
        const res = await window.VAYU_TASKS.listAlertTasks();
        remoteTasksState.listId = res.listId || "";
        remoteTasksState.items = Array.isArray(res.items) ? res.items : [];
      } catch (err) {
        remoteTasksState.error = err && err.message ? err.message : "Failed to load Google Tasks.";
        if (!silent) showToast(remoteTasksState.error);
      } finally {
        remoteTasksState.loading = false;
      }
    }

    function buildDialogHtml() {
      const city = getCity();
      const t = getTelemetry();
      const gtStatus = window.VAYU_TASKS ? window.VAYU_TASKS.getStatus() : { connected: false, email: "", autoSync: false };

      const situations = window.VAYU_TASKS
        ? window.VAYU_TASKS.buildSituationNotifications(city, t, state)
        : [
          {
            id: "air_status",
            dedupeKey: "local:air",
            icon: t.aqi != null && t.aqi > 200 ? "warning" : "air",
            severity: t.aqi != null && t.aqi > 200 ? "high" : "normal",
            badge: t.aqi != null ? `AQI ${t.aqi}` : "Live",
            shortTitle: t.alertTitle,
            desc: t.aqi != null ? `${city.name}: AQI ${t.aqi} (${t.category}).` : `${city.name}: Syncing live Open-Meteo AQI...`,
            href: "#dashboard"
          }
        ];

      situations.push({
        id: "community",
        dedupeKey: `${new Date().toISOString().slice(0, 10)}:community:${city.id}`,
        icon: "groups",
        severity: "normal",
        badge: state.joinedPledgeIds.length > 0 ? `${state.joinedPledgeIds.length} Joined` : "Open",
        title: `[VayuWise] Join ${city.shortName} Clean-Air Pledge`,
        shortTitle: state.joinedPledgeIds.length > 0
          ? `${state.joinedPledgeIds.length} Community Pledge${state.joinedPledgeIds.length === 1 ? "" : "s"} Joined`
          : "Community Campaigns Open",
        desc: state.joinedPledgeIds.length > 0
          ? `Active household participation in ${city.shortName} clean-air pledges.`
          : `Explore local mitigation campaigns for ${city.shortName}.`,
        notes: `Neighborhood Clean-Air Hub for ${city.name}. Track collective impact & pledges in VayuWise.`,
        href: "#community"
      });

      const listHtml = situations
        .map(function (n, idx) {
          const synced = window.VAYU_TASKS && window.VAYU_TASKS.loadSyncedMap()[n.dedupeKey];
          const sevBadgeCls = n.severity === "high"
            ? "bg-error-container/70 text-on-error-container"
            : "bg-secondary-container/70 text-on-secondary-container";
          return `
            <div class="flex items-start justify-between gap-2.5 p-3 rounded-xl bg-surface-container-low/75 border border-outline-variant/35">
              <a href="${(window.VAYU_UI && window.VAYU_UI.safeHashHref && window.VAYU_UI.safeHashHref(n.href)) || "#dashboard"}" class="dlg-alert-link flex items-start gap-2.5 min-w-0 flex-1">
                <span class="material-symbols-outlined text-[20px] ${n.severity === "high" ? "text-error" : "text-secondary"} mt-0.5 shrink-0">${n.icon}</span>
                <div class="flex flex-col gap-0.5 min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="font-label-md text-label-md font-semibold text-on-surface">${esc(n.shortTitle || n.title)}</span>
                    ${n.badge ? `<span class="px-2 py-0.5 rounded-full font-label-sm text-[10px] font-bold ${sevBadgeCls}">${esc(n.badge)}</span>` : ""}
                  </div>
                  <span class="font-body-sm text-[12px] text-on-surface-variant leading-snug">${esc(n.desc)}</span>
                </div>
              </a>
              <button
                type="button"
                data-gtask-idx="${idx}"
                class="dlg-alert-gtask-btn shrink-0 px-2.5 py-1 rounded-full font-label-sm text-[11px] font-semibold transition-colors ${synced ? "bg-secondary-container/70 text-on-secondary-container" : "bg-surface-container-lowest border border-outline-variant/60 text-on-surface hover:border-secondary/60"}"
                title="Send alert to Google Tasks"
              >
                ${synced ? "Task Synced ✓" : "+ Google Task"}
              </button>
            </div>
          `;
        })
        .join("");

      const remoteListHtml = gtStatus.connected
        ? (
          remoteTasksState.loading
            ? `<div class="py-2 text-[12px] text-on-surface-variant flex items-center gap-2"><span class="material-symbols-outlined text-[16px] text-secondary animate-spin">progress_activity</span><span>Loading VayuWise Alerts from Google Tasks...</span></div>`
            : remoteTasksState.items.length > 0
              ? `<div class="flex flex-col gap-1.5 pt-1">
                    ${remoteTasksState.items.slice(0, 6).map(function (tk) {
                return `
                        <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40">
                          <div class="flex flex-col min-w-0">
                            <span class="font-label-sm text-[12px] font-semibold text-on-surface truncate">${esc(tk.title)}</span>
                            ${tk.due ? `<span class="font-body-sm text-[11px] text-on-surface-variant">Due ${esc(String(tk.due).slice(0, 10))}</span>` : ""}
                          </div>
                          <div class="flex items-center gap-1 shrink-0">
                            <button type="button" data-gtask-done="${esc(tk.id)}" class="dlg-gtask-done-btn px-2 py-0.5 rounded-full bg-secondary-container/70 text-on-secondary-container font-label-sm text-[11px] font-semibold hover:opacity-90">Done</button>
                            <button type="button" data-gtask-del="${esc(tk.id)}" aria-label="Delete task" class="dlg-gtask-del-btn w-6 h-6 rounded-full flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container/40"><span class="material-symbols-outlined text-[15px]">close</span></button>
                          </div>
                        </div>
                      `;
              }).join("")}
                  </div>`
              : `<p class="font-body-sm text-[12px] text-on-surface-variant">No open tasks in <strong>VayuWise Alerts</strong> right now.</p>`
        )
        : "";

      const tasksPanelHtml = `
        <div id="dlg-gtasks-panel" class="mt-1 p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/50 flex flex-col gap-2.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-[18px] text-secondary">task_alt</span>
              <div class="flex flex-col">
                <span class="font-label-md text-[13px] font-bold text-on-surface">Google Tasks Notifications</span>
                <span class="font-body-sm text-[11.5px] text-on-surface-variant">
                  ${gtStatus.connected
          ? `Connected${gtStatus.email ? " as " + esc(gtStatus.email) : ""} · List: ${esc(gtStatus.defaultListTitle)}`
          : "Push high-smog thresholds, clean windows & plan alerts to Google Tasks"}
                </span>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${gtStatus.connected
          ? `
                  <button id="dlg-gtasks-sync-btn" type="button" class="px-3 py-1.5 rounded-full bg-secondary text-on-secondary font-label-sm text-[11.5px] font-bold hover:opacity-90">Sync Active Alerts</button>
                  <button id="dlg-gtasks-refresh-btn" type="button" class="px-2.5 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/60 font-label-sm text-[11.5px] font-semibold text-on-surface hover:bg-surface-container">Refresh</button>
                `
          : `<button id="dlg-gtasks-connect-btn" type="button" class="px-3.5 py-1.5 rounded-full bg-secondary text-on-secondary font-label-sm text-[12px] font-bold hover:opacity-90">Connect Google Tasks</button>`
        }
            </div>
          </div>
          ${remoteTasksState.error ? `<div class="rounded-xl bg-error-container/60 text-on-error-container px-3 py-2 text-[12px]">${esc(remoteTasksState.error)}</div>` : ""}
          ${remoteListHtml}
        </div>
      `;

      return { situations, html: `<div class="flex flex-col gap-2">${listHtml}${tasksPanelHtml}</div>` };
    }

    const city = getCity();
    const initialRender = buildDialogHtml();

    window.VAYU_UI.openDialog({
      title: "Atmospheric Alerts",
      subtitle: `${city.name} telemetry, schedule & Google Tasks notices`,
      size: "lg",
      returnFocusTo: triggerEl,
      bodyHtml: initialRender.html,
      footerHtml: `<button id="dlg-mark-read-btn" type="button" class="px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold hover:opacity-90">Mark All Read</button>`,
      onMount: function (ctx) {
        function bindAlertsEvents(situations) {
          ctx.bodyEl.querySelectorAll(".dlg-alert-link").forEach(function (lnk) {
            lnk.addEventListener("click", function () { ctx.close(); });
          });

          ctx.bodyEl.querySelectorAll(".dlg-alert-gtask-btn").forEach(function (btn) {
            btn.addEventListener("click", async function () {
              const idx = parseInt(btn.getAttribute("data-gtask-idx"), 10);
              const item = situations[idx];
              if (!item || !window.VAYU_TASKS) return;
              btn.disabled = true;
              btn.textContent = "Syncing...";
              const ok = await ensureTasksConnected();
              if (!ok) {
                const rebuilt = buildDialogHtml();
                ctx.setBody(rebuilt.html);
                bindAlertsEvents(rebuilt.situations);
                return;
              }
              try {
                const res = await window.VAYU_TASKS.pushNotificationTask(item, false);
                showToast(res.skippedDuplicate ? "Already in Google Tasks for today" : "Alert added to Google Tasks");
                await fetchRemoteTasks(true);
              } catch (err) {
                remoteTasksState.error = err && err.message ? err.message : "Failed to add Google Task.";
              }
              const rebuilt = buildDialogHtml();
              ctx.setBody(rebuilt.html);
              bindAlertsEvents(rebuilt.situations);
            });
          });

          const connectBtn = document.getElementById("dlg-gtasks-connect-btn");
          if (connectBtn) {
            connectBtn.addEventListener("click", async function () {
              connectBtn.disabled = true;
              const ok = await ensureTasksConnected();
              if (ok && window.VAYU_TASKS) {
                await window.VAYU_TASKS.syncEligibleSituationAlerts();
                await fetchRemoteTasks(true);
              }
              const rebuilt = buildDialogHtml();
              ctx.setBody(rebuilt.html);
              bindAlertsEvents(rebuilt.situations);
            });
          }

          const syncBtn = document.getElementById("dlg-gtasks-sync-btn");
          if (syncBtn && window.VAYU_TASKS) {
            syncBtn.addEventListener("click", async function () {
              syncBtn.disabled = true;
              const res = await window.VAYU_TASKS.syncEligibleSituationAlerts({ syncAll: true });
              if (res.ok) {
                showToast(res.createdCount > 0 ? `Added ${res.createdCount} alert task(s) to Google Tasks` : "All active alerts are already synced");
              } else if (res.error) {
                remoteTasksState.error = res.error;
              }
              await fetchRemoteTasks(true);
              const rebuilt = buildDialogHtml();
              ctx.setBody(rebuilt.html);
              bindAlertsEvents(rebuilt.situations);
            });
          }

          const refBtn = document.getElementById("dlg-gtasks-refresh-btn");
          if (refBtn) {
            refBtn.addEventListener("click", async function () {
              refBtn.disabled = true;
              await fetchRemoteTasks(false);
              const rebuilt = buildDialogHtml();
              ctx.setBody(rebuilt.html);
              bindAlertsEvents(rebuilt.situations);
            });
          }

          ctx.bodyEl.querySelectorAll(".dlg-gtask-done-btn").forEach(function (btn) {
            btn.addEventListener("click", async function () {
              const tid = btn.getAttribute("data-gtask-done");
              if (!window.VAYU_TASKS || !remoteTasksState.listId) return;
              btn.disabled = true;
              await window.VAYU_TASKS.completeTask(remoteTasksState.listId, tid);
              showToast("Completed Google Task");
              await fetchRemoteTasks(true);
              const rebuilt = buildDialogHtml();
              ctx.setBody(rebuilt.html);
              bindAlertsEvents(rebuilt.situations);
            });
          });

          ctx.bodyEl.querySelectorAll(".dlg-gtask-del-btn").forEach(function (btn) {
            btn.addEventListener("click", async function () {
              const tid = btn.getAttribute("data-gtask-del");
              if (!window.VAYU_TASKS || !remoteTasksState.listId) return;
              btn.disabled = true;
              await window.VAYU_TASKS.deleteTask(remoteTasksState.listId, tid);
              showToast("Deleted Google Task");
              await fetchRemoteTasks(true);
              const rebuilt = buildDialogHtml();
              ctx.setBody(rebuilt.html);
              bindAlertsEvents(rebuilt.situations);
            });
          });
        }

        bindAlertsEvents(initialRender.situations);

        if (window.VAYU_TASKS && window.VAYU_TASKS.isConnected()) {
          fetchRemoteTasks(true).then(function () {
            if (!document.getElementById("dlg-gtasks-panel")) return;
            const rebuilt = buildDialogHtml();
            ctx.setBody(rebuilt.html);
            bindAlertsEvents(rebuilt.situations);
          });
        }

        const markBtn = document.getElementById("dlg-mark-read-btn");
        if (markBtn) {
          markBtn.addEventListener("click", function () {
            markNotificationsRead();
            ctx.close();
          });
        }
      }
    });
  }

  function openAccountDialog(triggerEl) {
    if (!window.VAYU_UI) return;
    const {
      state,
      getCity,
      getTelemetry,
      saveState,
      getUserDisplayLabel,
      getUserInitials,
      isPersonalizedMode,
      setOnboarded
    } = window.VAYU_STATE;
    const signedIn = Boolean(state.user);
    const isDark = state.theme === "dark";
    const initials = getUserInitials();
    const city = getCity();
    const t = getTelemetry();
    const curPreview = window.VAYU_PAGES && window.VAYU_PAGES.dashboard && window.VAYU_PAGES.dashboard.getPreviewAqi
      ? window.VAYU_PAGES.dashboard.getPreviewAqi()
      : null;
    const presets = (window.VAYU_PAGES && window.VAYU_PAGES.dashboard && window.VAYU_PAGES.dashboard.PRESETS) || [];

    const guestUpgradeHtml = !signedIn
      ? `
        <button id="dlg-personalize-signin-btn" type="button" class="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl bg-secondary text-on-secondary hover:opacity-95 transition-opacity text-left">
          <div class="flex flex-col">
            <span class="font-label-md text-label-md font-bold">Personalize (Sign in)</span>
            <span class="font-body-sm text-[11.5px] opacity-90">Tailor advisories &amp; routines to your household</span>
          </div>
          <span class="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">arrow_forward</span>
        </button>
      `
      : `
        <button id="dlg-open-my-profile-btn" type="button" class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container font-label-md text-label-md font-semibold text-on-surface transition-colors">
          <span class="flex items-center gap-2.5"><span class="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">tune</span><span>Edit My Profile &amp; Footprint</span></span>
          <span class="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">chevron_right</span>
        </button>
      `;

    const escMenu = (window.VAYU_UI && window.VAYU_UI.escapeHtml) || function (x) { return String(x || ""); };
    const safeMenuPhoto = (signedIn && window.VAYU_UI && window.VAYU_UI.safeImageUrl)
      ? window.VAYU_UI.safeImageUrl(state.user.photoURL)
      : "";
    const bodyHtml = `
      <div class="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container-low">
        <div class="flex items-center gap-3 min-w-0">
          ${signedIn && safeMenuPhoto
        ? `<img src="${escMenu(safeMenuPhoto)}" alt="${escMenu(getUserDisplayLabel())}" class="w-10 h-10 rounded-full object-cover shrink-0" />`
        : `<div class="w-10 h-10 rounded-full bg-secondary text-on-secondary flex items-center justify-center font-label-md font-bold shrink-0">${escMenu(initials)}</div>`
      }
          <div class="flex flex-col min-w-0">
            <span class="font-label-md font-bold text-on-surface truncate">${escMenu(getUserDisplayLabel())}</span>
            <span class="font-body-sm text-[12px] text-on-surface-variant truncate">${signedIn ? `${escMenu(state.user.email || "Google Account")} · DB: user_${escMenu(String(state.user.uid || "").slice(0, 8))}` : "Guest Mode · Isolated Browser Session"}</span>
          </div>
        </div>
        <span class="px-2.5 py-0.5 rounded-full font-label-sm text-[11px] font-bold ${signedIn ? "bg-secondary-container text-on-secondary-container" : "bg-surface-container text-on-surface-variant"}">${signedIn ? "Personalized" : "Guest"}</span>
      </div>

      ${guestUpgradeHtml}
      <div id="dlg-menu-err" class="hidden rounded-xl bg-error-container/50 text-on-error-container p-2.5 text-[12px]"></div>

      <!-- Appearance Theme Toggle -->
      <div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low">
        <span class="font-label-md text-label-md font-semibold text-on-surface flex items-center gap-2">
          <span class="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">${isDark ? "dark_mode" : "light_mode"}</span>
          <span>Theme</span>
        </span>
        <div class="flex items-center gap-1 bg-surface-container p-1 rounded-full">
          <button type="button" data-menu-theme="light" class="dlg-menu-theme-btn px-3 py-1 rounded-full font-label-sm text-[11px] font-semibold ${!isDark ? "bg-surface-container-lowest text-on-surface shadow-xs" : "text-on-surface-variant"}">Light</button>
          <button type="button" data-menu-theme="dark" class="dlg-menu-theme-btn px-3 py-1 rounded-full font-label-sm text-[11px] font-semibold ${isDark ? "bg-surface-container-lowest text-on-surface shadow-xs" : "text-on-surface-variant"}">Dark</button>
        </div>
      </div>

      <!-- Atmospheric Notifications & Workspace Links -->
      <div class="flex flex-col gap-1">
        ${currentRoute !== "dashboard" ? `
          <a href="#dashboard" class="dlg-nav-item flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-secondary-container/35 hover:bg-secondary-container/50 font-label-md text-label-md font-semibold text-on-surface transition-colors">
            <span class="flex items-center gap-2.5"><span class="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">grid_view</span><span>Back to Minimal Dashboard</span></span>
            <span class="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">chevron_right</span>
          </a>
        ` : ""}
        <button id="dlg-open-alerts-btn" type="button" class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-surface-container-low font-label-md text-label-md text-on-surface transition-colors">
          <span class="flex items-center gap-2.5"><span class="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">notifications</span><span>Notifications &amp; Clean Window</span></span>
          <span class="font-label-sm text-[11px] text-on-surface-variant">${t.aqi != null ? "AQI " + t.aqi : city.shortName}</span>
        </button>
        <a href="#ai-assistant" class="dlg-nav-item flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-surface-container-low font-label-md text-label-md text-on-surface transition-colors">
          <span class="flex items-center gap-2.5"><span class="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">neurology</span><span>Smog Copilot</span></span>
          <span class="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">chevron_right</span>
        </a>
        <a href="#impact-tracker" class="dlg-nav-item flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-surface-container-low font-label-md text-label-md text-on-surface transition-colors">
          <span class="flex items-center gap-2.5"><span class="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">vital_signs</span><span>Impact Tracker</span></span>
          <span class="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">chevron_right</span>
        </a>
        <a href="#community" class="dlg-nav-item flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-surface-container-low font-label-md text-label-md text-on-surface transition-colors">
          <span class="flex items-center gap-2.5"><span class="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">groups</span><span>Community Clean-Air</span></span>
          <span class="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">chevron_right</span>
        </a>
        <a href="#settings" class="dlg-nav-item flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-surface-container-low font-label-md text-label-md text-on-surface transition-colors">
          <span class="flex items-center gap-2.5"><span class="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">settings</span><span>Settings</span></span>
          <span class="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">chevron_right</span>
        </a>
      </div>

      ${presets.length ? `
        <div class="flex flex-col gap-2 pt-2 border-t border-surface-container">
          <div class="flex items-center justify-between">
            <span class="font-label-sm text-[11px] uppercase tracking-wider font-semibold text-on-surface-variant">Preview AQI Atmosphere</span>
            <button id="dlg-aqi-live-reset" type="button" class="font-label-sm text-[11px] font-semibold text-secondary hover:underline ${curPreview == null ? "hidden" : ""}">Reset to Live</button>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${presets.map(function (p) {
        const active = curPreview === p.aqi;
        return `<button type="button" data-menu-aqi="${p.aqi}" class="dlg-aqi-preset px-2.5 py-1 rounded-full font-label-sm text-[11px] ${active ? "bg-secondary text-on-secondary font-bold" : "bg-surface-container-low text-on-surface-variant hover:text-on-surface"}">${p.label}</button>`;
      }).join("")}
          </div>
        </div>
      ` : ""}
    `;

    window.VAYU_UI.openDialog({
      title: "Menu & Profile",
      subtitle: signedIn ? (state.user.email || "Google Sync Active") : "Calm clean-air controls",
      size: "sm",
      returnFocusTo: triggerEl,
      bodyHtml,
      footerHtml: signedIn
        ? `<div class="flex flex-wrap items-center gap-2"><button id="dlg-switch-acct-btn" type="button" class="px-4 py-2 rounded-full border border-outline-variant/65 text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container-low">Switch Account</button><button id="dlg-auth-btn" type="button" class="px-4 py-2 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-semibold hover:opacity-90 flex items-center gap-1.5"><span class="material-symbols-outlined text-[16px]">logout</span><span>Sign Out</span></button></div>`
        : `<button id="dlg-auth-btn" type="button" class="px-4 py-2 rounded-full border border-outline-variant/65 text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container-low">Switch Account</button>`,
      onMount: function (ctx) {
        ctx.bodyEl.querySelectorAll(".dlg-nav-item").forEach(function (a) {
          a.addEventListener("click", ctx.close);
        });

        const editProfBtn = document.getElementById("dlg-open-my-profile-btn");
        if (editProfBtn) {
          editProfBtn.addEventListener("click", function () {
            ctx.close();
            if (window.VAYU_PROFILE_MODAL) {
              window.VAYU_PROFILE_MODAL.openMyProfileDialog(triggerEl, function () { renderActiveRoute(); });
            } else {
              window.location.hash = "#household-profile";
            }
          });
        }

        const persBtn = document.getElementById("dlg-personalize-signin-btn");
        const menuErr = document.getElementById("dlg-menu-err");
        if (persBtn) {
          persBtn.addEventListener("click", async function () {
            if (!window.VAYU_DB || !window.VAYU_DB.signInWithGoogle) {
              ctx.close();
              window.location.hash = "#auth";
              return;
            }
            persBtn.disabled = true;
            const res = await window.VAYU_DB.signInWithGoogle();
            persBtn.disabled = false;
            if (!res.ok) {
              if (menuErr) {
                menuErr.textContent = res.error;
                menuErr.classList.remove("hidden");
              }
              return;
            }
            ctx.close();
            if (res.redirecting) return;
            setOnboarded(true);
            syncHeader();
            if (res.isNewUser || !state.profile.onboardingCompleted) {
              state.onboardingStep = 1;
              window.location.hash = "#onboarding";
            } else {
              renderActiveRoute();
            }
          });
        }

        ctx.bodyEl.querySelectorAll(".dlg-menu-theme-btn").forEach(function (tb) {
          tb.addEventListener("click", function () {
            toggleTheme(tb.getAttribute("data-menu-theme"));
            ctx.close();
          });
        });

        const alertsBtn = document.getElementById("dlg-open-alerts-btn");
        if (alertsBtn) {
          alertsBtn.addEventListener("click", function () {
            ctx.close();
            openAlertsDialog(triggerEl);
          });
        }

        ctx.bodyEl.querySelectorAll(".dlg-aqi-preset").forEach(function (pb) {
          pb.addEventListener("click", function () {
            const val = parseInt(pb.getAttribute("data-menu-aqi"), 10);
            if (window.VAYU_PAGES.dashboard && window.VAYU_PAGES.dashboard.applyHeroAqiVisuals) {
              window.VAYU_PAGES.dashboard.applyHeroAqiVisuals(val);
            }
            ctx.close();
          });
        });
        const rstBtn = document.getElementById("dlg-aqi-live-reset");
        if (rstBtn) {
          rstBtn.addEventListener("click", function () {
            if (window.VAYU_PAGES.dashboard && window.VAYU_PAGES.dashboard.applyHeroAqiVisuals) {
              window.VAYU_PAGES.dashboard.applyHeroAqiVisuals(null);
            }
            ctx.close();
          });
        }

        const switchBtn = document.getElementById("dlg-switch-acct-btn");
        if (switchBtn) {
          switchBtn.addEventListener("click", async function () {
            if (!window.VAYU_DB || !window.VAYU_DB.signInWithGoogle) {
              ctx.close();
              window.location.hash = "#auth";
              return;
            }
            switchBtn.disabled = true;
            const res = await window.VAYU_DB.signInWithGoogle();
            switchBtn.disabled = false;
            if (!res.ok) {
              if (menuErr) {
                menuErr.textContent = res.error;
                menuErr.classList.remove("hidden");
              }
              return;
            }
            ctx.close();
            if (res.redirecting) return;
            syncHeader();
            if (res.isNewUser || !window.VAYU_STATE.state.profile.onboardingCompleted) {
              window.VAYU_STATE.state.onboardingStep = 1;
              window.location.hash = "#onboarding";
            } else {
              renderActiveRoute();
            }
            showToast("Switched account to " + (res.user.displayName || res.user.email || "Google User"));
          });
        }

        const authBtn = document.getElementById("dlg-auth-btn");
        if (authBtn) {
          authBtn.addEventListener("click", async function () {
            ctx.close();
            if (signedIn && window.VAYU_DB && window.VAYU_DB.signOutUser) {
              await window.VAYU_DB.signOutUser();
              syncHeader();
              window.location.hash = "#auth";
              showToast("Signed out");
            } else {
              window.location.hash = "#auth";
            }
          });
        }
      }
    });
  }

  function updateActiveNav(route) {
    document.querySelectorAll(".desktop-nav-link").forEach(function (link) {
      const path = link.getAttribute("data-path");
      if (path === route) {
        link.classList.remove("text-on-surface-variant");
        link.classList.add("bg-surface-container-lowest", "text-on-surface", "font-semibold", "shadow-xs");
        link.setAttribute("aria-current", "page");
      } else {
        link.classList.remove("bg-surface-container-lowest", "text-on-surface", "font-semibold", "shadow-xs");
        link.classList.add("text-on-surface-variant");
        link.removeAttribute("aria-current");
      }
    });

    document.querySelectorAll(".mobile-nav-link").forEach(function (link) {
      const path = link.getAttribute("data-path");
      const pill = link.querySelector(".mobile-nav-pill");
      if (path === route) {
        link.classList.remove("text-on-surface-variant");
        link.classList.add("text-secondary", "font-bold");
        if (pill) pill.classList.add("bg-secondary-container/60");
        link.setAttribute("aria-current", "page");
      } else {
        link.classList.remove("text-secondary", "font-bold");
        link.classList.add("text-on-surface-variant");
        if (pill) pill.classList.remove("bg-secondary-container/60");
        link.removeAttribute("aria-current");
      }
    });

    document.querySelectorAll(".vayu-global-ws-btn").forEach(function (btn) {
      const targetRoute = (btn.getAttribute("data-route-hash") || "").replace(/^#/, "");
      const active = targetRoute === route;
      btn.classList.toggle("border-secondary/65", active);
      btn.classList.toggle("ring-1", active);
      btn.classList.toggle("ring-secondary/35", active);
      btn.classList.toggle("border-outline-variant/45", !active);
      if (active) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    const settingsIconBtn = document.getElementById("header-settings-btn");
    if (settingsIconBtn) {
      const isSettings = route === "settings";
      settingsIconBtn.classList.toggle("border-secondary/65", isSettings);
      settingsIconBtn.classList.toggle("ring-1", isSettings);
      settingsIconBtn.classList.toggle("ring-secondary/35", isSettings);
      settingsIconBtn.classList.toggle("text-secondary", isSettings);
      settingsIconBtn.classList.toggle("border-outline-variant/45", !isSettings);
      settingsIconBtn.classList.toggle("text-on-surface-variant", !isSettings);
      if (isSettings) {
        settingsIconBtn.setAttribute("aria-current", "page");
      } else {
        settingsIconBtn.removeAttribute("aria-current");
      }
    }

    const floatingAiBtn = document.getElementById("floating-ai-btn");
    if (floatingAiBtn) {
      const hideFloatingAi = route === "ai-assistant";
      floatingAiBtn.classList.toggle("hidden", hideFloatingAi);
      floatingAiBtn.classList.toggle("flex", !hideFloatingAi);
    }
  }

  function renderActiveRoute() {
    if (window.VAYU_UI && window.VAYU_UI.hasOpenDialog()) {
      window.VAYU_UI.closeDialog();
    }

    const parsed = parseRoute();
    currentRoute = parsed.base;
    currentSubRoute = parsed.sub;

    const fullHash = "#" + currentRoute + (currentSubRoute ? "/" + currentSubRoute : "");
    if (currentRoute !== "auth" && currentRoute !== "onboarding") {
      if (isNavigatingBack) {
        isNavigatingBack = false;
      } else if (navHistory[navHistory.length - 1] !== fullHash) {
        navHistory.push(fullHash);
        if (navHistory.length > 30) navHistory.shift();
      }
    }

    const dashboardShell = document.getElementById("dashboard-shell");
    const onboardingShell = document.getElementById("onboarding-shell");
    const onboardingHeader = document.getElementById("onboarding-header");
    const onboardingFooter = document.getElementById("onboarding-footer");
    const onboardingMain = document.getElementById("onboarding-main");

    if (currentRoute === "onboarding" || currentRoute === "auth") {
      if (dashboardShell) dashboardShell.classList.add("hidden");
      if (onboardingShell) onboardingShell.classList.remove("hidden");
      const isAuthGate = currentRoute === "auth";
      if (onboardingHeader) onboardingHeader.classList.toggle("hidden", isAuthGate);
      if (onboardingFooter) onboardingFooter.classList.toggle("hidden", isAuthGate);
      if (onboardingMain) {
        onboardingMain.classList.toggle("pt-16", !isAuthGate);
        onboardingMain.classList.toggle("pt-0", isAuthGate);
      }
    } else {
      if (onboardingShell) onboardingShell.classList.add("hidden");
      if (dashboardShell) dashboardShell.classList.remove("hidden");
    }

    const standaloneGuestLink = document.getElementById("standalone-guest-link");
    if (standaloneGuestLink) {
      standaloneGuestLink.classList.toggle("hidden", currentRoute === "auth");
    }

    document.querySelectorAll(".route-view").forEach(function (el) {
      el.classList.add("hidden");
    });

    const activeEl = document.getElementById("page-" + currentRoute);
    if (activeEl) {
      activeEl.classList.remove("hidden");
    }

    updateActiveNav(currentRoute);

    if (window.VAYU_PAGES && window.VAYU_PAGES[currentRoute]) {
      window.VAYU_PAGES[currentRoute].render(currentSubRoute);
    }

    closeMobileNav();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function markNotificationsRead() {
    window.VAYU_STATE.state.notificationsRead = true;
    syncHeader();
    showToast("All notifications marked as read");
  }

  function initHeaderListeners() {
    ["theme-toggle-btn", "onboarding-theme-toggle-btn"].forEach(function (id) {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener("click", function () {
          toggleTheme();
        });
      }
    });

    const cityBtn = document.getElementById("city-selector-btn");
    if (cityBtn) {
      cityBtn.addEventListener("click", function () {
        openStationDialog(cityBtn);
      });
    }

    const notifBtn = document.getElementById("notifications-btn");
    if (notifBtn) {
      notifBtn.addEventListener("click", function () {
        openAlertsDialog(notifBtn);
      });
    }

    const profBtn = document.getElementById("profile-menu-btn");
    if (profBtn) {
      profBtn.addEventListener("click", function () {
        openAccountDialog(profBtn);
      });
    }

    const simBadge = document.getElementById("smog-sim-active-badge");
    if (simBadge) {
      simBadge.addEventListener("click", function () {
        const { state, saveState } = window.VAYU_STATE;
        state.simulateSevereSmog = false;
        state.selectedHourIdx = null;
        saveState();
        syncHeader();
        renderActiveRoute();
        syncCustomPlansForTelemetry();
        showToast("Returned to live web telemetry");
      });
    }

    document.querySelectorAll(".vayu-global-ws-btn").forEach(function (wBtn) {
      wBtn.addEventListener("click", function () {
        const targetHash = wBtn.getAttribute("data-route-hash");
        if (targetHash) window.location.hash = targetHash;
      });
    });

    document.addEventListener("click", function (e) {
      const backBtn = e.target && e.target.closest ? e.target.closest(".vayu-section-back-btn") : null;
      if (!backBtn) return;
      e.preventDefault();
      goBack(backBtn.getAttribute("data-back-fallback") || "#dashboard");
    });

    // Lightweight cursor spotlight coordinate tracker for editorial sweep/spotlight surfaces
    document.addEventListener("pointermove", function (e) {
      const target = e.target && e.target.closest ? e.target.closest(".vayu-sweep-card, .vayu-spotlight") : null;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      target.style.setProperty("--mx", Math.round(e.clientX - rect.left) + "px");
      target.style.setProperty("--my", Math.round(e.clientY - rect.top) + "px");
    }, { passive: true });
  }

  function revealAppCleanly() {
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        document.body.classList.remove("vayu-booting");
      });
    });
  }

  function maybeAutoSyncGoogleTaskAlerts() {
    if (!window.VAYU_STATE || !window.VAYU_TASKS) return;
    const s = window.VAYU_STATE.state.settings;
    if (!s || !s.googleTasksAutoSync || !window.VAYU_TASKS.isConnected()) return;
    window.VAYU_TASKS.syncEligibleSituationAlerts().then(function (res) {
      if (res && res.ok && res.createdCount > 0) {
        showToast(`Synced ${res.createdCount} alert notification(s) to Google Tasks`);
      }
    });
  }

  function syncCustomPlansForTelemetry() {
    if (window.VAYU_CUSTOM_PLAN && window.VAYU_CUSTOM_PLAN.reevaluateAllPlans) {
      window.VAYU_CUSTOM_PLAN.reevaluateAllPlans(function () {
        if (currentRoute === "dashboard" && window.VAYU_PAGES && window.VAYU_PAGES.dashboard) {
          window.VAYU_PAGES.dashboard.render(currentSubRoute);
        }
        maybeAutoSyncGoogleTaskAlerts();
      });
    } else {
      maybeAutoSyncGoogleTaskAlerts();
    }
  }

  function selectCity(cityId) {
    if (cityId !== "live" && !window.VAYU_DATA.CITIES[cityId]) return;
    const { state, getCity, selectManualCity } = window.VAYU_STATE;
    selectManualCity(cityId);
    state.selectedNeighborhood = "All";
    state.selectedHourIdx = null;
    window.VAYU_STATE.saveState();
    syncHeader();
    renderActiveRoute();
    syncCustomPlansForTelemetry();
    showToast("Switched station to " + getCity().name);

    if (window.VAYU_LIVE && window.VAYU_LIVE.fetchCityHourlyLive) {
      window.VAYU_LIVE.fetchCityHourlyLive(cityId, true).then(function (ok) {
        if (ok) {
          syncHeader();
          renderActiveRoute();
          syncCustomPlansForTelemetry();
        }
      });
    }
  }

  function refreshLiveTelemetry(showNotification) {
    if (!window.VAYU_LIVE) return Promise.resolve(false);
    const { state } = window.VAYU_STATE;
    return Promise.all([
      window.VAYU_LIVE.fetchAllCitiesLive(true),
      window.VAYU_LIVE.fetchCityHourlyLive(state.cityId, true)
    ]).then(function () {
      syncHeader();
      renderActiveRoute();
      syncCustomPlansForTelemetry();
      if (showNotification) {
        const st = window.VAYU_LIVE.getStatus();
        showToast(st.isLive ? "Live AQI, pollution & traffic telemetry refreshed" : "Using cached atmospheric baseline");
      }
      return true;
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initHeaderListeners();
    syncHeader();
    renderActiveRoute();
    revealAppCleanly();
    window.setTimeout(function () {
      document.body.classList.remove("vayu-booting");
    }, 250);

    window.addEventListener("hashchange", function () {
      renderActiveRoute();
    });

    if (window.VAYU_LIVE) {
      const { state } = window.VAYU_STATE;
      if (state.locationStatus === "locating" && window.VAYU_LIVE.detectAndSyncUserLocation) {
        // First-time launch: request GPS cleanly in background without blocking onboarding UI
        window.VAYU_LIVE.detectAndSyncUserLocation({
          timeoutMs: 8000,
          switchActive: true
        }).then(function () {
          syncHeader();
          if (currentRoute === "auth" && window.VAYU_PAGES && window.VAYU_PAGES.auth && window.VAYU_PAGES.auth.syncLocationPill) {
            window.VAYU_PAGES.auth.syncLocationPill();
          } else {
            renderActiveRoute();
          }
          syncCustomPlansForTelemetry();
        });
      } else {
        // Returning launch: load telemetry for cached location immediately + quietly refresh GPS if permission granted
        Promise.all([
          window.VAYU_LIVE.fetchAllCitiesLive(false),
          window.VAYU_LIVE.fetchCityHourlyLive(state.cityId, false)
        ]).then(function () {
          syncHeader();
          renderActiveRoute();
          syncCustomPlansForTelemetry();
        });
        if (state.locationMode === "live" && window.VAYU_LIVE.maybeRefreshLiveInBackground) {
          window.VAYU_LIVE.maybeRefreshLiveInBackground(function () {
            syncHeader();
            renderActiveRoute();
            syncCustomPlansForTelemetry();
          });
        }
      }
    }

    if (window.VAYU_DB && window.VAYU_DB.init) {
      if (window.VAYU_DB.onAuthChange) {
        window.VAYU_DB.onAuthChange(function (user, info) {
          if (user && window.VAYU_STATE && window.VAYU_STATE.setOnboarded) {
            window.VAYU_STATE.setOnboarded(true);
          }
          syncHeader();
          const st = window.VAYU_STATE ? window.VAYU_STATE.state : null;
          if (user && ((info && info.isNewUser) || (st && !st.profile.onboardingCompleted)) && currentRoute === "auth") {
            if (st) st.onboardingStep = 1;
            window.location.hash = "#onboarding";
          } else if (user && currentRoute === "auth") {
            window.location.hash = "#dashboard";
          } else {
            renderActiveRoute();
          }
        });
      }
      window.VAYU_DB.init().then(function () {
        if (currentRoute === "settings" && window.VAYU_PAGES && window.VAYU_PAGES.settings) {
          window.VAYU_PAGES.settings.render(currentSubRoute);
        }
      });
    }
  });

  function goBack(fallbackHash) {
    const targetFallback = fallbackHash || "#dashboard";
    if (navHistory.length > 1) {
      navHistory.pop();
      const prev = navHistory[navHistory.length - 1];
      if (prev) {
        isNavigatingBack = true;
        window.location.hash = prev;
        return;
      }
    }
    navHistory.length = 0;
    window.location.hash = targetFallback;
  }

  window.VayuApp = {
    openMobileNav,
    closeMobileNav,
    openStationDialog,
    openAlertsDialog,
    openAccountDialog,
    syncHeader,
    syncThemeUI,
    toggleTheme,
    selectCity,
    refreshLiveTelemetry,
    renderActiveRoute,
    markNotificationsRead,
    goBack,
    showToast
  };
})(window);
