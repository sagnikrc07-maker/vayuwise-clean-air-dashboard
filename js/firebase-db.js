(function (window) {
  "use strict";

  const SDK_BASE = "https://www.gstatic.com/firebasejs/13.4.0";
  const HOUSEHOLD_ID_KEY = "vayuwise_household_id";

  let app = null;
  let analytics = null;
  let db = null;
  let fs = null;
  let initialized = false;
  let saveTimer = null;
  let lastCloudTimestamp = 0;

  const cfgAtLoad = window.VAYU_FIREBASE_CONFIG;
  const hasConfigAtLoad = Boolean(
    cfgAtLoad && cfgAtLoad.apiKey && cfgAtLoad.apiKey !== "YOUR_FIREBASE_API_KEY" && cfgAtLoad.projectId
  );

  const statusInfo = {
    mode: hasConfigAtLoad ? "connecting" : "local", // "local" | "connecting" | "connected" | "awaiting-db"
    projectId: hasConfigAtLoad ? cfgAtLoad.projectId : null,
    householdId: getOrCreateHouseholdId(),
    lastSyncedAt: null,
    note: hasConfigAtLoad
      ? `Connecting to Firestore (${cfgAtLoad.projectId})...`
      : "Using local browser storage"
  };

  function getOrCreateHouseholdId() {
    try {
      let id = window.localStorage.getItem(HOUSEHOLD_ID_KEY);
      if (!id || id.length < 6) {
        id = "hh_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        window.localStorage.setItem(HOUSEHOLD_ID_KEY, id);
      }
      return id;
    } catch (e) {
      return "hh_guest_session";
    }
  }

  function setHouseholdId(newId) {
    const clean = (newId || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
    if (clean.length < 6 || clean.length > 64) return false;
    try {
      window.localStorage.setItem(HOUSEHOLD_ID_KEY, clean);
    } catch (e) {}
    statusInfo.householdId = clean;
    if (initialized && db && fs) {
      hydrateFromCloud();
    }
    return true;
  }

  async function init() {
    const cfg = window.VAYU_FIREBASE_CONFIG;
    if (!cfg || !cfg.apiKey || cfg.apiKey === "YOUR_FIREBASE_API_KEY" || !cfg.projectId) {
      statusInfo.mode = "local";
      statusInfo.note = "No Firebase config detected; running in local storage mode";
      return statusInfo;
    }

    statusInfo.mode = "connecting";
    statusInfo.projectId = cfg.projectId;

    try {
      const appMod = await import(`${SDK_BASE}/firebase-app.js`);
      const fsMod = await import(`${SDK_BASE}/firebase-firestore.js`);

      app = appMod.initializeApp(cfg);
      fs = fsMod;
      db = fsMod.getFirestore(app);
      initialized = true;

      // Enable Analytics only on HTTP/HTTPS origins to avoid file:// cookie exceptions
      if (
        cfg.measurementId &&
        (window.location.protocol === "http:" || window.location.protocol === "https:")
      ) {
        try {
          const analyticsMod = await import(`${SDK_BASE}/firebase-analytics.js`);
          analytics = analyticsMod.getAnalytics(app);
        } catch (analyticsErr) {
          // Analytics blocked or disabled in private mode; ignore silently
        }
      }

      await hydrateFromCloud();
      await seedTelemetryIfNeeded();
    } catch (err) {
      statusInfo.mode = "awaiting-db";
      statusInfo.note = "Firebase initialized; Cloud Firestore database not yet reachable";
    }

    return statusInfo;
  }

  function withTimeout(promise, ms, label) {
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        setTimeout(function () {
          reject(new Error(label || "timeout"));
        }, ms);
      })
    ]);
  }

  async function hydrateFromCloud() {
    if (!initialized || !db || !fs) return;
    try {
      const ref = fs.doc(db, "vayuwise_households", statusInfo.householdId);
      const snap = await withTimeout(fs.getDoc(ref), 3500, "firestore-timeout");

      if (snap.exists()) {
        const remote = snap.data();
        const remoteTs = remote.updatedAtMs || 0;
        if (remoteTs > lastCloudTimestamp && window.VAYU_STATE) {
          lastCloudTimestamp = remoteTs;
          window.VAYU_STATE.applyCloudSnapshot(remote);
        }
        statusInfo.mode = "connected";
        statusInfo.lastSyncedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        statusInfo.note = `Synced with Firestore (${statusInfo.projectId})`;
      } else {
        // First run for this household: seed Firestore document silently
        await withTimeout(pushStateImmediate(), 3500, "firestore-timeout");
      }
    } catch (err) {
      const msg = (err && (err.code || err.message)) ? String(err.code || err.message) : "";
      statusInfo.mode = "awaiting-db";
      statusInfo.note =
        msg.includes("not-found") || msg.includes("404") || msg.includes("unavailable") || msg.includes("timeout")
          ? `Firestore database not created yet in project "${statusInfo.projectId}" (local fallback active)`
          : `Cloud sync fallback active (${msg || "offline"})`;
    }
  }

  async function seedTelemetryIfNeeded() {
    if (!initialized || !db || !fs || statusInfo.mode !== "connected") return;
    try {
      const city = window.VAYU_STATE ? window.VAYU_STATE.getCity() : window.VAYU_DATA.CITIES.delhi;
      const telemetryRef = fs.doc(db, "vayuwise_telemetry", city.id);
      await fs.setDoc(
        telemetryRef,
        {
          cityId: city.id,
          name: city.name,
          station: city.station,
          severeAqi: city.severe.aqi,
          baselineAqi: city.baseline.aqi,
          updatedAtMs: Date.now()
        },
        { merge: true }
      );
    } catch (e) {
      // Ignore quietly if rules/DB are pending
    }
  }

  async function pushStateImmediate() {
    if (!initialized || !db || !fs || !window.VAYU_STATE) return;
    try {
      const s = window.VAYU_STATE.state;
      const nowMs = Date.now();
      lastCloudTimestamp = nowMs;
      const ref = fs.doc(db, "vayuwise_households", statusInfo.householdId);
      await fs.setDoc(
        ref,
        {
          theme: s.theme,
          cityId: s.cityId,
          simulateSevereSmog: s.simulateSevereSmog,
          profile: s.profile,
          settings: s.settings,
          doneActionIds: s.doneActionIds,
          joinedPledgeIds: s.joinedPledgeIds,
          customActions: s.customActions,
          impactRange: s.impactRange,
          simFamilies: s.simFamilies,
          simHabits: s.simHabits,
          chatHistory: (s.chatHistory || []).slice(-12),
          updatedAtMs: nowMs
        },
        { merge: true }
      );

      // Sync community pledge participation counter
      const commRef = fs.doc(db, "vayuwise_community", "delhi_ncr_pledges");
      await fs.setDoc(
        commRef,
        {
          householdId: statusInfo.householdId,
          joinedPledgeIds: s.joinedPledgeIds,
          simFamilies: s.simFamilies,
          updatedAtMs: nowMs
        },
        { merge: true }
      );

      statusInfo.mode = "connected";
      statusInfo.lastSyncedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      statusInfo.note = `Synced with Firestore (${statusInfo.projectId})`;
    } catch (err) {
      statusInfo.mode = "awaiting-db";
    }
  }

  function scheduleSync() {
    if (!initialized) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      pushStateImmediate();
    }, 450);
  }

  function getStatus() {
    return Object.assign({}, statusInfo);
  }

  window.VAYU_DB = {
    init,
    scheduleSync,
    pushStateImmediate,
    hydrateFromCloud,
    getStatus,
    setHouseholdId
  };
})(window);
