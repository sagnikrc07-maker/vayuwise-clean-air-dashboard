(function (window) {
  "use strict";

  function render() {
    const container = document.getElementById("page-auth");
    if (!container) return;

    const {
      state,
      getTelemetry,
      getHeaderLocationLabel,
      setOnboarded,
      saveState
    } = window.VAYU_STATE;
    const t = getTelemetry();
    const locMeta = getHeaderLocationLabel();
    const user = state.user;
    const isDark = state.theme === "dark";

    const googleLogoSvg = `
      <svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
      </svg>
    `;

    const locBadgeColor = locMeta.isLocating
      ? "bg-secondary/70 animate-pulse"
      : locMeta.mode === "live"
        ? "bg-secondary"
        : "bg-outline";

    const aqiBadgeHtml = !locMeta.isLocating && t.aqi != null
      ? `<span class="font-label-sm text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-full ${t.aqi > 200 ? "bg-error-container text-on-error-container" : "bg-secondary-container text-on-secondary-container"}">AQI ${t.aqi}</span>`
      : "";

    const locPillInnerHtml = `
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-2 h-2 rounded-full ${locBadgeColor} shrink-0" aria-hidden="true"></span>
        <span id="auth-location-label" class="font-label-sm text-[12px] font-semibold text-on-surface truncate ${locMeta.isLocating ? "animate-pulse" : ""}">
          ${locMeta.text}
        </span>
      </div>
      ${aqiBadgeHtml}
    `;

    const actionBlockHtml = user
      ? `
        <div class="flex flex-col gap-3 bg-surface-container-low/80 rounded-2xl p-4">
          <div class="flex items-center gap-3">
            ${(function () {
              const esc = (window.VAYU_UI && window.VAYU_UI.escapeHtml) || function (x) { return String(x || ""); };
              const safePic = (window.VAYU_UI && window.VAYU_UI.safeImageUrl) ? window.VAYU_UI.safeImageUrl(user.photoURL) : "";
              return safePic
                ? `<img src="${esc(safePic)}" alt="${esc(user.displayName || "User")}" class="w-11 h-11 rounded-full object-cover shadow-xs" />`
                : `<div class="w-11 h-11 rounded-full bg-secondary text-on-secondary flex items-center justify-center font-headline-sm font-bold">${esc(window.VAYU_STATE.getUserInitials())}</div>`;
            })()}
            <div class="flex flex-col min-w-0 text-left">
              <span class="font-label-md font-bold text-on-surface truncate">${((window.VAYU_UI && window.VAYU_UI.escapeHtml) || function (x) { return String(x || ""); })(user.displayName || "Signed-in User")}</span>
              <span class="font-body-sm text-[12px] text-on-surface-variant truncate">${((window.VAYU_UI && window.VAYU_UI.escapeHtml) || function (x) { return String(x || ""); })(user.email || "")}</span>
            </div>
          </div>
          <div class="flex flex-col gap-2 pt-1">
            <a id="auth-open-dash-btn" href="#dashboard" class="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-secondary text-on-secondary font-label-md font-semibold hover:opacity-90 transition-opacity">
              <span>Open Dashboard</span>
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
            </a>
            <button id="auth-signout-btn" type="button" class="w-full py-2.5 rounded-full border border-outline-variant/65 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low font-label-md text-label-md font-semibold transition-colors">
              Sign Out
            </button>
          </div>
        </div>
      `
      : `
        <div class="flex flex-col gap-2.5">
          <button
            id="auth-google-btn"
            type="button"
            class="group w-full flex items-center justify-center gap-3 px-5 py-3 rounded-full bg-white text-[#181818] border border-outline-variant/75 font-label-md text-label-md font-semibold shadow-sm hover:bg-[#f6f6f3] hover:-translate-y-0.5 transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
          >
            ${googleLogoSvg}
            <span>Sign in with Google</span>
          </button>

          <button
            id="auth-guest-btn"
            type="button"
            class="vayu-sweep-card w-full flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-transparent border border-outline-variant/65 text-on-surface-variant font-label-md text-label-md font-semibold transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
          >
            <span class="vayu-invert-title">Continue as Guest</span>
            <span class="vayu-arrow-cue material-symbols-outlined text-[16px]" aria-hidden="true">arrow_outward</span>
          </button>

          <div id="auth-error-box" class="hidden rounded-xl bg-error-container/50 text-on-error-container px-3.5 py-2.5 font-body-sm text-[12px] leading-relaxed text-left"></div>
        </div>
      `;

    container.innerHTML = `
      <div class="relative min-h-[100dvh] w-full flex items-center justify-center px-4 pt-14 pb-5 sm:py-6 overflow-hidden">
        <!-- Subtle Blurred Atmospheric Dashboard Preview Backdrop -->
        <div class="pointer-events-none select-none fixed inset-0 flex items-center justify-center overflow-hidden opacity-45 dark:opacity-35" aria-hidden="true">
          <div class="w-full max-w-4xl px-6 scale-105 blur-[18px] flex flex-col gap-4">
            <div class="rounded-3xl p-8 bg-gradient-to-br from-emerald-500/18 via-teal-500/10 to-surface-container-lowest border border-secondary/20 flex flex-col gap-5">
              <div class="flex items-center justify-between">
                <div class="h-3 w-40 rounded-full bg-secondary/25"></div>
                <div class="h-3 w-24 rounded-full bg-secondary/30"></div>
              </div>
              <div class="flex items-baseline gap-4">
                <div class="h-14 w-28 rounded-2xl bg-on-surface/15"></div>
                <div class="h-6 w-24 rounded-full bg-secondary/35"></div>
              </div>
              <div class="h-2.5 w-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-700 opacity-65"></div>
              <div class="grid grid-cols-3 gap-3">
                <div class="h-20 rounded-xl bg-surface-container-lowest/75"></div>
                <div class="h-20 rounded-xl bg-surface-container-lowest/75"></div>
                <div class="h-20 rounded-xl bg-surface-container-lowest/75"></div>
              </div>
            </div>
            <div class="grid grid-cols-3 gap-4">
              <div class="h-28 rounded-2xl bg-surface-container-lowest/80"></div>
              <div class="h-28 rounded-2xl bg-surface-container-lowest/80"></div>
              <div class="h-28 rounded-2xl bg-surface-container-lowest/80"></div>
            </div>
          </div>
        </div>

        <!-- Subtle Corner Theme Toggle -->
        <button
          id="auth-theme-toggle-btn"
          type="button"
          aria-label="Toggle dark mode"
          aria-pressed="${isDark ? "true" : "false"}"
          title="${isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}"
          class="fixed top-4 right-4 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-lowest/90 backdrop-blur-md border border-outline-variant/50 text-on-surface-variant hover:text-on-surface shadow-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
        >
          <span id="auth-theme-toggle-icon" class="material-symbols-outlined text-[18px]" aria-hidden="true">${isDark ? "light_mode" : "dark_mode"}</span>
          <span id="auth-theme-toggle-text" class="font-label-sm text-label-sm font-semibold">${isDark ? "Light" : "Dark"}</span>
        </button>

        <!-- Elevated Centered Welcome Card -->
        <section
          id="auth-welcome-card"
          class="relative z-10 overflow-hidden w-full max-w-[430px] rounded-[28px] bg-surface-container-lowest/92 backdrop-blur-xl border border-outline-variant/45 shadow-[0_24px_60px_rgba(0,0,0,0.09)] p-6 sm:p-8 flex flex-col gap-5 text-center page-enter"
        >
          <div class="vayu-silk-sheen" aria-hidden="true"></div>
          <!-- Editorial Status Eyebrow + Brand Header -->
          <div class="relative z-10 flex flex-col items-center gap-2.5">
            <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low/90 border border-outline-variant/45 font-label-sm text-[11px] font-semibold tracking-wider uppercase text-on-surface-variant">
              <span class="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" aria-hidden="true"></span>
              <span>Atmospheric Intelligence</span>
            </div>
            <div class="flex items-center justify-center gap-2.5 pt-1">
              <div class="w-11 h-11 rounded-2xl bg-[#faf9f4] border border-outline-variant/50 flex items-center justify-center shadow-xs overflow-hidden shrink-0">
                <img alt="VayuWise Emblem" src="assets/vayuwise-icon.png" class="w-full h-full object-cover" />
              </div>
              <h1 class="font-headline-lg text-[2rem] leading-none font-extrabold tracking-tight text-on-surface">
                Vayu<span class="vayu-title-outline">Wise</span>
              </h1>
            </div>
            <p class="font-body-sm text-[13.5px] sm:text-body-sm text-on-surface-variant leading-relaxed max-w-[340px]">
              Real-time smog intelligence, localized AQI advisories, and clean-air windows for your neighborhood.
            </p>
          </div>

          <!-- Non-Blocking Live Location Status Pill -->
          <div id="auth-location-pill" class="flex items-center justify-between gap-2 bg-surface-container-low/85 border border-outline-variant/35 px-3.5 py-2 rounded-full">
            ${locPillInnerHtml}
          </div>

          <!-- Primary & Secondary Stacked Actions -->
          ${actionBlockHtml}

          <!-- Subtle Micro-Copy Footer -->
          <p class="font-body-sm text-[11.5px] text-on-surface-variant/85 leading-snug">
            Location is used solely to fetch live hyper-local air quality data (defaults to New Delhi if skipped).
          </p>
        </section>
      </div>
    `;

    const themeBtn = document.getElementById("auth-theme-toggle-btn");
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        window.VayuApp.toggleTheme();
      });
    }

    const googleBtn = document.getElementById("auth-google-btn");
    const errBox = document.getElementById("auth-error-box");
    if (googleBtn) {
      googleBtn.addEventListener("click", async function () {
        if (!window.VAYU_DB || !window.VAYU_DB.signInWithGoogle) return;
        googleBtn.disabled = true;
        const origHtml = googleBtn.innerHTML;
        googleBtn.innerHTML = '<span class="material-symbols-outlined text-[18px] animate-spin">progress_activity</span><span>Connecting with Google...</span>';
        if (errBox) errBox.classList.add("hidden");

        const res = await window.VAYU_DB.signInWithGoogle();
        googleBtn.disabled = false;
        googleBtn.innerHTML = origHtml;

        if (!res.ok) {
          if (errBox) {
            errBox.textContent = res.error;
            errBox.classList.remove("hidden");
          }
          return;
        }
        if (res.redirecting) return;

        setOnboarded(true);
        saveState();
        window.VayuApp.syncHeader();
        if (res.isNewUser || !state.profile.onboardingCompleted) {
          state.onboardingStep = 1;
          window.location.hash = "#onboarding";
          window.VayuApp.showToast("Signed in! Personalize VayuWise in 4 quick steps");
        } else {
          window.location.hash = "#dashboard";
          window.VayuApp.showToast("Welcome back, " + (res.user.displayName || res.user.email || "Google User"));
        }
      });
    }

    const guestBtn = document.getElementById("auth-guest-btn");
    if (guestBtn) {
      guestBtn.addEventListener("click", function () {
        if (window.VAYU_STATE && window.VAYU_STATE.enterGuestMode) {
          window.VAYU_STATE.enterGuestMode();
        } else {
          state.user = null;
          state.guestMode = true;
          setOnboarded(true);
          saveState();
        }
        window.VayuApp.syncHeader();
        window.location.hash = "#dashboard";
      });
    }

    const signOutBtn = document.getElementById("auth-signout-btn");
    if (signOutBtn) {
      signOutBtn.addEventListener("click", async function () {
        if (window.VAYU_DB && window.VAYU_DB.signOutUser) {
          await window.VAYU_DB.signOutUser();
        }
        window.VayuApp.syncHeader();
        render();
        window.VayuApp.showToast("Signed out");
      });
    }
  }

  function syncLocationPill() {
    const pill = document.getElementById("auth-location-pill");
    if (!pill || !window.VAYU_STATE) return;
    const t = window.VAYU_STATE.getTelemetry();
    const locMeta = window.VAYU_STATE.getHeaderLocationLabel();
    const dotCls = locMeta.isLocating
      ? "bg-secondary/70 animate-pulse"
      : locMeta.mode === "live"
        ? "bg-secondary"
        : "bg-outline";
    const aqiHtml = !locMeta.isLocating && t.aqi != null
      ? `<span class="font-label-sm text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-full ${t.aqi > 200 ? "bg-error-container text-on-error-container" : "bg-secondary-container text-on-secondary-container"}">AQI ${t.aqi}</span>`
      : "";
    pill.innerHTML = `
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-2 h-2 rounded-full ${dotCls} shrink-0" aria-hidden="true"></span>
        <span id="auth-location-label" class="font-label-sm text-[12px] font-semibold text-on-surface truncate ${locMeta.isLocating ? "animate-pulse" : ""}">
          ${locMeta.text}
        </span>
      </div>
      ${aqiHtml}
    `;
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.auth = { render, syncLocationPill };
})(window);
