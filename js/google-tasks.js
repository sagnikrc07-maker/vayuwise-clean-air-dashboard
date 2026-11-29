(function (window) {
  "use strict";

  const TASKS_BASE = "https://tasks.googleapis.com/tasks/v1";
  const LEGACY_TOKEN_SESSION_KEY = "vayuwise_gtasks_token_v1";
  const SYNC_CACHE_KEY = "vayuwise_gtasks_synced_v1";
  const TASKLIST_ID_KEY = "vayuwise_gtasks_listid_v1";
  const DEFAULT_LIST_TITLE = "VayuWise Alerts";
  const REQUEST_TIMEOUT_MS = 8000;

  let autoSyncInFlight = false;
  // Keep OAuth bearer token strictly in memory (never persisted in localStorage/sessionStorage)
  let memoryToken = null;

  try {
    window.sessionStorage.removeItem(LEGACY_TOKEN_SESSION_KEY);
  } catch (e) {}

  function todayDateKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function todayDueRfc3339() {
    return `${todayDateKey()}T00:00:00.000Z`;
  }

  function loadTokenObj() {
    if (!memoryToken || !memoryToken.accessToken) return null;
    if (memoryToken.expiresAt && Date.now() >= memoryToken.expiresAt) {
      memoryToken = null;
      return null;
    }
    return memoryToken;
  }

  function setSessionToken(accessToken, email, ttlMs) {
    if (!accessToken || !String(accessToken).trim()) return false;
    memoryToken = {
      accessToken: String(accessToken).trim(),
      email: email || "",
      expiresAt: Date.now() + (ttlMs || 50 * 60 * 1000)
    };
    return true;
  }

  function getTasksAccountScopeKey() {
    const tok = loadTokenObj();
    if (tok && tok.email) return tok.email.trim().toLowerCase();
    const u = window.VAYU_STATE && window.VAYU_STATE.state && window.VAYU_STATE.state.user;
    if (u && u.uid) return "uid_" + u.uid;
    return "guest";
  }

  function getScopedSyncCacheKey() {
    return `${SYNC_CACHE_KEY}_${getTasksAccountScopeKey()}`;
  }

  function getScopedTaskListKey() {
    return `${TASKLIST_ID_KEY}_${getTasksAccountScopeKey()}`;
  }

  function clearSessionToken() {
    try {
      const scopedListKey = getScopedTaskListKey();
      memoryToken = null;
      window.sessionStorage.removeItem(LEGACY_TOKEN_SESSION_KEY);
      window.localStorage.removeItem(TASKLIST_ID_KEY);
      window.localStorage.removeItem(scopedListKey);
    } catch (e) {}
  }

  function getActiveToken() {
    const t = loadTokenObj();
    return t ? t.accessToken : "";
  }

  function isConnected() {
    return Boolean(getActiveToken());
  }

  function loadSyncedMap() {
    try {
      const raw = window.localStorage.getItem(getScopedSyncCacheKey());
      const parsed = raw ? JSON.parse(raw) || {} : {};
      // Retain only today's keys so alerts re-arm on a new day
      const today = todayDateKey();
      const cleaned = {};
      Object.keys(parsed).forEach(function (k) {
        if (k.indexOf(today + ":") === 0) {
          cleaned[k] = parsed[k];
        }
      });
      return cleaned;
    } catch (e) {
      return {};
    }
  }

  function markKeySynced(dedupeKey, taskId) {
    if (!dedupeKey) return;
    try {
      const map = loadSyncedMap();
      map[dedupeKey] = { taskId: taskId || "synced", ts: Date.now() };
      window.localStorage.setItem(getScopedSyncCacheKey(), JSON.stringify(map));
    } catch (e) {}
  }

  function isKeySyncedLocally(dedupeKey) {
    const map = loadSyncedMap();
    return Boolean(dedupeKey && map[dedupeKey]);
  }

  function formatApiError(status, bodyText) {
    let msg = "";
    try {
      const parsed = JSON.parse(bodyText);
      if (parsed && parsed.error && parsed.error.message) {
        msg = parsed.error.message;
      }
    } catch (e) {}

    if (status === 401) {
      clearSessionToken();
      return "Google Tasks session expired. Reconnect Google Tasks to continue.";
    }
    if (status === 403) {
      if (/has not been used in project|accessNotConfigured|disabled/i.test(msg || bodyText)) {
        return "Enable the Google Tasks API (tasks.googleapis.com) in Google Cloud Console for your Firebase project.";
      }
      if (/insufficient/i.test(msg || bodyText)) {
        return "Google Tasks write permission not granted. Reconnect and approve Tasks access.";
      }
      return msg || "Permission denied by Google Tasks API (HTTP 403).";
    }
    return msg || `Google Tasks API error (HTTP ${status}).`;
  }

  async function apiRequest(method, path, bodyObj) {
    const token = getActiveToken();
    if (!token) {
      const err = new Error("Google Tasks is not connected.");
      err.code = "no-token";
      throw err;
    }

    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(`${TASKS_BASE}${path}`, {
        method: method || "GET",
        signal: controller.signal,
        headers: Object.assign(
          { Authorization: `Bearer ${token}` },
          bodyObj ? { "Content-Type": "application/json" } : {}
        ),
        body: bodyObj ? JSON.stringify(bodyObj) : undefined
      });

      const text = await res.text().catch(function () { return ""; });
      if (!res.ok) {
        const err = new Error(formatApiError(res.status, text));
        err.status = res.status;
        throw err;
      }
      return text ? JSON.parse(text) : {};
    } finally {
      clearTimeout(timer);
    }
  }

  async function ensureVayuTaskList() {
    let cachedId = "";
    const listStorageKey = getScopedTaskListKey();
    try {
      cachedId = window.localStorage.getItem(listStorageKey) || "";
    } catch (e) {}

    const listsRes = await apiRequest("GET", "/users/@me/lists?maxResults=50");
    const items = Array.isArray(listsRes.items) ? listsRes.items : [];
    const found =
      (cachedId && items.find(function (l) { return l.id === cachedId; })) ||
      items.find(function (l) { return l.title === DEFAULT_LIST_TITLE; });

    if (found && found.id) {
      try { window.localStorage.setItem(listStorageKey, found.id); } catch (e) {}
      return found;
    }

    const created = await apiRequest("POST", "/users/@me/lists", { title: DEFAULT_LIST_TITLE });
    if (created && created.id) {
      try { window.localStorage.setItem(listStorageKey, created.id); } catch (e) {}
    }
    return created;
  }

  async function listAlertTasks() {
    const list = await ensureVayuTaskList();
    if (!list || !list.id) return { listTitle: DEFAULT_LIST_TITLE, items: [] };
    const tasksRes = await apiRequest(
      "GET",
      `/lists/${encodeURIComponent(list.id)}/tasks?showCompleted=false&maxResults=25`
    );
    const items = Array.isArray(tasksRes.items) ? tasksRes.items : [];
    return {
      listId: list.id,
      listTitle: list.title || DEFAULT_LIST_TITLE,
      items
    };
  }

  function buildSituationNotifications(city, t, state) {
    const c = city || { id: "delhi", name: "New Delhi, IN", shortName: "New Delhi" };
    const tel = t || {};
    const st = state || (window.VAYU_STATE && window.VAYU_STATE.state) || {};
    const s = st.settings || { aqiAlertThreshold: 200, cleanWindowAlerts: true, morningBriefPush: true };
    const today = todayDateKey();
    const list = [];

    const thresholdExceeded = tel.aqi != null && tel.aqi >= (s.aqiAlertThreshold || 200);
    if (thresholdExceeded || st.simulateSevereSmog) {
      list.push({
        id: "threshold_alert",
        dedupeKey: `${today}:threshold:${c.id}`,
        icon: "warning",
        severity: "high",
        badge: `AQI ${tel.aqi} ≥ ${s.aqiAlertThreshold}`,
        autoEligible: true,
        title: `[VayuWise Alert] Smog Threshold Triggered in ${c.shortName} (AQI ${tel.aqi})`,
        shortTitle: tel.alertTitle || "High Smog Threshold Alert",
        desc: `${c.name}: Live AQI ${tel.aqi} exceeded your AQI ${s.aqiAlertThreshold}+ alert limit. ${tel.infiltrationDesc || "Seal windows & use N95 mask outdoors."}`,
        notes: [
          `Situation: Emergency Smog Threshold (${s.aqiAlertThreshold}+) Triggered`,
          `Location: ${c.name}`,
          `Readings: US AQI ${tel.aqi} (${tel.category || ""}) · PM2.5 ${tel.pm25 != null ? tel.pm25 + " µg/m³" : "—"} · NO₂ ${tel.no2 != null ? tel.no2 + " ppb" : "—"} · Wind ${tel.windKmh || "—"} km/h`,
          `Action: ${tel.infiltrationDesc || "Keep street-facing windows sealed and wear an N95 mask outdoors."}`,
          `Safest Window: ${tel.cleanWindowRange || "Afternoon pocket"} (~AQI ${tel.cleanWindowAqi || "—"})`
        ].join("\n"),
        href: "#dashboard"
      });
    } else {
      list.push({
        id: "air_status",
        dedupeKey: `${today}:air:${c.id}`,
        icon: tel.aqi != null && tel.aqi > 150 ? "air" : "verified",
        severity: tel.aqi != null && tel.aqi > 150 ? "medium" : "normal",
        badge: tel.aqi != null ? `AQI ${tel.aqi}` : "Live",
        autoEligible: false,
        title: `[VayuWise] ${c.shortName} Air Status: AQI ${tel.aqi != null ? tel.aqi : "—"} (${tel.category || "Live"})`,
        shortTitle: tel.alertTitle || "Current Atmospheric Status",
        desc: tel.aqi != null ? `${c.name}: AQI ${tel.aqi} (${tel.category}).` : `${c.name}: Syncing live Open-Meteo AQI...`,
        notes: [
          `Location: ${c.name}`,
          `Status: AQI ${tel.aqi != null ? tel.aqi : "—"} (${tel.category || "Live"}) · PM2.5 ${tel.pm25 != null ? tel.pm25 + " µg/m³" : "—"}`,
          `Guidance: ${tel.alertMsg || tel.briefText || ""}`
        ].join("\n"),
        href: "#dashboard"
      });
    }

    if (tel.cleanWindowRange && !String(tel.cleanWindowRange).includes("Syncing")) {
      list.push({
        id: "clean_window",
        dedupeKey: `${today}:cleanwin:${c.id}`,
        icon: "wb_sunny",
        severity: "normal",
        badge: s.cleanWindowAlerts ? "Auto Alert On" : "Window",
        autoEligible: Boolean(s.cleanWindowAlerts),
        title: `[VayuWise] Clean-Air Window (${tel.cleanWindowRange}) · ${c.shortName}`,
        shortTitle: `Clean Window: ${tel.cleanWindowRange}`,
        desc: `Expected AQI ${tel.cleanWindowAqi}. Ideal window for brief errands and room aeration.`,
        notes: [
          `Situation: Daily Midday Clean-Window Reminder`,
          `Location: ${c.name}`,
          `Window: ${tel.cleanWindowRange} (Projected AQI ${tel.cleanWindowAqi})`,
          `Recommended Use: Flush indoor CO₂ with brief cross-ventilation and complete outdoor errands during this dispersion pocket.`
        ].join("\n"),
        href: "#action-plan"
      });
    }

    if (s.morningBriefPush) {
      list.push({
        id: "morning_digest",
        dedupeKey: `${today}:morning:${c.id}`,
        icon: "notifications_active",
        severity: "normal",
        badge: "7:30 AM Digest",
        autoEligible: true,
        title: `[VayuWise Digest] Morning Smog Prep · ${c.shortName}`,
        shortTitle: "Morning Smog Brief Digest",
        desc: `Daily commute & mask check for ${c.shortName}. Clean window ${tel.cleanWindowRange || "TBD"}.`,
        notes: [
          `Situation: Morning Smog Brief Digest`,
          `Location: ${c.name}`,
          `Morning Status: Current AQI ${tel.aqi != null ? tel.aqi : "—"} (${tel.category || ""})`,
          `Prep: Verify N95 masks before school/office commutes and track ${tel.cleanWindowRange || "afternoon"} dispersion window.`
        ].join("\n"),
        href: "#action-plan"
      });
    }

    const plans = Array.isArray(st.customPlans) ? st.customPlans : [];
    plans.slice(0, 2).forEach(function (pl) {
      const code = (pl.combined && pl.combined.code) || (pl.timingEval && pl.timingEval.tier) || "good";
      const chipLabel = (pl.combined && pl.combined.chipLabel) || (pl.timingEval && pl.timingEval.chipLabel) || "Checked";
      const timeDisplay = (pl.timingEval && pl.timingEval.startDisplay) || pl.startTime || "Today";
      const isWarning = code === "avoid" || code === "avoid_both" || code === "avoid_time" || code === "avoid_route" || code === "mixed" || code === "caution";
      const routeSuffix = pl.routeEval && pl.routeEval.routeLabel ? ` · Route: ${pl.routeEval.routeLabel}` : "";
      list.push({
        id: "custom_plan_" + pl.id,
        dedupeKey: `${today}:plan:${pl.id}:${code}`,
        icon: isWarning ? "directions_walk" : "event_available",
        severity: isWarning ? "high" : "normal",
        badge: chipLabel,
        autoEligible: code === "avoid" || code === "avoid_both" || code === "avoid_time" || code === "avoid_route",
        title: `[VayuWise Plan] ${pl.activity} (${timeDisplay}) · ${chipLabel}`,
        shortTitle: `${pl.activity} · ${timeDisplay} · ${chipLabel}`,
        desc: (pl.combined && pl.combined.actionAdvice) || (pl.timingEval && pl.timingEval.comment) || "Scheduled outdoor check.",
        notes: [
          `Situation: Custom Outdoor Plan Advisory (${chipLabel})`,
          `Activity: ${pl.activity} at ${timeDisplay} (${pl.durationMins || 45} min)${routeSuffix}`,
          `Location: ${c.name}`,
          `Timing Verdict: ${(pl.timingEval && pl.timingEval.comment) || ""}`,
          pl.routeEval ? `Route Verdict: ${pl.routeEval.routeComment}` : "",
          `Recommendation: ${(pl.combined && pl.combined.actionAdvice) || ""}`
        ].filter(Boolean).join("\n"),
        href: "#dashboard"
      });
    });

    return list;
  }

  async function pushNotificationTask(notifObj, forceDuplicate) {
    if (!notifObj || !notifObj.title) {
      return { ok: false, error: "Invalid notification payload." };
    }
    const dedupeKey = notifObj.dedupeKey || `${todayDateKey()}:custom:${notifObj.title.slice(0, 30)}`;
    if (!forceDuplicate && isKeySyncedLocally(dedupeKey)) {
      return { ok: true, skippedDuplicate: true, dedupeKey };
    }

    const list = await ensureVayuTaskList();
    if (!list || !list.id) {
      return { ok: false, error: "Unable to resolve Google Tasks list." };
    }

    // Check existing open tasks on the remote list to prevent duplicates across browsers
    if (!forceDuplicate) {
      try {
        const existingRes = await apiRequest(
          "GET",
          `/lists/${encodeURIComponent(list.id)}/tasks?showCompleted=false&maxResults=30`
        );
        const existing = Array.isArray(existingRes.items) ? existingRes.items : [];
        const sig = `[vayu-key:${dedupeKey}]`;
        const match = existing.find(function (item) {
          return (item.notes && item.notes.indexOf(sig) >= 0) || item.title === notifObj.title;
        });
        if (match) {
          markKeySynced(dedupeKey, match.id);
          return { ok: true, skippedDuplicate: true, task: match, dedupeKey };
        }
      } catch (e) {}
    }

    const fullNotes = `${notifObj.notes || notifObj.desc || ""}\n\n[vayu-key:${dedupeKey}]`.trim();
    const created = await apiRequest(
      "POST",
      `/lists/${encodeURIComponent(list.id)}/tasks`,
      {
        title: notifObj.title,
        notes: fullNotes,
        due: todayDueRfc3339()
      }
    );

    markKeySynced(dedupeKey, created && created.id);
    return {
      ok: true,
      created: true,
      task: created,
      listTitle: list.title || DEFAULT_LIST_TITLE,
      dedupeKey
    };
  }

  async function syncEligibleSituationAlerts(options) {
    const opts = options || {};
    if (!isConnected() || !window.VAYU_STATE) {
      return { ok: false, syncedCount: 0, reason: "not-connected" };
    }
    if (autoSyncInFlight) {
      return { ok: false, syncedCount: 0, reason: "in-flight" };
    }

    autoSyncInFlight = true;
    try {
      const { state, getCity, getTelemetry } = window.VAYU_STATE;
      const situations = buildSituationNotifications(getCity(), getTelemetry(), state);
      const targets = opts.syncAll
        ? situations
        : situations.filter(function (item) { return item.autoEligible; });

      let createdCount = 0;
      let skippedCount = 0;

      for (let i = 0; i < targets.length; i++) {
        const res = await pushNotificationTask(targets[i], false);
        if (res.ok && res.created) createdCount++;
        else if (res.ok && res.skippedDuplicate) skippedCount++;
      }

      return {
        ok: true,
        createdCount,
        skippedCount,
        totalChecked: targets.length
      };
    } catch (err) {
      return {
        ok: false,
        syncedCount: 0,
        error: err && err.message ? err.message : "Failed to sync alerts to Google Tasks."
      };
    } finally {
      autoSyncInFlight = false;
    }
  }

  async function completeTask(listId, taskId) {
    if (!listId || !taskId) return false;
    await apiRequest(
      "PATCH",
      `/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
      { status: "completed" }
    );
    return true;
  }

  async function deleteTask(listId, taskId) {
    if (!listId || !taskId) return false;
    await apiRequest(
      "DELETE",
      `/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`
    );
    return true;
  }

  async function createTaskForCustomPlan(plan, city) {
    if (!plan) return { ok: false, error: "No custom plan selected." };
    const st = (window.VAYU_STATE && window.VAYU_STATE.state) || {};
    const c = city || (window.VAYU_STATE && window.VAYU_STATE.getCity ? window.VAYU_STATE.getCity() : { id: "city", name: "Local Area", shortName: "Local Area" });
    const list = buildSituationNotifications(c, null, Object.assign({}, st, { customPlans: [plan] }));
    const planItem = list.find(function (x) { return x.id === "custom_plan_" + plan.id; });
    if (!planItem) return { ok: false, error: "Unable to format plan task." };
    return pushNotificationTask(planItem, false);
  }

  function getStatus() {
    const tok = loadTokenObj();
    const s = window.VAYU_STATE && window.VAYU_STATE.state ? window.VAYU_STATE.state.settings : {};
    return {
      connected: Boolean(tok && tok.accessToken),
      email: (tok && tok.email) || "",
      expiresAt: (tok && tok.expiresAt) || 0,
      autoSync: Boolean(s && s.googleTasksAutoSync),
      defaultListTitle: DEFAULT_LIST_TITLE
    };
  }

  window.VAYU_TASKS = {
    getStatus,
    isConnected,
    loadTokenObj,
    setSessionToken,
    clearSessionToken,
    buildSituationNotifications,
    ensureVayuTaskList,
    listAlertTasks,
    pushNotificationTask,
    syncEligibleSituationAlerts,
    createTaskForCustomPlan,
    completeTask,
    deleteTask,
    loadSyncedMap
  };
})(window);
