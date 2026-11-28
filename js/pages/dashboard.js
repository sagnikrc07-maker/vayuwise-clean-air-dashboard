(function (window) {
  "use strict";

  let previewAqi = null;

  const PRESETS = [
    { aqi: 30, label: "30 Good", tier: "good" },
    { aqi: 80, label: "80 Moderate", tier: "moderate" },
    { aqi: 130, label: "130 Sensitive", tier: "sensitive" },
    { aqi: 164, label: "164 Unhealthy", tier: "unhealthy" },
    { aqi: 260, label: "260 Very Unhealthy", tier: "very-unhealthy" },
    { aqi: 410, label: "410 Hazardous", tier: "hazardous" }
  ];

  function getGaugePointerPercent(aqi) {
    return Math.min(96.5, Math.max(3.5, (aqi / 500) * 100));
  }

  function getAqiTierMeta(aqi) {
    if (aqi == null || isNaN(aqi)) {
      return { key: "pending", badgeLabel: "Syncing...", standard: "US AQI Standard" };
    }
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

  function buildAtmosphericLayersHtml(activeKey) {
    function activeCls(k) {
      return k === activeKey ? "vayu-aqi-layer is-active" : "vayu-aqi-layer";
    }

    const goodBubbles = [
      { l: "12%", t: "62%", s: 12, d: "8.5s", del: "0s" },
      { l: "34%", t: "74%", s: 9, d: "10.5s", del: "-2.2s" },
      { l: "58%", t: "66%", s: 14, d: "9.5s", del: "-4.5s" },
      { l: "78%", t: "72%", s: 10, d: "11.5s", del: "-1.5s" },
      { l: "89%", t: "54%", s: 8, d: "8.8s", del: "-3.8s" }
    ].map(function (b) {
      return `<span class="anim-bubble absolute rounded-full" style="left:${b.l};top:${b.t};width:${b.s}px;height:${b.s}px;background:rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.34);--dur:${b.d};--delay:${b.del};"></span>`;
    }).join("");

    const moderateMotes = [
      { l: "18%", t: "28%", s: 7, d: "12s", del: "0s" },
      { l: "42%", t: "42%", s: 6, d: "14s", del: "-3s" },
      { l: "64%", t: "24%", s: 8, d: "11s", del: "-5s" },
      { l: "82%", t: "58%", s: 6, d: "13s", del: "-2s" },
      { l: "28%", t: "68%", s: 7, d: "15s", del: "-6s" }
    ].map(function (m) {
      return `<span class="anim-side-dust absolute rounded-full" style="left:${m.l};top:${m.t};width:${m.s}px;height:${m.s}px;background:rgba(234,179,8,0.34);--dur:${m.d};--delay:${m.del};"></span>`;
    }).join("");

    const sensitiveDust = [
      { l: "14%", t: "22%", s: 6, d: "11s", del: "0s" },
      { l: "31%", t: "56%", s: 8, d: "13s", del: "-2.5s" },
      { l: "48%", t: "34%", s: 7, d: "10s", del: "-4.2s" },
      { l: "68%", t: "62%", s: 9, d: "14s", del: "-1.8s" },
      { l: "81%", t: "26%", s: 6, d: "12s", del: "-5.1s" },
      { l: "90%", t: "48%", s: 7, d: "11.5s", del: "-3.4s" }
    ].map(function (m) {
      return `<span class="anim-side-dust absolute rounded-full" style="left:${m.l};top:${m.t};width:${m.s}px;height:${m.s}px;background:rgba(249,115,22,0.34);--dur:${m.d};--delay:${m.del};"></span>`;
    }).join("");

    const unhealthySpecks = [
      { l: "10%", t: "24%", s: 7, d: "9.5s", del: "0s" },
      { l: "22%", t: "64%", s: 8, d: "11.5s", del: "-1.5s" },
      { l: "38%", t: "38%", s: 6, d: "10s", del: "-3.8s" },
      { l: "51%", t: "72%", s: 9, d: "12.5s", del: "-2.1s" },
      { l: "63%", t: "29%", s: 7, d: "10.8s", del: "-4.9s" },
      { l: "74%", t: "58%", s: 8, d: "9.8s", del: "-0.7s" },
      { l: "84%", t: "35%", s: 6, d: "12s", del: "-5.5s" },
      { l: "92%", t: "68%", s: 7, d: "11s", del: "-3.0s" }
    ].map(function (m) {
      return `<span class="anim-side-dust absolute rounded-full" style="left:${m.l};top:${m.t};width:${m.s}px;height:${m.s}px;background:rgba(194,89,10,0.34);--dur:${m.d};--delay:${m.del};"></span>`;
    }).join("");

    const veryUnhealthyDots = [
      { l: "8%", t: "20%", s: 9, d: "12s", del: "0s" },
      { l: "19%", t: "56%", s: 11, d: "14s", del: "-2.4s" },
      { l: "33%", t: "36%", s: 8, d: "11s", del: "-5.1s" },
      { l: "46%", t: "74%", s: 12, d: "15s", del: "-1.1s" },
      { l: "57%", t: "24%", s: 9, d: "13s", del: "-3.6s" },
      { l: "66%", t: "62%", s: 10, d: "12.5s", del: "-6.2s" },
      { l: "77%", t: "40%", s: 8, d: "14.2s", del: "-0.8s" },
      { l: "86%", t: "69%", s: 11, d: "11.8s", del: "-4.4s" },
      { l: "93%", t: "28%", s: 9, d: "13.5s", del: "-2.9s" }
    ].map(function (m) {
      return `<span class="anim-side-dust absolute rounded-full" style="left:${m.l};top:${m.t};width:${m.s}px;height:${m.s}px;background:rgba(185,28,28,0.36);filter:blur(0.5px);--dur:${m.d};--delay:${m.del};"></span>`;
    }).join("");

    const hazardousAsh = [
      { l: "9%", t: "18%", s: 7, d: "9s", del: "0s" },
      { l: "18%", t: "42%", s: 9, d: "11s", del: "-1.8s" },
      { l: "28%", t: "24%", s: 6, d: "10s", del: "-3.5s" },
      { l: "39%", t: "55%", s: 8, d: "12s", del: "-5.2s" },
      { l: "49%", t: "20%", s: 10, d: "9.8s", del: "-2.1s" },
      { l: "58%", t: "48%", s: 7, d: "11.5s", del: "-4.4s" },
      { l: "68%", t: "26%", s: 8, d: "10.6s", del: "-0.9s" },
      { l: "77%", t: "52%", s: 9, d: "12.8s", del: "-6.1s" },
      { l: "85%", t: "30%", s: 6, d: "9.4s", del: "-3.1s" },
      { l: "92%", t: "60%", s: 8, d: "11.2s", del: "-4.8s" }
    ].map(function (m) {
      return `<span class="anim-ash-settle absolute rounded-full" style="left:${m.l};top:${m.t};width:${m.s}px;height:${m.s}px;background:rgba(92,22,26,0.44);--dur:${m.d};--delay:${m.del};"></span>`;
    }).join("");

    return `
      <div id="vayu-aqi-bg-layers" class="pointer-events-none" aria-hidden="true">
        <div class="${activeCls("good")}" data-layer="good">
          <svg class="anim-breeze-1 absolute -left-[15%] top-6 w-[130%] h-36" viewBox="0 0 1200 180" fill="none" preserveAspectRatio="none">
            <path d="M0 78 Q 220 26, 460 76 T 940 74 T 1200 62" stroke="#10B981" stroke-opacity="0.24" stroke-width="2.5" stroke-linecap="round"/>
            <path d="M0 122 Q 260 156, 540 112 T 1020 118 T 1200 104" stroke="#10B981" stroke-opacity="0.16" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <svg class="anim-breeze-2 absolute -left-[12%] bottom-4 w-[124%] h-28" viewBox="0 0 1200 140" fill="none" preserveAspectRatio="none">
            <path d="M0 64 Q 300 22, 600 66 T 1200 58" stroke="#10B981" stroke-opacity="0.18" stroke-width="2" stroke-linecap="round"/>
          </svg>
          ${goodBubbles}
        </div>
        <div class="${activeCls("moderate")}" data-layer="moderate">
          <div class="anim-breathe absolute -top-16 -right-12 w-[360px] h-[360px] rounded-full" style="background:radial-gradient(circle, rgba(234,179,8,0.24) 0%, rgba(234,179,8,0.06) 52%, transparent 74%);"></div>
          <div class="anim-breathe absolute -bottom-20 -left-16 w-[300px] h-[300px] rounded-full" style="background:radial-gradient(circle, rgba(132,204,22,0.14) 0%, transparent 70%);animation-delay:-4s;"></div>
          ${moderateMotes}
        </div>
        <div class="${activeCls("sensitive")}" data-layer="sensitive">
          <div class="anim-smog-roll absolute inset-y-0 -left-[10%] w-[120%]" style="background:linear-gradient(115deg, rgba(249,115,22,0.16) 0%, rgba(249,115,22,0.05) 50%, rgba(249,115,22,0.14) 100%);--dur:15s;"></div>
          ${sensitiveDust}
        </div>
        <div class="${activeCls("unhealthy")}" data-layer="unhealthy">
          <svg class="anim-smog-roll absolute -left-[12%] bottom-0 w-[124%] h-44" style="--dur:14s;" viewBox="0 0 1200 200" fill="none" preserveAspectRatio="none">
            <path d="M0 105 C 240 62, 460 132, 720 96 C 960 62, 1080 112, 1200 88 L 1200 200 L 0 200 Z" fill="rgba(194,89,10,0.11)"/>
            <path d="M0 142 C 280 108, 520 162, 820 132 C 1020 112, 1120 146, 1200 132 L 1200 200 L 0 200 Z" fill="rgba(194,89,10,0.09)"/>
          </svg>
          <div class="anim-smog-roll absolute inset-x-0 top-10 h-28" style="background:linear-gradient(90deg, transparent, rgba(194,89,10,0.08), transparent);--dur:17s;--delay:-5s;"></div>
          ${unhealthySpecks}
        </div>
        <div class="${activeCls("very-unhealthy")}" data-layer="very-unhealthy">
          <div class="anim-cloud-heavy absolute -top-12 -right-8 w-[420px] h-[260px] rounded-full" style="background:radial-gradient(ellipse, rgba(185,28,28,0.20) 0%, rgba(185,28,28,0.05) 60%, transparent 78%);filter:blur(14px);--dur:16s;"></div>
          <div class="anim-cloud-heavy absolute -bottom-16 -left-10 w-[440px] h-[250px] rounded-full" style="background:radial-gradient(ellipse, rgba(185,28,28,0.18) 0%, rgba(185,28,28,0.04) 62%, transparent 80%);filter:blur(16px);--dur:19s;--delay:-6s;"></div>
          ${veryUnhealthyDots}
        </div>
        <div class="${activeCls("hazardous")}" data-layer="hazardous">
          <div class="anim-hazard-vignette absolute inset-0" style="background:radial-gradient(ellipse at center, rgba(127,29,29,0.04) 24%, rgba(127,29,29,0.26) 100%);"></div>
          <div class="anim-smog-roll absolute inset-x-0 bottom-0 h-32" style="background:linear-gradient(to top, rgba(69,10,10,0.18), transparent);--dur:16s;"></div>
          ${hazardousAsh}
        </div>
      </div>
    `;
  }

  function applyHeroAqiVisuals(aqiOverride) {
    previewAqi = aqiOverride == null ? null : Number(aqiOverride);
    const { state, getCity, getTelemetry, isPersonalizedMode } = window.VAYU_STATE;
    const city = getCity();
    const t = getTelemetry();
    const effAqi = previewAqi !== null ? previewAqi : t.aqi;
    const effTelemetry = Object.assign({}, t, { aqi: effAqi });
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
      capEl.textContent = window.VAYU_RECO.getHeroCoreAdvisory(city, effTelemetry, state.profile, isPersonalizedMode());
    }

    const statusEl = document.getElementById("vayu-aqi-live-status");
    if (statusEl) {
      statusEl.textContent = previewAqi !== null ? `Preview · AQI ${effAqi}` : state.locationStatus === "locating" ? "Locating..." : "Open-Meteo Live";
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

  function openRoutinesDialog(city, t, state, isPersonalized, triggerEl) {
    if (!window.VAYU_UI || !window.VAYU_RECO) return;
    const { isActionDone, toggleActionDone } = window.VAYU_STATE;
    const routines = window.VAYU_RECO.getSuggestiveRoutines(city, t, state.profile, isPersonalized);

    function buildRows() {
      return routines
        .map(function (r) {
          const checked = isActionDone(r.id);
          return `
            <label class="flex items-start gap-3 p-3.5 rounded-xl bg-surface-container-low/75 hover:bg-surface-container-low cursor-pointer transition-colors border border-outline-variant/30">
              <input type="checkbox" data-dlg-routine="${r.id}" ${checked ? "checked" : ""} class="dlg-routine-cb mt-0.5 w-5 h-5 accent-secondary rounded cursor-pointer shrink-0" />
              <div class="flex flex-col gap-1 flex-1 min-w-0">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span class="font-label-sm text-[11px] font-bold uppercase tracking-wider text-secondary">${r.tag}</span>
                  <span class="px-2 py-0.5 rounded-full bg-secondary-container/70 text-on-secondary-container font-label-sm text-[11px] font-semibold">${r.impact}</span>
                </div>
                <span class="font-label-md text-label-md font-semibold ${checked ? "line-through text-on-surface-variant" : "text-on-surface"}">${r.title}</span>
                <span class="font-body-sm text-[12px] text-on-surface-variant leading-snug">${r.summary}</span>
              </div>
            </label>
          `;
        })
        .join("");
    }

    window.VAYU_UI.openDialog({
      title: "Suggestive Routines",
      subtitle: isPersonalized
        ? `Tailored to your commute, outdoor habits & health profile in ${city.shortName}`
        : `General clean-air habits for ${city.shortName}`,
      size: "lg",
      returnFocusTo: triggerEl,
      bodyHtml: `<div class="flex flex-col gap-2.5">${buildRows()}</div>`,
      footerHtml: `<a href="#action-plan" id="dlg-open-full-plan" class="px-4 py-2 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold">Full Action Plan →</a>`,
      onMount: function (ctx) {
        function bindChecks() {
          ctx.bodyEl.querySelectorAll(".dlg-routine-cb").forEach(function (cb) {
            cb.addEventListener("change", function () {
              const id = cb.getAttribute("data-dlg-routine");
              toggleActionDone(id);
              ctx.setBody(`<div class="flex flex-col gap-2.5">${buildRows()}</div>`);
              bindChecks();
              render("");
              window.VayuApp.showToast(isActionDone(id) ? "Routine checked off" : "Routine unchecked");
            });
          });
        }
        bindChecks();
        const fullLink = document.getElementById("dlg-open-full-plan");
        if (fullLink) fullLink.addEventListener("click", ctx.close);
      }
    });
  }

  function openArticlesDialog(city, t, state, isPersonalized, triggerEl) {
    if (!window.VAYU_UI || !window.VAYU_RECO) return;
    const articles = window.VAYU_RECO.getCuratedArticles(city, t, state.profile, isPersonalized);

    function renderListHtml() {
      return `
            < div class= "flex flex-col gap-2.5" >
              ${articles
          .map(function (art, idx) {
            return `
                <button type="button" data-article-idx="${idx}" class="dlg-article-item w-full text-left p-4 rounded-xl bg-surface-container-low/75 hover:bg-surface-container-low border border-outline-variant/35 transition-all flex flex-col gap-1.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-label-sm text-[11px] font-bold uppercase tracking-wider text-secondary">${art.tag}</span>
                    <span class="font-label-sm text-[11px] text-on-surface-variant">${art.readTime}</span>
                  </div>
                  <h3 class="font-headline-sm text-headline-sm font-bold text-on-surface group-hover:text-secondary transition-colors">${art.title}</h3>
                  <p class="font-body-sm text-[12px] text-on-surface-variant leading-relaxed">${art.summary}</p>
                  <span class="inline-flex items-center gap-1 font-label-sm text-[12px] font-semibold text-secondary pt-1">
                    <span>Read Guide</span>
                    <span class="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_forward</span>
                  </span>
                </button>
              `;
          })
          .join("")
        }
        </div >
          `;
    }

    function renderArticleHtml(art) {
      const sectionsHtml = (art.sections || [])
        .map(function (sec) {
          return `
          < div class= "flex flex-col gap-1" >
              <h4 class="font-label-md text-label-md font-bold text-on-surface">${sec.heading}</h4>
              <p class="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">${sec.body}</p>
            </div >
          `;
        })
        .join("");
      return `
          < div class= "flex flex-col gap-4 page-enter" >
          <button id="dlg-art-back-btn" type="button" class="self-start inline-flex items-center gap-1 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/50 font-label-sm text-[12px] font-semibold text-on-surface hover:bg-surface-container">
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_back</span>
            <span>All Guides</span>
          </button>
          <div class="p-3.5 rounded-xl bg-secondary-container/45 border border-secondary/20">
            <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-secondary-container block mb-1">Key Takeaway</span>
            <p class="font-body-sm text-body-sm font-medium text-on-surface leading-relaxed">${art.takeaway}</p>
          </div>
          <div class="flex flex-col gap-3.5">${sectionsHtml}</div>
        </div >
      `;
    }

    const baseSubtitle = isPersonalized
      ? "Guides curated around your household & sensitivity profile"
      : "Essential air-quality science and smog protection guides";

    window.VAYU_UI.openDialog({
      title: "Articles & Guides",
      subtitle: baseSubtitle,
      size: "lg",
      returnFocusTo: triggerEl,
      bodyHtml: renderListHtml(),
      onMount: function (ctx) {
        function bindList() {
          ctx.bodyEl.querySelectorAll(".dlg-article-item").forEach(function (card) {
            card.addEventListener("click", function () {
              const idx = parseInt(card.getAttribute("data-article-idx"), 10);
              const art = articles[idx];
              if (!art) return;
              ctx.setTitle(art.title, `${art.tag} · ${art.readTime}`);
              ctx.setBody(renderArticleHtml(art));
              const backBtn = document.getElementById("dlg-art-back-btn");
              if (backBtn) {
                backBtn.addEventListener("click", function () {
                  ctx.setTitle("Articles & Guides", baseSubtitle);
                  ctx.setBody(renderListHtml());
                  bindList();
                });
              }
            });
          });
        }
        bindList();
      }
    });
  }

  function openPollutantsDialog(city, t, state, triggerEl) {
    if (!window.VAYU_UI) return;
    const hasLiveAi = !!(t.aqi != null && window.VAYU_AI && window.VAYU_AI.hasLiveCredentials());
    const aiBrief = t.aqi != null && window.VAYU_AI ? window.VAYU_AI.getCachedDashboardBrief(city, t, state.profile) : null;
    const briefText = aiBrief ? aiBrief.briefText : t.briefText;
    const briefLabel = aiBrief ? aiBrief.label : (hasLiveAi ? "Gemini 4 Hydrogen · Generating…" : "Inversion Model");
    const unit = state.settings.concentrationUnit || "µg/m³";

    const bodyHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div class="rounded-xl bg-surface-container-low p-3.5 flex flex-col gap-1">
          <div class="flex items-center justify-between text-on-surface-variant">
            <span class="font-label-sm text-[11px] font-bold">PM2.5</span>
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">grain</span>
          </div>
          <span class="font-headline-sm text-headline-sm font-extrabold text-on-surface tabular-nums">${t.pm25 != null ? t.pm25 : "—"} <span class="text-[12px] font-normal text-on-surface-variant">${unit}</span></span>
          <span class="font-label-sm text-[11px] text-on-surface-variant">${t.pm25Note}</span>
        </div>
        <div class="rounded-xl bg-surface-container-low p-3.5 flex flex-col gap-1">
          <div class="flex items-center justify-between text-on-surface-variant">
            <span class="font-label-sm text-[11px] font-bold">PM10</span>
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">blur_on</span>
          </div>
          <span class="font-headline-sm text-headline-sm font-extrabold text-on-surface tabular-nums">${t.pm10 != null ? t.pm10 : "—"} <span class="text-[12px] font-normal text-on-surface-variant">${unit}</span></span>
          <span class="font-label-sm text-[11px] text-on-surface-variant">${t.pm10Note}</span>
        </div>
        <div class="rounded-xl bg-surface-container-low p-3.5 flex flex-col gap-1">
          <div class="flex items-center justify-between text-on-surface-variant">
            <span class="font-label-sm text-[11px] font-bold">NO₂</span>
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">commute</span>
          </div>
          <span class="font-headline-sm text-headline-sm font-extrabold text-on-surface tabular-nums">${t.no2 != null ? t.no2 : "—"} <span class="text-[12px] font-normal text-on-surface-variant">ppb</span></span>
          <span class="font-label-sm text-[11px] text-on-surface-variant">${t.no2Note}</span>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <div class="rounded-xl bg-surface-container-low/70 p-2.5 flex flex-col">
          <span class="font-label-sm text-[10px] uppercase text-on-surface-variant">CO</span>
          <span class="font-label-md font-bold text-on-surface tabular-nums">${t.co != null ? t.co : "—"} µg/m³</span>
        </div>
        <div class="rounded-xl bg-surface-container-low/70 p-2.5 flex flex-col">
          <span class="font-label-sm text-[10px] uppercase text-on-surface-variant">O₃</span>
          <span class="font-label-md font-bold text-on-surface tabular-nums">${t.o3 != null ? t.o3 : "—"} µg/m³</span>
        </div>
        <div class="rounded-xl bg-surface-container-low/70 p-2.5 flex flex-col">
          <span class="font-label-sm text-[10px] uppercase text-on-surface-variant">SO₂</span>
          <span class="font-label-md font-bold text-on-surface tabular-nums">${t.so2 != null ? t.so2 : "—"} µg/m³</span>
        </div>
        <div class="rounded-xl bg-surface-container-low/70 p-2.5 flex flex-col">
          <span class="font-label-sm text-[10px] uppercase text-on-surface-variant">Wind</span>
          <span class="font-label-md font-bold text-on-surface tabular-nums">${t.windKmh != null ? t.windKmh + " km/h" : "—"}</span>
        </div>
        <div class="rounded-xl bg-surface-container-low/70 p-2.5 flex flex-col col-span-2 sm:col-span-1">
          <span class="font-label-sm text-[10px] uppercase text-on-surface-variant">Temp / RH</span>
          <span class="font-label-md font-bold text-on-surface tabular-nums">${t.tempC != null ? t.tempC + "°C" : "—"} · ${t.humidity != null ? t.humidity + "%" : "—"}</span>
        </div>
      </div>

      <div class="rounded-xl bg-secondary-container/35 border border-secondary/20 p-4 flex flex-col gap-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-secondary">AI Plain-English Brief</span>
          <span id="dlg-pol-ai-label" class="font-label-sm text-[11px] text-on-surface-variant">${briefLabel}</span>
        </div>
        <p id="dlg-pol-ai-text" class="font-body-sm text-body-sm text-on-surface leading-relaxed">${briefText}</p>
        <span class="font-body-sm text-[12px] text-on-surface-variant">${t.infiltrationRisk}: ${t.infiltrationDesc}</span>
      </div>
    `;

    window.VAYU_UI.openDialog({
      title: `Pollutant Details · ${city.shortName}`,
      subtitle: `${city.name} · ${t.confidence}`,
      size: "lg",
      returnFocusTo: triggerEl,
      bodyHtml,
      footerHtml: `
        <button id="dlg-pol-refresh-btn" type="button" class="px-4 py-2 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface font-label-sm font-semibold">Refresh Feed</button>
        <a href="#ai-assistant" id="dlg-pol-ai-link" class="px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm font-semibold hover:opacity-90">Ask Smog Copilot →</a>
      `,
      onMount: function (ctx) {
        const refBtn = document.getElementById("dlg-pol-refresh-btn");
        if (refBtn) {
          refBtn.addEventListener("click", function () {
            refBtn.disabled = true;
            window.VayuApp.refreshLiveTelemetry(true).then(function () {
              ctx.close();
              openPollutantsDialog(window.VAYU_STATE.getCity(), window.VAYU_STATE.getTelemetry(), window.VAYU_STATE.state, triggerEl);
            });
          });
        }
        const aiLink = document.getElementById("dlg-pol-ai-link");
        if (aiLink) aiLink.addEventListener("click", ctx.close);
        if (!aiBrief && hasLiveAi) {
          window.VAYU_AI.generateDashboardBrief(city, t, state.profile, false).then(function (res) {
            const lblEl = document.getElementById("dlg-pol-ai-label");
            const txtEl = document.getElementById("dlg-pol-ai-text");
            if (res && res.briefText) {
              if (lblEl && res.label) lblEl.textContent = res.label;
              if (txtEl) txtEl.textContent = res.briefText;
            } else if (lblEl) {
              lblEl.textContent = "Inversion Model";
            }
          });
        }
      }
    });
  }

  function buildForecastBodyHtml(t, state) {
    const hasHourly = Array.isArray(t.hourly) && t.hourly.length > 0;
    const activeHourIdx = hasHourly
      ? (state.selectedHourIdx !== null && t.hourly[state.selectedHourIdx]
        ? state.selectedHourIdx
        : Math.min(t.bestHourIdx || 0, t.hourly.length - 1))
      : 0;
    const activeHour = hasHourly ? t.hourly[activeHourIdx] : null;
    const firstClean = hasHourly ? (t.cleanIndices[0] || 0) : 13;
    const cleanCount = hasHourly ? (t.cleanIndices.length || 3) : 3;
    const bandLeftPct = ((firstClean / 24) * 100).toFixed(2);
    const bandWidthPct = ((cleanCount / 24) * 100).toFixed(2);

    const barsHtml = hasHourly
      ? t.hourly
        .map(function (h, idx) {
          const heightPct = Math.min(92, Math.max(16, Math.round((h.aqi / 480) * 100)));
          const isClean = t.cleanIndices.indexOf(idx) >= 0;
          const barColor = isClean || h.aqi <= 100 ? "bg-secondary" : h.aqi <= 250 ? "bg-on-surface-variant/55" : "bg-error";
          const isSelected = idx === activeHourIdx;
          const ringClass = h.isNow ? "ring-2 ring-on-surface" : isSelected ? "ring-2 ring-secondary" : "";
          return `
              <button
                type="button"
                data-hour-idx="${idx}"
                class="dash-hour-bar flex-1 flex flex-col items-center h-full justify-end group cursor-pointer z-10 relative focus:outline-none rounded"
                aria-label="${h.full}: AQI ${h.aqi}"
              >
                <span class="font-label-sm text-[9px] ${isSelected || h.isNow ? "opacity-100 font-bold text-on-surface" : "opacity-0 group-hover:opacity-100 text-on-surface-variant"} mb-1 tabular-nums">${h.isNow ? "Now" : h.aqi}</span>
                <div class="w-4/5 max-w-[16px] ${barColor} ${ringClass} rounded-t-sm transition-all" style="height: ${heightPct}%;"></div>
                <span class="font-label-sm text-[10px] ${isClean ? "text-secondary font-bold" : "text-on-surface-variant"} mt-1.5">${h.label}</span>
              </button>
            `;
        })
        .join("")
      : `<div class="w-full h-full flex items-center justify-center font-body-sm text-body-sm text-on-surface-variant">Fetching 24-hour Open-Meteo hourly forecast...</div>`;

    return `
            < div class="flex flex-col gap-3" >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="inline-flex items-center gap-1.5 px-3 py-1 bg-secondary text-on-secondary rounded-full font-label-sm text-[12px] font-bold">
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">check_circle</span>
            <span>Safest Window: ${t.cleanWindowRange} (${String(t.cleanWindowAqi || "").replace(/^~+/, "~")} AQI)</span>
          </div>
          <div class="bg-surface-container-low px-3 py-1.5 rounded-xl font-label-sm text-[12px] text-on-surface">
            <strong class="tabular-nums">${activeHour ? `${activeHour.full} · AQI ${activeHour.aqi}` : "Syncing..."}</strong>
            <span class="text-on-surface-variant ml-1">${activeHour ? activeHour.note : ""}</span>
          </div>
        </div>
        <div class="relative w-full pt-3 pb-1 overflow-x-auto">
          <div class="relative min-w-[580px] h-56 flex items-end justify-between px-1">
            ${hasHourly ? `<div class="absolute top-1 bottom-6 bg-secondary-container/40 rounded-xl pointer-events-none z-0 flex justify-center pt-1.5" style="left: ${bandLeftPct}%; width: ${bandWidthPct}%;"><span class="font-label-sm text-[10px] font-bold text-on-secondary-container uppercase">Clean Pocket</span></div>` : ""}
            ${barsHtml}
          </div>
        </div>
      </div >
            `;
  }

  function openForecastDialog(city, t, state, triggerEl) {
    if (!window.VAYU_UI) return;
    window.VAYU_UI.openDialog({
      title: `24 - Hour Dispersion Forecast · ${city.shortName} `,
      subtitle: "Click any hour bar to inspect boundary-layer mixing.",
      size: "lg",
      returnFocusTo: triggerEl,
      bodyHtml: buildForecastBodyHtml(t, state),
      onMount: function (ctx) {
        function bindBars() {
          ctx.bodyEl.querySelectorAll(".dash-hour-bar").forEach(function (bar) {
            bar.addEventListener("click", function () {
              state.selectedHourIdx = parseInt(bar.getAttribute("data-hour-idx"), 10);
              ctx.setBody(buildForecastBodyHtml(t, state));
              bindBars();
            });
          });
        }
        bindBars();
      }
    });
  }

  function openTrafficCitiesDialog(city, t, traffic, liveStatus, state, triggerEl) {
    if (!window.VAYU_UI) return;
    let activeTab = "traffic";

    function buildContent() {
      const tabs = `
                  <div class="flex gap-2">
                    <button type="button" data-tc-tab="traffic" class="dlg-tc-tab px-3.5 py-1.5 rounded-full font-label-sm text-[12px] ${activeTab === " traffic" ? "bg-secondary text-on-secondary font-semibold" : "bg-surface-container-low text-on-surface-variant"}">${city.shortName} Traffic Pulse</button>
                  <button type="button" data-tc-tab="cities" class="dlg-tc-tab px-3.5 py-1.5 rounded-full font-label-sm text-[12px] ${activeTab === " cities" ? "bg-secondary text-on-secondary font-semibold" : "bg-surface-container-low text-on-surface-variant"}">Major Indian Cities Live AQI</button>
              </div>
              `;

      if (activeTab === "traffic") {
        const corridors = (traffic ? traffic.corridors : [])
          .map(function (cor) {
            const barCls = cor.congestionPct >= 70 ? "bg-error" : "bg-secondary";
            return `
              <div class="flex flex-col gap-1.5 bg-surface-container-low p-3 rounded-xl">
                <div class="flex items-center justify-between font-label-sm text-[12px]">
                  <span class="font-semibold text-on-surface">${cor.name}</span>
                  <span class="text-on-surface-variant tabular-nums">${cor.estSpeedKmh} km/h · ${cor.status}</span>
                </div>
                <div class="w-full h-2 bg-surface-container-high rounded-full overflow-hidden">
                  <div class="${barCls} h-full rounded-full" style="width: ${cor.congestionPct}%;"></div>
                </div>
              </div>
              `;
          })
          .join("");
        return `
              <div class="flex flex-col gap-4">
                ${tabs}
                <div class="flex items-baseline justify-between gap-2 bg-surface-container-low/65 rounded-xl p-3.5">
                  <div>
                    <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-secondary">${traffic ? traffic.level : "Syncing"}</span>
                    <p class="font-body-sm text-[12px] text-on-surface-variant mt-0.5">NO₂ ${t.no2Ug != null ? t.no2Ug : "—"} µg/m³ · CO ${t.co != null ? t.co : "—"} µg/m³</p>
                  </div>
                  <span class="font-headline-md font-extrabold text-on-surface tabular-nums">${traffic ? traffic.congestionPct + "%" : "—"}</span>
                </div>
                <div class="flex flex-col gap-2">${corridors}</div>
              </div>
              `;
      }

      const rows = (state.liveLocation ? [state.liveLocation] : [])
        .concat(Object.values(window.VAYU_DATA.CITIES))
        .map(function (c) {
          const ct = window.VAYU_STATE.getTelemetry(c.id);
          const tr = window.VAYU_STATE.getTraffic(c.id);
          const isActive = c.id === city.id;
          return `
                <tr data-city-pick-row="${c.id}" class="dlg-city-row cursor-pointer transition-colors ${isActive ? " bg-secondary-container /35 font-semibold" : "hover:bg-surface-container-low"}">
                <td class="py-2.5 pr-2 text-on-surface">${c.shortName}${c.isLiveLocation ? ' <span class="text-[11px] font-bold text-secondary">(Live)</span>' : ""}</td>
                <td class="py-2.5 px-2"><span class="px-2 py-0.5 rounded-full font-label-sm text-[11px] font-bold tabular-nums ${getSeverityBadgeClass(ct.aqi)}">${ct.aqi != null ? ct.aqi : "—"}</span></td>
                <td class="py-2.5 px-2 text-on-surface-variant tabular-nums">${ct.pm25 != null ? ct.pm25 : "—"}</td>
                <td class="py-2.5 pl-2 text-right text-on-surface-variant tabular-nums">${tr ? tr.congestionPct + "%" : "—"}</td>
              </tr>
              `;
        })
        .join("");

      return `
              <div class="flex flex-col gap-3">
                ${tabs}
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

  function openPersonalizePromptDialog(triggerEl) {
    if (!window.VAYU_UI) return;
    window.VAYU_UI.openDialog({
      title: "Personalize VayuWise",
      subtitle: "Sign in with Google to tailor advisories, daily routines & articles.",
      size: "sm",
      returnFocusTo: triggerEl,
      bodyHtml: `
        <div class="flex flex-col gap-3 text-body-sm text-on-surface-variant leading-relaxed">
          <p>Right now you are browsing general city-wide air quality advisories as a Guest.</p>
          <ul class="flex flex-col gap-1.5 text-on-surface font-label-sm text-[12px]">
            <li class="flex items-center gap-2"><span class="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">check_circle</span><span>Commute mode &amp; timing AQI exposure alerts</span></li>
            <li class="flex items-center gap-2"><span class="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">check_circle</span><span>Respiratory sensitivity &amp; family shield habits</span></li>
            <li class="flex items-center gap-2"><span class="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">check_circle</span><span>Electricity &amp; fuel micro-savings synced to your profile</span></li>
          </ul>
          <div id="dlg-pers-error" class="hidden rounded-xl bg-error-container/50 text-on-error-container p-2.5 text-[12px]"></div>
        </div>
      `,
      footerHtml: `<button id="dlg-pers-google-btn" type="button" class="w-full sm:w-auto px-5 py-2.5 rounded-full bg-white text-[#181818] border border-outline-variant/75 font-label-md font-semibold shadow-xs hover:bg-[#f6f6f3]">Sign in with Google</button>`,
      onMount: function (ctx) {
        const gBtn = document.getElementById("dlg-pers-google-btn");
        const errBox = document.getElementById("dlg-pers-error");
        if (gBtn) {
          gBtn.addEventListener("click", async function () {
            if (!window.VAYU_DB || !window.VAYU_DB.signInWithGoogle) return;
            gBtn.disabled = true;
            const res = await window.VAYU_DB.signInWithGoogle();
            gBtn.disabled = false;
            if (!res.ok) {
              if (errBox) {
                errBox.textContent = res.error;
                errBox.classList.remove("hidden");
              }
              return;
            }
            ctx.close();
            if (res.redirecting) return;
            window.VAYU_STATE.setOnboarded(true);
            window.VayuApp.syncHeader();
            if (res.isNewUser || !window.VAYU_STATE.state.profile.onboardingCompleted) {
              window.VAYU_STATE.state.onboardingStep = 1;
              window.location.hash = "#onboarding";
            } else {
              render("");
            }
          });
        }
      }
    });
  }

  function renderForecastSubScreen(container, city, t, state) {
    container.innerHTML = `
      <div class="max-w-[960px] mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        ${window.VAYU_UI.renderSubScreenHeader({
      parentHash: "#dashboard",
      breadcrumbs: [{ label: "Dashboard", href: "#dashboard" }, { label: "24-Hour Forecast" }],
      title: `24 - Hour Smog & Clean - Window Forecast`,
      subtitle: `${city.name} · Hourly boundary - layer dispersion curve.`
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

  function render(subRoute) {
    const container = document.getElementById("page-dashboard");
    if (!container) return;

    const { state, getCity, getTelemetry, getTraffic, isActionDone, isPersonalizedMode } = window.VAYU_STATE;
    const city = getCity();
    const t = getTelemetry();
    const traffic = getTraffic(city.id);
    const liveStatus = window.VAYU_LIVE ? window.VAYU_LIVE.getStatus() : { isLive: false };
    const isPersonalized = isPersonalizedMode();

    if (subRoute === "forecast") {
      renderForecastSubScreen(container, city, t, state);
      return;
    }

    const effAqi = previewAqi !== null ? previewAqi : t.aqi;
    const effTelemetry = Object.assign({}, t, { aqi: effAqi });
    const tierMeta = getAqiTierMeta(effAqi);
    const hasAqi = effAqi != null;
    const pointerPct = hasAqi ? getGaugePointerPercent(effAqi).toFixed(1) : "3.5";

    const coreAdvisory = window.VAYU_RECO
      ? window.VAYU_RECO.getHeroCoreAdvisory(city, effTelemetry, state.profile, isPersonalized)
      : t.categoryDesc;

    const routines = window.VAYU_RECO
      ? window.VAYU_RECO.getSuggestiveRoutines(city, effTelemetry, state.profile, isPersonalized)
      : [];
    const doneRoutinesCount = routines.filter(function (r) { return isActionDone(r.id); }).length;

    const articles = window.VAYU_RECO
      ? window.VAYU_RECO.getCuratedArticles(city, effTelemetry, state.profile, isPersonalized)
      : [];

    const dockButtons = [
      {
        id: "dock-routines-btn",
        icon: "checklist",
        label: "Suggestive Routines",
        sub: routines.length ? `${doneRoutinesCount}/${routines.length} Completed` : "Daily Checklist"
      },
      {
        id: "dock-articles-btn",
        icon: "menu_book",
        label: "Articles & Guides",
        sub: `${articles.length || 4} ${isPersonalized ? "Tailored Reads" : "Clean-Air Guides"}`
      },
      {
        id: "dock-pollutants-btn",
        icon: "airwave",
        label: "Pollutant Details",
        sub: `PM2.5 ${t.pm25 != null ? t.pm25 + " µg/m³" : "—"} · AI Brief`
      },
      {
        id: "dock-forecast-btn",
        icon: "schedule",
        label: "24h Forecast",
        sub: t.cleanWindowRange && !t.cleanWindowRange.includes("Syncing") ? t.cleanWindowRange : "Safest Window"
      },
      {
        id: "dock-traffic-btn",
        icon: "traffic",
        label: "Traffic & Cities",
        sub: traffic ? `${city.shortName} ${traffic.congestionPct}% Traffic` : "Corridors & Grid"
      },
      {
        id: "dock-profile-btn",
        icon: isPersonalized ? "tune" : "auto_awesome",
        label: isPersonalized ? "My Footprint & Profile" : "Personalize",
        sub: isPersonalized
          ? `${state.profile.familySizeTier || "2-3"} · ${state.profile.dailyElectricityTier || "5-12 kWh"}`
          : "Tailor via Google"
      }
    ];

    const workspaceButtons = [
      { id: "ws-copilot-btn", hash: "#ai-assistant", icon: "neurology", label: "Smog Copilot" },
      { id: "ws-impact-btn", hash: "#impact-tracker", icon: "vital_signs", label: "Impact Tracker" },
      { id: "ws-community-btn", hash: "#community", icon: "groups", label: "Community Clean-Air" },
      { id: "ws-settings-btn", hash: "#settings", icon: "settings", label: "Settings & AI Engine" }
    ];

    const customPlans = window.VAYU_STATE.getCustomPlans ? window.VAYU_STATE.getCustomPlans() : [];
    const leadPlan = customPlans.length > 0 ? customPlans[0] : null;
    let customPlanChipHtml = "";
    if (leadPlan) {
      const code = (leadPlan.combined && leadPlan.combined.code) || (leadPlan.timingEval && leadPlan.timingEval.tier) || "good";
      const chipLabel = (leadPlan.combined && leadPlan.combined.chipLabel) || (leadPlan.timingEval && leadPlan.timingEval.chipLabel) || "Checked";
      const timeLabel = (leadPlan.timingEval && leadPlan.timingEval.startDisplay) || leadPlan.startTime || "";
      const tm = window.VAYU_CUSTOM_PLAN ? window.VAYU_CUSTOM_PLAN.getVerdictTheme(code) : { chipCls: "bg-surface-container-low text-on-surface border border-outline-variant/50", dotCls: "bg-secondary" };
      const extraCount = customPlans.length > 1 ? ` (+${customPlans.length - 1})` : "";
      const safeEsc = window.VAYU_UI ? window.VAYU_UI.escapeHtml : function (x) { return String(x || ""); };
      customPlanChipHtml = `
        <button
          id="dash-custom-plan-chip"
          type="button"
          data-plan-id="${safeEsc(leadPlan.id)}"
          class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full font-label-sm text-[12px] font-semibold transition-all hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary max-w-full ${tm.chipCls}"
        >
          <span class="w-2 h-2 rounded-full shrink-0 ${tm.dotCls}" aria-hidden="true"></span>
          <span class="truncate">${safeEsc(leadPlan.activity)} · ${safeEsc(timeLabel)} · ${safeEsc(chipLabel)}${extraCount}</span>
        </button>
      `;
    }

    container.innerHTML = `
                      <div class="max-w-[920px] mx-auto px-space-sm sm:px-space-lg py-3.5 sm:py-4 flex flex-col gap-3.5 sm:gap-4 vayu-stagger page-enter">
                        <!-- 4-Button Workspace Bar at the Top Linking Directly to Dedicated Screens -->
                        <nav id="dash-workspace-dock" aria-label="Workspace Windows" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          ${workspaceButtons
        .map(function (w) {
          return `
            <button
              id="${w.id}"
              type="button"
              data-route-hash="${w.hash}"
              class="dash-workspace-btn vayu-sweep-card group bg-surface-container-lowest/92 backdrop-blur-md border border-outline-variant/45 rounded-2xl px-2.5 py-2.5 text-left flex items-center justify-between gap-1.5 shadow-[0_2px_8px_rgba(0,0,0,0.03)] focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
            >
              <span class="flex items-center gap-2 min-w-0">
                <span class="vayu-invert-icon-wrap w-7 h-7 rounded-lg bg-surface-container-low flex items-center justify-center text-secondary shrink-0 transition-colors">
                  <span class="material-symbols-outlined text-[16px]" aria-hidden="true">${w.icon}</span>
                </span>
                <span class="vayu-invert-title font-label-md text-[12px] font-bold text-on-surface leading-tight truncate transition-colors">${w.label}</span>
              </span>
              <span class="vayu-arrow-cue material-symbols-outlined text-[15px] text-on-surface-variant shrink-0" aria-hidden="true">arrow_outward</span>
            </button>
          `;
        })
        .join("")}
                        </nav>

                        <!-- Minimal Hero Card: Only Live AQI, Badge, Clean Scale Bar & Single-Line Core Advisory -->
                        <section
                          id="vayu-aqi-hero-card"
                          data-aqi-tier="${tierMeta.key}"
                          class="vayu-aqi-card vayu-spotlight relative overflow-hidden rounded-3xl p-space-lg sm:p-space-xl"
                        >
                          <div class="vayu-silk-sheen" aria-hidden="true"></div>
                          <span class="vayu-editorial-ghost hidden sm:block absolute top-8 right-6 font-display-hero text-[3.2rem] sm:text-[4.25rem] font-extrabold leading-none whitespace-nowrap" aria-hidden="true">/AIR QUALITY</span>
                          ${buildAtmosphericLayersHtml(tierMeta.key)}

                          <div class="relative z-10 flex flex-col gap-5 sm:gap-6">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                              <span class="font-label-sm text-[11px] sm:text-label-sm uppercase tracking-[0.12em] font-bold opacity-85" style="color:var(--aqi-muted)">
                                / CURRENT OUTDOOR AIR QUALITY
                              </span>
                              <div class="flex items-center gap-2 font-label-sm text-[12px] font-semibold" style="color:var(--aqi-ink)">
                                <span class="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                                  <span class="vayu-aqi-accent-dot animate-ping absolute inline-flex h-full w-full rounded-full opacity-60"></span>
                                  <span class="vayu-aqi-accent-dot relative inline-flex rounded-full h-2 w-2"></span>
                                </span>
                                <span id="vayu-aqi-live-status">${previewAqi !== null ? `Preview · AQI ${effAqi}` : state.locationStatus === "locating" ? "Locating..." : "Open-Meteo Live"}</span>
                              </div>
                            </div>

                                <div class="flex flex-col gap-2.5">
                                  <div class="flex flex-wrap items-center gap-3.5">
                                    <span id="vayu-aqi-value" class="font-metric-large text-[3.5rem] sm:text-[4.25rem] leading-none font-extrabold tracking-tight tabular-nums">${hasAqi ? effAqi : "—"}</span>
                                    <div class="flex flex-wrap items-center gap-2">
                                      <span id="vayu-aqi-badge" class="vayu-aqi-badge-dyn px-3.5 py-1 rounded-full font-label-md text-label-md font-bold shadow-xs">
                                        ${tierMeta.badgeLabel}
                                      </span>
                                      <span class="font-label-sm text-label-sm font-semibold" style="color:var(--aqi-muted)">${tierMeta.standard}</span>
                                    </div>
                                  </div>
                                  <p id="vayu-aqi-caption" class="font-body-md text-body-md font-medium leading-snug" style="color:var(--aqi-ink)">
                                    ${coreAdvisory}
                                  </p>
                                </div>

                                    <!-- Minimalist 0-500 Scale Bar -->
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
                                        <div
                                          id="vayu-aqi-pointer-wrap"
                                          class="vayu-aqi-pointer-wrap absolute top-2.5 -translate-x-1/2 flex flex-col items-center ${hasAqi ? "" : "hidden"}"
                                        style="left: ${pointerPct}%"
                >
                                        <span class="material-symbols-outlined text-[18px] leading-none" style="color:var(--aqi-ink)" aria-hidden="true">arrow_drop_down</span>
                                        <span id="vayu-aqi-pointer-pill" class="vayu-aqi-badge-dyn px-2 py-0.5 rounded-md font-label-sm text-[11px] font-bold tabular-nums leading-none shadow-sm">
                                          ${hasAqi ? effAqi : "—"}
                                        </span>
                                      </div>
                                    </div>
                                      <div class="flex justify-between font-label-sm text-[11px] font-semibold tabular-nums" style="color:var(--aqi-muted)">
                                        <span>0 Good</span>
                                        <span>200</span>
                                        <span>500 Hazardous</span>
                                      </div>
                                    </div>
                                  </div>
                                </section>

                            <!-- Minimal Custom Plan Trigger & Active Status Chip -->
                            <div id="dash-custom-plan-bar" class="flex flex-wrap items-center justify-between gap-2.5">
                              <button
                                id="dash-add-custom-plan-btn"
                                type="button"
                                class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-md text-[13px] font-bold shadow-xs hover:opacity-90 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary shrink-0"
                              >
                                <span class="material-symbols-outlined text-[17px]" aria-hidden="true">add</span>
                                <span>Add Custom Plan</span>
                              </button>
                              ${customPlanChipHtml}
                            </div>

                            <!-- Compact 6-Tile Action Dock Directly Below Hero -->
                            <nav id="dash-action-dock" aria-label="Air Quality Tools & Guides" class="grid grid-cols-2 sm:grid-cols-3 gap-3 vayu-stagger">
                              ${dockButtons
        .map(function (b) {
          return `
                <button
                  id="${b.id}"
                  type="button"
                  class="vayu-sweep-card group bg-surface-container-lowest/92 backdrop-blur-md border border-outline-variant/45 rounded-2xl p-4 text-left flex flex-col gap-1.5 shadow-[0_2px_8px_rgba(0,0,0,0.03)] focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="vayu-invert-icon-wrap w-8 h-8 rounded-xl bg-surface-container-low flex items-center justify-center text-secondary transition-colors">
                      <span class="material-symbols-outlined text-[18px]" aria-hidden="true">${b.icon}</span>
                    </span>
                    <span class="vayu-arrow-cue material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">arrow_outward</span>
                  </div>
                  <span class="vayu-invert-title font-label-md text-[13.5px] font-bold text-on-surface leading-tight mt-0.5 transition-colors">${b.label}</span>
                  <span class="vayu-invert-sub font-body-sm text-[11.5px] text-on-surface-variant truncate transition-colors">${b.sub}</span>
                </button>
              `;
        })
        .join("")}
                            </nav>
                          </div>
                          `;

    const rBtn = document.getElementById("dock-routines-btn");
    if (rBtn) rBtn.addEventListener("click", function () { openRoutinesDialog(city, effTelemetry, state, isPersonalized, rBtn); });

    const aBtn = document.getElementById("dock-articles-btn");
    if (aBtn) aBtn.addEventListener("click", function () { openArticlesDialog(city, effTelemetry, state, isPersonalized, aBtn); });

    const pBtn = document.getElementById("dock-pollutants-btn");
    if (pBtn) pBtn.addEventListener("click", function () { openPollutantsDialog(city, effTelemetry, state, pBtn); });

    const fBtn = document.getElementById("dock-forecast-btn");
    if (fBtn) fBtn.addEventListener("click", function () { openForecastDialog(city, effTelemetry, state, fBtn); });

    const tBtn = document.getElementById("dock-traffic-btn");
    if (tBtn) tBtn.addEventListener("click", function () { openTrafficCitiesDialog(city, effTelemetry, traffic, liveStatus, state, tBtn); });

    const profBtn = document.getElementById("dock-profile-btn");
    if (profBtn) {
      profBtn.addEventListener("click", function () {
        if (isPersonalized && window.VAYU_PROFILE_MODAL) {
          window.VAYU_PROFILE_MODAL.openMyProfileDialog(profBtn, function () { render(""); });
        } else {
          openPersonalizePromptDialog(profBtn);
        }
      });
    }

    container.querySelectorAll(".dash-workspace-btn").forEach(function (wBtn) {
      wBtn.addEventListener("click", function () {
        const targetHash = wBtn.getAttribute("data-route-hash");
        if (targetHash) window.location.hash = targetHash;
      });
    });

    const addCpBtn = document.getElementById("dash-add-custom-plan-btn");
    if (addCpBtn && window.VAYU_CUSTOM_PLAN) {
      addCpBtn.addEventListener("click", function () {
        window.VAYU_CUSTOM_PLAN.openAdvisorDialog({
          triggerEl: addCpBtn,
          onUpdated: function () { render(""); }
        });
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

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.dashboard = {
    render,
    applyHeroAqiVisuals,
    getPreviewAqi: function () { return previewAqi; },
    PRESETS
  };
})(window);
