(function (window) {
  "use strict";

  function render() {
    const container = document.getElementById("page-auth");
    if (!container) return;

    const { state, getCity, getTelemetry, saveState } = window.VAYU_STATE;
    const city = getCity();
    const t = getTelemetry();
    const user = state.user;

    const googleLogoSvg = `
      <svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
      </svg>
    `;

    const signedInBlock = user
      ? `
        <div class="flex flex-col gap-space-md bg-surface-container-low rounded-xl p-space-md">
          <div class="flex items-center gap-space-md">
            ${user.photoURL
        ? `<img src="${user.photoURL}" alt="${user.displayName || "User"}" class="w-12 h-12 rounded-full object-cover shadow-sm" />`
        : `<div class="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center font-headline-sm font-bold">${window.VAYU_STATE.getUserInitials()}</div>`
      }
            <div class="flex flex-col min-w-0">
              <span class="font-headline-sm text-headline-sm font-bold text-on-surface truncate">${user.displayName || "Signed-in User"}</span>
              <span class="font-body-sm text-body-sm text-on-surface-variant truncate">${user.email || ""}</span>
            </div>
          </div>
          <div class="flex flex-col sm:flex-row gap-space-sm pt-1">
            <a href="${state.profile.onboardingCompleted ? "#dashboard" : "#onboarding"}" class="flex-1 flex items-center justify-center gap-2 px-space-lg py-2.5 rounded-full bg-primary text-on-primary font-label-md font-semibold hover:opacity-90 transition-opacity">
              <span>${state.profile.onboardingCompleted ? "Open Clean-Air Dashboard" : "Complete Household Setup"}</span>
              <span class="material-symbols-outlined text-[18px]">arrow_forward</span>
            </a>
            <button id="auth-signout-btn" type="button" class="px-space-md py-2.5 rounded-full bg-surface-container-lowest text-on-surface font-label-md font-semibold hover:bg-surface-container transition-colors">
              Sign Out
            </button>
          </div>
        </div>
      `
      : `
        <div class="flex flex-col gap-space-md">
          <button
            id="auth-google-btn"
            type="button"
            class="w-full flex items-center justify-center gap-3 px-space-lg py-3.5 rounded-full bg-surface-container-lowest border border-outline-variant/80 text-on-surface font-label-md text-label-md font-semibold shadow-sm hover:bg-surface-container-low transition-colors"
          >
            ${googleLogoSvg}
            <span>Continue with Google</span>
          </button>

          <div id="auth-error-box" class="hidden rounded-xl bg-error-container/50 text-on-error-container p-space-md font-body-sm text-body-sm leading-relaxed"></div>

          <div class="flex items-center gap-space-sm">
            <div class="flex-1 h-px bg-surface-container-highest"></div>
            <span class="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">or</span>
            <div class="flex-1 h-px bg-surface-container-highest"></div>
          </div>

          <button
            id="auth-guest-btn"
            type="button"
            class="w-full flex items-center justify-center gap-2 px-space-lg py-3 rounded-full bg-primary-container text-on-primary font-label-md text-label-md font-semibold hover:opacity-90 transition-opacity"
          >
            <span>Continue as Guest</span>
            <span class="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        </div>
      `;

    container.innerHTML = `
      <div class="w-full max-w-lg mx-auto py-space-lg page-enter">
        <section class="bg-surface-container-lowest rounded-2xl shadow-sm p-space-lg sm:p-space-xl flex flex-col gap-space-lg">
          <div class="flex flex-col items-center text-center gap-space-sm">
            <div class="w-14 h-14 rounded-2xl bg-[#f3f3f0] border border-outline-variant/50 flex items-center justify-center shadow-xs overflow-hidden">
              <img alt="VayuWise Emblem" src="assets/vayuwise-icon.png" class="w-12 h-12 object-contain" />
            </div>
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-semibold">VayuWise Atmospheric Intelligence</span>
            <h1 class="font-headline-md text-headline-md font-bold text-on-surface tracking-tight">
              ${user ? "Welcome back to VayuWise" : "Sign in to personalize your clean-air plan"}
            </h1>
            <p class="font-body-sm text-body-sm text-on-surface-variant max-w-md">
              Create your household profile with member names, daily commute modes, and energy or fossil-fuel routines for tailored smog protection.
            </p>
          </div>

          <!-- Live City Context Pill -->
          <div class="flex items-center justify-between gap-space-sm bg-surface-container-low px-space-md py-2.5 rounded-xl">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-2 h-2 rounded-full ${t.aqi == null ? "bg-outline" : t.aqi > 150 ? "bg-error" : "bg-secondary"} shrink-0"></span>
              <span class="font-label-md text-label-md font-semibold text-on-surface truncate">${city.name}</span>
            </div>
            <span class="font-label-sm text-label-sm font-bold tabular-nums px-2.5 py-0.5 rounded-full ${t.aqi == null
        ? "bg-surface-container-high text-on-surface-variant"
        : t.aqi > 200
          ? "bg-error-container text-on-error-container"
          : "bg-secondary-container text-on-secondary-container"
      }">${t.aqi != null ? "Live AQI " + t.aqi : "Syncing Live AQI..."}</span>
          </div>

          ${signedInBlock}

          <div class="grid grid-cols-3 gap-space-sm pt-space-xs border-t border-surface-container text-center">
            <div class="flex flex-col items-center gap-1">
              <span class="material-symbols-outlined text-[18px] text-secondary">group</span>
              <span class="font-label-sm text-[11px] text-on-surface-variant">Household Members</span>
            </div>
            <div class="flex flex-col items-center gap-1">
              <span class="material-symbols-outlined text-[18px] text-secondary">commute</span>
              <span class="font-label-sm text-[11px] text-on-surface-variant">Daily Commutes</span>
            </div>
            <div class="flex flex-col items-center gap-1">
              <span class="material-symbols-outlined text-[18px] text-secondary">local_fire_department</span>
              <span class="font-label-sm text-[11px] text-on-surface-variant">Fuel &amp; Energy Routines</span>
            </div>
          </div>
        </section>
      </div>
    `;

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

        window.VayuApp.syncHeader();
        if (res.isNewUser) {
          state.onboardingStep = 1;
          window.location.hash = "#onboarding";
          window.VayuApp.showToast("Signed in with Google! Set up your household profile.");
        } else {
          window.location.hash = "#dashboard";
          window.VayuApp.showToast("Signed in as " + (res.user.displayName || res.user.email));
        }
      });
    }

    const guestBtn = document.getElementById("auth-guest-btn");
    if (guestBtn) {
      guestBtn.addEventListener("click", function () {
        state.guestMode = true;
        saveState();
        window.VayuApp.syncHeader();
        if (!state.profile.onboardingCompleted) {
          state.onboardingStep = 1;
          window.location.hash = "#onboarding";
        } else {
          window.location.hash = "#dashboard";
        }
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

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.auth = { render };
})(window);
