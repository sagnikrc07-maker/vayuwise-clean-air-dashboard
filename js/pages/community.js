(function (window) {
  "use strict";

  function computeSimulatorMetrics(families, habits) {
    let co2Factor = 0;
    let pm25Factor = 0;
    let fuelFactor = 0;

    if (habits.commute) { co2Factor += 24; pm25Factor += 0.045; fuelFactor += 240; }
    if (habits.burning) { co2Factor += 8; pm25Factor += 0.025; fuelFactor += 40; }
    if (habits.idling) { co2Factor += 4.8; pm25Factor += 0.014; fuelFactor += 100; }
    if (habits.cooking) { co2Factor += 3.2; pm25Factor += 0.008; fuelFactor += 30; }

    const totalCo2 = Math.round(families * co2Factor);
    const totalPm25Num = families * pm25Factor;
    const totalPm25 = totalPm25Num.toFixed(1);
    const totalFuelINR = families * fuelFactor;

    let fuelText = "₹" + totalFuelINR.toLocaleString("en-IN");
    if (totalFuelINR >= 100000) fuelText = "₹" + (totalFuelINR / 100000).toFixed(1) + "L";
    else if (totalFuelINR >= 1000) fuelText = "₹" + (totalFuelINR / 1000).toFixed(0) + "k";

    const flights = Math.max(1, Math.round(totalCo2 / 192));
    const multiplier = Math.max(1, Math.round(totalPm25Num / 0.08));
    const barPct = Math.min(98, Math.max(10, Math.round((families / 5000) * 90) + 8));

    return { totalCo2, totalPm25, fuelText, multiplier, flights, barPct };
  }

  function downloadShareablePng(city, t) {
    const canvas = document.createElement("canvas");
    const w = 900;
    const h = 1120;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ebece8";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#f3f3f0";
    roundRect(ctx, 48, 48, w - 96, h - 96, 28);
    ctx.fill();
    ctx.strokeStyle = "#cfd2cc";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#176b4b";
    ctx.beginPath();
    ctx.arc(108, 114, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1a1c1c";
    ctx.font = "bold 24px 'Arial Rounded MT', 'Nunito', sans-serif";
    ctx.fillText("VAYUWISE • SMOG BRIEF", 134, 122);

    ctx.fillStyle = "#47464b";
    ctx.font = "600 20px 'Arial Rounded MT', 'Nunito', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(city.name + " • Today", w - 96, 122);
    ctx.textAlign = "left";

    ctx.fillStyle = t.aqi > 200 ? "#ffeae8" : "#e8f8ef";
    roundRect(ctx, 88, 170, w - 176, 210, 18);
    ctx.fill();

    ctx.fillStyle = t.aqi > 200 ? "#93000a" : "#005236";
    ctx.font = "bold 20px 'Arial Rounded MT', 'Nunito', sans-serif";
    ctx.fillText(t.alertTag.toUpperCase(), 120, 218);

    ctx.font = "800 70px 'Arial Rounded MT', 'Nunito', sans-serif";
    ctx.fillText("AQI " + (t.aqi != null ? t.aqi : "—"), 120, 300);

    ctx.font = "bold 25px 'Arial Rounded MT', 'Nunito', sans-serif";
    ctx.fillText(t.category.toUpperCase(), 400, 294);

    ctx.font = "400 19px 'Arial Rounded MT', 'Nunito', sans-serif";
    ctx.fillText(t.categoryDesc.slice(0, 62), 120, 348);

    ctx.fillStyle = "#dcf6e8";
    roundRect(ctx, 88, 408, w - 176, 138, 18);
    ctx.fill();

    ctx.fillStyle = "#005236";
    ctx.font = "bold 18px 'Arial Rounded MT', 'Nunito', sans-serif";
    ctx.fillText("SAFEST OUTDOOR WINDOW", 120, 456);
    ctx.font = "800 32px 'Arial Rounded MT', 'Nunito', sans-serif";
    ctx.fillText(`${t.cleanWindowRange} (AQI ${t.cleanWindowAqi})`, 120, 506);

    ctx.fillStyle = "#47464b";
    ctx.font = "bold 20px 'Arial Rounded MT', 'Nunito', sans-serif";
    ctx.fillText("PRIORITY ACTIONS TODAY", 88, 608);

    [
      "Keep residential windows completely sealed until afternoon window.",
      "Wet-mop living areas; strictly avoid dry sweeping & incense burning.",
      "Mandatory N95 for morning school runs & metro transitions."
    ].forEach(function (txt, idx) {
      const y = 668 + idx * 92;
      ctx.fillStyle = "#e8e8e7";
      ctx.beginPath();
      ctx.arc(110, y - 8, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1a1c1c";
      ctx.font = "bold 20px 'Arial Rounded MT', 'Nunito', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(idx + 1), 110, y - 1);
      ctx.textAlign = "left";
      ctx.font = "400 21px 'Arial Rounded MT', 'Nunito', sans-serif";
      ctx.fillText(txt, 150, y);
    });

    ctx.fillStyle = "#47464b";
    ctx.font = "400 19px 'Arial Rounded MT', 'Nunito', sans-serif";
    ctx.fillText("Protecting Urban Respiratory Health", 88, h - 102);

    ctx.fillStyle = "#000000";
    ctx.font = "bold 22px 'Arial Rounded MT', 'Nunito', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("vayuwise.in", w - 88, h - 102);
    ctx.textAlign = "left";

    const link = document.createElement("a");
    link.download = `vayuwise-smog-brief-${city.id}.png`;
    link.href = canvas.toDataURL("image/png");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function esc(str) {
    return window.VAYU_UI && window.VAYU_UI.escapeHtml
      ? window.VAYU_UI.escapeHtml(str)
      : String(str == null ? "" : str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
  }

  function openNeighborhoodDialog(city, state, triggerEl, onUpdated) {
    if (!window.VAYU_UI) return;
    const { saveState } = window.VAYU_STATE;
    const listHtml = city.neighborhoods
      .map(function (nb) {
        const active = (state.selectedNeighborhood || "All") === nb;
        return `<button type="button" data-nb="${esc(nb)}" class="dlg-nb-btn w-full text-left px-4 py-2.5 rounded-xl font-body-md text-body-md transition-colors ${active ? "bg-secondary-container text-on-secondary-container font-semibold" : "bg-surface-container-low/70 hover:bg-surface-container-low text-on-surface"}">${esc(nb)}</button>`;
      })
      .join("");

    window.VAYU_UI.openDialog({
      title: `Select Zone · ${city.shortName}`,
      subtitle: "Filter community campaigns for your locality.",
      size: "sm",
      returnFocusTo: triggerEl,
      bodyHtml: `<div class="flex flex-col gap-1.5">${listHtml}</div>`,
      onMount: function (ctx) {
        ctx.bodyEl.querySelectorAll(".dlg-nb-btn").forEach(function (btn) {
          btn.addEventListener("click", function () {
            state.selectedNeighborhood = btn.getAttribute("data-nb");
            saveState();
            ctx.close();
            if (onUpdated) onUpdated();
          });
        });
      }
    });
  }

  function openPledgeDialog(pledge, triggerEl, onMutate) {
    if (!window.VAYU_UI) return;
    const { isPledgeJoined, togglePledgeJoined } = window.VAYU_STATE;
    const joined = isPledgeJoined(pledge.id);

    window.VAYU_UI.openDialog({
      title: pledge.title,
      subtitle: `${pledge.location} · ${pledge.badge}`,
      returnFocusTo: triggerEl,
      bodyHtml: `
        <p class="font-body-md text-body-md text-on-surface leading-relaxed">${esc(pledge.description)}</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div class="p-3.5 rounded-xl bg-surface-container-low">
            <span class="font-label-sm text-[11px] text-on-surface-variant block">Expected Impact</span>
            <strong class="font-label-md text-secondary">${esc(pledge.impactText)}</strong>
          </div>
          <div class="p-3.5 rounded-xl bg-surface-container-low">
            <span class="font-label-sm text-[11px] text-on-surface-variant block">Community Goal</span>
            <strong class="font-label-md text-on-surface">${esc(pledge.target)}</strong>
          </div>
        </div>
      `,
      footerHtml: `
        <button id="dlg-join-pledge-btn" type="button" class="px-5 py-2 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90">
          ${joined ? "Leave Campaign" : "Join Neighborhood Pledge"}
        </button>
      `,
      onMount: function (ctx) {
        const jBtn = document.getElementById("dlg-join-pledge-btn");
        if (jBtn) {
          jBtn.addEventListener("click", function () {
            const joinedNow = togglePledgeJoined(pledge.id);
            ctx.close();
            if (onMutate) onMutate();
            window.VayuApp.showToast(joinedNow ? "Joined neighborhood campaign!" : "Left campaign");
          });
        }
      }
    });
  }

  function openInfographicDialog(city, t, triggerEl) {
    if (!window.VAYU_UI) return;
    const bodyHtml = `
      <div class="bg-surface rounded-xl p-5 flex flex-col gap-3 border border-outline-variant/50">
        <div class="flex items-center justify-between">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-extrabold text-secondary">VAYUWISE • SMOG BRIEF</span>
          <span class="font-label-sm text-label-sm text-on-surface-variant">${esc(city.shortName)} · Today</span>
        </div>
        <div class="bg-surface-container-lowest p-4 rounded-xl">
          <span class="font-label-sm text-[11px] uppercase font-bold text-secondary block">${esc(t.alertTag)}</span>
          <div class="flex items-baseline gap-2 mt-1">
            <span class="font-headline-lg text-[2rem] font-extrabold text-on-surface tabular-nums">AQI ${t.aqi != null ? esc(t.aqi) : "—"}</span>
            <span class="font-label-md font-bold text-on-surface-variant uppercase">${esc(t.category)}</span>
          </div>
          <p class="font-body-sm text-body-sm text-on-surface-variant mt-1">${esc(t.categoryDesc)}</p>
        </div>
        <div class="bg-secondary-container/35 p-3.5 rounded-xl">
          <span class="font-label-sm text-[11px] font-bold text-on-secondary-container uppercase block">Safest Outdoor Window</span>
          <span class="font-headline-sm font-bold text-on-surface tabular-nums">${esc(t.cleanWindowRange)} (AQI ${esc(t.cleanWindowAqi)})</span>
        </div>
        <div class="text-body-sm text-on-surface space-y-1.5 pt-1">
          <div>1. Keep windows sealed until ${esc(t.cleanWindowRange.split("–")[0].trim())}.</div>
          <div>2. Wet-mop living areas; avoid dry sweeping &amp; incense burning.</div>
          <div>3. Mandatory N95 for morning commutes &amp; school runs.</div>
        </div>
      </div>
    `;

    window.VAYU_UI.openDialog({
      title: "Daily Shareable Smog Brief",
      subtitle: "Formatted for parent groups, RWA circulars, and WhatsApp status.",
      returnFocusTo: triggerEl,
      bodyHtml,
      footerHtml: `
        <button id="share-btn" type="button" class="px-4 py-2 rounded-full bg-surface-container-low text-on-surface hover:bg-surface-container font-label-sm text-label-sm font-semibold flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[16px]">share</span>
          <span>Copy WhatsApp Link</span>
        </button>
        <button id="download-btn" type="button" class="px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold hover:opacity-90 flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[16px]">download</span>
          <span>Download PNG Brief</span>
        </button>
      `,
      onMount: function () {
        const shareBtn = document.getElementById("share-btn");
        if (shareBtn) {
          shareBtn.addEventListener("click", function () {
            const text = `VayuWise Smog Brief (${city.name}): Live AQI ${t.aqi != null ? t.aqi : "—"} (${t.category}). Safest Outdoor Window: ${t.cleanWindowRange} (${t.cleanWindowAqi}). https://vayuwise.in`;
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(text).catch(function () { });
            }
            window.VayuApp.showToast("WhatsApp brief copied to clipboard");
          });
        }
        const dlBtn = document.getElementById("download-btn");
        if (dlBtn) {
          dlBtn.addEventListener("click", function () {
            downloadShareablePng(city, t);
            window.VayuApp.showToast("Smog brief PNG downloaded");
          });
        }
      }
    });
  }

  function renderSimulatorSubScreen(container, city, state) {
    const { saveState } = window.VAYU_STATE;
    const sim = computeSimulatorMetrics(state.simFamilies, state.simHabits);

    container.innerHTML = `
      <div class="max-w-[1040px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        ${window.VAYU_UI.renderSubScreenHeader({
      parentHash: "#community",
      breadcrumbs: [
        { label: "Community", href: "#community" },
        { label: "Collective Impact Simulator" }
      ],
      title: "Collective Impact Simulator",
      subtitle: `Model how residential shifts compound across ${city.shortName} neighborhoods.`
    })}

        <section class="bg-surface-container-lowest rounded-xl p-space-lg md:p-space-xl grid grid-cols-1 lg:grid-cols-12 gap-space-xl items-start">
          <div class="lg:col-span-7 flex flex-col gap-space-lg">
            <div class="flex flex-col gap-space-sm bg-surface rounded-xl p-space-md">
              <div class="flex items-center justify-between">
                <span class="font-label-md text-label-md text-on-surface font-semibold">Participating Local Families</span>
                <span class="font-label-md text-label-md bg-secondary text-on-secondary px-3 py-1 rounded-full font-bold tabular-nums" id="slider-val-badge">
                  ${state.simFamilies.toLocaleString()} families
                </span>
              </div>
              <input class="w-full h-2 bg-surface-container-highest rounded-lg appearance-none cursor-pointer accent-secondary" id="family-slider" max="5000" min="10" step="10" type="range" value="${state.simFamilies}" />
              <div class="flex justify-between font-label-sm text-label-sm text-on-surface-variant pt-1 tabular-nums">
                <span>10</span><span>500</span><span>2,500</span><span>5,000</span>
              </div>
            </div>

            <div class="flex flex-col gap-2.5">
              ${[
        { key: "commute", title: "Switch 2 commute days/week to Metro or Carpool", desc: "Averts cold-start morning exhaust spikes." },
        { key: "burning", title: "Zero open leaf or waste burning", desc: "Prevents ground-level biomass soot accumulation." },
        { key: "idling", title: "Stop 5-minute vehicle idling at signals & school gates", desc: "Lowers localized PM2.5 in pediatric breathing zones." },
        { key: "cooking", title: "Shift home cooking ventilation & clean-fuel habits", desc: "Lowers residential NO₂ plumes." }
      ].map(function (h) {
        return `
                  <label class="flex items-start gap-3 p-3.5 rounded-xl bg-surface hover:bg-surface-container-low transition-colors cursor-pointer">
                    <input ${state.simHabits[h.key] ? "checked" : ""} class="sim-habit-cb mt-1 w-4 h-4 accent-secondary rounded cursor-pointer" data-habit="${h.key}" type="checkbox" />
                    <div class="flex flex-col">
                      <span class="font-label-md font-semibold text-on-surface">${h.title}</span>
                      <span class="font-body-sm text-body-sm text-on-surface-variant">${h.desc}</span>
                    </div>
                  </label>
                `;
      }).join("")}
            </div>
          </div>

          <div class="lg:col-span-5 flex flex-col gap-space-md bg-surface-container-low rounded-xl p-space-lg">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-bold">Projected Monthly Relief</span>
            <div class="grid grid-cols-3 gap-2">
              <div class="bg-surface-container-lowest p-3 rounded-lg">
                <span class="font-label-sm text-[11px] text-on-surface-variant block">CO₂ Avoided</span>
                <span class="font-headline-sm font-extrabold text-on-surface tabular-nums" id="co2-val">${sim.totalCo2.toLocaleString()}</span> <span class="text-[11px] font-bold">kg</span>
                <span class="font-label-sm text-[11px] text-secondary block mt-0.5" id="flights-val">≈ ${sim.flights} flights</span>
              </div>
              <div class="bg-surface-container-lowest p-3 rounded-lg">
                <span class="font-label-sm text-[11px] text-on-surface-variant block">PM2.5</span>
                <span class="font-headline-sm font-extrabold text-secondary tabular-nums" id="pm25-val">~${sim.totalPm25}</span> <span class="text-[11px] font-bold text-secondary">kg</span>
                <span class="font-label-sm text-[11px] text-on-surface-variant block mt-0.5">Averted</span>
              </div>
              <div class="bg-surface-container-lowest p-3 rounded-lg">
                <span class="font-label-sm text-[11px] text-on-surface-variant block">Fuel Saved</span>
                <span class="font-headline-sm font-extrabold text-on-surface tabular-nums block" id="fuel-val">${sim.fuelText}</span>
              </div>
            </div>

            <div class="bg-surface-container-lowest p-4 rounded-lg flex flex-col gap-3">
              <div class="flex items-center justify-between gap-2">
                <span class="font-label-md text-label-md font-bold text-on-surface">Collective Multiplier</span>
                <span id="multiplier-badge" class="font-label-sm text-[11px] bg-secondary-container text-on-secondary-container px-2 py-0.5 rounded-full font-semibold tabular-nums">${sim.multiplier}x</span>
              </div>
              <div class="flex flex-col gap-1">
                <div class="flex justify-between font-label-sm text-[12px] text-on-surface-variant">
                  <span>1 Solo Family</span><span>0.08 kg PM2.5</span>
                </div>
                <div class="w-full bg-surface-container-high h-2 rounded-full"><div class="bg-on-surface-variant/40 h-full w-[2%] rounded-full"></div></div>
              </div>
              <div class="flex flex-col gap-1">
                <div class="flex justify-between font-label-sm text-[12px]">
                  <span class="font-semibold text-on-surface tabular-nums" id="cohort-label">${state.simFamilies.toLocaleString()} Families</span>
                  <span class="font-bold text-secondary tabular-nums" id="cohort-pm-label">${sim.totalPm25} kg PM2.5</span>
                </div>
                <div class="w-full bg-surface-container-high h-2 rounded-full"><div class="bg-secondary h-full rounded-full transition-all" id="cohort-bar" style="width: ${sim.barPct}%;"></div></div>
              </div>
            </div>
            <p class="font-label-sm text-[11px] text-on-surface-variant leading-relaxed">
              Based on CSE India transport emission baselines &amp; winter boundary-layer dispersion.
            </p>
          </div>
        </section>
      </div>
    `;

    window.VAYU_UI.bindSubScreenBackButtons(container, "#community");

    const slider = document.getElementById("family-slider");
    const badge = document.getElementById("slider-val-badge");
    const co2El = document.getElementById("co2-val");
    const flightsEl = document.getElementById("flights-val");
    const pm25El = document.getElementById("pm25-val");
    const fuelEl = document.getElementById("fuel-val");
    const cohortLabel = document.getElementById("cohort-label");
    const cohortPmLabel = document.getElementById("cohort-pm-label");
    const cohortBar = document.getElementById("cohort-bar");
    const multiplierBadge = document.getElementById("multiplier-badge");

    function updateSimulatorDisplay() {
      const m = computeSimulatorMetrics(state.simFamilies, state.simHabits);
      if (badge) badge.textContent = state.simFamilies.toLocaleString() + " families";
      if (cohortLabel) cohortLabel.textContent = state.simFamilies.toLocaleString() + " Families";
      if (co2El) co2El.textContent = m.totalCo2.toLocaleString();
      if (flightsEl) flightsEl.textContent = "≈ " + m.flights + " flights";
      if (pm25El) pm25El.textContent = "~" + m.totalPm25;
      if (fuelEl) fuelEl.textContent = m.fuelText;
      if (cohortPmLabel) cohortPmLabel.textContent = m.totalPm25 + " kg PM2.5";
      if (cohortBar) cohortBar.style.width = m.barPct + "%";
      if (multiplierBadge) multiplierBadge.textContent = m.multiplier + "x";
    }

    if (slider) {
      slider.addEventListener("input", function () {
        state.simFamilies = parseInt(slider.value, 10);
        updateSimulatorDisplay();
      });
      slider.addEventListener("change", function () { saveState(); });
    }

    container.querySelectorAll(".sim-habit-cb").forEach(function (cb) {
      cb.addEventListener("change", function () {
        state.simHabits[cb.getAttribute("data-habit")] = cb.checked;
        saveState();
        updateSimulatorDisplay();
      });
    });
  }

  function render(subRoute) {
    const container = document.getElementById("page-community");
    if (!container) return;

    const { state, getCity, getTelemetry, isPledgeJoined, togglePledgeJoined, saveState } = window.VAYU_STATE;
    const city = getCity();
    const t = getTelemetry();

    if (subRoute === "simulator") {
      renderSimulatorSubScreen(container, city, state);
      return;
    }

    const sim = computeSimulatorMetrics(state.simFamilies, state.simHabits);
    const activePledgeFilter = state.pledgeCategoryFilter || "All";
    const pledges = window.VAYU_DATA.COMMUNITY_PLEDGES.filter(function (p) {
      return activePledgeFilter === "All" || p.category === activePledgeFilter;
    }).slice(0, 4);

    const selectedNeighborhoodLabel =
      state.selectedNeighborhood && state.selectedNeighborhood !== "All"
        ? state.selectedNeighborhood
        : city.neighborhoodFilterLabel;
    const userJoinedCount = (state.joinedPledgeIds || []).length;

    const topCards = [
      window.VAYU_UI.renderSummaryCard({
        tag: "Collective Impact Model",
        badge: `${sim.multiplier}x Multiplier`,
        badgeClass: "bg-secondary-container text-on-secondary-container",
        metricHtml: `<span class="font-headline-md text-headline-md font-bold text-on-surface tabular-nums">${state.simFamilies.toLocaleString()} Families · ~${sim.totalPm25} kg PM2.5</span>`,
        title: "Neighborhood Impact Simulator",
        summary: `Model commute, waste burning, idling, and cooking shifts across ${city.shortName}.`,
        href: "#community/simulator",
        actionLabel: "Model Neighborhood Impact"
      }),
      window.VAYU_UI.renderSummaryCard({
        tag: "Public Advisory Card",
        badge: t.aqi != null ? `AQI ${t.aqi}` : "Live",
        title: "Daily Shareable Smog Brief",
        summary: `Download a 9:16 PNG brief or copy a WhatsApp status for ${city.shortName} residents.`,
        actionLabel: "Preview & Share Infographic",
        attrs: 'id="community-infographic-card"'
      })
    ].join("");

    const pledgeCards = pledges
      .map(function (p) {
        const joined = isPledgeJoined(p.id);
        return `
          <div class="bg-surface-container-lowest rounded-xl p-space-lg flex flex-col gap-space-sm justify-between">
            <div class="flex items-start justify-between gap-2">
              <span class="font-label-sm text-[11px] font-semibold uppercase tracking-wider text-secondary">${esc(p.category)}</span>
              <button type="button" data-pledge-id="${esc(p.id)}" class="join-pledge-btn px-3 py-1 rounded-full font-label-sm text-[11px] font-semibold transition-colors ${joined ? "bg-secondary text-on-secondary" : "bg-surface-container-low text-on-surface hover:bg-surface-container"}">
                ${joined ? "Joined ✓" : "+ Join"}
              </button>
            </div>
            <h2 class="font-headline-sm text-headline-sm font-bold text-on-surface leading-snug">${esc(p.title)}</h2>
            <p class="font-body-sm text-body-sm text-on-surface-variant line-clamp-2">${esc(p.impactText)} · ${esc(p.target)}</p>
            <button type="button" data-pledge-detail="${esc(p.id)}" class="pledge-detail-btn inline-flex items-center gap-1 font-label-sm text-label-sm font-semibold text-secondary hover:underline mt-auto pt-1 self-start">
              <span>View Campaign Details</span>
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
            </button>
          </div>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="max-w-[1200px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col gap-space-lg page-enter">
        <header class="flex flex-col sm:flex-row sm:items-end justify-between gap-space-md">
          <div class="flex items-start gap-3 min-w-0">
            ${window.VAYU_UI.renderBackIconButton("#dashboard", "Back")}
            <div class="flex flex-col gap-1 min-w-0">
              <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg text-on-surface font-bold tracking-tight">
                Community Clean-Air
              </h1>
              <p class="font-body-md text-body-md text-on-surface-variant">
                ${userJoinedCount} joined pledge${userJoinedCount === 1 ? "" : "s"} · ${esc(city.shortName)} local mitigation campaigns
              </p>
            </div>
          </div>

          <a href="#community/simulator" class="inline-flex items-center justify-center gap-1.5 px-space-lg py-2.5 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90 transition-opacity self-start sm:self-auto shrink-0 shadow-xs">
            <span>Open Impact Simulator</span>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
          </a>
        </header>

        <div class="flex flex-wrap items-center justify-between gap-space-sm">
          <div class="flex flex-wrap items-center gap-1 bg-surface-container-low p-1 rounded-full">
            ${["All", "Mobility", "Clean Energy", "Civic"].map(function (cat) {
      const active = activePledgeFilter === cat;
      return `<button type="button" data-pledge-cat="${cat}" class="pledge-filter-btn px-3.5 py-1.5 rounded-full font-label-sm text-label-sm transition-colors ${active ? "bg-surface-container-lowest text-on-surface font-semibold shadow-xs" : "text-on-surface-variant hover:text-on-surface"}">${cat}</button>`;
    }).join("")}
          </div>

          <button id="community-neighborhood-btn" type="button" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/60 font-label-sm text-label-sm font-semibold text-on-surface hover:bg-surface-container-low">
            <span class="material-symbols-outlined text-[16px] text-secondary">location_on</span>
            <span>${esc(selectedNeighborhoodLabel)}</span>
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-lg">
          ${topCards}
          ${pledgeCards}
        </div>
      </div>
    `;

    const infCard = document.getElementById("community-infographic-card");
    if (infCard) {
      infCard.addEventListener("click", function () {
        openInfographicDialog(city, t, infCard);
      });
    }

    const nbBtn = document.getElementById("community-neighborhood-btn");
    if (nbBtn) {
      nbBtn.addEventListener("click", function () {
        openNeighborhoodDialog(city, state, nbBtn, function () { render(""); });
      });
    }

    container.querySelectorAll(".pledge-filter-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.pledgeCategoryFilter = btn.getAttribute("data-pledge-cat");
        saveState();
        render("");
      });
    });

    container.querySelectorAll(".join-pledge-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-pledge-id");
        const joinedNow = togglePledgeJoined(id);
        render("");
        window.VayuApp.showToast(joinedNow ? "Joined neighborhood campaign!" : "Left campaign");
      });
    });

    container.querySelectorAll(".pledge-detail-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const pid = btn.getAttribute("data-pledge-detail");
        const found = window.VAYU_DATA.COMMUNITY_PLEDGES.find(function (p) { return p.id === pid; });
        if (found) openPledgeDialog(found, btn, function () { render(""); });
      });
    });
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.community = { render };
})(window);
