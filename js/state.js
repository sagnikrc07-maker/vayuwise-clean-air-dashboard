(function (window) {
  "use strict";

  const STORAGE_KEY = "vayuwise_state_v3";
  const ACCOUNT_SNAPSHOT_PREFIX = "vayuwise_account_v1_";
  const GUEST_SNAPSHOT_KEY = "vayuwise_guest_state_v1";
  const ONBOARDED_KEY = "vayuwise_onboarded";
  const LOCATION_CACHE_KEY = "vayuwise_location_cache_v1";
  const PROFILES_BY_UID_KEY = "vayuwise_profiles_by_uid_v1";

  const DEFAULT_PROFILE = {
    householdName: "",
    memberCount: 1,
    familySizeTier: "2-3",
    hasChildrenUnder12: false,
    hasSeniorsOver60: false,
    dailyElectricityTier: "5-12 kWh/day",
    appliances: [],
    dailyFuelTier: "Light <1L/day",
    fuelTypes: ["Petrol"],
    commuteModes: [],
    commuteTiming: ["Morning 7–10 AM"],
    outdoorRoutines: [],
    preferredOutdoorWindow: "Evening",
    healthConditions: ["None of the above"],
    members: [
      { name: "", role: "Adult", commute: "Metro / Public Transit" }
    ],
    sensitivity: "No Known Respiratory Condition",
    commute: ["Metro / Public Transit"],
    homeType: "Apartment",
    filtration: ["Natural Ventilation Only"],
    ventilationHabit: "Afternoon Clean-Window Only",
    outdoorActivity: "Evening Outdoor Walks",
    indoorSources: [],
    electricityRoutines: [],
    gasBurnerRoutines: [],
    fossilFuelRoutines: [],
    customRoutineNote: "",
    budget: "Budget-Friendly Upgrades",
    onboardingCompleted: false
  };

  const DEFAULT_SETTINGS = {
    aqiAlertThreshold: 200,
    cleanWindowAlerts: true,
    morningBriefPush: true,
    googleTasksAutoSync: false,
    unitStandard: "US AQI",
    concentrationUnit: "µg/m³"
  };

  const UNSAFE_OBJECT_KEYS = {
    "__proto__": true,
    "constructor": true,
    "prototype": true
  };

  function stripUnsafeKeys(val, depth) {
    const d = depth || 0;
    if (d > 8 || val == null || typeof val !== "object") return val;
    if (Array.isArray(val)) {
      return val.map(function (item) { return stripUnsafeKeys(item, d + 1); });
    }
    const clean = {};
    Object.keys(val).forEach(function (k) {
      if (UNSAFE_OBJECT_KEYS[k]) return;
      clean[k] = stripUnsafeKeys(val[k], d + 1);
    });
    return clean;
  }

  function safeJsonParse(raw, fallbackVal) {
    try {
      if (!raw || typeof raw !== "string") return fallbackVal;
      const parsed = JSON.parse(raw);
      return stripUnsafeKeys(parsed);
    } catch (e) {
      return fallbackVal;
    }
  }

  function safePhotoUrl(url) {
    if (typeof url !== "string") return "";
    const trimmed = url.trim();
    return /^https:\/\//i.test(trimmed) ? trimmed : "";
  }

  function sanitizeUserRecord(u) {
    if (!u || typeof u !== "object" || !u.uid) return null;
    return {
      uid: String(u.uid).slice(0, 128),
      displayName: typeof u.displayName === "string" ? u.displayName.slice(0, 120) : "",
      email: typeof u.email === "string" ? u.email.slice(0, 160) : "",
      photoURL: safePhotoUrl(u.photoURL)
    };
  }

  function getDefaultDoneIds() {
    return [];
  }

  function getDefaultJoinedPledges() {
    return [];
  }

  function loadPersisted() {
    try {
      // Remove legacy storage versions containing pre-seeded user defaults
      ["vayuwise_state_v1", "vayuwise_state_v2"].forEach(function (oldKey) {
        if (window.localStorage.getItem(oldKey)) {
          window.localStorage.removeItem(oldKey);
        }
      });
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = safeJsonParse(raw, {});
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  const saved = loadPersisted();

  function loadLocationCache() {
    try {
      const raw = window.localStorage.getItem(LOCATION_CACHE_KEY);
      if (!raw) return null;
      const parsed = safeJsonParse(raw, null);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function saveLocationCache(entry) {
    try {
      if (!entry) {
        window.localStorage.removeItem(LOCATION_CACHE_KEY);
        return;
      }
      window.localStorage.setItem(LOCATION_CACHE_KEY, JSON.stringify(entry));
    } catch (e) { }
  }

  function readOnboardedFlag() {
    try {
      if (window.localStorage.getItem(ONBOARDED_KEY) === "true") return true;
    } catch (e) { }
    return Boolean(saved.onboarded || saved.user || saved.guestMode);
  }

  const locCache = loadLocationCache();
  const resolvedLiveLoc = (locCache && locCache.liveLocation) || saved.liveLocation || null;
  const cachedMode = (locCache && locCache.mode) || (saved.locationMode === "auto" ? (resolvedLiveLoc ? "live" : null) : saved.locationMode) || null;
  const cachedCityId = (locCache && locCache.cityId) || saved.cityId || null;

  let initialLocationMode = "pending";
  let initialLocationStatus = "locating";
  let initialCityId = "delhi";

  if (cachedMode === "live" && resolvedLiveLoc) {
    initialLocationMode = "live";
    initialLocationStatus = "ready";
    initialCityId = "live";
  } else if (cachedMode === "manual" && cachedCityId && (window.VAYU_DATA.CITIES[cachedCityId] || (cachedCityId === "live" && resolvedLiveLoc))) {
    initialLocationMode = "manual";
    initialLocationStatus = "ready";
    initialCityId = cachedCityId;
  } else if (cachedMode === "default") {
    initialLocationMode = "default";
    initialLocationStatus = "ready";
    initialCityId = "delhi";
  } else if (resolvedLiveLoc) {
    initialLocationMode = "live";
    initialLocationStatus = "ready";
    initialCityId = "live";
  }

  function getInitialTheme() {
    try {
      var direct = window.localStorage.getItem("vayuwise_theme");
      if (direct === "dark" || direct === "light") return direct;
      if (saved.theme === "dark" || saved.theme === "light") return saved.theme;
    } catch (e) { }
    return "light";
  }

  function cloneDefaultProfile() {
    return JSON.parse(JSON.stringify(DEFAULT_PROFILE));
  }

  const state = {
    theme: getInitialTheme(),
    user: sanitizeUserRecord(saved.user), // { uid, displayName, email, photoURL }
    guestMode: Boolean(saved.guestMode),
    onboarded: readOnboardedFlag(),
    liveLocation: resolvedLiveLoc,
    locationMode: initialLocationMode, // "live" | "default" | "manual" | "pending"
    locationStatus: initialLocationStatus, // "locating" | "ready"
    locationCachedAt: (locCache && locCache.updatedAt) || 0,
    cityId: initialCityId,
    simulateSevereSmog: typeof saved.simulateSevereSmog === "boolean" ? saved.simulateSevereSmog : false,
    profile: Object.assign(cloneDefaultProfile(), stripUnsafeKeys(saved.profile) || {}),
    settings: Object.assign({}, DEFAULT_SETTINGS, stripUnsafeKeys(saved.settings) || {}),
    doneActionIds: Array.isArray(saved.doneActionIds) ? saved.doneActionIds.slice(0, 100) : getDefaultDoneIds(),
    joinedPledgeIds: Array.isArray(saved.joinedPledgeIds) ? saved.joinedPledgeIds.slice(0, 100) : getDefaultJoinedPledges(),
    customActions: Array.isArray(saved.customActions) ? stripUnsafeKeys(saved.customActions).slice(0, 50) : [],
    customPlans: Array.isArray(saved.customPlans) ? stripUnsafeKeys(saved.customPlans).slice(0, 30) : [],
    impactRange: saved.impactRange || "week",
    actionTab: saved.actionTab || "all",
    actionCostFilter: saved.actionCostFilter || "All",
    pledgeCategoryFilter: saved.pledgeCategoryFilter || "All",
    selectedNeighborhood: saved.selectedNeighborhood || "All",
    simFamilies: typeof saved.simFamilies === "number" ? Math.min(5000, Math.max(10, saved.simFamilies)) : 500,
    simHabits: Object.assign(
      { commute: true, burning: true, idling: true, cooking: false },
      stripUnsafeKeys(saved.simHabits) || {}
    ),
    selectedHourIdx: null,
    notificationsRead: false,
    onboardingStep: 1,
    chatHistory: Array.isArray(saved.chatHistory)
      ? stripUnsafeKeys(saved.chatHistory).filter(function (c) { return c && typeof c === "object" && typeof c.question === "string" && c.reply && typeof c.reply === "object"; }).slice(-20)
      : [],
    updatedAtMs: typeof saved.updatedAtMs === "number" ? saved.updatedAtMs : 0
  };

  function getAccountSnapshotKey(uid) {
    return uid ? (ACCOUNT_SNAPSHOT_PREFIX + String(uid)) : "";
  }

  function loadAccountSnapshot(uid) {
    if (!uid) return null;
    try {
      const raw = window.localStorage.getItem(getAccountSnapshotKey(uid));
      if (raw) {
        const parsed = safeJsonParse(raw, null);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    const legacyProfile = loadProfileForUid(uid);
    return legacyProfile ? { profile: legacyProfile } : null;
  }

  function saveAccountSnapshot(uid, snapshotObj) {
    if (!uid || !snapshotObj) return;
    try {
      window.localStorage.setItem(getAccountSnapshotKey(uid), JSON.stringify(snapshotObj));
    } catch (e) {}
  }

  function loadGuestSnapshot() {
    try {
      const raw = window.localStorage.getItem(GUEST_SNAPSHOT_KEY);
      if (!raw) return null;
      const parsed = safeJsonParse(raw, null);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function saveGuestSnapshot(snapshotObj) {
    if (!snapshotObj) return;
    try {
      window.localStorage.setItem(GUEST_SNAPSHOT_KEY, JSON.stringify(snapshotObj));
    } catch (e) {}
  }

  function buildPersistableSnapshot() {
    return {
      theme: state.theme,
      user: state.user,
      guestMode: state.guestMode,
      onboarded: state.onboarded,
      liveLocation: state.liveLocation,
      locationMode: state.locationMode,
      cityId: state.cityId,
      simulateSevereSmog: state.simulateSevereSmog,
      profile: state.profile,
      settings: state.settings,
      doneActionIds: state.doneActionIds,
      joinedPledgeIds: state.joinedPledgeIds,
      customActions: state.customActions,
      customPlans: state.customPlans,
      impactRange: state.impactRange,
      actionTab: state.actionTab,
      actionCostFilter: state.actionCostFilter,
      pledgeCategoryFilter: state.pledgeCategoryFilter,
      selectedNeighborhood: state.selectedNeighborhood,
      simFamilies: state.simFamilies,
      simHabits: state.simHabits,
      chatHistory: state.chatHistory,
      updatedAtMs: state.updatedAtMs || 0
    };
  }

  // Always reset all user-owned fields to fresh defaults before hydrating another account or guest session
  function applyStateObject(src, opts) {
    const data = src && typeof src === "object" && !Array.isArray(src) ? stripUnsafeKeys(src) : {};
    const options = opts || {};

    if (data.theme === "dark" || data.theme === "light") {
      state.theme = data.theme;
    } else if (!options.preserveTheme) {
      state.theme = "light";
    }
    try { window.localStorage.setItem("vayuwise_theme", state.theme); } catch (e) {}
    document.documentElement.classList.toggle("dark", state.theme === "dark");

    if (data.liveLocation && typeof data.liveLocation.lat === "number" && typeof data.liveLocation.lon === "number") {
      state.liveLocation = data.liveLocation;
    }
    if (data.cityId && (window.VAYU_DATA.CITIES[data.cityId] || (data.cityId === "live" && state.liveLocation))) {
      state.cityId = data.cityId;
    } else {
      state.cityId = state.liveLocation ? "live" : "delhi";
    }
    if (data.locationMode === "live" || data.locationMode === "manual" || data.locationMode === "default") {
      state.locationMode = data.locationMode;
    } else {
      state.locationMode = state.liveLocation ? "live" : "default";
    }
    state.simulateSevereSmog = typeof data.simulateSevereSmog === "boolean" ? data.simulateSevereSmog : false;
    state.profile = Object.assign(cloneDefaultProfile(), data.profile && typeof data.profile === "object" ? data.profile : {});
    state.settings = Object.assign({}, DEFAULT_SETTINGS, data.settings && typeof data.settings === "object" ? data.settings : {});
    state.doneActionIds = Array.isArray(data.doneActionIds) ? data.doneActionIds.slice(0, 100) : getDefaultDoneIds();
    state.joinedPledgeIds = Array.isArray(data.joinedPledgeIds) ? data.joinedPledgeIds.slice(0, 100) : getDefaultJoinedPledges();
    state.customActions = Array.isArray(data.customActions) ? data.customActions.slice(0, 50) : [];
    state.customPlans = Array.isArray(data.customPlans) ? data.customPlans.slice(0, 30) : [];
    state.impactRange = data.impactRange || "week";
    state.actionTab = data.actionTab || "all";
    state.actionCostFilter = data.actionCostFilter || "All";
    state.pledgeCategoryFilter = data.pledgeCategoryFilter || "All";
    state.selectedNeighborhood = data.selectedNeighborhood || "All";
    state.simFamilies = typeof data.simFamilies === "number" ? Math.min(5000, Math.max(10, data.simFamilies)) : 500;
    state.simHabits = Object.assign(
      { commute: true, burning: true, idling: true, cooking: false },
      data.simHabits && typeof data.simHabits === "object" ? data.simHabits : {}
    );
    state.selectedHourIdx = null;
    state.notificationsRead = false;
    state.chatHistory = Array.isArray(data.chatHistory)
      ? data.chatHistory.filter(function (c) { return c && typeof c === "object" && typeof c.question === "string" && c.reply && typeof c.reply === "object"; }).slice(-20)
      : [];
    state.updatedAtMs = typeof data.updatedAtMs === "number" ? data.updatedAtMs : 0;
    syncLegacyCountsAndSources();
  }

  function loadUidProfiles() {
    try {
      const raw = window.localStorage.getItem(PROFILES_BY_UID_KEY);
      const parsed = raw ? safeJsonParse(raw, {}) : {};
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveProfileForUid(uid, profileObj) {
    if (!uid || !profileObj) return;
    try {
      const map = loadUidProfiles();
      map[uid] = JSON.parse(JSON.stringify(profileObj));
      window.localStorage.setItem(PROFILES_BY_UID_KEY, JSON.stringify(map));
    } catch (e) { }
  }

  function loadProfileForUid(uid) {
    if (!uid) return null;
    const map = loadUidProfiles();
    return map[uid] || null;
  }

  function syncLegacyCountsAndSources() {
    const p = state.profile;
    const tierCountMap = { "1": 1, "2-3": 2, "4-5": 4, "6+": 6 };
    if (p.familySizeTier && tierCountMap[p.familySizeTier] && (!p.members || p.members.length <= 1) && p.familySizeTier !== "1") {
      p.memberCount = tierCountMap[p.familySizeTier];
    } else if (Array.isArray(p.members) && p.members.length > 0) {
      p.memberCount = Math.max(p.members.length, tierCountMap[p.familySizeTier] || 1);
    } else {
      p.members = [{ name: "", role: "Adult", commute: "Metro / Public Transit" }];
      p.memberCount = tierCountMap[p.familySizeTier] || 1;
    }

    p.adults = Math.max(1, p.members.filter(function (m) { return m.role === "Adult"; }).length);
    p.kids = p.hasChildrenUnder12 ? Math.max(1, p.members.filter(function (m) { return m.role === "Child"; }).length) : p.members.filter(function (m) { return m.role === "Child"; }).length;
    p.seniors = p.hasSeniorsOver60 ? Math.max(1, p.members.filter(function (m) { return m.role === "Senior"; }).length) : p.members.filter(function (m) { return m.role === "Senior"; }).length;

    // Sync commuteModes -> commute
    if (Array.isArray(p.commuteModes) && p.commuteModes.length > 0) {
      p.commute = p.commuteModes.slice();
    } else {
      const memberCommutes = (p.members || []).map(function (m) { return m.commute; }).filter(Boolean);
      if (memberCommutes.length > 0) {
        p.commute = Array.from(new Set(memberCommutes));
      }
    }

    // Sync appliances -> filtration & electricityRoutines
    if (Array.isArray(p.appliances)) {
      const filt = [];
      if (p.appliances.indexOf("Air Purifier") >= 0) filt.push("HEPA Purifier");
      if (p.appliances.indexOf("ACs") >= 0) filt.push("AC");
      p.filtration = filt.length > 0 ? filt : ["Natural Ventilation Only"];

      const elRoutines = [];
      if (p.appliances.indexOf("ACs") >= 0) elRoutines.push("Air Conditioning (Split/Window AC)");
      if (p.appliances.indexOf("Electric Geyser") >= 0) elRoutines.push("Electric Water Geyser / Room Heater");
      if (p.appliances.indexOf("Air Purifier") >= 0) elRoutines.push("HEPA Purifier / Kitchen Exhaust Fan");
      if (elRoutines.length > 0 || p.dailyElectricityTier === "25+ kWh/day" || p.dailyElectricityTier === "12-25 kWh/day") {
        p.electricityRoutines = elRoutines;
      }
    }

    // Sync healthConditions -> sensitivity
    if (Array.isArray(p.healthConditions) && p.healthConditions.length > 0) {
      const activeCond = p.healthConditions.filter(function (h) { return h !== "None of the above"; });
      p.sensitivity = activeCond.length > 0 ? activeCond[0] : "No Known Respiratory Condition";
    }

    // Sync outdoor window -> outdoorActivity
    if (p.preferredOutdoorWindow) {
      p.outdoorActivity = p.preferredOutdoorWindow;
    }

    // Derive combined indoorSources summary
    const combinedSources = [];
    if ((p.gasBurnerRoutines || []).length > 0 || (p.fuelTypes || []).indexOf("LPG/Generator") >= 0) combinedSources.push("Gas Burner");
    if ((p.electricityRoutines || []).length > 0) combinedSources.push("Electric Appliances");
    if ((p.fossilFuelRoutines || []).length > 0 || (p.dailyFuelTier && p.dailyFuelTier !== "None / EV")) combinedSources.push("Fossil Fuel Combustion");
    if (combinedSources.length > 0) {
      p.indoorSources = combinedSources;
    }
  }

  syncLegacyCountsAndSources();

  function saveState(skipCloudSync) {
    syncLegacyCountsAndSources();
    if (!skipCloudSync) {
      state.updatedAtMs = Date.now();
    }
    try {
      const toPersist = buildPersistableSnapshot();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(toPersist));
      if (state.user && state.user.uid) {
        saveAccountSnapshot(state.user.uid, toPersist);
        saveProfileForUid(state.user.uid, state.profile);
      } else if (state.guestMode) {
        saveGuestSnapshot(toPersist);
      }
    } catch (e) { }
    if (!skipCloudSync && window.VAYU_DB && window.VAYU_DB.scheduleSync) {
      window.VAYU_DB.scheduleSync();
    }
  }

  function persistCurrentBucketBeforeSwitch() {
    const snap = buildPersistableSnapshot();
    if (state.user && state.user.uid) {
      saveAccountSnapshot(state.user.uid, snap);
      saveProfileForUid(state.user.uid, state.profile);
    } else if (state.guestMode) {
      saveGuestSnapshot(snap);
    }
  }

  function bindAuthenticatedUser(firebaseUser) {
    if (!firebaseUser || !firebaseUser.uid) return { switchedAccount: false };
    const incomingUid = firebaseUser.uid;
    const prevUid = state.user && state.user.uid;
    const switchedAccount = Boolean(prevUid && prevUid !== incomingUid) || !prevUid;

    if (prevUid === incomingUid) {
      // Same authenticated account refreshed/re-emitted — keep loaded state intact and refresh identity
      state.user = sanitizeUserRecord({
        uid: incomingUid,
        displayName: firebaseUser.displayName || state.user.displayName || "",
        email: firebaseUser.email || state.user.email || "",
        photoURL: firebaseUser.photoURL || state.user.photoURL || ""
      });
      state.guestMode = false;
      saveState(true);
      return { switchedAccount: false };
    }

    // Switching from guest or a different authenticated user: persist outgoing bucket then load clean user snapshot
    persistCurrentBucketBeforeSwitch();
    const accountSnap = loadAccountSnapshot(incomingUid);
    applyStateObject(accountSnap || {}, { preserveTheme: !prevUid && !accountSnap });

    state.user = sanitizeUserRecord({
      uid: incomingUid,
      displayName: firebaseUser.displayName || "",
      email: firebaseUser.email || "",
      photoURL: firebaseUser.photoURL || ""
    });
    state.guestMode = false;
    state.onboarded = true;
    try { window.localStorage.setItem(ONBOARDED_KEY, "true"); } catch (e) {}

    // Pre-fill first household member name with user's Google name only if empty in their own profile
    if (
      state.profile.members &&
      state.profile.members[0] &&
      !state.profile.members[0].name &&
      firebaseUser.displayName
    ) {
      state.profile.members[0].name = firebaseUser.displayName;
    }
    if (!state.profile.householdName && firebaseUser.displayName) {
      state.profile.householdName = firebaseUser.displayName.split(" ")[0] + "'s Household";
    }
    saveState(true);
    return { switchedAccount };
  }

  function enterGuestMode() {
    const hadAuthedUser = Boolean(state.user && state.user.uid);
    persistCurrentBucketBeforeSwitch();
    const guestSnap = loadGuestSnapshot();
    applyStateObject(guestSnap || {}, { preserveTheme: !hadAuthedUser && !guestSnap });
    state.user = null;
    state.guestMode = true;
    state.onboarded = true;
    try { window.localStorage.setItem(ONBOARDED_KEY, "true"); } catch (e) {}
    saveState(true);
  }

  function isPersonalizedMode() {
    return Boolean(state.user);
  }

  function hasSavedUserProfile(uid) {
    const id = uid || (state.user && state.user.uid);
    if (!id) return false;
    const savedProfile = loadProfileForUid(id);
    return Boolean(savedProfile && savedProfile.onboardingCompleted);
  }

  function setOnboarded(flag) {
    state.onboarded = Boolean(flag);
    try {
      if (state.onboarded) {
        window.localStorage.setItem(ONBOARDED_KEY, "true");
      } else {
        window.localStorage.removeItem(ONBOARDED_KEY);
      }
    } catch (e) { }
    saveState();
  }

  function isOnboarded() {
    try {
      if (window.localStorage.getItem(ONBOARDED_KEY) === "true") return true;
    } catch (e) { }
    return Boolean(state.onboarded || state.user || state.guestMode);
  }

  function clearAuthenticatedUser() {
    persistCurrentBucketBeforeSwitch();
    state.user = null;
    state.guestMode = false;
    state.onboarded = false;
    try { window.localStorage.removeItem(ONBOARDED_KEY); } catch (e) { }
    applyStateObject({});
    saveState(true);
  }

  function setHouseholdMemberCount(count) {
    const target = Math.max(1, Math.min(12, parseInt(count, 10) || 1));
    const current = (state.profile.members || []).slice();
    while (current.length < target) {
      current.push({
        name: "",
        role: "Adult",
        commute: (state.profile.commute && state.profile.commute[0]) || "Metro / Public Transit"
      });
    }
    if (current.length > target) {
      current.length = target;
    }
    state.profile.members = current;
    state.profile.memberCount = target;
    syncLegacyCountsAndSources();
    saveState();
  }

  function applyCloudSnapshot(remote) {
    if (!remote || typeof remote !== "object") return;
    // Enforce account match when remote specifies an authenticated uid
    if (remote.uid && state.user && state.user.uid && remote.uid !== state.user.uid) {
      return;
    }
    applyStateObject(remote);
    saveState(true);
    if (window.VayuApp && window.VayuApp.syncHeader && window.VayuApp.renderActiveRoute) {
      window.VayuApp.syncHeader();
      window.VayuApp.renderActiveRoute();
    }
  }

  function getCity(cityIdOverride) {
    const id = cityIdOverride || state.cityId;
    if (id === "live" && state.liveLocation) {
      if (!state.liveLocation.baseline && window.VAYU_DATA.buildPendingScenario) {
        state.liveLocation.baseline = window.VAYU_DATA.buildPendingScenario(state.liveLocation);
      }
      if (!state.liveLocation.severe && window.VAYU_DATA.buildTemplateScenario) {
        state.liveLocation.severe = window.VAYU_DATA.buildTemplateScenario(state.liveLocation);
      }
      return state.liveLocation;
    }
    return window.VAYU_DATA.CITIES[id] || state.liveLocation || window.VAYU_DATA.CITIES.delhi;
  }

  function setLiveLocation(locObj, switchToLive) {
    if (!locObj || typeof locObj.lat !== "number" || typeof locObj.lon !== "number") return null;
    const enriched = Object.assign({ id: "live", isLiveLocation: true }, locObj);
    if (window.VAYU_DATA.buildPendingScenario) {
      enriched.baseline = window.VAYU_DATA.buildPendingScenario(enriched);
    }
    if (window.VAYU_DATA.buildTemplateScenario) {
      enriched.severe = window.VAYU_DATA.buildTemplateScenario(enriched);
    }
    state.liveLocation = enriched;
    if (switchToLive !== false) {
      state.cityId = "live";
      state.locationMode = "live";
      state.locationStatus = "ready";
      state.locationCachedAt = Date.now();
      saveLocationCache({
        mode: "live",
        cityId: "live",
        lat: enriched.lat,
        lon: enriched.lon,
        label: enriched.googleMapsLabel || enriched.name,
        liveLocation: enriched,
        updatedAt: state.locationCachedAt
      });
    }
    saveState();
    return enriched;
  }

  function setDefaultLocationFallback() {
    state.cityId = "delhi";
    state.locationMode = "default";
    state.locationStatus = "ready";
    state.locationCachedAt = Date.now();
    saveLocationCache({
      mode: "default",
      cityId: "delhi",
      lat: 28.6139,
      lon: 77.2090,
      label: "New Delhi",
      updatedAt: state.locationCachedAt
    });
    saveState();
    return window.VAYU_DATA.CITIES.delhi;
  }

  function selectManualCity(cityId) {
    if (cityId !== "live" && !window.VAYU_DATA.CITIES[cityId]) return;
    state.cityId = cityId;
    state.locationMode = cityId === "live" ? "live" : "manual";
    state.locationStatus = "ready";
    state.locationCachedAt = Date.now();
    const chosen = getCity(cityId);
    saveLocationCache({
      mode: state.locationMode,
      cityId,
      lat: chosen.lat,
      lon: chosen.lon,
      label: chosen.googleMapsLabel || chosen.name,
      liveLocation: cityId === "live" ? state.liveLocation : null,
      updatedAt: state.locationCachedAt
    });
    saveState();
  }

  function getHeaderLocationLabel() {
    if (state.locationStatus === "locating") {
      return { text: "Locating...", isLocating: true, mode: "locating" };
    }
    if (state.cityId === "live" && state.liveLocation) {
      const lbl = state.liveLocation.googleMapsLabel || state.liveLocation.name;
      return { text: lbl + " (Live)", isLocating: false, mode: "live" };
    }
    if (state.cityId === "delhi" && state.locationMode !== "manual") {
      return { text: "New Delhi (Default)", isLocating: false, mode: "default" };
    }
    const c = getCity();
    return { text: c.shortName || c.name, isLocating: false, mode: "manual" };
  }

  function addCustomAction(item) {
    if (!item || !item.title) return null;
    const id = item.id || ("custom-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6));
    const fullItem = Object.assign(
      {
        id,
        timeBlock: "midday",
        category: "indoor",
        cost: "Free",
        topic: "Custom Plan",
        co2Kg: 0.6,
        pm25ReductionPct: 14,
        cleanAirHrs: 1.5,
        impactIcon: "auto_awesome",
        isCustom: true
      },
      item,
      { id }
    );
    const exists = (state.customActions || []).some(function (a) {
      return a.title.toLowerCase() === fullItem.title.toLowerCase();
    });
    if (!exists) {
      state.customActions = [stripUnsafeKeys(fullItem)].concat(state.customActions || []).slice(0, 50);
      saveState();
    }
    return fullItem;
  }

  function removeCustomAction(actionId) {
    state.customActions = (state.customActions || []).filter(function (a) {
      return a.id !== actionId;
    });
    state.doneActionIds = (state.doneActionIds || []).filter(function (id) {
      return id !== actionId;
    });
    saveState();
  }

  function upsertCustomPlan(plan) {
    if (!plan || !plan.activity) return null;
    const id = plan.id || ("plan-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6));
    const fullPlan = Object.assign({ updatedAtMs: Date.now() }, plan, { id, updatedAtMs: Date.now() });
    const list = Array.isArray(state.customPlans) ? state.customPlans.slice() : [];
    const idx = list.findIndex(function (p) { return p.id === id; });
    if (idx >= 0) {
      list[idx] = fullPlan;
    } else {
      list.unshift(fullPlan);
    }
    state.customPlans = list.map(function (item) { return stripUnsafeKeys(item); }).slice(0, 30);
    saveState();
    return fullPlan;
  }

  function removeCustomPlan(planId) {
    state.customPlans = (state.customPlans || []).filter(function (p) {
      return p.id !== planId;
    });
    saveState();
  }

  function getCustomPlans() {
    return Array.isArray(state.customPlans) ? state.customPlans : [];
  }

  function getTelemetry(cityIdOverride) {
    const city = getCity(cityIdOverride);
    if (state.simulateSevereSmog) {
      return city.severe;
    }
    if (window.VAYU_LIVE && window.VAYU_LIVE.getCityLiveTelemetry) {
      const live = window.VAYU_LIVE.getCityLiveTelemetry(city.id);
      if (live) return live;
    }
    return city.baseline;
  }

  function getTraffic(cityIdOverride) {
    const city = getCity(cityIdOverride);
    if (window.VAYU_LIVE && window.VAYU_LIVE.getCityTraffic) {
      return window.VAYU_LIVE.getCityTraffic(city.id);
    }
    return null;
  }

  function toggleActionDone(actionId) {
    const idx = state.doneActionIds.indexOf(actionId);
    if (idx >= 0) {
      state.doneActionIds.splice(idx, 1);
    } else {
      state.doneActionIds.push(actionId);
    }
    saveState();
  }

  function isActionDone(actionId) {
    return state.doneActionIds.indexOf(actionId) >= 0;
  }

  function togglePledgeJoined(pledgeId) {
    const idx = state.joinedPledgeIds.indexOf(pledgeId);
    const joinedNow = idx < 0;
    if (joinedNow) {
      state.joinedPledgeIds.push(pledgeId);
    } else {
      state.joinedPledgeIds.splice(idx, 1);
    }
    saveState();
    return joinedNow;
  }

  function isPledgeJoined(pledgeId) {
    return state.joinedPledgeIds.indexOf(pledgeId) >= 0;
  }

  function getUserDisplayLabel() {
    if (state.user && state.user.displayName) return state.user.displayName;
    if (state.profile.householdName) return state.profile.householdName;
    if (state.user && state.user.email) return state.user.email.split("@")[0];
    return "Guest Session";
  }

  function getUserInitials() {
    const label = (state.user && state.user.displayName) ||
      (state.profile.members && state.profile.members[0] && state.profile.members[0].name) ||
      (state.user && state.user.email);
    if (!label) return "VW";
    const parts = label.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return label.slice(0, 2).toUpperCase();
  }

  function getHouseholdCount() {
    const members = state.profile.members || [];
    return members.length || state.profile.memberCount || 1;
  }

  function getMemberNamesList() {
    return (state.profile.members || [])
      .map(function (m, idx) {
        return (m.name && m.name.trim()) ? m.name.trim() : "Member " + (idx + 1);
      });
  }

  function getHouseholdSummaryText() {
    const p = state.profile;
    if (!p.onboardingCompleted && (!p.members || !p.members.some(function (m) { return m.name && m.name.trim(); }))) {
      return "Setup pending · Click to personalize";
    }
    const count = getHouseholdCount();
    const named = (p.members || [])
      .map(function (m) { return m.name ? m.name.trim() : ""; })
      .filter(Boolean);
    if (named.length > 0) {
      const preview = named.slice(0, 3).join(", ") + (named.length > 3 ? ` +${named.length - 3}` : "");
      return `${count} Member${count > 1 ? "s" : ""} (${preview})`;
    }
    const parts = [];
    if (p.adults) parts.push(`${p.adults} Adult${p.adults > 1 ? "s" : ""}`);
    if (p.kids) parts.push(`${p.kids} Child${p.kids > 1 ? "ren" : ""}`);
    if (p.seniors) parts.push(`${p.seniors} Senior${p.seniors > 1 ? "s" : ""}`);
    return parts.join(", ") || `${count} Member${count > 1 ? "s" : ""}`;
  }

  function getCommuteShortLabel() {
    const c = state.profile.commute || [];
    if (c.length === 0) return "No commute set";
    if (c.length === 1) return c[0].replace(" / Public Transit", "").replace(" (Petrol/Diesel)", "");
    return c.slice(0, 2).map(function (item) {
      return item.split(" ")[0];
    }).join(" + ");
  }

  function getAllEnergyFossilRoutines() {
    const p = state.profile;
    const all = []
      .concat(p.electricityRoutines || [])
      .concat(p.gasBurnerRoutines || [])
      .concat(p.fossilFuelRoutines || []);
    if (p.customRoutineNote && p.customRoutineNote.trim()) {
      all.push(p.customRoutineNote.trim());
    }
    return all;
  }

  function getBudgetShortLabel() {
    const b = state.profile.budget || "Budget-Friendly Upgrades";
    if (b === "Zero-Cost Habits Only") return "Budget: Free Only";
    if (b === "All Recommendations") return "Budget: All Options";
    return "Budget: Free & Low-Cost";
  }

  function resetAll() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(ONBOARDED_KEY);
      window.localStorage.removeItem(LOCATION_CACHE_KEY);
    } catch (e) { }
    state.user = null;
    state.guestMode = false;
    state.onboarded = false;
    state.liveLocation = null;
    state.locationMode = "pending";
    state.locationStatus = "locating";
    state.locationCachedAt = 0;
    state.cityId = "delhi";
    state.simulateSevereSmog = false;
    state.profile = cloneDefaultProfile();
    state.settings = Object.assign({}, DEFAULT_SETTINGS);
    state.doneActionIds = [];
    state.joinedPledgeIds = [];
    state.customActions = [];
    state.customPlans = [];
    state.impactRange = "week";
    state.actionTab = "all";
    state.actionCostFilter = "All";
    state.pledgeCategoryFilter = "All";
    state.simFamilies = 500;
    state.simHabits = { commute: true, burning: true, idling: true, cooking: false };
    state.selectedHourIdx = null;
    state.notificationsRead = false;
    state.chatHistory = [];
    saveState();
  }

  window.VAYU_STATE = {
    state,
    saveState,
    setOnboarded,
    isOnboarded,
    isPersonalizedMode,
    hasSavedUserProfile,
    bindAuthenticatedUser,
    enterGuestMode,
    clearAuthenticatedUser,
    loadAccountSnapshot,
    buildPersistableSnapshot,
    setHouseholdMemberCount,
    applyCloudSnapshot,
    getCity,
    setLiveLocation,
    setDefaultLocationFallback,
    selectManualCity,
    getHeaderLocationLabel,
    addCustomAction,
    removeCustomAction,
    upsertCustomPlan,
    removeCustomPlan,
    getCustomPlans,
    getTelemetry,
    getTraffic,
    toggleActionDone,
    isActionDone,
    togglePledgeJoined,
    isPledgeJoined,
    getUserDisplayLabel,
    getUserInitials,
    getHouseholdCount,
    getMemberNamesList,
    getHouseholdSummaryText,
    getCommuteShortLabel,
    getAllEnergyFossilRoutines,
    getBudgetShortLabel,
    resetAll
  };
})(window);
