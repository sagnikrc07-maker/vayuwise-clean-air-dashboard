(function (window) {
  "use strict";

  const SDK_BASE = "https://www.gstatic.com/firebasejs/13.4.0";
  const HOUSEHOLD_ID_KEY = "vayuwise_household_id";

  let app = null;
  let analytics = null;
  let db = null;
  let fs = null;
  let auth = null;
  let authMod = null;
  let currentUser = null;
  let initialized = false;
  let saveTimer = null;
  let lastCloudTimestamp = 0;
  const authListeners = [];

  const cfgAtLoad = window.VAYU_FIREBASE_CONFIG;
  const hasConfigAtLoad = Boolean(
    cfgAtLoad && cfgAtLoad.apiKey && cfgAtLoad.apiKey !== "YOUR_FIREBASE_API_KEY" && cfgAtLoad.projectId
  );

  const statusInfo = {
    mode: hasConfigAtLoad ? "connecting" : "local",
    projectId: hasConfigAtLoad ? cfgAtLoad.projectId : null,
    householdId: getOrCreateHouseholdId(),
    lastSyncedAt: null,
    note: hasConfigAtLoad
      ? `Connecting to Firebase (${cfgAtLoad.projectId})...`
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

  function notifyAuthListeners(user, info) {
    authListeners.forEach(function (cb) {
      try {
        cb(user, info || {});
      } catch (e) {}
    });
  }

  function onAuthChange(cb) {
    if (typeof cb === "function") {
      authListeners.push(cb);
    }
  }

  function formatAuthError(err) {
    const code = (err && err.code) || "";
    const msg = (err && err.message) || "";
    if (window.location.protocol === "file:") {
      return "Google sign-in requires serving the app over HTTP/HTTPS (e.g. localhost or a hosted domain) rather than file://.";
    }
    if (code === "auth/operation-not-allowed") {
      return "Enable the Google sign-in provider in Firebase Console → Authentication → Sign-in method.";
    }
    if (code === "auth/unauthorized-domain") {
      return `Add "${window.location.hostname}" under Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      return "Google sign-in window was closed before completing.";
    }
    if (code === "auth/popup-blocked") {
      return "Pop-up was blocked by the browser. Allow pop-ups for this site and try again.";
    }
    return msg || "Unable to complete Google sign-in.";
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
      const [appModule, fsModule, authModule] = await Promise.all([
        import(`${SDK_BASE}/firebase-app.js`),
        import(`${SDK_BASE}/firebase-firestore.js`),
        import(`${SDK_BASE}/firebase-auth.js`)
      ]);

      app = appModule.initializeApp(cfg);
      fs = fsModule;
      db = fsModule.getFirestore(app);
      authMod = authModule;
      auth = authModule.getAuth(app);
      initialized = true;

      if (
        cfg.measurementId &&
        (window.location.protocol === "http:" || window.location.protocol === "https:")
      ) {
        try {
          const analyticsMod = await import(`${SDK_BASE}/firebase-analytics.js`);
          analytics = analyticsMod.getAnalytics(app);
        } catch (analyticsErr) {}
      }

      // Check redirect sign-in result if returning from redirect flow
      try {
        await authMod.getRedirectResult(auth);
      } catch (redirErr) {}

      // Listen for Firebase Auth state changes
      authMod.onAuthStateChanged(auth, async function (user) {
        currentUser = user || null;
        if (user) {
          statusInfo.householdId = "user_" + user.uid;
          if (window.VAYU_STATE) {
            window.VAYU_STATE.bindAuthenticatedUser(user);
          }
          const result = await hydrateFromCloud();
          notifyAuthListeners(user, { isNewUser: result && result.isNewUser });
        } else {
          statusInfo.householdId = getOrCreateHouseholdId();
          notifyAuthListeners(null, { isNewUser: false });
        }
      });

      await seedTelemetryIfNeeded();
    } catch (err) {
      statusInfo.mode = "awaiting-db";
      statusInfo.note = "Firebase initialized; Cloud Firestore database not yet reachable";
    }

    return statusInfo;
  }

  async function signInWithGoogle() {
    if (!initialized || !auth || !authMod) {
      return {
        ok: false,
        error: window.location.protocol === "file:"
          ? "Google sign-in requires HTTP/HTTPS hosting (such as http://localhost). Click 'Continue as Guest' for local file:// preview."
          : "Firebase Authentication is not initialized yet. Check your Firebase configuration."
      };
    }

    try {
      const provider = new authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const cred = await authMod.signInWithPopup(auth, provider);
      const user = cred.user;
      currentUser = user;
      statusInfo.householdId = "user_" + user.uid;

      const isNewAuthUser = Boolean(
        cred._tokenResponse && cred._tokenResponse.isNewUser
      ) || Boolean(
        user.metadata && user.metadata.creationTime === user.metadata.lastSignInTime
      );

      if (window.VAYU_STATE) {
        window.VAYU_STATE.bindAuthenticatedUser(user);
      }

      const cloudRes = await hydrateFromCloud();
      const hasSaved = Boolean(window.VAYU_STATE && window.VAYU_STATE.state.profile.onboardingCompleted);
      const needsOnboarding = !hasSaved && (isNewAuthUser || !cloudRes || cloudRes.isNewUser);

      return {
        ok: true,
        user,
        isNewUser: needsOnboarding
      };
    } catch (err) {
      if (err && err.code === "auth/popup-blocked") {
        try {
          const provider = new authMod.GoogleAuthProvider();
          await authMod.signInWithRedirect(auth, provider);
          return { ok: true, redirecting: true };
        } catch (redirErr) {
          return { ok: false, error: formatAuthError(redirErr) };
        }
      }
      return { ok: false, error: formatAuthError(err) };
    }
  }

  async function signOutUser() {
    try {
      if (auth && authMod) {
        await authMod.signOut(auth);
      }
    } catch (e) {}
    currentUser = null;
    statusInfo.householdId = getOrCreateHouseholdId();
    if (window.VAYU_STATE) {
      window.VAYU_STATE.clearAuthenticatedUser();
    }
    notifyAuthListeners(null, { signedOut: true });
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
    if (!initialized || !db || !fs) return { isNewUser: false };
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
        const completed = Boolean(remote && remote.profile && remote.profile.onboardingCompleted);
        return { isNewUser: !completed };
      } else {
        await withTimeout(pushStateImmediate(), 3500, "firestore-timeout");
        return { isNewUser: true };
      }
    } catch (err) {
      const msg = (err && (err.code || err.message)) ? String(err.code || err.message) : "";
      statusInfo.mode = "awaiting-db";
      statusInfo.note =
        msg.includes("not-found") || msg.includes("404") || msg.includes("unavailable") || msg.includes("timeout")
          ? `Firestore database not created yet in project "${statusInfo.projectId}" (local fallback active)`
          : `Cloud sync fallback active (${msg || "offline"})`;
      return { isNewUser: !(window.VAYU_STATE && window.VAYU_STATE.state.profile.onboardingCompleted) };
    }
  }

  async function seedTelemetryIfNeeded() {
    if (!initialized || !db || !fs || statusInfo.mode !== "connected") return;
    try {
      const city = window.VAYU_STATE ? window.VAYU_STATE.getCity() : window.VAYU_DATA.CITIES.delhi;
      const live = window.VAYU_STATE ? window.VAYU_STATE.getTelemetry() : null;
      if (!live || !live.isLiveWeb || live.aqi == null) return;
      const telemetryRef = fs.doc(db, "vayuwise_telemetry", city.id);
      await fs.setDoc(
        telemetryRef,
        {
          cityId: city.id,
          name: city.name,
          station: city.station,
          liveAqi: live.aqi,
          pm25: live.pm25,
          pm10: live.pm10,
          updatedAtMs: Date.now()
        },
        { merge: true }
      );
    } catch (e) {}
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
          uid: currentUser ? currentUser.uid : null,
          userEmail: currentUser ? currentUser.email : null,
          userName: currentUser ? currentUser.displayName : null,
          theme: s.theme,
          cityId: s.cityId,
          simulateSevereSmog: s.simulateSevereSmog,
          profile: s.profile,
          settings: s.settings,
          doneActionIds: s.doneActionIds,
          joinedPledgeIds: s.joinedPledgeIds,
          customActions: s.customActions,
          customPlans: s.customPlans || [],
          impactRange: s.impactRange,
          simFamilies: s.simFamilies,
          simHabits: s.simHabits,
          chatHistory: (s.chatHistory || []).slice(-12),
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

  function getCurrentUser() {
    return currentUser;
  }

  function getFirebaseApp() {
    return app;
  }

  function getStatus() {
    return Object.assign({}, statusInfo, {
      isSignedIn: Boolean(currentUser)
    });
  }

  window.VAYU_DB = {
    init,
    signInWithGoogle,
    signOutUser,
    onAuthChange,
    getCurrentUser,
    getFirebaseApp,
    scheduleSync,
    pushStateImmediate,
    hydrateFromCloud,
    getStatus
  };
})(window);
