(function (window) {
  "use strict";

  const STORAGE_KEY = "vayuwise_state_v3";

  const DEFAULT_PROFILE = {
    householdName: "",
    memberCount: 1,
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
    unitStandard: "US AQI",
    concentrationUnit: "µg/m³"
  };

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
      return JSON.parse(raw) || {};
    } catch (e) {
      return {};
    }
  }

  const saved = loadPersisted();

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
    user: saved.user || null, // { uid, displayName, email, photoURL }
    guestMode: Boolean(saved.guestMode),
    liveLocation: saved.liveLocation || null,
    locationMode: saved.locationMode || "auto",
    cityId:
      saved.cityId === "live" && saved.liveLocation
        ? "live"
        : saved.cityId && window.VAYU_DATA.CITIES[saved.cityId]
          ? saved.cityId
          : saved.liveLocation
            ? "live"
            : "delhi",
    simulateSevereSmog: typeof saved.simulateSevereSmog === "boolean" ? saved.simulateSevereSmog : false,
    profile: Object.assign(cloneDefaultProfile(), saved.profile || {}),
    settings: Object.assign({}, DEFAULT_SETTINGS, saved.settings || {}),
    doneActionIds: Array.isArray(saved.doneActionIds) ? saved.doneActionIds : getDefaultDoneIds(),
    joinedPledgeIds: Array.isArray(saved.joinedPledgeIds) ? saved.joinedPledgeIds : getDefaultJoinedPledges(),
    customActions: Array.isArray(saved.customActions) ? saved.customActions : [],
    impactRange: saved.impactRange || "week",
    actionTab: saved.actionTab || "all",
    actionCostFilter: saved.actionCostFilter || "All",
    pledgeCategoryFilter: saved.pledgeCategoryFilter || "All",
    selectedNeighborhood: saved.selectedNeighborhood || "All",
    simFamilies: typeof saved.simFamilies === "number" ? saved.simFamilies : 500,
    simHabits: Object.assign(
      { commute: true, burning: true, idling: true, cooking: false },
      saved.simHabits || {}
    ),
    selectedHourIdx: null,
    notificationsRead: false,
    onboardingStep: 1,
    chatHistory: Array.isArray(saved.chatHistory) ? saved.chatHistory : []
  };

  function syncLegacyCountsAndSources() {
    const p = state.profile;
    if (!Array.isArray(p.members) || p.members.length === 0) {
      p.members = [{ name: "", role: "Adult", commute: "Metro / Public Transit" }];
    }
    p.memberCount = p.members.length;
    p.adults = p.members.filter(function (m) { return m.role === "Adult"; }).length;
    p.kids = p.members.filter(function (m) { return m.role === "Child"; }).length;
    p.seniors = p.members.filter(function (m) { return m.role === "Senior"; }).length;

    // Collect unique commute modes from members if available
    const memberCommutes = p.members
      .map(function (m) { return m.commute; })
      .filter(Boolean);
    if (memberCommutes.length > 0) {
      p.commute = Array.from(new Set(memberCommutes));
    }

    // Derive combined indoorSources summary from gas, electricity, and fossil routines
    const combinedSources = [];
    if ((p.gasBurnerRoutines || []).length > 0) combinedSources.push("Gas Burner");
    if ((p.electricityRoutines || []).length > 0) combinedSources.push("Electric Appliances");
    if ((p.fossilFuelRoutines || []).length > 0) combinedSources.push("Fossil Fuel Combustion");
    if (combinedSources.length > 0) {
      p.indoorSources = combinedSources;
    }
  }

  syncLegacyCountsAndSources();

  function saveState(skipCloudSync) {
    syncLegacyCountsAndSources();
    try {
      const toPersist = {
        theme: state.theme,
        user: state.user,
        guestMode: state.guestMode,
        liveLocation: state.liveLocation,
        locationMode: state.locationMode,
        cityId: state.cityId,
        simulateSevereSmog: state.simulateSevereSmog,
        profile: state.profile,
        settings: state.settings,
        doneActionIds: state.doneActionIds,
        joinedPledgeIds: state.joinedPledgeIds,
        customActions: state.customActions,
        impactRange: state.impactRange,
        actionTab: state.actionTab,
        actionCostFilter: state.actionCostFilter,
        pledgeCategoryFilter: state.pledgeCategoryFilter,
        selectedNeighborhood: state.selectedNeighborhood,
        simFamilies: state.simFamilies,
        simHabits: state.simHabits,
        chatHistory: state.chatHistory
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(toPersist));
    } catch (e) { }
    if (!skipCloudSync && window.VAYU_DB && window.VAYU_DB.scheduleSync) {
      window.VAYU_DB.scheduleSync();
    }
  }

  function bindAuthenticatedUser(firebaseUser) {
    if (!firebaseUser) return;
    state.user = {
      uid: firebaseUser.uid,
      displayName: firebaseUser.displayName || "",
      email: firebaseUser.email || "",
      photoURL: firebaseUser.photoURL || ""
    };
    state.guestMode = false;

    // Pre-fill first household member name with user's Google name if empty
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
  }

  function clearAuthenticatedUser() {
    state.user = null;
    state.guestMode = false;
    state.profile = cloneDefaultProfile();
    state.doneActionIds = [];
    state.joinedPledgeIds = [];
    state.customActions = [];
    state.chatHistory = [];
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
    let changed = false;
    if ((remote.theme === "dark" || remote.theme === "light") && remote.theme !== state.theme) {
      state.theme = remote.theme;
      try { window.localStorage.setItem("vayuwise_theme", state.theme); } catch (e) { }
      document.documentElement.classList.toggle("dark", state.theme === "dark");
      changed = true;
    }
    if (remote.cityId && window.VAYU_DATA.CITIES[remote.cityId] && remote.cityId !== state.cityId) {
      state.cityId = remote.cityId;
      changed = true;
    }
    if (typeof remote.simulateSevereSmog === "boolean" && remote.simulateSevereSmog !== state.simulateSevereSmog) {
      state.simulateSevereSmog = remote.simulateSevereSmog;
      changed = true;
    }
    if (remote.profile && typeof remote.profile === "object") {
      state.profile = Object.assign(cloneDefaultProfile(), remote.profile);
      syncLegacyCountsAndSources();
      changed = true;
    }
    if (remote.settings && typeof remote.settings === "object") {
      state.settings = Object.assign({}, DEFAULT_SETTINGS, remote.settings);
      changed = true;
    }
    if (Array.isArray(remote.doneActionIds)) {
      state.doneActionIds = remote.doneActionIds;
      changed = true;
    }
    if (Array.isArray(remote.joinedPledgeIds)) {
      state.joinedPledgeIds = remote.joinedPledgeIds;
      changed = true;
    }
    if (Array.isArray(remote.customActions)) {
      state.customActions = remote.customActions;
      changed = true;
    }
    if (typeof remote.simFamilies === "number") {
      state.simFamilies = remote.simFamilies;
      changed = true;
    }
    if (remote.simHabits && typeof remote.simHabits === "object") {
      state.simHabits = Object.assign({}, state.simHabits, remote.simHabits);
      changed = true;
    }
    if (Array.isArray(remote.chatHistory) && remote.chatHistory.length > 0) {
      state.chatHistory = remote.chatHistory;
      changed = true;
    }
    if (changed) {
      saveState(true);
      if (window.VayuApp && window.VayuApp.syncHeader && window.VayuApp.renderActiveRoute) {
        window.VayuApp.syncHeader();
        window.VayuApp.renderActiveRoute();
      }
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
      state.locationMode = "auto";
    }
    saveState();
    return enriched;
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
      state.customActions = [fullItem].concat(state.customActions || []);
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
    } catch (e) { }
    state.user = null;
    state.guestMode = false;
    state.cityId = "delhi";
    state.simulateSevereSmog = false;
    state.profile = cloneDefaultProfile();
    state.settings = Object.assign({}, DEFAULT_SETTINGS);
    state.doneActionIds = [];
    state.joinedPledgeIds = [];
    state.customActions = [];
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
    bindAuthenticatedUser,
    clearAuthenticatedUser,
    setHouseholdMemberCount,
    applyCloudSnapshot,
    getCity,
    setLiveLocation,
    addCustomAction,
    removeCustomAction,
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
