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
  const lastCloudTimestampByDoc = {};
  const createdAtByDoc = {};
  let inFlightHydration = null;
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

  function cancelPendingSync() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
  }

  function getDocIdForUser(user) {
    return user && user.uid ? ("user_" + user.uid) : getOrCreateHouseholdId();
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
        const redirRes = await authMod.getRedirectResult(auth);
        if (redirRes && window.VAYU_TASKS && window.VAYU_TASKS.setSessionToken) {
          const oauthCred = authMod.GoogleAuthProvider.credentialFromResult(redirRes);
          const tok = (oauthCred && oauthCred.accessToken) || (redirRes._tokenResponse && redirRes._tokenResponse.oauthAccessToken);
          if (tok) {
            window.VAYU_TASKS.setSessionToken(tok, redirRes.user && redirRes.user.email);
          }
        }
      } catch (redirErr) {}

      // Listen for Firebase Auth state changes
      authMod.onAuthStateChanged(auth, async function (user) {
        const prevUid = currentUser ? currentUser.uid : null;
        const nextUid = user ? user.uid : null;
        if (prevUid !== nextUid) {
          cancelPendingSync();
        }
        currentUser = user || null;
        if (user) {
          const targetDocId = getDocIdForUser(user);
          statusInfo.householdId = targetDocId;
          if (window.VAYU_TASKS && window.VAYU_TASKS.loadTokenObj) {
            const tk = window.VAYU_TASKS.loadTokenObj();
            if (tk && tk.email && user.email && tk.email.toLowerCase() !== user.email.toLowerCase()) {
              window.VAYU_TASKS.clearSessionToken();
            }
          }
          if (window.VAYU_STATE) {
            window.VAYU_STATE.bindAuthenticatedUser(user);
          }
          const result = await hydrateFromCloud({ docId: targetDocId, uid: user.uid, forceApply: prevUid !== nextUid });
          notifyAuthListeners(user, { isNewUser: result && result.isNewUser, switchedAccount: prevUid !== nextUid });
        } else {
          if (prevUid && window.VAYU_STATE) {
            window.VAYU_STATE.clearAuthenticatedUser();
          }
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
      cancelPendingSync();
      const provider = new authMod.GoogleAuthProvider();
      if (window.VAYU_STATE && window.VAYU_STATE.state.settings.googleTasksAutoSync) {
        provider.addScope("https://www.googleapis.com/auth/tasks");
      }
      provider.setCustomParameters({ prompt: "select_account" });
      const prevUid = currentUser ? currentUser.uid : null;
      const cred = await authMod.signInWithPopup(auth, provider);
      const user = cred.user;
      cancelPendingSync();
      currentUser = user;
      const targetDocId = getDocIdForUser(user);
      statusInfo.householdId = targetDocId;

      if (window.VAYU_TASKS && window.VAYU_TASKS.setSessionToken) {
        const oauthCred = authMod.GoogleAuthProvider.credentialFromResult(cred);
        const tok = (oauthCred && oauthCred.accessToken) || (cred._tokenResponse && cred._tokenResponse.oauthAccessToken);
        if (tok) {
          window.VAYU_TASKS.setSessionToken(tok, user && user.email);
        } else if (prevUid && prevUid !== user.uid && window.VAYU_TASKS.clearSessionToken) {
          window.VAYU_TASKS.clearSessionToken();
        }
      }

      const isNewAuthUser = Boolean(
        cred._tokenResponse && cred._tokenResponse.isNewUser
      ) || Boolean(
        user.metadata && user.metadata.creationTime === user.metadata.lastSignInTime
      );

      if (window.VAYU_STATE) {
        window.VAYU_STATE.bindAuthenticatedUser(user);
      }

      const cloudRes = await hydrateFromCloud({ docId: targetDocId, uid: user.uid, forceApply: true });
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

  async function connectGoogleTasks() {
    if (!initialized || !auth || !authMod) {
      return {
        ok: false,
        error: window.location.protocol === "file:"
          ? "Google Tasks authorization requires HTTP/HTTPS hosting (localhost or hosted domain) rather than file://."
          : "Firebase Authentication is not initialized yet. Configure Firebase keys first."
      };
    }

    try {
      const provider = new authMod.GoogleAuthProvider();
      provider.addScope("https://www.googleapis.com/auth/tasks");
      provider.setCustomParameters({ prompt: "consent", access_type: "online" });

      let cred = null;
      if (auth.currentUser && typeof authMod.reauthenticateWithPopup === "function") {
        try {
          cred = await authMod.reauthenticateWithPopup(auth.currentUser, provider);
        } catch (reauthErr) {
          cred = await authMod.signInWithPopup(auth, provider);
        }
      } else {
        cred = await authMod.signInWithPopup(auth, provider);
      }

      const user = cred && cred.user;
      if (user) {
        currentUser = user;
        statusInfo.householdId = "user_" + user.uid;
        if (window.VAYU_STATE) {
          window.VAYU_STATE.bindAuthenticatedUser(user);
        }
      }

      const oauthCred = authMod.GoogleAuthProvider.credentialFromResult(cred);
      const accessToken =
        (oauthCred && oauthCred.accessToken) ||
        (cred && cred._tokenResponse && cred._tokenResponse.oauthAccessToken) ||
        "";

      if (!accessToken) {
        return {
          ok: false,
          error: "Google granted login, but no Tasks OAuth access token was returned. Re-try and allow Tasks permission."
        };
      }

      if (window.VAYU_TASKS && window.VAYU_TASKS.setSessionToken) {
        window.VAYU_TASKS.setSessionToken(accessToken, user && user.email);
      }
      if (window.VAYU_STATE) {
        window.VAYU_STATE.state.settings.googleTasksAutoSync = true;
        window.VAYU_STATE.saveState();
      }

      return {
        ok: true,
        user,
        email: (user && user.email) || ""
      };
    } catch (err) {
      return {
        ok: false,
        error: formatAuthError(err)
      };
    }
  }

  async function signOutUser() {
    cancelPendingSync();
    try {
      if (auth && authMod) {
        await authMod.signOut(auth);
      }
    } catch (e) {}
    currentUser = null;
    inFlightHydration = null;
    statusInfo.householdId = getOrCreateHouseholdId();
    statusInfo.lastSyncedAt = null;
    if (window.VAYU_TASKS && window.VAYU_TASKS.clearSessionToken) {
      window.VAYU_TASKS.clearSessionToken();
    }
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

  async function hydrateFromCloud(opts) {
    if (!initialized || !db || !fs || !currentUser) return { isNewUser: false };
    const options = opts || {};
    const targetDocId = options.docId || getDocIdForUser(currentUser);
    const targetUid = options.uid !== undefined ? options.uid : (currentUser ? currentUser.uid : null);
    const forceApply = Boolean(options.forceApply);

    // Deduplicate concurrent hydration calls targeting the exact same user document (e.g. signInWithPopup + onAuthStateChanged)
    if (inFlightHydration && inFlightHydration.docId === targetDocId) {
      return inFlightHydration.promise;
    }

    const promise = (async function () {
      try {
        const ref = fs.doc(db, "vayuwise_households", targetDocId);
        const snap = await withTimeout(fs.getDoc(ref), 3500, "firestore-timeout");

        // Abort safely if user switched accounts while read was in flight
        if (targetDocId !== statusInfo.householdId) {
          return { isNewUser: false, stale: true };
        }

        if (snap.exists()) {
          const remote = snap.data();
          const remoteTs = remote.updatedAtMs || 0;
          if (remote.createdAtMs) {
            createdAtByDoc[targetDocId] = remote.createdAtMs;
          }
          const lastDocTs = lastCloudTimestampByDoc[targetDocId] || 0;
          const localTs = (window.VAYU_STATE && window.VAYU_STATE.state.updatedAtMs) || 0;

          if ((forceApply || remoteTs > lastDocTs || localTs === 0) && remoteTs >= localTs && window.VAYU_STATE) {
            lastCloudTimestampByDoc[targetDocId] = remoteTs;
            window.VAYU_STATE.applyCloudSnapshot(remote);
          } else if (localTs > remoteTs && targetUid && (!remote.uid || remote.uid === targetUid)) {
            await withTimeout(pushStateImmediate({ docId: targetDocId, uid: targetUid }), 3500, "firestore-timeout");
          }

          statusInfo.mode = "connected";
          statusInfo.lastSyncedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          statusInfo.note = `Synced user record (${targetDocId})`;
          const completed = Boolean(remote && remote.profile && remote.profile.onboardingCompleted);
          return { isNewUser: !completed };
        } else {
          await withTimeout(pushStateImmediate({ docId: targetDocId, uid: targetUid, isInitialCreate: true }), 3500, "firestore-timeout");
          return { isNewUser: true };
        }
      } catch (err) {
        const msg = (err && (err.code || err.message)) ? String(err.code || err.message) : "";
        statusInfo.mode = "awaiting-db";
        statusInfo.note =
          msg.includes("not-found") || msg.includes("404") || msg.includes("unavailable") || msg.includes("timeout")
            ? `Firestore database not created yet in project "${statusInfo.projectId}" (local per-user storage active)`
            : `Cloud sync fallback active (${msg || "offline"})`;
        return { isNewUser: !(window.VAYU_STATE && window.VAYU_STATE.state.profile.onboardingCompleted) };
      } finally {
        if (inFlightHydration && inFlightHydration.docId === targetDocId) {
          inFlightHydration = null;
        }
      }
    })();

    inFlightHydration = { docId: targetDocId, promise };
    return promise;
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

  async function pushStateImmediate(opts) {
    if (!initialized || !db || !fs || !window.VAYU_STATE || !currentUser) return;
    const options = opts || {};
    const expectedDocId = options.docId || getDocIdForUser(currentUser);
    const expectedUid = options.uid !== undefined ? options.uid : (currentUser ? currentUser.uid : null);
    const s = window.VAYU_STATE.state;

    // Never allow a write to cross between two different authenticated UIDs or stale account switches
    const activeStateUid = s.user && s.user.uid ? s.user.uid : null;
    if (expectedUid !== activeStateUid || expectedDocId !== statusInfo.householdId) {
      return;
    }

    try {
      const nowMs = Date.now();
      lastCloudTimestampByDoc[expectedDocId] = nowMs;
      s.updatedAtMs = nowMs;
      if (!createdAtByDoc[expectedDocId]) {
        createdAtByDoc[expectedDocId] = nowMs;
      }

      const ref = fs.doc(db, "vayuwise_households", expectedDocId);
      await fs.setDoc(
        ref,
        {
          uid: currentUser ? currentUser.uid : null,
          accountDocId: expectedDocId,
          storageScope: currentUser ? "authenticated-user" : "guest-session",
          userEmail: currentUser ? currentUser.email : null,
          userName: currentUser ? currentUser.displayName : null,
          userPhotoURL: (currentUser && window.VAYU_UI && window.VAYU_UI.safeImageUrl)
            ? (window.VAYU_UI.safeImageUrl(currentUser.photoURL) || null)
            : (currentUser && /^https:\/\//i.test(String(currentUser.photoURL || "")) ? currentUser.photoURL : null),
          createdAtMs: createdAtByDoc[expectedDocId],
          lastSignInAtMs: currentUser ? nowMs : null,
          theme: s.theme,
          cityId: s.cityId,
          locationMode: s.locationMode,
          liveLocation: s.liveLocation || null,
          simulateSevereSmog: s.simulateSevereSmog,
          profile: s.profile,
          settings: s.settings,
          doneActionIds: s.doneActionIds,
          joinedPledgeIds: s.joinedPledgeIds,
          customActions: s.customActions,
          customPlans: s.customPlans || [],
          impactRange: s.impactRange,
          actionTab: s.actionTab,
          actionCostFilter: s.actionCostFilter,
          pledgeCategoryFilter: s.pledgeCategoryFilter,
          selectedNeighborhood: s.selectedNeighborhood,
          simFamilies: s.simFamilies,
          simHabits: s.simHabits,
          chatHistory: (s.chatHistory || []).slice(-12),
          updatedAtMs: nowMs
        },
        { merge: true }
      );

      statusInfo.mode = "connected";
      statusInfo.lastSyncedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      statusInfo.note = `Synced user record (${expectedDocId})`;
    } catch (err) {
      statusInfo.mode = "awaiting-db";
    }
  }

  function scheduleSync() {
    if (!initialized) return;
    const queuedDocId = statusInfo.householdId;
    const queuedUid = currentUser ? currentUser.uid : null;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      pushStateImmediate({ docId: queuedDocId, uid: queuedUid });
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
    connectGoogleTasks,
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
