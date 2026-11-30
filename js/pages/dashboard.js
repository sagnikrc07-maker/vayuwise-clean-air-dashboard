(function (window) {
  "use strict";

  const U = window.VAYU_UTILS;

  let previewAqi = null;
  let isTrafficRefreshing = false;
  let routeTrafficState = { cityId: "", query: "", loading: false, error: "", result: null };

  const PRESETS = [
    { aqi: 30, label: "30 Good", tier: "good" },
    { aqi: 80, label: "80 Moderate", tier: "moderate" },
    { aqi: 130, label: "130 Sensitive", tier: "sensitive" },
    { aqi: 164, label: "164 Unhealthy", tier: "unhealthy" },
    { aqi: 260, label: "260 Very Unhealthy", tier: "very-unhealthy" },
    { aqi: 410, label: "410 Hazardous", tier: "hazardous" }
  ];

  const PARTICLE_SPECS = {
    good: {
      cls: "anim-bubble",
      style: "background:rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.34);",
      items: [
        ["12%", "62%", 12, "8.5s", "0s"], ["34%", "74%", 9, "10.5s", "-2.2s"],
        ["58%", "66%", 14, "9.5s", "-4.5s"], ["78%", "72%", 10, "11.5s", "-1.5s"],
        ["89%", "54%", 8, "8.8s", "-3.8s"]
      ]
    },
    moderate: {
      cls: "anim-side-dust",
      style: "background:rgba(234,179,8,0.34);",
      items: [
        ["18%", "28%", 7, "12s", "0s"], ["42%", "42%", 6, "14s", "-3s"],
        ["64%", "24%", 8, "11s", "-5s"], ["82%", "58%", 6, "13s", "-2s"], ["28%", "68%", 7, "15s", "-6s"]
      ]
    },
    sensitive: {
      cls: "anim-side-dust",
      style: "background:rgba(249,115,22,0.34);",
      items: [
        ["14%", "22%", 6, "11s", "0s"], ["31%", "56%", 8, "13s", "-2.5s"], ["48%", "34%", 7, "10s", "-4.2s"],
        ["68%", "62%", 9, "14s", "-1.8s"], ["81%", "26%", 6, "12s", "-5.1s"], ["90%", "48%", 7, "11.5s", "-3.4s"]
      ]
    },
    unhealthy: {
      cls: "anim-side-dust",
      style: "background:rgba(194,89,10,0.34);",
      items: [
        ["10%", "24%", 7, "9.5s", "0s"], ["22%", "64%", 8, "11.5s", "-1.5s"], ["38%", "38%", 6, "10s", "-3.8s"],
        ["51%", "72%", 9, "12.5s", "-2.1s"], ["63%", "29%", 7, "10.8s", "-4.9s"], ["74%", "58%", 8, "9.8s", "-0.7s"],
        ["84%", "35%", 6, "12s", "-5.5s"], ["92%", "68%", 7, "11s", "-3.0s"]
      ]
    },
    "very-unhealthy": {
      cls: "anim-side-dust",
      style: "background:rgba(185,28,28,0.36);filter:blur(0.5px);",
      items: [
        ["8%", "20%", 9, "12s", "0s"], ["19%", "56%", 11, "14s", "-2.4s"], ["33%", "36%", 8, "11s", "-5.1s"],
        ["46%", "74%", 12, "15s", "-1.1s"], ["57%", "24%", 9, "13s", "-3.6s"], ["66%", "62%", 10, "12.5s", "-6.2s"],
        ["77%", "40%", 8, "14.2s", "-0.8s"], ["86%", "69%", 11, "11.8s", "-4.4s"], ["93%", "28%", 9, "13.5s", "-2.9s"]
      ]
    },
    hazardous: {
      cls: "anim-ash-settle",
      style: "background:rgba(92,22,26,0.44);",
      items: [
        ["9%", "18%", 7, "9s", "0s"], ["18%", "42%", 9, "11s", "-1.8s"], ["28%", "24%", 6, "10s", "-3.5s"],
        ["39%", "55%", 8, "12s", "-5.2s"], ["49%", "20%", 10, "9.8s", "-2.1s"], ["58%", "48%", 7, "11.5s", "-4.4s"],
        ["68%", "26%", 8, "10.6s", "-0.9s"], ["77%", "52%", 9, "12.8s", "-6.1s"], ["85%", "30%", 6, "9.4s", "-3.1s"],
        ["92%", "60%", 8, "11.2s", "-4.8s"]
      ]
    }
  };

  function getGaugePointerPercent(aqi) {
    return Math.min(96.5, Math.max(3.5, (aqi / 500) * 100));
  }

  function getAqiTierMeta(aqi) {
    if (aqi == null || isNaN(aqi)) return { key: "pending", badgeLabel: "Syncing...", standard: "US AQI Standard" };
    const v = Number(aqi);
    if (v <= 50) return { key: "good", badgeLabel: "Good", standard: "US AQI Standard" };
    if (v <= 100) return { key: "moderate", badgeLabel: "Moderate", standard: "US AQI Standard" };
    if (v <= 150) return { key: "sensitive", badgeLabel: "Unhealthy (Sensitive)", standard: "US AQI Standard" };
    if (v <= 200) return { key: "unhealthy", badgeLabel: "Unhealthy", standard: "US AQI Standard" };
    if (v <= 300) return { key: "very-unhealthy", badgeLabel: "Very Unhealthy", standard: "US AQI Standard" };
    return { key: "hazardous", badgeLabel: "Hazardous", standard: "US AQI Standard" };
  }

  function getSeverityBadgeClass(aqi) {
    if (aqi == null) return "bg-surface-container-high text-on-surface-variant";
    if (aqi > 200) return "bg-error-container text-on-error-container";
    if (aqi > 100) return "bg-surface-container-high text-on-surface";
    return "bg-secondary-container text-on-secondary-container";
  }

  function renderParticles(tierKey) {
    const spec = PARTICLE_SPECS[tierKey];
    if (!spec) return "";
    return spec.items.map(function (pt) {
      return `<span class="${spec.cls} absolute rounded-full" style="left:${pt[0]};top:${pt[1]};width:${pt[2]}px;height:${pt[2]}px;${spec.style}--dur:${pt[3]};--delay:${pt[4]};"></span>`;
    }).join("");
  }

  function buildAtmosphericLayersHtml(activeKey) {
    function cls(k) {
      return k === activeKey ? "vayu-aqi-layer is-active" : "vayu-aqi-layer";
    }
    return `
      <div id="vayu-aqi-bg-layers" class="pointer-events-none" aria-hidden="true">
        <div class="${cls("good")}" data-layer="good">
          <svg class="anim-breeze-1 absolute -left-[15%] top-6 w-[130%] h-36" viewBox="0 0 1200 180" fill="none" preserveAspectRatio="none">
            <path d="M0 78 Q 220 26, 460 76 T 940 74 T 1200 62" stroke="#10B981" stroke-opacity="0.24" stroke-width="2.5" stroke-linecap="round"/>
            <path d="M0 122 Q 260 156, 540 112 T 1020 118 T 1200 104" stroke="#10B981" stroke-opacity="0.16" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <svg class="anim-breeze-2 absolute -left-[12%] bottom-4 w-[124%] h-28" viewBox="0 0 1200 140" fill="none" preserveAspectRatio="none">
            <path d="M0 64 Q 300 22, 600 66 T 1200 58" stroke="#10B981" stroke-opacity="0.18" stroke-width="2" stroke-linecap="round"/>
          </svg>
          ${renderParticles("good")}
        </div>
        <div class="${cls("moderate")}" data-layer="moderate">
          <div class="anim-breathe absolute -top-16 -right-12 w-[360px] h-[360px] rounded-full" style="background:radial-gradient(circle, rgba(234,179,8,0.24) 0%, rgba(234,179,8,0.06) 52%, transparent 74%);"></div>
          <div class="anim-breathe absolute -bottom-20 -left-16 w-[300px] h-[300px] rounded-full" style="background:radial-gradient(circle, rgba(132,204,22,0.14) 0%, transparent 70%);animation-delay:-4s;"></div>
          ${renderParticles("moderate")}
        </div>
        <div class="${cls("sensitive")}" data-layer="sensitive">
          <div class="anim-smog-roll absolute inset-y-0 -left-[10%] w-[120%]" style="background:linear-gradient(115deg, rgba(249,115,22,0.16) 0%, rgba(249,115,22,0.05) 50%, rgba(249,115,22,0.14) 100%);--dur:15s;"></div>
          ${renderParticles("sensitive")}
        </div>
        <div class="${cls("unhealthy")}" data-layer="unhealthy">
          <svg class="anim-smog-roll absolute -left-[12%] bottom-0 w-[124%] h-44" style="--dur:14s;" viewBox="0 0 1200 200" fill="none" preserveAspectRatio="none">
            <path d="M0 105 C 240 62, 460 132, 720 96 C 960 62, 1080 112, 1200 88 L 1200 200 L 0 200 Z" fill="rgba(194,89,10,0.11)"/>
            <path d="M0 142 C 280 108, 520 162, 820 132 C 1020 112, 1120 146, 1200 132 L 1200 200 L 0 200 Z" fill="rgba(194,89,10,0.09)"/>
          </svg>
          <div class="anim-smog-roll absolute inset-x-0 top-10 h-28" style="background:linear-gradient(90deg, transparent, rgba(194,89,10,0.08), transparent);--dur:17s;--delay:-5s;"></div>
          ${renderParticles("unhealthy")}
        </div>
        <div class="${cls("very-unhealthy")}" data-layer="very-unhealthy">
          <div class="anim-cloud-heavy absolute -top-12 -right-8 w-[420px] h-[260px] rounded-full" style="background:radial-gradient(ellipse, rgba(185,28,28,0.20) 0%, rgba(185,28,28,0.05) 60%, transparent 78%);filter:blur(14px);--dur:16s;"></div>
          <div class="anim-cloud-heavy absolute -bottom-16 -left-10 w-[440px] h-[250px] rounded-full" style="background:radial-gradient(ellipse, rgba(185,28,28,0.18) 0%, rgba(185,28,28,0.04) 62%, transparent 80%);filter:blur(16px);--dur:19s;--delay:-6s;"></div>
          ${renderParticles("very-unhealthy")}
        </div>
        <div class="${cls("hazardous")}" data-layer="hazardous">
          <div class="anim-hazard-vignette absolute inset-0" style="background:radial-gradient(ellipse at center, rgba(127,29,29,0.04) 24%, rgba(127,29,29,0.26) 100%);"></div>
          <div class="anim-smog-roll absolute inset-x-0 bottom-0 h-32" style="background:linear-gradient(to top, rgba(69,10,10,0.18), transparent);--dur:16s;"></div>
          ${renderParticles("hazardous")}
        </div>
      </div>
    `;
  }

  /** Synchronize hero card visuals cleanly when toggling AQI atmosphere presets. */
  function applyHeroAqiVisuals(aqiOverride) {
    previewAqi = aqiOverride == null ? null : Number(aqiOverride);
    const { state, getCity, getTelemetry, isPersonalizedMode } = window.VAYU_STATE;
    const effAqi = previewAqi !== null ? previewAqi : getTelemetry().aqi;
    const effTelemetry = Object.assign({}, getTelemetry(), { aqi: effAqi });
    const meta = getAqiTierMeta(effAqi);
    const hasVal = effAqi != null;
    const pct = hasVal ? getGaugePointerPercent(effAqi).toFixed(1) : "3.5";

    const card = document.getElementById("vayu-aqi-hero-card");
    if (card) card.setAttribute("data-aqi-tier", meta.key);
    const valEl = document.getElementById("vayu-aqi-value");
    if (valEl) valEl.textContent = hasVal ? String(effAqi) : "—";
    const badgeEl = document.getElementById("vayu-aqi-badge");
    if (badgeEl) badgeEl.textContent = meta.badgeLabel;
    const capEl = document.getElementById("vayu-aqi-caption");
    if (capEl && window.VAYU_RECO) {
      capEl.textContent = window.VAYU_RECO.getHeroCoreAdvisory(getCity(), effTelemetry, state.profile, isPersonalizedMode());
    }
    const statusEl = document.getElementById("vayu-aqi-live-status");
    if (statusEl) {
      statusEl.textContent = previewAqi !== null
        ? `Preview · AQI ${effAqi}`
        : state.locationStatus === "locating" ? "Locating..." : "Open-Meteo Live";
    }
    const ptrWrap = document.getElementById("vayu-aqi-pointer-wrap");
    const ptrPill = document.getElementById("vayu-aqi-pointer-pill");
    if (ptrWrap) {
      ptrWrap.style.left = `${pct}%`;
      ptrWrap.classList.toggle("hidden", !hasVal);
    }
    if (ptrPill && hasVal) ptrPill.textContent = String(effAqi);

    document.querySelectorAll("#vayu-aqi-bg-layers .vayu-aqi-layer").forEach(function (layer) {
      layer.classList.toggle("is-active", layer.getAttribute("data-layer") === meta.key);
    });
  }

  function formatSafeBriefHtml(raw) {
    return U.escapeHtml(raw)
      .replace(/&lt;strong&gt;/gi, "<strong>")
      .replace(/&lt;\/strong&gt;/gi, "</strong>");
  }

  function buildForecastBodyHtml(t, state) {
    const hasHourly = Array.isArray(t.hourly) && t.hourly.length > 0;
    const activeHourIdx = hasHourly
      ? (state.selectedHourIdx !== null && t.hourly[state.selectedHourIdx]
        ? state.selectedHourIdx
        : Math.min(t.bestHourIdx || 0, t.hourly.length - 1))
      : 0;
    const activeHour = hasHourly ? t.hourly[activeHourIdx] : null;
    const bandLeftPct = (((hasHourly ? (t.cleanIndices[0] || 0) : 13) / 24) * 100).toFixed(2);
    const bandWidthPct = (((hasHourly ? (t.cleanIndices.length || 3) : 3) / 24) * 100).toFixed(2);

    const barsHtml = hasHourly
      ? t.hourly.map(function (h, idx) {
        const heightPct = Math.min(92, Math.max(16, Math.round((h.aqi / 480) * 100)));
        const isClean = t.cleanIndices.indexOf(idx) >= 0;
        const barColor = isClean || h.aqi <= 100 ? "bg-secondary" : h.aqi <= 250 ? "bg-on-surface-variant/55" : "bg-error";
        const isSelected = idx === activeHourIdx;
        const ringClass = h.isNow ? "ring-2 ring-on-surface" : isSelected ? "ring-2 ring-secondary" : "";
        return `
          <button type="button" data-hour-idx="${idx}" aria-label="${U.escapeHtml(h.full)}: AQI ${h.aqi}"
            class="dash-hour-bar flex-1 flex flex-col items-center h-full justify-end group cursor-pointer z-10 relative focus:outline-none rounded">
            <span class="font-label-sm text-[9px] ${isSelected || h.isNow ? "opacity-100 font-bold text-on-surface" : "opacity-0 group-hover:opacity-100 text-on-surface-variant"} mb-1 tabular-nums">${h.isNow ? "Now" : h.aqi}</span>
            <div class="w-4/5 max-w-[16px] ${barColor} ${ringClass} rounded-t-sm transition-all" style="height: ${heightPct}%;"></div>
            <span class="font-label-sm text-[10px] ${isClean ? "text-secondary font-bold" : "text-on-surface-variant"} mt-1.5">${U.escapeHtml(h.label)}</span>
          </button>
        `;
      }).join("")
      : '<div class="w-full h-full flex items-center justify-center font-body-sm text-body-sm text-on-surface-variant">Fetching 24-hour Open-Meteo hourly forecast...</div>';

    return `
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="inline-flex items-center gap-1.5 px-3 py-1 bg-secondary text-on-secondary rounded-full font-label-sm text-[12px] font-bold">
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">check_circle</span>
            <span>Safest Window: ${U.escapeHtml(t.cleanWindowRange)} (${U.escapeHtml(String(t.cleanWindowAqi || "").replace(/^~+/, "~"))} AQI)</span>
          </div>
          <div class="bg-surface-container-low px-3 py-1.5 rounded-xl font-label-sm text-[12px] text-on-surface">
            <strong class="tabular-nums">${activeHour ? `${U.escapeHtml(activeHour.full)} · AQI ${activeHour.aqi}` : "Syncing..."}</strong>
            <span class="text-on-surface-variant ml-1">${activeHour ? U.escapeHtml(activeHour.note) : ""}</span>
          </div>
        </div>
        <div class="relative w-full pt-2 pb-1 overflow-x-auto">
          <div class="relative min-w-[540px] h-44 sm:h-48 flex items-end justify-between px-1">
            ${hasHourly ? `<div class="absolute top-1 bottom-6 bg-secondary-container/40 rounded-xl pointer-events-none z-0 flex justify-center pt-1.5" style="left: ${bandLeftPct}%; width: ${bandWidthPct}%;"><span class="font-label-sm text-[10px] font-bold text-on-secondary-container uppercase">Clean Pocket</span></div>` : ""}
            ${barsHtml}
          </div>
        </div>
      </div>
    `;
  }

  function renderRouteTrafficResultHtml() {
    if (routeTrafficState.error) {
      return `
        <div class="p-3 rounded-xl bg-error-container/35 border border-error/25 text-[12px] text-on-error-container font-medium flex items-center justify-between gap-2">
          <span>${U.escapeHtml(routeTrafficState.error)}</span>
          <button id="dash-route-traffic-clear" type="button" aria-label="Dismiss error" class="p-0.5 rounded hover:bg-black/10 shrink-0"><span class="material-symbols-outlined text-[16px]" aria-hidden="true">close</span></button>
        </div>
      `;
    }
    const rr = routeTrafficState.result;
    if (!rr) return "";

    const rrCls = rr.tone === "error"
      ? "bg-error-container text-on-error-container"
      : rr.tone === "tertiary" ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-secondary-container/75 text-on-secondary-container";
    const segRows = (rr.segments || []).map(function (seg) {
      return `
        <div class="flex items-center justify-between gap-2 text-[11.5px] py-1 border-t border-outline-variant/20 first:border-t-0">
          <span class="font-medium text-on-surface truncate"><span class="text-on-surface-variant">${U.escapeHtml(seg.label)}:</span> ${U.escapeHtml(seg.name)}</span>
          <span class="tabular-nums font-semibold text-on-surface shrink-0">${seg.congestionPct}% · ${seg.estSpeedKmh} km/h</span>
        </div>
      `;
    }).join("");

    return `
      <div id="dash-route-traffic-result" class="p-3 rounded-xl bg-surface-container-low border border-secondary/35 flex flex-col gap-2">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="font-label-md text-[12.5px] font-bold text-on-surface truncate">${U.escapeHtml(rr.title)}</span>
              <span class="px-2 py-0.5 rounded-full font-label-sm text-[10.5px] font-bold ${rrCls}">${U.escapeHtml(rr.level)}</span>
            </div>
            <span class="font-body-sm text-[11px] text-on-surface-variant block truncate">${U.escapeHtml(rr.subtitle)}</span>
          </div>
          <button id="dash-route-traffic-clear" type="button" aria-label="Clear checked route" class="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant shrink-0">
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
          </button>
        </div>
        <div class="grid grid-cols-3 gap-1.5 text-center">
          <div class="bg-surface-container-lowest/90 rounded-lg py-1.5 px-2"><span class="block text-[10px] text-on-surface-variant uppercase">Traffic</span><strong class="text-[12.5px] font-extrabold text-on-surface tabular-nums">${rr.congestionPct}%</strong></div>
          <div class="bg-surface-container-lowest/90 rounded-lg py-1.5 px-2"><span class="block text-[10px] text-on-surface-variant uppercase">Speed</span><strong class="text-[12.5px] font-extrabold text-on-surface tabular-nums">${rr.avgSpeedKmh} km/h</strong></div>
          <div class="bg-surface-container-lowest/90 rounded-lg py-1.5 px-2"><span class="block text-[10px] text-on-surface-variant uppercase">Road NO₂ / AQI</span><strong class="text-[12.5px] font-extrabold text-on-surface tabular-nums">${rr.maxNo2Ug} · ${rr.avgAqi}</strong></div>
        </div>
        <div class="flex flex-col">${segRows}</div>
        <span class="text-[10.5px] text-on-surface-variant">${U.escapeHtml(rr.sourceLabel)} · Checked ${U.escapeHtml(rr.checkedAtText)}</span>
      </div>
    `;
  }

  function renderTrafficSectionInnerHtml(city, t, traffic) {
    const corridors = (traffic && Array.isArray(traffic.corridors)) ? traffic.corridors : [];
    const avgSpeed = (traffic && traffic.currentSpeedKmh)
      ? traffic.currentSpeedKmh
      : corridors.length > 0
        ? Math.round(corridors.reduce(function (s, c) { return s + (c.estSpeedKmh || 0); }, 0) / corridors.length)
        : "—";
    const levelBadgeCls = traffic && traffic.tone === "error"
      ? "bg-error-container text-on-error-container"
      : traffic && traffic.tone === "tertiary" ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-secondary-container/70 text-on-secondary-container";

    const corridorsHtml = corridors.map(function (cor) {
      const barCls = cor.congestionPct >= 70 ? "bg-error" : cor.congestionPct >= 50 ? "bg-amber-500" : "bg-secondary";
      return `
        <div class="flex flex-col gap-1 bg-surface-container-low/75 px-3 py-2.5 rounded-xl border border-outline-variant/25">
          <div class="flex items-center justify-between gap-2 font-label-sm text-[12px]">
            <span class="font-semibold text-on-surface truncate">${U.escapeHtml(cor.name)}</span>
            <span class="text-on-surface-variant tabular-nums shrink-0">${cor.estSpeedKmh} km/h · ${U.escapeHtml(cor.status)}</span>
          </div>
          <div class="w-full h-1.5 bg-surface-container-high rounded-full overflow-hidden">
            <div class="${barCls} h-full rounded-full transition-all" style="width: ${cor.congestionPct}%;"></div>
          </div>
        </div>
      `;
    }).join("");

    const no2Display = t.no2Ug != null ? Math.round(t.no2Ug) : (traffic && traffic.no2Ug != null ? traffic.no2Ug : "—");
    return `
      <div class="flex items-start justify-between gap-2">
        <div class="flex flex-col gap-0.5 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <h2 class="font-headline-sm text-headline-sm font-bold text-on-surface">Traffic &amp; Details</h2>
            <span class="px-2.5 py-0.5 rounded-full font-label-sm text-[11px] font-bold ${levelBadgeCls}">${traffic ? U.escapeHtml(traffic.level) : "Syncing"}</span>
          </div>
          <span id="dash-traffic-meta" class="font-body-sm text-[11.5px] text-on-surface-variant truncate">
            ${U.escapeHtml((traffic && traffic.sourceLabel) || "Live NO₂/CO + Corridor Speed")}${traffic && traffic.updatedAtText ? ` · ${U.escapeHtml(traffic.updatedAtText)}` : ""}
          </span>
        </div>
        <button id="dash-traffic-refresh-btn" type="button" aria-label="Reload real-time traffic condition" title="Reload real-time traffic" ${isTrafficRefreshing ? "disabled" : ""}
          class="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container border border-outline-variant/45 flex items-center justify-center text-secondary transition-colors shrink-0 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary">
          <span class="material-symbols-outlined text-[18px] ${isTrafficRefreshing ? "animate-spin" : ""}" aria-hidden="true">refresh</span>
        </button>
      </div>
      <div class="grid grid-cols-3 gap-2">
        <div class="rounded-xl bg-surface-container-low p-2.5 flex flex-col"><span class="font-label-sm text-[10px] uppercase tracking-wider text-on-surface-variant font-semibold">Congestion</span><span class="font-headline-sm text-[18px] font-extrabold text-on-surface tabular-nums">${traffic ? traffic.congestionPct + "%" : "—"}</span></div>
        <div class="rounded-xl bg-surface-container-low p-2.5 flex flex-col"><span class="font-label-sm text-[10px] uppercase tracking-wider text-on-surface-variant font-semibold">Avg Speed</span><span class="font-headline-sm text-[18px] font-extrabold text-on-surface tabular-nums">${avgSpeed !== "—" ? avgSpeed + " km/h" : "—"}</span></div>
        <div class="rounded-xl bg-surface-container-low p-2.5 flex flex-col"><span class="font-label-sm text-[10px] uppercase tracking-wider text-on-surface-variant font-semibold">Corridor NO₂</span><span class="font-headline-sm text-[18px] font-extrabold text-on-surface tabular-nums">${no2Display} <span class="text-[11px] font-normal text-on-surface-variant">µg/m³</span></span></div>
      </div>
      <div class="flex flex-col gap-2">${corridorsHtml || `<div class="p-3 rounded-xl bg-surface-container-low text-[12px] text-on-surface-variant">Loading ${U.escapeHtml(city.shortName)} corridor speeds...</div>`}</div>
      <form id="dash-route-traffic-form" class="flex flex-col gap-2 pt-1 border-t border-outline-variant/25">
        <label for="dash-route-traffic-input" class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Check Specific Location or Route</label>
        <div class="flex items-center gap-2">
          <input id="dash-route-traffic-input" type="text" value="${U.escapeHtml(routeTrafficState.query)}" placeholder="Road, area, or Start → End route"
            class="flex-1 min-w-0 bg-surface-container-low border border-outline-variant/55 rounded-full px-3.5 py-2 font-body-sm text-[12.5px] text-on-surface outline-none focus:border-secondary" />
          <button id="dash-route-traffic-btn" type="submit" ${routeTrafficState.loading ? "disabled" : ""}
            class="px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-[12px] font-bold hover:opacity-90 disabled:opacity-60 shrink-0">${routeTrafficState.loading ? "Checking..." : "Check"}</button>
        </div>
      </form>
      ${renderRouteTrafficResultHtml()}
      <div class="flex items-center justify-between gap-2 pt-0.5 mt-auto">
        <span class="font-label-sm text-[11px] text-on-surface-variant">${U.escapeHtml(city.shortName)} live corridor feed</span>
        <button id="dash-open-cities-btn" type="button" class="inline-flex items-center gap-1 font-label-sm text-[12px] font-semibold text-secondary hover:underline">
          <span>Compare 11 Cities</span>
          <span class="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_forward</span>
        </button>
      </div>
    `;
  }

  function renderPollutantSectionHtml(city, t, state, aiBrief, hasLiveAi) {
    const briefText = aiBrief ? aiBrief.briefText : t.briefText;
    const briefLabel = aiBrief ? aiBrief.label : (hasLiveAi ? "Gemini AI · Generating…" : "Inversion Model");
    const unit = state.settings.concentrationUnit || "µg/m³";

    const primaryCards = [
      { label: "PM2.5", icon: "grain", val: t.pm25 != null ? String(t.pm25) : "—", note: t.pm25Note || unit },
      { label: "PM10", icon: "blur_on", val: t.pm10 != null ? String(t.pm10) : "—", note: t.pm10Note || unit },
      { label: "NO₂", icon: "commute", val: t.no2 != null ? `${t.no2} <span class="text-[10.5px] font-normal text-on-surface-variant">ppb</span>` : "—", note: t.no2Note || "", rawVal: true }
    ].map(function (card) {
      return `
        <div class="rounded-xl bg-surface-container-low p-2.5 flex flex-col gap-0.5">
          <div class="flex items-center justify-between text-on-surface-variant">
            <span class="font-label-sm text-[10.5px] font-bold">${card.label}</span>
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">${card.icon}</span>
          </div>
          <span class="font-headline-sm text-[17px] font-extrabold text-on-surface tabular-nums">${card.rawVal ? card.val : U.escapeHtml(card.val)}</span>
          <span class="font-label-sm text-[10.5px] text-on-surface-variant leading-tight">${U.escapeHtml(card.note)}</span>
        </div>
      `;
    }).join("");

    const secondaryCells = [
      { label: "CO", val: `${t.co != null ? t.co : "—"} µg/m³`, span: "" },
      { label: "O₃", val: `${t.o3 != null ? t.o3 : "—"} µg/m³`, span: "" },
      { label: "SO₂", val: `${t.so2 != null ? t.so2 : "—"} µg/m³`, span: "" },
      { label: "Wind", val: t.windKmh != null ? `${t.windKmh} km/h` : "—", span: "" },
      { label: "Temp / Humidity", val: `${t.tempC != null ? t.tempC + "°C" : "—"} · ${t.humidity != null ? t.humidity + "% RH" : "—"}`, span: "col-span-1 sm:col-span-2" }
    ].map(function (cell) {
      return `
        <div class="rounded-xl bg-surface-container-low/70 p-2.5 flex flex-col ${cell.span}">
          <span class="font-label-sm text-[10px] uppercase text-on-surface-variant">${cell.label}</span>
          <span class="font-label-md text-[12.5px] font-bold text-on-surface tabular-nums">${U.escapeHtml(cell.val)}</span>
        </div>
      `;
    }).join("");

    return `
      <section id="dash-pollutant-section" class="bg-surface-container-lowest/92 backdrop-blur-md border border-outline-variant/45 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
        <div class="flex items-start justify-between gap-2">
          <div class="flex flex-col gap-0.5 min-w-0">
            <h2 class="font-headline-sm text-headline-sm font-bold text-on-surface">Pollutant Details</h2>
            <span class="font-body-sm text-[11.5px] text-on-surface-variant truncate">${U.escapeHtml(city.shortName)} · ${U.escapeHtml(t.confidence || "Open-Meteo CAMS")}</span>
          </div>
          <span class="px-2.5 py-0.5 rounded-full bg-surface-container-low font-label-sm text-[11px] font-semibold text-on-surface-variant shrink-0">${U.escapeHtml(unit)}</span>
        </div>
        <div class="grid grid-cols-3 gap-2">${primaryCards}</div>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${secondaryCells}</div>
        <div class="rounded-xl bg-secondary-container/30 border border-secondary/20 p-3.5 flex flex-col gap-1.5 mt-auto">
          <div class="flex items-center justify-between gap-2">
            <span class="font-label-sm text-[10.5px] uppercase tracking-wider font-bold text-secondary">AI Plain-English Brief</span>
            <span id="dash-pol-ai-label" class="font-label-sm text-[10.5px] text-on-surface-variant">${U.escapeHtml(briefLabel)}</span>
          </div>
          <p id="dash-pol-ai-text" class="font-body-sm text-[12.5px] text-on-surface leading-relaxed">${formatSafeBriefHtml(briefText)}</p>
          <span class="font-body-sm text-[11.5px] text-on-surface-variant">${U.escapeHtml(t.infiltrationRisk)}: ${U.escapeHtml(t.infiltrationDesc)}</span>
        </div>
        <div class="flex items-center justify-between gap-2 pt-0.5">
          <button id="dash-pol-refresh-btn" type="button" class="inline-flex items-center gap-1 font-label-sm text-[12px] font-semibold text-on-surface-variant hover:text-on-surface">
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">refresh</span>
            <span>Refresh Feed</span>
          </button>
          <a href="#ai-assistant" class="inline-flex items-center gap-1 font-label-sm text-[12px] font-semibold text-secondary hover:underline">
            <span>Ask Smog Copilot</span>
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_forward</span>
          </a>
        </div>
      </section>
    `;
  }

  function buildTrafficTabContent(city, t, traffic, tabsHtml) {
    const corridors = (traffic ? traffic.corridors : []).map(function (cor) {
      const barCls = cor.congestionPct >= 70 ? "bg-error" : "bg-secondary";
      return `
        <div class="flex flex-col gap-1.5 bg-surface-container-low p-3 rounded-xl">
          <div class="flex items-center justify-between font-label-sm text-[12px]">
            <span class="font-semibold text-on-surface">${U.escapeHtml(cor.name)}</span>
            <span class="text-on-surface-variant tabular-nums">${cor.estSpeedKmh} km/h · ${U.escapeHtml(cor.status)}</span>
          </div>
          <div class="w-full h-2 bg-surface-container-high rounded-full overflow-hidden"><div class="${barCls} h-full rounded-full" style="width: ${cor.congestionPct}%;"></div></div>
        </div>
      `;
    }).join("");

    return `
      <div class="flex flex-col gap-4">
        ${tabsHtml}
        <div class="flex items-baseline justify-between gap-2 bg-surface-container-low/65 rounded-xl p-3.5">
          <div>
            <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-secondary">${traffic ? U.escapeHtml(traffic.level) : "Syncing"}</span>
            <p class="font-body-sm text-[12px] text-on-surface-variant mt-0.5">NO₂ ${t.no2Ug != null ? t.no2Ug : "—"} µg/m³ · CO ${t.co != null ? t.co : "—"} µg/m³</p>
          </div>
          <span class="font-headline-md font-extrabold text-on-surface tabular-nums">${traffic ? traffic.congestionPct + "%" : "—"}</span>
        </div>
        <div class="flex flex-col gap-2">${corridors}</div>
      </div>
    `;
  }

  function buildCitiesTabContent(city, state, tabsHtml) {
    const rows = (state.liveLocation ? [state.liveLocation] : []).concat(Object.values(window.VAYU_DATA.CITIES)).map(function (c) {
      const ct = window.VAYU_STATE.getTelemetry(c.id);
      const tr = window.VAYU_STATE.getTraffic(c.id);
      const isActive = c.id === city.id;
      return `
        <tr data-city-pick-row="${U.escapeHtml(c.id)}" class="dlg-city-row cursor-pointer transition-colors ${isActive ? "bg-secondary-container/35 font-semibold" : "hover:bg-surface-container-low"}">
          <td class="py-2.5 pr-2 text-on-surface">${U.escapeHtml(c.shortName)}${c.isLiveLocation ? ' <span class="text-[11px] font-bold text-secondary">(Live)</span>' : ""}</td>
          <td class="py-2.5 px-2"><span class="px-2 py-0.5 rounded-full font-label-sm text-[11px] font-bold tabular-nums ${getSeverityBadgeClass(ct.aqi)}">${ct.aqi != null ? ct.aqi : "—"}</span></td>
          <td class="py-2.5 px-2 text-on-surface-variant tabular-nums">${ct.pm25 != null ? ct.pm25 : "—"}</td>
          <td class="py-2.5 pl-2 text-right text-on-surface-variant tabular-nums">${tr ? tr.congestionPct + "%" : "—"}</td>
        </tr>
      `;
    }).join("");

    return `
      <div class="flex flex-col gap-3">
        ${tabsHtml}
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-body-sm">
            <thead>
              <tr class="border-b border-surface-container font-label-sm text-[11px] uppercase tracking-wider text-on-surface-variant">
                <th class="py-2 pr-2 font-semibold">City</th>
                <th class="py-2 px-2 font-semibold">AQI</th>
                <th class="py-2 px-2 font-semibold">PM2.5</th>
                <th class="py-2 pl-2 text-right font-semibold">Traffic</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container">${rows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function openTrafficCitiesDialog(city, t, traffic, state, triggerEl, initialTab) {
    if (!window.VAYU_UI) return;
    let activeTab = initialTab || "cities";

    function buildContent() {
      const tabsHtml = `
        <div class="flex gap-2" role="tablist" aria-label="Traffic and city comparison">
          <button type="button" role="tab" aria-selected="${activeTab === "traffic"}" data-tc-tab="traffic" class="dlg-tc-tab px-3.5 py-1.5 rounded-full font-label-sm text-[12px] ${activeTab === "traffic" ? "bg-secondary text-on-secondary font-semibold" : "bg-surface-container-low text-on-surface-variant"}">${U.escapeHtml(city.shortName)} Traffic Pulse</button>
          <button type="button" role="tab" aria-selected="${activeTab === "cities"}" data-tc-tab="cities" class="dlg-tc-tab px-3.5 py-1.5 rounded-full font-label-sm text-[12px] ${activeTab === "cities" ? "bg-secondary text-on-secondary font-semibold" : "bg-surface-container-low text-on-surface-variant"}">Major Indian Cities Live AQI</button>
        </div>
      `;
      return activeTab === "traffic"
        ? buildTrafficTabContent(city, t, traffic, tabsHtml)
        : buildCitiesTabContent(city, state, tabsHtml);
    }

    window.VAYU_UI.openDialog({
      title: "Traffic & Cities Grid",
      subtitle: "Local arterial traffic pulse & live Indian station index (tap any city to switch).",
      size: "lg",
      returnFocusTo: triggerEl,
      bodyHtml: buildContent(),
      onMount: function (ctx) {
        function bindTc() {
          ctx.bodyEl.querySelectorAll(".dlg-tc-tab").forEach(function (tabBtn) {
            tabBtn.addEventListener("click", function () {
              activeTab = tabBtn.getAttribute("data-tc-tab");
              ctx.setBody(buildContent());
              bindTc();
            });
          });
          ctx.bodyEl.querySelectorAll(".dlg-city-row").forEach(function (row) {
            row.addEventListener("click", function () {
              const cid = row.getAttribute("data-city-pick-row");
              if (cid) {
                ctx.close();
                window.VayuApp.selectCity(cid);
              }
            });
          });
        }
        bindTc();
      }
    });
  }

  function renderForecastSubScreen(container, city, t, state) {
    container.innerHTML = `
      <div class="max-w-[960px] mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        ${window.VAYU_UI.renderSubScreenHeader({
          parentHash: "#dashboard",
          breadcrumbs: [{ label: "Dashboard", href: "#dashboard" }, { label: "24-Hour Forecast" }],
          title: "24-Hour Smog & Clean-Window Forecast",
          subtitle: `${city.name} · Hourly boundary-layer dispersion curve.`
        })}
        <section class="bg-surface-container-lowest p-space-lg rounded-2xl">${buildForecastBodyHtml(t, state)}</section>
      </div>
    `;
    window.VAYU_UI.bindSubScreenBackButtons(container, "#dashboard");
    container.querySelectorAll(".dash-hour-bar").forEach(function (bar) {
      bar.addEventListener("click", function () {
        state.selectedHourIdx = parseInt(bar.getAttribute("data-hour-idx"), 10);
        renderForecastSubScreen(container, city, t, state);
      });
    });
  }

  function buildCustomPlanChipHtml() {
    const customPlans = window.VAYU_STATE.getCustomPlans ? window.VAYU_STATE.getCustomPlans() : [];
    const leadPlan = customPlans.length > 0 ? customPlans[0] : null;
    if (!leadPlan) return "";
    const code = (leadPlan.combined && leadPlan.combined.code) || (leadPlan.timingEval && leadPlan.timingEval.tier) || "good";
    const chipLabel = (leadPlan.combined && leadPlan.combined.chipLabel) || (leadPlan.timingEval && leadPlan.timingEval.chipLabel) || "Checked";
    const timeLabel = (leadPlan.timingEval && leadPlan.timingEval.startDisplay) || leadPlan.startTime || "";
    const tm = window.VAYU_CUSTOM_PLAN
      ? window.VAYU_CUSTOM_PLAN.getVerdictTheme(code)
      : { chipCls: "bg-surface-container-low text-on-surface border border-outline-variant/50", dotCls: "bg-secondary" };
    const extraCount = customPlans.length > 1 ? ` (+${customPlans.length - 1})` : "";
    return `
      <button id="dash-custom-plan-chip" type="button" data-plan-id="${U.escapeHtml(leadPlan.id)}"
        class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full font-label-sm text-[12px] font-semibold transition-all hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary max-w-full ${tm.chipCls}">
        <span class="w-2 h-2 rounded-full shrink-0 ${tm.dotCls}" aria-hidden="true"></span>
        <span class="truncate">${U.escapeHtml(leadPlan.activity)} · ${U.escapeHtml(timeLabel)} · ${U.escapeHtml(chipLabel)}${extraCount}</span>
      </button>
    `;
  }

  function buildHeroSectionHtml(effAqi, tierMeta, coreAdvisory, state) {
    const hasAqi = effAqi != null;
    const pointerPct = hasAqi ? getGaugePointerPercent(effAqi).toFixed(1) : "3.5";
    const statusText = previewAqi !== null ? `Preview · AQI ${effAqi}` : state.locationStatus === "locating" ? "Locating..." : "Open-Meteo Live";

    return `
      <section id="vayu-aqi-hero-card" data-aqi-tier="${tierMeta.key}" class="vayu-aqi-card vayu-spotlight relative overflow-hidden rounded-3xl p-space-lg sm:p-space-xl">
        <div class="vayu-silk-sheen" aria-hidden="true"></div>
        <span class="vayu-editorial-ghost hidden sm:block absolute top-8 right-6 font-display-hero text-[3.2rem] sm:text-[4.25rem] font-extrabold leading-none whitespace-nowrap" aria-hidden="true">VAYUWISE</span>
        ${buildAtmosphericLayersHtml(tierMeta.key)}
        <div class="relative z-10 flex flex-col gap-5 sm:gap-6">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-label-sm text-[11px] sm:text-label-sm uppercase tracking-[0.12em] font-bold opacity-85" style="color:var(--aqi-muted)">/ CURRENT OUTDOOR AIR QUALITY</span>
            <div class="flex items-center gap-2 font-label-sm text-[12px] font-semibold" style="color:var(--aqi-ink)">
              <span class="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span class="vayu-aqi-accent-dot animate-ping absolute inline-flex h-full w-full rounded-full opacity-60"></span>
                <span class="vayu-aqi-accent-dot relative inline-flex rounded-full h-2 w-2"></span>
              </span>
              <span id="vayu-aqi-live-status">${U.escapeHtml(statusText)}</span>
            </div>
          </div>
          <div class="flex flex-col gap-2.5">
            <div class="flex flex-wrap items-center gap-3.5">
              <span id="vayu-aqi-value" class="font-metric-large text-[3.5rem] sm:text-[4.25rem] leading-none font-extrabold tracking-tight tabular-nums">${hasAqi ? effAqi : "—"}</span>
              <div class="flex flex-wrap items-center gap-2">
                <span id="vayu-aqi-badge" class="vayu-aqi-badge-dyn px-3.5 py-1 rounded-full font-label-md text-label-md font-bold shadow-xs">${U.escapeHtml(tierMeta.badgeLabel)}</span>
                <span class="font-label-sm text-label-sm font-semibold" style="color:var(--aqi-muted)">${tierMeta.standard}</span>
              </div>
            </div>
            <p id="vayu-aqi-caption" class="font-body-md text-body-md font-medium leading-snug" style="color:var(--aqi-ink)">${U.escapeHtml(coreAdvisory)}</p>
          </div>
          <div class="flex flex-col gap-1">
            <div class="relative pt-1 pb-6">
              <div class="relative w-full h-2 rounded-full overflow-hidden flex shadow-inner">
                <div class="h-full w-[10%]" style="background:#10B981"></div>
                <div class="h-full w-[10%]" style="background:#EAB308"></div>
                <div class="h-full w-[10%]" style="background:#F97316"></div>
                <div class="h-full w-[10%]" style="background:#C2590A"></div>
                <div class="h-full w-[20%]" style="background:#B91C1C"></div>
                <div class="h-full w-[40%]" style="background:#7F1D1D"></div>
              </div>
              <div id="vayu-aqi-pointer-wrap" class="vayu-aqi-pointer-wrap absolute top-2.5 -translate-x-1/2 flex flex-col items-center ${hasAqi ? "" : "hidden"}" style="left: ${pointerPct}%">
                <span class="material-symbols-outlined text-[18px] leading-none" style="color:var(--aqi-ink)" aria-hidden="true">arrow_drop_down</span>
                <span id="vayu-aqi-pointer-pill" class="vayu-aqi-badge-dyn px-2 py-0.5 rounded-md font-label-sm text-[11px] font-bold tabular-nums leading-none shadow-sm">${hasAqi ? effAqi : "—"}</span>
              </div>
            </div>
            <div class="flex justify-between font-label-sm text-[11px] font-semibold tabular-nums" style="color:var(--aqi-muted)">
              <span>0 Good</span><span>200</span><span>500 Hazardous</span>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function bindDashboardTrafficHandlers(city, effTelemetry, state) {
    const tSec = document.getElementById("dash-traffic-section");
    if (!tSec) return;

    function refreshTrafficPanel() {
      const curCity = window.VAYU_STATE.getCity();
      tSec.innerHTML = renderTrafficSectionInnerHtml(curCity, window.VAYU_STATE.getTelemetry(), window.VAYU_STATE.getTraffic(curCity.id));
      bindDashboardTrafficHandlers(curCity, window.VAYU_STATE.getTelemetry(), state);
    }

    const refTrafficBtn = document.getElementById("dash-traffic-refresh-btn");
    if (refTrafficBtn && window.VAYU_LIVE) {
      refTrafficBtn.addEventListener("click", async function () {
        const curCity = window.VAYU_STATE.getCity();
        isTrafficRefreshing = true;
        refreshTrafficPanel();
        await window.VAYU_LIVE.refreshTrafficLive(curCity.id);
        isTrafficRefreshing = false;
        refreshTrafficPanel();
        window.VayuApp.showToast(`Reloaded live traffic for ${curCity.shortName}`);
      });
    }

    const routeInput = document.getElementById("dash-route-traffic-input");
    if (routeInput) routeInput.addEventListener("input", function () { routeTrafficState.query = routeInput.value; });

    const routeForm = document.getElementById("dash-route-traffic-form");
    if (routeForm && window.VAYU_LIVE) {
      routeForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        const q = ((routeInput && routeInput.value) || "").trim();
        const curCity = window.VAYU_STATE.getCity();
        routeTrafficState.query = q;
        if (!q) {
          routeTrafficState.error = "Enter a location or Start → End route first.";
          routeTrafficState.result = null;
          refreshTrafficPanel();
          return;
        }
        routeTrafficState.loading = true;
        routeTrafficState.error = "";
        refreshTrafficPanel();

        const res = await window.VAYU_LIVE.checkTrafficForPlaceOrRoute(q, curCity);
        routeTrafficState.loading = false;
        routeTrafficState.result = res && res.ok ? res : null;
        routeTrafficState.error = res && res.ok ? "" : ((res && res.error) || "Unable to fetch live traffic for that location.");
        refreshTrafficPanel();
      });
    }

    const clearRouteBtn = document.getElementById("dash-route-traffic-clear");
    if (clearRouteBtn) {
      clearRouteBtn.addEventListener("click", function () {
        routeTrafficState.error = "";
        routeTrafficState.result = null;
        refreshTrafficPanel();
      });
    }

    const citiesBtn = document.getElementById("dash-open-cities-btn");
    if (citiesBtn) {
      citiesBtn.addEventListener("click", function () {
        openTrafficCitiesDialog(city, effTelemetry, window.VAYU_STATE.getTraffic(city.id), state, citiesBtn, "cities");
      });
    }
  }

  function bindDashboardEvents(city, t, effTelemetry, state, aiBrief, hasLiveAi) {
    function bindForecastBars() {
      const fBody = document.getElementById("dash-forecast-body");
      if (!fBody) return;
      fBody.querySelectorAll(".dash-hour-bar").forEach(function (bar) {
        bar.addEventListener("click", function () {
          state.selectedHourIdx = parseInt(bar.getAttribute("data-hour-idx"), 10);
          const curT = window.VAYU_STATE.getTelemetry();
          const latestT = Object.assign({}, curT, { aqi: previewAqi !== null ? previewAqi : curT.aqi });
          fBody.innerHTML = buildForecastBodyHtml(latestT, state);
          bindForecastBars();
        });
      });
    }
    bindForecastBars();
    bindDashboardTrafficHandlers(city, effTelemetry, state);

    const polRefBtn = document.getElementById("dash-pol-refresh-btn");
    if (polRefBtn) {
      polRefBtn.addEventListener("click", function () {
        polRefBtn.disabled = true;
        window.VayuApp.refreshLiveTelemetry(true);
      });
    }

    if (!aiBrief && hasLiveAi && window.VAYU_AI) {
      window.VAYU_AI.generateDashboardBrief(city, t, state.profile, false).then(function (res) {
        const lblEl = document.getElementById("dash-pol-ai-label");
        const txtEl = document.getElementById("dash-pol-ai-text");
        if (res && res.briefText) {
          if (lblEl && res.label) lblEl.textContent = res.label;
          if (txtEl) txtEl.textContent = res.briefText;
        } else if (lblEl) {
          lblEl.textContent = "Inversion Model";
        }
      });
    }

    const addCpBtn = document.getElementById("dash-add-custom-plan-btn");
    if (addCpBtn && window.VAYU_CUSTOM_PLAN) {
      addCpBtn.addEventListener("click", function () {
        window.VAYU_CUSTOM_PLAN.openAdvisorDialog({ triggerEl: addCpBtn, onUpdated: function () { render(""); } });
      });
    }

    const cpChip = document.getElementById("dash-custom-plan-chip");
    if (cpChip && window.VAYU_CUSTOM_PLAN) {
      cpChip.addEventListener("click", function () {
        window.VAYU_CUSTOM_PLAN.openAdvisorDialog({
          triggerEl: cpChip,
          planId: cpChip.getAttribute("data-plan-id"),
          onUpdated: function () { render(""); }
        });
      });
    }
  }

  /** Render the minimal atmospheric intelligence dashboard view or forecast subroute. */
  function render(subRoute) {
    const container = document.getElementById("page-dashboard");
    if (!container) return;

    const { state, getCity, getTelemetry, getTraffic, isPersonalizedMode } = window.VAYU_STATE;
    const city = getCity();
    const t = getTelemetry();
    const effAqi = previewAqi !== null ? previewAqi : t.aqi;
    const effTelemetry = Object.assign({}, t, { aqi: effAqi });

    if (subRoute === "forecast") {
      renderForecastSubScreen(container, city, effTelemetry, state);
      return;
    }
    if (routeTrafficState.cityId !== city.id) {
      routeTrafficState = { cityId: city.id, query: "", loading: false, error: "", result: null };
    }

    const tierMeta = getAqiTierMeta(effAqi);
    const coreAdvisory = window.VAYU_RECO
      ? window.VAYU_RECO.getHeroCoreAdvisory(city, effTelemetry, state.profile, isPersonalizedMode())
      : t.categoryDesc;
    const hasLiveAi = Boolean(t.aqi != null && window.VAYU_AI && window.VAYU_AI.hasLiveCredentials());
    const aiBrief = t.aqi != null && window.VAYU_AI ? window.VAYU_AI.getCachedDashboardBrief(city, t, state.profile) : null;

    container.innerHTML = `
      <div class="max-w-[920px] mx-auto px-space-sm sm:px-space-lg pt-1.5 sm:pt-2 pb-6 flex flex-col gap-4 vayu-stagger page-enter">
        <h1 class="sr-only">${U.escapeHtml(city.name)} Atmospheric Dashboard</h1>
        ${buildHeroSectionHtml(effAqi, tierMeta, coreAdvisory, state)}
        <div id="dash-custom-plan-bar" class="flex flex-wrap items-center justify-between gap-2.5">
          <button id="dash-add-custom-plan-btn" type="button"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-md text-[13px] font-bold shadow-xs hover:opacity-90 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary shrink-0">
            <span class="material-symbols-outlined text-[17px]" aria-hidden="true">add</span>
            <span>Add Custom Plan</span>
          </button>
          ${buildCustomPlanChipHtml()}
        </div>
        <section id="dash-forecast-section" class="bg-surface-container-lowest/92 backdrop-blur-md border border-outline-variant/45 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-col gap-0.5">
              <h2 class="font-headline-sm text-headline-sm font-bold text-on-surface">24h Forecast · ${U.escapeHtml(city.shortName)}</h2>
              <span class="font-body-sm text-[12px] text-on-surface-variant">Hourly boundary-layer mixing curve — click any bar to inspect AQI and particulate dispersion.</span>
            </div>
            <a href="#dashboard/forecast" class="inline-flex items-center gap-1 font-label-sm text-[12px] font-semibold text-secondary hover:underline shrink-0">
              <span>Full View</span>
              <span class="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_forward</span>
            </a>
          </div>
          <div id="dash-forecast-body">${buildForecastBodyHtml(effTelemetry, state)}</div>
        </section>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
          <section id="dash-traffic-section" class="bg-surface-container-lowest/92 backdrop-blur-md border border-outline-variant/45 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
            ${renderTrafficSectionInnerHtml(city, effTelemetry, getTraffic(city.id))}
          </section>
          ${renderPollutantSectionHtml(city, effTelemetry, state, aiBrief, hasLiveAi)}
        </div>
      </div>
    `;

    bindDashboardEvents(city, t, effTelemetry, state, aiBrief, hasLiveAi);
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.dashboard = {
    render,
    applyHeroAqiVisuals,
    getPreviewAqi: function () { return previewAqi; },
    PRESETS
  };
})(window);
