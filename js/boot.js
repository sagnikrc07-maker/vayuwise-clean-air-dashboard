// Pre-paint route shell & theme initialization so reload never flashes
(function () {
  "use strict";
  const hash = (window.location.hash || "").replace(/^#\/?/, "").trim();
  const baseHash = hash.split("/")[0] || "";

  function readBootStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  let parsedState = null;
  const rawState = readBootStorage("vayuwise_state_v3");
  if (rawState) {
    try {
      parsedState = JSON.parse(rawState);
    } catch (err) {
      parsedState = null;
    }
  }

  const onboarded =
    readBootStorage("vayuwise_onboarded_v1") === "true" ||
    readBootStorage("vayuwise_onboarded") === "true" ||
    Boolean(parsedState && (parsedState.user || parsedState.guestMode || parsedState.onboarded));

  window.__vayuInitialShell =
    baseHash === "onboarding" || baseHash === "auth" || (!baseHash && !onboarded)
      ? "onboarding"
      : "dashboard";

  const savedTheme = readBootStorage("vayuwise_theme") || (parsedState && parsedState.theme) || "light";
  if (savedTheme === "dark") {
    document.documentElement.classList.add("dark");
  }
})();
