(function (window) {
  "use strict";

  const STORAGE_KEY = "vayuwise_state_v1";

  const DEFAULT_PROFILE = {
    adults: 2,
    kids: 1,
    seniors: 1,
    sensitivity: "Senior: Asthma Sensitive",
    commute: ["Private Car", "Metro / Public Transit"],
    homeType: "Apartment",
    filtration: ["Natural Ventilation Only"],
    indoorSources: ["Gas Stove"],
    budget: "Budget-Friendly Upgrades"
  };

  const DEFAULT_SETTINGS = {
    aqiAlertThreshold: 200,
    cleanWindowAlerts: true,
    morningBriefPush: true,
    unitStandard: "US AQI",
    concentrationUnit: "µg/m³"
  };

  function getDefaultDoneIds() {
    return window.VAYU_DATA.ACTION_PLAN_ITEMS
      .filter(function (i) { return i.defaultDone; })
      .map(function (i) { return i.id; });
  }

  function getDefaultJoinedPledges() {
    return window.VAYU_DATA.COMMUNITY_PLEDGES
      .filter(function (p) { return p.defaultJoined; })
      .map(function (p) { return p.id; });
  }

  function loadPersisted() {
    try {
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
    } catch (e) {}
    return "light";
  }

  const state = {
    theme: getInitialTheme(),
    cityId: saved.cityId && window.VAYU_DATA.CITIES[saved.cityId] ? saved.cityId : "delhi",
    simulateSevereSmog: typeof saved.simulateSevereSmog === "boolean" ? saved.simulateSevereSmog : false,
    profile: Object.assign({}, DEFAULT_PROFILE, saved.profile || {}),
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
    onboardingStep: 3,
    chatHistory: Array.isArray(saved.chatHistory) ? saved.chatHistory : []
  };

  function saveState(skipCloudSync) {
    try {
      const toPersist = {
        theme: state.theme,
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
    } catch (e) {
      // Ignore storage quota / private mode issues
    }
    if (!skipCloudSync && window.VAYU_DB && window.VAYU_DB.scheduleSync) {
      window.VAYU_DB.scheduleSync();
    }
  }

  function applyCloudSnapshot(remote) {
    if (!remote || typeof remote !== "object") return;
    let changed = false;
    if ((remote.theme === "dark" || remote.theme === "light") && remote.theme !== state.theme) {
      state.theme = remote.theme;
      try { window.localStorage.setItem("vayuwise_theme", state.theme); } catch (e) {}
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
      state.profile = Object.assign({}, DEFAULT_PROFILE, remote.profile);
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
    return window.VAYU_DATA.CITIES[id] || window.VAYU_DATA.CITIES.delhi;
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

  function getHouseholdCount() {
    return (state.profile.adults || 0) + (state.profile.kids || 0) + (state.profile.seniors || 0);
  }

  function getHouseholdSummaryText() {
    const p = state.profile;
    const parts = [];
    if (p.adults) parts.push(`${p.adults} Adult${p.adults > 1 ? "s" : ""}`);
    if (p.kids) parts.push(`${p.kids} Child${p.kids > 1 ? "ren" : ""}`);
    if (p.seniors) parts.push(`${p.seniors} Senior${p.seniors > 1 ? "s" : ""}`);
    return parts.join(", ") || "1 Adult";
  }

  function getCommuteShortLabel() {
    const c = state.profile.commute || [];
    if (c.includes("Private Car") && c.includes("Metro / Public Transit")) return "Car + Metro";
    if (c.length === 0) return "Flexible Commute";
    if (c.length === 1) return c[0].replace(" / Public Transit", "");
    return c.slice(0, 2).map(function (item) {
      return item.split(" ")[0];
    }).join(" + ");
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
    } catch (e) {}
    state.cityId = "delhi";
    state.simulateSevereSmog = false;
    state.profile = Object.assign({}, DEFAULT_PROFILE);
    state.settings = Object.assign({}, DEFAULT_SETTINGS);
    state.doneActionIds = getDefaultDoneIds();
    state.joinedPledgeIds = getDefaultJoinedPledges();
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
    applyCloudSnapshot,
    getCity,
    getTelemetry,
    getTraffic,
    toggleActionDone,
    isActionDone,
    togglePledgeJoined,
    isPledgeJoined,
    getHouseholdCount,
    getHouseholdSummaryText,
    getCommuteShortLabel,
    getBudgetShortLabel,
    resetAll
  };
})(window);
