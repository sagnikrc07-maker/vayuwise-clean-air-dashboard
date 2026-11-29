// Pre-paint route shell & theme initialization so reload never flashes
(function () {
  var hash = (window.location.hash || "").replace(/^#\/?/, "").trim();
  var baseHash = (hash.split("/")[0] || "");
  var onboarded = false;
  try {
    onboarded = window.localStorage.getItem("vayuwise_onboarded_v1") === "true" ||
      window.localStorage.getItem("vayuwise_onboarded") === "true";
    if (!onboarded) {
      var rawState = window.localStorage.getItem("vayuwise_state_v3");
      if (rawState) {
        var ps = JSON.parse(rawState);
        if (ps && (ps.user || ps.guestMode || ps.onboarded)) onboarded = true;
      }
    }
  } catch (e) { }
  window.__vayuInitialShell = (baseHash === "onboarding" || baseHash === "auth" || (!baseHash && !onboarded)) ? "onboarding" : "dashboard";
  try {
    var savedTheme = window.localStorage.getItem("vayuwise_theme");
    if (!savedTheme) {
      var rawState = window.localStorage.getItem("vayuwise_state_v3");
      if (rawState) {
        var parsed = JSON.parse(rawState);
        if (parsed && parsed.theme) savedTheme = parsed.theme;
      }
    }
    var isDark = savedTheme === "dark";
    if (isDark) {
      document.documentElement.classList.add("dark");
    }
  } catch (e) { }
})();
