(function (window) {
  "use strict";

  const VALID_ROUTES = [
    "auth",
    "dashboard",
    "action-plan",
    "impact-tracker",
    "ai-assistant",
    "community",
    "household-profile",
    "settings",
    "onboarding"
  ];

  let currentRoute = "auth";
  let toastTimer = null;

  function parseRoute() {
    const raw = (window.location.hash || "").replace(/^#\/?/, "").trim();
    if (!raw || VALID_ROUTES.indexOf(raw) < 0) {
      const { state } = window.VAYU_STATE;
      if (!state.user && !state.guestMode && !state.profile.onboardingCompleted) {
        return "auth";
      }
      if (state.user && !state.profile.onboardingCompleted) {
        return "onboarding";
      }
      return "dashboard";
    }
    return raw;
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

  function openMobileNav() {}
  function closeMobileNav() {}

  function syncThemeUI() {
    const isDark = window.VAYU_STATE.state.theme === "dark";
    document.documentElement.classList.toggle("dark", isDark);
    try {
      window.localStorage.setItem("vayuwise_theme", isDark ? "dark" : "light");
    } catch (e) {}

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
    state.theme = explicitTheme === "dark" || explicitTheme === "light"
      ? explicitTheme
      : state.theme === "dark"
      ? "light"
      : "dark";
    saveState();
    syncThemeUI();
    if (currentRoute === "settings" && window.VAYU_PAGES && window.VAYU_PAGES.settings) {
      window.VAYU_PAGES.settings.render();
    }
    showToast(state.theme === "dark" ? "Dark atmospheric theme enabled" : "Light editorial theme enabled");
  }

  function syncHeader() {
    syncThemeUI();
    const {
      state,
      getCity,
      getTelemetry,
      getHouseholdSummaryText,
      getUserDisplayLabel,
      getUserInitials
    } = window.VAYU_STATE;
    const city = getCity();
    const t = getTelemetry();

    const cityNameEl = document.getElementById("header-city-name");
    if (cityNameEl) {
      cityNameEl.textContent = city.isLiveLocation ? `${city.shortName} (Live)` : city.name;
    }

    const livePing = document.getElementById("header-live-ping");
    const liveDot = document.getElementById("header-live-dot");
    const isSevere = t.aqi != null && t.aqi > 150;
    if (livePing) {
      livePing.className = `animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
        t.aqi == null ? "bg-outline" : isSevere ? "bg-error" : "bg-secondary"
      }`;
    }
    if (liveDot) {
      liveDot.className = `relative inline-flex rounded-full h-2 w-2 ${
        t.aqi == null ? "bg-outline" : isSevere ? "bg-error" : "bg-secondary"
      }`;
    }

    // Update Smog Simulation Switch appearance
    const togglePill = document.getElementById("smog-toggle-pill");
    const toggleLabel = document.getElementById("smog-toggle-label");
    const toggleBtn = document.getElementById("smog-toggle-btn");
    const toggleKnob = document.getElementById("smog-toggle-knob");

    if (toggleBtn && toggleKnob && togglePill) {
      const checked = state.simulateSevereSmog;
      toggleBtn.setAttribute("aria-checked", checked ? "true" : "false");
      if (checked) {
        togglePill.className = "flex items-center gap-1.5 bg-error-container/40 pl-2.5 pr-1.5 py-1 rounded-full transition-colors";
        if (toggleLabel) toggleLabel.className = "font-label-sm text-[11px] xl:text-label-sm font-semibold text-on-error-container hidden xl:inline";
        toggleBtn.className = "w-9 h-5 bg-error rounded-full relative flex items-center p-0.5 transition-colors focus:outline-none";
        toggleKnob.className = "w-4 h-4 bg-surface-container-lowest rounded-full shadow-sm translate-x-4 transition-transform";
      } else {
        togglePill.className = "flex items-center gap-1.5 bg-secondary-container/40 pl-2.5 pr-1.5 py-1 rounded-full transition-colors";
        if (toggleLabel) toggleLabel.className = "font-label-sm text-[11px] xl:text-label-sm font-semibold text-on-secondary-container hidden xl:inline";
        toggleBtn.className = "w-9 h-5 bg-surface-container-highest rounded-full relative flex items-center p-0.5 transition-colors focus:outline-none";
        toggleKnob.className = "w-4 h-4 bg-surface-container-lowest rounded-full shadow-sm translate-x-0 transition-transform";
      }
    }

    // City Dropdown list
    const cityOptionsList = document.getElementById("city-options-list");
    if (cityOptionsList) {
      const liveBtnHtml = `
        <button id="header-detect-location-btn" type="button" class="w-full flex items-center justify-between px-3 py-2 text-left bg-secondary-container/30 hover:bg-secondary-container/50 border-b border-surface-container transition-colors">
          <div class="flex items-center gap-2 min-w-0">
            <span class="material-symbols-outlined text-[16px] text-secondary shrink-0">my_location</span>
            <div class="flex flex-col min-w-0">
              <span class="font-label-md text-label-md font-bold text-on-surface">${state.liveLocation ? state.liveLocation.name : "Use My Live Location"}</span>
              <span class="font-label-sm text-[11px] text-secondary truncate">${state.liveLocation ? "Detect / refresh GPS coordinates" : "Auto-detect GPS & local Open-Meteo AQI"}</span>
            </div>
          </div>
          <span class="px-2 py-0.5 rounded-full font-label-sm text-[10px] font-bold bg-secondary text-on-secondary shrink-0">GPS</span>
        </button>
      `;

      cityOptionsList.innerHTML =
        liveBtnHtml +
        Object.values(window.VAYU_DATA.CITIES)
        .map(function (c) {
          const ct = window.VAYU_STATE.getTelemetry(c.id);
          const active = c.id === state.cityId;
          return `
            <button type="button" data-city="${c.id}" class="city-option-btn w-full flex items-center justify-between px-3 py-2 text-left hover:bg-surface-container-low transition-colors ${
              active ? "bg-surface-container-low font-semibold" : ""
            }">
              <div class="flex flex-col min-w-0">
                <span class="font-label-md text-label-md text-on-surface">${c.name}</span>
                <span class="font-label-sm text-[11px] text-on-surface-variant truncate">${c.station}</span>
              </div>
              <span class="px-2 py-0.5 rounded-full font-label-sm text-[11px] font-bold tabular-nums shrink-0 ${
                ct.aqi == null ? "bg-surface-container-high text-on-surface-variant" : ct.aqi > 200 ? "bg-error-container text-on-error-container" : ct.aqi > 100 ? "bg-tertiary-fixed text-on-tertiary-fixed" : "bg-secondary-container text-on-secondary-container"
              }">${ct.aqi != null ? "AQI " + ct.aqi : "Syncing"}</span>
            </button>
          `;
        })
        .join("");

      const detectBtn = document.getElementById("header-detect-location-btn");
      if (detectBtn) {
        detectBtn.addEventListener("click", async function () {
          document.getElementById("city-dropdown").classList.add("hidden");
          showToast("Detecting live location...");
          if (window.VAYU_LIVE && window.VAYU_LIVE.detectAndSyncUserLocation) {
            const res = await window.VAYU_LIVE.detectAndSyncUserLocation({ promptGps: true, switchActive: true });
            syncHeader();
            renderActiveRoute();
            showToast(res.ok ? `Location set to ${res.city.name}` : "Could not detect live location");
          }
        });
      }

      cityOptionsList.querySelectorAll(".city-option-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
          document.getElementById("city-dropdown").classList.add("hidden");
          selectCity(btn.getAttribute("data-city"));
        });
      });
    }

    // Notifications popover
    const notifDot = document.getElementById("notif-badge-dot");
    if (notifDot) {
      notifDot.classList.toggle("hidden", state.notificationsRead);
    }

    const notifList = document.getElementById("notifications-list");
    if (notifList) {
      const items = [
        {
          icon: t.aqi != null && t.aqi > 200 ? "warning" : "air",
          iconColor: t.aqi != null && t.aqi > 200 ? "text-error" : "text-secondary",
          title: t.alertTitle,
          desc: t.aqi != null ? `${city.name}: AQI ${t.aqi} (${t.category}).` : `${city.name}: Syncing live Open-Meteo AQI...`,
          href: "#dashboard"
        },
        {
          icon: "wb_sunny",
          iconColor: "text-secondary",
          title: `Clean Window: ${t.cleanWindowRange}`,
          desc: `Expected AQI ${t.cleanWindowAqi}. Ideal time for brief errands and room aeration.`,
          href: "#action-plan"
        },
        {
          icon: "groups",
          iconColor: "text-on-surface",
          title: state.joinedPledgeIds.length > 0
            ? `${state.joinedPledgeIds.length} Community Pledge${state.joinedPledgeIds.length === 1 ? "" : "s"} Joined`
            : "Community Campaigns Open",
          desc: state.joinedPledgeIds.length > 0
            ? `Active household participation in ${city.shortName} clean-air pledges.`
            : `Explore local mitigation campaigns for ${city.shortName}.`,
          href: "#community"
        }
      ];
      notifList.innerHTML = items
        .map(function (n) {
          return `
            <a href="${n.href}" onclick="document.getElementById('notifications-popover').classList.add('hidden')" class="flex items-start gap-2.5 p-2.5 rounded-lg hover:bg-surface-container-low transition-colors">
              <span class="material-symbols-outlined text-[18px] ${n.iconColor} mt-0.5">${n.icon}</span>
              <div class="flex flex-col min-w-0">
                <span class="font-label-md text-label-md font-semibold text-on-surface">${n.title}</span>
                <span class="font-body-sm text-[12px] text-on-surface-variant leading-snug">${n.desc}</span>
              </div>
            </a>
          `;
        })
        .join("");
    }

    // User / Account header & profile popover
    const signInPill = document.getElementById("header-signin-pill");
    const userPhotoEl = document.getElementById("header-user-photo");
    const userInitEl = document.getElementById("header-user-initials");
    const authDotEl = document.getElementById("header-auth-dot");
    const popInitEl = document.getElementById("popover-user-initials");
    const popNameEl = document.getElementById("popover-user-name");
    const popHousehold = document.getElementById("popover-household-summary");
    const popAuthBtn = document.getElementById("popover-auth-action-btn");

    const initials = getUserInitials();
    const displayLabel = getUserDisplayLabel();
    const signedIn = Boolean(state.user);

    if (signInPill) signInPill.classList.toggle("hidden", signedIn);
    if (authDotEl) authDotEl.classList.toggle("hidden", !signedIn);
    if (userPhotoEl && userInitEl) {
      if (signedIn && state.user.photoURL) {
        userPhotoEl.src = state.user.photoURL;
        userPhotoEl.classList.remove("hidden");
        userInitEl.classList.add("hidden");
      } else {
        userPhotoEl.classList.add("hidden");
        userInitEl.classList.remove("hidden");
        userInitEl.textContent = initials;
      }
    }
    if (popInitEl) popInitEl.textContent = initials;
    if (popNameEl) popNameEl.textContent = displayLabel;
    if (popHousehold) popHousehold.textContent = getHouseholdSummaryText();
    if (popAuthBtn) {
      popAuthBtn.innerHTML = signedIn
        ? '<span class="material-symbols-outlined text-[18px] text-error">logout</span><span>Sign Out</span>'
        : '<span class="material-symbols-outlined text-[18px] text-secondary">login</span><span>Sign in with Google</span>';
    }

    const standaloneBadge = document.getElementById("standalone-avatar-badge");
    if (standaloneBadge) {
      if (signedIn && state.user.photoURL) {
        standaloneBadge.innerHTML = `<img src="${state.user.photoURL}" alt="User" class="w-8 h-8 rounded-full object-cover" />`;
      } else if (signedIn) {
        standaloneBadge.innerHTML = `<span class="font-label-sm font-bold text-on-primary">${initials}</span>`;
      } else {
        standaloneBadge.innerHTML = '<span class="material-symbols-outlined text-on-primary text-[18px]">person</span>';
      }
    }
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
  }

  function renderActiveRoute() {
    currentRoute = parseRoute();

    const dashboardShell = document.getElementById("dashboard-shell");
    const onboardingShell = document.getElementById("onboarding-shell");

    if (currentRoute === "onboarding" || currentRoute === "auth") {
      if (dashboardShell) dashboardShell.classList.add("hidden");
      if (onboardingShell) onboardingShell.classList.remove("hidden");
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
      window.VAYU_PAGES[currentRoute].render();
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
    // Theme Toggle Buttons (Dashboard + Onboarding/Auth)
    ["theme-toggle-btn", "onboarding-theme-toggle-btn"].forEach(function (id) {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener("click", function () {
          toggleTheme();
        });
      }
    });

    // Smog Toggle Switch
    const smogBtn = document.getElementById("smog-toggle-btn");
    if (smogBtn) {
      smogBtn.addEventListener("click", function () {
        const { state, saveState } = window.VAYU_STATE;
        state.simulateSevereSmog = !state.simulateSevereSmog;
        state.selectedHourIdx = null;
        saveState();
        syncHeader();
        renderActiveRoute();
        showToast(
          state.simulateSevereSmog
            ? "Severe Winter Smog simulation enabled"
            : "Live web atmospheric telemetry active"
        );
      });
    }

    // Dropdown toggles
    const cityBtn = document.getElementById("city-selector-btn");
    const cityMenu = document.getElementById("city-dropdown");
    const notifBtn = document.getElementById("notifications-btn");
    const notifMenu = document.getElementById("notifications-popover");
    const profBtn = document.getElementById("profile-menu-btn");
    const profMenu = document.getElementById("profile-popover");

    function closeAllPopovers(except) {
      if (cityMenu && except !== cityMenu) cityMenu.classList.add("hidden");
      if (notifMenu && except !== notifMenu) notifMenu.classList.add("hidden");
      if (profMenu && except !== profMenu) profMenu.classList.add("hidden");
      const nbMenu = document.getElementById("community-neighborhood-menu");
      if (nbMenu && except !== nbMenu) nbMenu.classList.add("hidden");
    }

    if (cityBtn && cityMenu) {
      cityBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        closeAllPopovers(cityMenu);
        cityMenu.classList.toggle("hidden");
      });
    }
    if (notifBtn && notifMenu) {
      notifBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        closeAllPopovers(notifMenu);
        notifMenu.classList.toggle("hidden");
      });
    }
    if (profBtn && profMenu) {
      profBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        closeAllPopovers(profMenu);
        profMenu.classList.toggle("hidden");
      });
    }

    const popAuthBtn = document.getElementById("popover-auth-action-btn");
    if (popAuthBtn) {
      popAuthBtn.addEventListener("click", async function () {
        if (profMenu) profMenu.classList.add("hidden");
        if (window.VAYU_STATE.state.user && window.VAYU_DB && window.VAYU_DB.signOutUser) {
          await window.VAYU_DB.signOutUser();
          syncHeader();
          window.location.hash = "#auth";
          showToast("Signed out");
        } else {
          window.location.hash = "#auth";
        }
      });
    }

    document.addEventListener("click", function (e) {
      if (
        !e.target.closest("#city-dropdown") &&
        !e.target.closest("#notifications-popover") &&
        !e.target.closest("#profile-popover") &&
        !e.target.closest("#community-neighborhood-menu")
      ) {
        closeAllPopovers(null);
      }
    });
  }

  function revealAppCleanly() {
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        document.body.classList.remove("vayu-booting");
      });
    });
  }

  function selectCity(cityId) {
    if (cityId !== "live" && !window.VAYU_DATA.CITIES[cityId]) return;
    const { state, saveState, getCity } = window.VAYU_STATE;
    state.cityId = cityId;
    state.locationMode = cityId === "live" ? "auto" : "manual";
    state.selectedNeighborhood = "All";
    state.selectedHourIdx = null;
    saveState();
    syncHeader();
    renderActiveRoute();
    showToast("Switched telemetry station to " + getCity().name);

    if (window.VAYU_LIVE && window.VAYU_LIVE.fetchCityHourlyLive) {
      window.VAYU_LIVE.fetchCityHourlyLive(cityId, true).then(function (ok) {
        if (ok) {
          syncHeader();
          renderActiveRoute();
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
      const shouldAutoDetect = state.locationMode !== "manual" || !state.liveLocation;
      if (shouldAutoDetect && window.VAYU_LIVE.detectAndSyncUserLocation) {
        window.VAYU_LIVE.detectAndSyncUserLocation({
          promptGps: true,
          forceIpFallback: true,
          switchActive: state.locationMode !== "manual"
        }).then(function () {
          syncHeader();
          renderActiveRoute();
        });
      }
      Promise.all([
        window.VAYU_LIVE.fetchAllCitiesLive(false),
        window.VAYU_LIVE.fetchCityHourlyLive(state.cityId, false)
      ]).then(function () {
        syncHeader();
        renderActiveRoute();
      });
    }

    if (window.VAYU_DB && window.VAYU_DB.init) {
      if (window.VAYU_DB.onAuthChange) {
        window.VAYU_DB.onAuthChange(function (user, info) {
          syncHeader();
          if (user && info && info.isNewUser && currentRoute === "auth") {
            window.VAYU_STATE.state.onboardingStep = 1;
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
          window.VAYU_PAGES.settings.render();
        }
      });
    }
  });

  window.VayuApp = {
    openMobileNav,
    closeMobileNav,
    syncHeader,
    syncThemeUI,
    toggleTheme,
    selectCity,
    refreshLiveTelemetry,
    renderActiveRoute,
    markNotificationsRead,
    showToast
  };
})(window);
