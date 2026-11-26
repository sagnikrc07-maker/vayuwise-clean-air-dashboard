(function (window) {
  "use strict";

  function computeSimulatorMetrics(families, habits) {
    let co2Factor = 0;
    let pm25Factor = 0;
    let fuelFactor = 0;

    if (habits.commute) {
      co2Factor += 24;
      pm25Factor += 0.045;
      fuelFactor += 240;
    }
    if (habits.burning) {
      co2Factor += 8;
      pm25Factor += 0.025;
      fuelFactor += 40;
    }
    if (habits.idling) {
      co2Factor += 4.8;
      pm25Factor += 0.014;
      fuelFactor += 100;
    }
    if (habits.cooking) {
      co2Factor += 3.2;
      pm25Factor += 0.008;
      fuelFactor += 30;
    }

    const totalCo2 = Math.round(families * co2Factor);
    const totalPm25Num = families * pm25Factor;
    const totalPm25 = totalPm25Num.toFixed(1);
    const totalFuelINR = families * fuelFactor;

    let fuelText = "₹" + totalFuelINR.toLocaleString("en-IN");
    if (totalFuelINR >= 100000) {
      fuelText = "₹" + (totalFuelINR / 100000).toFixed(1) + "L";
    } else if (totalFuelINR >= 1000) {
      fuelText = "₹" + (totalFuelINR / 1000).toFixed(0) + "k";
    }

    const soloPm = Math.max(0.01, pm25Factor || 0.08);
    const multiplier = Math.max(1, Math.round(totalPm25Num / 0.08));
    const flights = Math.max(1, Math.round(totalCo2 / 192));
    const barPct = Math.min(98, Math.max(10, Math.round((families / 5000) * 90) + 8));

    return {
      totalCo2,
      totalPm25,
      fuelText,
      soloPm: soloPm.toFixed(2),
      multiplier,
      flights,
      barPct
    };
  }

  function downloadShareablePng(city, t) {
    const canvas = document.createElement("canvas");
    const w = 900;
    const h = 1120;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    ctx.fillStyle = "#ebece8";
    ctx.fillRect(0, 0, w, h);

    // Card surface
    ctx.fillStyle = "#f3f3f0";
    roundRect(ctx, 48, 48, w - 96, h - 96, 28);
    ctx.fill();
    ctx.strokeStyle = "#cfd2cc";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Header bar
    ctx.fillStyle = "#176b4b";
    ctx.beginPath();
    ctx.arc(108, 114, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1a1c1c";
    ctx.font = "bold 24px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
    ctx.fillText("VAYUWISE • SMOG BRIEF", 134, 122);

    ctx.fillStyle = "#47464b";
    ctx.font = "600 20px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(city.name + " • Today", w - 96, 122);
    ctx.textAlign = "left";

    // Alert box
    ctx.fillStyle = t.aqi > 200 ? "#ffeae8" : "#e8f8ef";
    roundRect(ctx, 88, 170, w - 176, 210, 18);
    ctx.fill();

    ctx.fillStyle = t.aqi > 200 ? "#93000a" : "#005236";
    ctx.font = "bold 20px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
    ctx.fillText(t.alertTag.toUpperCase(), 120, 218);

    ctx.font = "800 70px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
    ctx.fillText("AQI " + (t.aqi != null ? t.aqi : "—"), 120, 300);

    ctx.font = "bold 25px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
    ctx.fillText(t.category.toUpperCase(), 400, 294);

    ctx.font = "400 19px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
    ctx.fillText(t.categoryDesc.slice(0, 62), 120, 348);

    // Safe Window box
    ctx.fillStyle = "#dcf6e8";
    roundRect(ctx, 88, 408, w - 176, 138, 18);
    ctx.fill();

    ctx.fillStyle = "#005236";
    ctx.font = "bold 18px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
    ctx.fillText("SAFEST OUTDOOR WINDOW", 120, 456);
    ctx.font = "800 32px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
    ctx.fillText(`${t.cleanWindowRange} (AQI ${t.cleanWindowAqi})`, 120, 506);

    // Priority Actions
    ctx.fillStyle = "#47464b";
    ctx.font = "bold 20px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
    ctx.fillText("PRIORITY ACTIONS TODAY", 88, 608);

    const actions = [
      "Keep residential windows completely sealed until afternoon window.",
      "Wet-mop living areas; strictly avoid dry sweeping & incense burning.",
      "Mandatory N95 for morning school runs & metro transitions."
    ];
    actions.forEach(function (txt, idx) {
      const y = 668 + idx * 92;
      ctx.fillStyle = "#e8e8e7";
      ctx.beginPath();
      ctx.arc(110, y - 8, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#1a1c1c";
      ctx.font = "bold 20px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(idx + 1), 110, y - 1);
      ctx.textAlign = "left";

      ctx.font = "400 21px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
      ctx.fillText(txt, 150, y);
    });

    // Footer
    ctx.fillStyle = "#47464b";
    ctx.font = "400 19px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
    ctx.fillText("Protecting Urban Respiratory Health", 88, h - 102);

    ctx.fillStyle = "#000000";
    ctx.font = "bold 22px 'Arial Rounded MT', 'Arial Rounded MT Bold', 'Nunito', sans-serif";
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

  function render() {
    const container = document.getElementById("page-community");
    if (!container) return;

    const {
      state,
      getCity,
      getTelemetry,
      isPledgeJoined,
      togglePledgeJoined,
      saveState
    } = window.VAYU_STATE;

    const city = getCity();
    const t = getTelemetry();
    const sim = computeSimulatorMetrics(state.simFamilies, state.simHabits);

    const activePledgeFilter = state.pledgeCategoryFilter || "All";
    const pledges = window.VAYU_DATA.COMMUNITY_PLEDGES.filter(function (p) {
      return activePledgeFilter === "All" || p.category === activePledgeFilter;
    });

    const userJoinedCount = (state.joinedPledgeIds || []).length;

    const selectedNeighborhoodLabel =
      state.selectedNeighborhood && state.selectedNeighborhood !== "All"
        ? state.selectedNeighborhood
        : city.neighborhoodFilterLabel;

    container.innerHTML = `
      <div class="flex flex-col w-full page-enter">
        <div class="max-w-[1280px] w-full mx-auto px-margin-sm md:px-margin lg:px-margin-lg py-space-lg flex flex-col gap-space-xl">
          <!-- 1. Header Section -->
          <header class="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
            <div class="flex flex-col gap-space-xs max-w-2xl">
              <div class="flex items-center gap-space-xs">
                <span class="inline-block w-2 h-2 rounded-full bg-secondary"></span>
                <p class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                  CIVIC IMPACT &amp; COLLECTIVE ACTION • ${city.cluster}
                </p>
              </div>
              <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg text-on-surface font-extrabold tracking-tight">
                Community Clean-Air Hub
              </h1>
              <p class="font-body-md text-body-md text-on-surface-variant">
                Coordinating localized mitigation, residential alerts, and high-impact micro-pledges across ${city.name.replace(", IN", "")}.
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-space-sm self-start md:self-auto relative">
              <div class="relative">
                <button id="community-neighborhood-btn" class="flex items-center gap-space-xs bg-surface-container-lowest text-on-surface px-space-md py-2 rounded-full shadow-sm hover:bg-surface-container-low transition-colors" type="button">
                  <span class="material-symbols-outlined text-[18px] text-on-surface-variant">location_on</span>
                  <span class="font-label-md text-label-md font-semibold">${selectedNeighborhoodLabel}</span>
                  <span class="material-symbols-outlined text-[16px] text-on-surface-variant">expand_more</span>
                </button>
                <div id="community-neighborhood-menu" class="hidden absolute right-0 mt-2 w-60 bg-surface-container-lowest border border-outline-variant/60 rounded-xl shadow-lg py-1.5 z-30">
                  ${city.neighborhoods
                    .map(function (nb) {
                      return `
                        <button type="button" data-neighborhood="${nb}" class="community-nb-opt w-full text-left px-3.5 py-2 font-body-sm text-body-sm text-on-surface hover:bg-surface-container-low transition-colors">
                          ${nb}
                        </button>
                      `;
                    })
                    .join("")}
                </div>
              </div>

              <div class="flex items-center gap-space-xs bg-secondary-container/40 text-on-secondary-container px-space-md py-2 rounded-full shadow-sm">
                <span class="w-2 h-2 rounded-full bg-secondary"></span>
                <span class="font-label-md text-label-md font-semibold tabular-nums">${userJoinedCount} Joined Pledge${userJoinedCount === 1 ? "" : "s"}</span>
              </div>
            </div>
          </header>

          <!-- 2. Hero Interactive Card: Collective Impact Simulator -->
          <section class="bg-surface-container-lowest rounded-xl p-space-lg md:p-space-xl shadow-sm">
            <div class="flex flex-col gap-space-sm mb-space-lg">
              <div class="flex items-center gap-space-sm">
                <span class="flex items-center justify-center w-8 h-8 rounded-lg bg-surface-container-high text-on-surface">
                  <span class="material-symbols-outlined text-[20px]">hub</span>
                </span>
                <h2 class="font-headline-md text-headline-md font-bold text-on-surface">
                  What If My Neighborhood Did This? — Collective Impact Simulator
                </h2>
              </div>
              <p class="font-body-md text-body-md text-on-surface-variant max-w-3xl">
                Model how micro-actions across residential blocks compound into city-scale air quality relief during boundary-layer lock.
              </p>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-space-xl items-start">
              <!-- Left Side: Interactive Controls -->
              <div class="lg:col-span-7 flex flex-col gap-space-lg">
                <div class="flex flex-col gap-space-sm bg-surface rounded-xl p-space-md">
                  <div class="flex items-center justify-between">
                    <span class="font-label-md text-label-md text-on-surface font-semibold">Participating Local Families</span>
                    <span class="font-label-md text-label-md bg-primary text-on-primary px-3 py-1 rounded-full font-bold tabular-nums" id="slider-val-badge">
                      ${state.simFamilies.toLocaleString()} families
                    </span>
                  </div>
                  <div class="relative py-2">
                    <input class="w-full h-2 bg-surface-container-highest rounded-lg appearance-none cursor-pointer accent-primary" id="family-slider" max="5000" min="10" step="10" type="range" value="${state.simFamilies}" />
                    <div class="flex justify-between font-label-sm text-label-sm text-on-surface-variant pt-space-xs font-medium tabular-nums">
                      <span>10</span>
                      <span>250</span>
                      <span class="font-bold text-on-surface">500</span>
                      <span>1,000</span>
                      <span>2,500</span>
                      <span>5,000</span>
                    </div>
                  </div>
                </div>

                <!-- Habit Checkboxes -->
                <div class="flex flex-col gap-space-sm">
                  <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-bold">
                    Select Modeled Community Habits
                  </span>

                  <label class="group flex items-start gap-space-md p-space-md rounded-xl bg-surface hover:bg-surface-container-low transition-colors cursor-pointer">
                    <input ${state.simHabits.commute ? "checked" : ""} class="sim-habit-cb mt-1 w-4 h-4 rounded text-primary accent-primary focus:ring-0 cursor-pointer" data-habit="commute" type="checkbox" />
                    <div class="flex flex-col">
                      <span class="font-headline-sm text-headline-sm text-on-surface font-semibold group-hover:text-primary">
                        Switch 2 commute days/week to Metro or Carpool
                      </span>
                      <span class="font-body-sm text-body-sm text-on-surface-variant">
                        Averts cold-start morning exhaust spikes during peak inversion periods.
                      </span>
                    </div>
                  </label>

                  <label class="group flex items-start gap-space-md p-space-md rounded-xl bg-surface hover:bg-surface-container-low transition-colors cursor-pointer">
                    <input ${state.simHabits.burning ? "checked" : ""} class="sim-habit-cb mt-1 w-4 h-4 rounded text-primary accent-primary focus:ring-0 cursor-pointer" data-habit="burning" type="checkbox" />
                    <div class="flex flex-col">
                      <span class="font-headline-sm text-headline-sm text-on-surface font-semibold group-hover:text-primary">
                        Zero open leaf or waste burning
                      </span>
                      <span class="font-body-sm text-body-sm text-on-surface-variant">
                        Strict RWA nocturnal watch preventing ground-level biomass soot accumulation.
                      </span>
                    </div>
                  </label>

                  <label class="group flex items-start gap-space-md p-space-md rounded-xl bg-surface hover:bg-surface-container-low transition-colors cursor-pointer">
                    <input ${state.simHabits.idling ? "checked" : ""} class="sim-habit-cb mt-1 w-4 h-4 rounded text-primary accent-primary focus:ring-0 cursor-pointer" data-habit="idling" type="checkbox" />
                    <div class="flex flex-col">
                      <span class="font-headline-sm text-headline-sm text-on-surface font-semibold group-hover:text-primary">
                        Stop 5-minute vehicle idling at signals &amp; school gates
                      </span>
                      <span class="font-body-sm text-body-sm text-on-surface-variant">
                        Directly lowers localized PM2.5 in pediatric and school-perimeter breathing zones.
                      </span>
                    </div>
                  </label>

                  <label class="group flex items-start gap-space-md p-space-md rounded-xl bg-surface hover:bg-surface-container-low transition-colors cursor-pointer">
                    <input ${state.simHabits.cooking ? "checked" : ""} class="sim-habit-cb mt-1 w-4 h-4 rounded text-primary accent-primary focus:ring-0 cursor-pointer" data-habit="cooking" type="checkbox" />
                    <div class="flex flex-col">
                      <span class="font-headline-sm text-headline-sm text-on-surface font-semibold group-hover:text-primary">
                        Shift home cooking ventilation &amp; clean-fuel habits
                      </span>
                      <span class="font-body-sm text-body-sm text-on-surface-variant">
                        Lowers residential NO₂ plumes and high-exhaust indoor-to-outdoor venting loads.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              <!-- Right Side: Live Projected Impact Dashboard -->
              <div class="lg:col-span-5 flex flex-col gap-space-md bg-surface-container-low rounded-xl p-space-lg">
                <div class="flex items-center justify-between">
                  <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-bold">Projected Monthly Relief</span>
                  <span class="font-label-sm text-label-sm text-secondary font-semibold flex items-center gap-1">
                    <span class="material-symbols-outlined text-[16px]">sync</span> Model Synced
                  </span>
                </div>

                <!-- Stat Cards (Cleanly sized so numbers never overflow) -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-space-sm">
                  <div class="bg-surface-container-lowest p-space-md rounded-lg flex flex-col justify-between shadow-sm min-w-0">
                    <span class="font-label-sm text-label-sm text-on-surface-variant">CO₂ Avoided</span>
                    <div class="my-1.5 flex items-baseline gap-1 flex-wrap">
                      <span class="text-[1.35rem] leading-tight font-extrabold text-on-surface tabular-nums" id="co2-val">${sim.totalCo2.toLocaleString()}</span>
                      <span class="font-label-sm text-label-sm font-bold text-on-surface">kg</span>
                    </div>
                    <span class="font-label-sm text-label-sm text-secondary font-medium tabular-nums" id="flights-val">≈ ${sim.flights} flights</span>
                  </div>

                  <div class="bg-surface-container-lowest p-space-md rounded-lg flex flex-col justify-between shadow-sm min-w-0">
                    <span class="font-label-sm text-label-sm text-on-surface-variant">PM2.5 Averted</span>
                    <div class="my-1.5 flex items-baseline gap-1 flex-wrap">
                      <span class="text-[1.35rem] leading-tight font-extrabold text-secondary tabular-nums" id="pm25-val">~${sim.totalPm25}</span>
                      <span class="font-label-sm text-label-sm font-bold text-secondary">kg</span>
                    </div>
                    <span class="font-label-sm text-label-sm text-on-surface-variant">At breathing level</span>
                  </div>

                  <div class="bg-surface-container-lowest p-space-md rounded-lg flex flex-col justify-between shadow-sm min-w-0">
                    <span class="font-label-sm text-label-sm text-on-surface-variant">Fuel Saved</span>
                    <div class="my-1.5">
                      <span class="text-[1.35rem] leading-tight font-extrabold text-on-surface tabular-nums" id="fuel-val">${sim.fuelText}</span>
                    </div>
                    <span class="font-label-sm text-label-sm text-on-surface-variant">Shared savings</span>
                  </div>
                </div>

                <!-- Horizontal Bar Comparison Chart -->
                <div class="bg-surface-container-lowest p-space-md rounded-lg flex flex-col gap-space-md mt-space-xs shadow-sm">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-label-md text-label-md font-bold text-on-surface">
                      Proving Collective Power: Monthly Particulate Aversion
                    </span>
                    <span id="multiplier-badge" class="font-label-sm text-label-sm bg-secondary-container text-on-secondary-container px-2 py-0.5 rounded-full font-semibold shrink-0 tabular-nums">
                      ${sim.multiplier}x Multiplier
                    </span>
                  </div>

                  <div class="flex flex-col gap-space-sm pt-2">
                    <div class="flex flex-col gap-1">
                      <div class="flex justify-between font-label-sm text-label-sm text-on-surface-variant">
                        <span>1 Solo Family</span>
                        <span class="font-semibold text-on-surface tabular-nums">0.08 kg PM2.5</span>
                      </div>
                      <div class="w-full bg-surface-container-high h-2.5 rounded-full overflow-hidden">
                        <div class="bg-on-surface-variant/40 h-full w-[2%] rounded-full"></div>
                      </div>
                    </div>

                    <div class="flex flex-col gap-1">
                      <div class="flex justify-between font-label-sm text-label-sm text-on-surface-variant">
                        <span class="font-semibold text-on-surface tabular-nums" id="cohort-label">${state.simFamilies.toLocaleString()} Families Together</span>
                        <span class="font-bold text-secondary tabular-nums" id="cohort-pm-label">${sim.totalPm25} kg PM2.5</span>
                      </div>
                      <div class="w-full bg-surface-container-high h-2.5 rounded-full overflow-hidden">
                        <div class="bg-secondary h-full rounded-full transition-all duration-300" id="cohort-bar" style="width: ${sim.barPct}%;"></div>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="flex items-start gap-space-xs text-on-surface-variant pt-space-xs">
                  <span class="material-symbols-outlined text-[16px] mt-0.5">verified_user</span>
                  <p class="font-label-sm text-label-sm leading-relaxed">
                    Based on Delhi urban transport baseline (CSE India) &amp; atmospheric dispersion models during winter boundary layer lock.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <!-- 3. Bottom 2-Column Grid: Smog Board & Shareable Action Card -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-space-xl items-start">
            <!-- Left Column: Active Neighborhood Pledges -->
            <div class="lg:col-span-7 flex flex-col gap-space-md">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
                <div class="flex items-center gap-space-sm flex-wrap">
                  <h3 class="font-headline-sm text-headline-sm font-bold text-on-surface whitespace-nowrap">Active Neighborhood Pledges</h3>
                  <span class="font-label-sm text-label-sm bg-surface-container-high text-on-surface px-2.5 py-0.5 rounded-full font-semibold whitespace-nowrap">
                    ${pledges.length} Active Campaigns
                  </span>
                </div>

                <div class="flex items-center gap-1 bg-surface-container-high p-1 rounded-full text-on-surface-variant font-label-sm text-label-sm shrink-0 overflow-x-auto scrollbar-none">
                  ${["All", "Mobility", "Clean Energy", "Civic"]
                    .map(function (cat) {
                      const active = activePledgeFilter === cat;
                      return `
                        <button
                          type="button"
                          data-pledge-cat="${cat}"
                          class="pledge-filter-btn px-2.5 py-1 rounded-full whitespace-nowrap transition-colors ${
                            active ? "bg-surface-container-lowest text-on-surface font-semibold shadow-xs" : "hover:text-on-surface"
                          }"
                        >
                          ${cat}
                        </button>
                      `;
                    })
                    .join("")}
                </div>
              </div>

              ${pledges
                .map(function (p) {
                  const joined = isPledgeJoined(p.id);
                  return `
                    <div class="bg-surface-container-lowest p-space-md md:p-space-lg rounded-xl shadow-sm hover:shadow-md transition-shadow flex flex-col gap-space-md">
                      <div class="flex items-start justify-between gap-space-md">
                        <div class="flex flex-col gap-1">
                          <div class="flex items-center gap-space-sm flex-wrap">
                            <h4 class="font-headline-sm text-headline-sm font-bold text-on-surface">${p.title}</h4>
                            <span class="font-label-sm text-label-sm ${p.badgeClass} px-2.5 py-0.5 rounded-full font-medium">${p.badge}</span>
                          </div>
                          <p class="font-label-sm text-label-sm text-on-surface-variant">
                            ${p.location} • ${joined ? "Joined by your household" : "Not joined yet"}
                          </p>
                        </div>
                        <button
                          type="button"
                          data-pledge-id="${p.id}"
                          class="join-pledge-btn shrink-0 flex items-center gap-1 px-space-md py-1.5 rounded-full font-label-md text-label-md transition-colors ${
                            joined
                              ? "bg-secondary-container text-on-secondary-container font-bold"
                              : "bg-surface text-on-surface hover:bg-surface-container font-semibold"
                          }"
                        >
                          <span class="material-symbols-outlined text-[18px]">${joined ? "check" : "add"}</span>
                          <span>${joined ? "Joined" : "Join Pledge"}</span>
                        </button>
                      </div>
                      <p class="font-body-md text-body-md text-on-surface-variant">${p.description}</p>
                      <div class="flex items-center justify-between pt-space-xs text-on-surface-variant font-label-sm text-label-sm">
                        <span class="flex items-center gap-1">
                          <span class="material-symbols-outlined text-[16px] text-secondary">${p.impactIcon}</span>
                          ${p.impactText}
                        </span>
                        <span class="font-medium text-on-surface">${p.target}</span>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>

            <!-- Right Column: Shareable Infographic Card -->
            <div class="lg:col-span-5 flex flex-col gap-space-md">
              <div class="flex flex-col">
                <h3 class="font-headline-sm text-headline-sm font-bold text-on-surface">Daily Shareable Infographic</h3>
                <p class="font-body-sm text-body-sm text-on-surface-variant">
                  Share verified, actionable smog intelligence with school parent groups &amp; RWAs.
                </p>
              </div>

              <div class="bg-surface-container-lowest rounded-xl p-space-lg shadow-md flex flex-col gap-space-md" id="shareable-card">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <span class="w-2.5 h-2.5 rounded-full bg-secondary animate-pulse"></span>
                    <span class="font-label-sm text-label-sm uppercase tracking-wider font-extrabold text-on-surface">VAYUWISE • SMOG BRIEF</span>
                  </div>
                  <span class="font-label-sm text-label-sm text-on-surface-variant font-medium">Today • 8:00 AM</span>
                </div>

                <div class="${t.aqi != null && t.aqi > 200 ? "bg-error-container/60" : "bg-secondary-container/40"} p-space-md rounded-lg flex flex-col gap-1">
                  <span class="font-label-sm text-label-sm font-bold ${t.aqi != null && t.aqi > 200 ? "text-on-error-container" : "text-on-secondary-container"} uppercase tracking-wide">
                    ${t.alertTag}
                  </span>
                  <div class="flex items-baseline gap-2">
                    <span class="font-headline-lg text-headline-lg font-black ${t.aqi != null && t.aqi > 200 ? "text-on-error-container" : "text-on-secondary-container"} tabular-nums">AQI ${t.aqi != null ? t.aqi : "—"}</span>
                    <span class="font-label-md text-label-md font-bold ${t.aqi != null && t.aqi > 200 ? "text-on-error-container" : "text-on-secondary-container"} uppercase">${t.category}</span>
                  </div>
                  <p class="font-label-sm text-label-sm ${t.aqi != null && t.aqi > 200 ? "text-on-error-container" : "text-on-secondary-container"}">
                    ${t.categoryDesc} (${city.name})
                  </p>
                </div>

                <div class="bg-secondary-container/40 p-space-md rounded-lg flex items-center gap-space-sm">
                  <span class="material-symbols-outlined text-[24px] text-on-secondary-container">wb_sunny</span>
                  <div class="flex flex-col">
                    <span class="font-label-sm text-label-sm font-bold text-on-secondary-container uppercase">Safest Outdoor Window</span>
                    <span class="font-headline-sm text-headline-sm font-extrabold text-on-secondary-container tabular-nums">
                      ${t.cleanWindowRange} (AQI ${t.cleanWindowAqi})
                    </span>
                  </div>
                </div>

                <div class="flex flex-col gap-space-sm pt-space-xs">
                  <span class="font-label-sm text-label-sm uppercase font-bold text-on-surface-variant tracking-wider">Priority Actions Today</span>
                  <div class="flex items-start gap-space-sm">
                    <span class="w-5 h-5 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center font-label-sm text-label-sm font-bold shrink-0">1</span>
                    <p class="font-body-sm text-body-sm text-on-surface font-medium">Keep residential windows sealed until ${t.cleanWindowRange.split("–")[0].trim()}.</p>
                  </div>
                  <div class="flex items-start gap-space-sm">
                    <span class="w-5 h-5 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center font-label-sm text-label-sm font-bold shrink-0">2</span>
                    <p class="font-body-sm text-body-sm text-on-surface font-medium">Wet-mop living areas; strictly avoid dry sweeping &amp; incense burning.</p>
                  </div>
                  <div class="flex items-start gap-space-sm">
                    <span class="w-5 h-5 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center font-label-sm text-label-sm font-bold shrink-0">3</span>
                    <p class="font-body-sm text-body-sm text-on-surface font-medium">Mandatory N95 for morning school runs &amp; metro transitions.</p>
                  </div>
                </div>

                <div class="pt-space-sm flex items-center justify-between text-on-surface-variant">
                  <div class="flex items-center gap-1 font-label-sm text-label-sm">
                    <span class="material-symbols-outlined text-[16px]">shield_moon</span>
                    <span>Protecting Urban Respiratory Health</span>
                  </div>
                  <span class="font-label-sm text-label-sm font-bold text-primary">vayuwise.in</span>
                </div>
              </div>

              <div class="flex flex-col sm:flex-row gap-space-sm">
                <button class="flex-1 flex items-center justify-center gap-space-xs bg-primary text-on-primary hover:bg-surface-tint py-3 rounded-full font-label-md text-label-md font-bold shadow-sm transition-colors" id="download-btn" type="button">
                  <span class="material-symbols-outlined text-[18px]">download</span>
                  <span>Download PNG Brief</span>
                </button>
                <button class="flex-1 flex items-center justify-center gap-space-xs bg-surface-container-lowest text-on-surface hover:bg-surface-container-low py-3 rounded-full font-label-md text-label-md font-bold shadow-sm transition-colors" id="share-btn" type="button">
                  <span class="material-symbols-outlined text-[18px]">share</span>
                  <span>Copy WhatsApp Link</span>
                </button>
              </div>
              <p class="font-label-sm text-label-sm text-center text-on-surface-variant">
                Formatted for seamless 9:16 WhatsApp Status, RWA Circulars &amp; Telegram groups.
              </p>
            </div>
          </div>
        </div>
      </div>
    `;

    // Bind live simulator inputs without re-rendering entire page (smooth slider!)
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
      if (cohortLabel) cohortLabel.textContent = state.simFamilies.toLocaleString() + " Families Together";
      if (co2El) co2El.textContent = m.totalCo2.toLocaleString();
      if (flightsEl) flightsEl.textContent = "≈ " + m.flights + " flights";
      if (pm25El) pm25El.textContent = "~" + m.totalPm25;
      if (fuelEl) fuelEl.textContent = m.fuelText;
      if (cohortPmLabel) cohortPmLabel.textContent = m.totalPm25 + " kg PM2.5";
      if (cohortBar) cohortBar.style.width = m.barPct + "%";
      if (multiplierBadge) multiplierBadge.textContent = m.multiplier + "x Multiplier";
    }

    if (slider) {
      slider.addEventListener("input", function () {
        state.simFamilies = parseInt(slider.value, 10);
        updateSimulatorDisplay();
      });
      slider.addEventListener("change", function () {
        saveState();
      });
    }

    container.querySelectorAll(".sim-habit-cb").forEach(function (cb) {
      cb.addEventListener("change", function () {
        const key = cb.getAttribute("data-habit");
        state.simHabits[key] = cb.checked;
        saveState();
        updateSimulatorDisplay();
      });
    });

    // Neighborhood dropdown
    const nbBtn = document.getElementById("community-neighborhood-btn");
    const nbMenu = document.getElementById("community-neighborhood-menu");
    if (nbBtn && nbMenu) {
      nbBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        nbMenu.classList.toggle("hidden");
      });
      container.querySelectorAll(".community-nb-opt").forEach(function (opt) {
        opt.addEventListener("click", function () {
          state.selectedNeighborhood = opt.getAttribute("data-neighborhood");
          saveState();
          render();
        });
      });
    }

    // Pledge category filters
    container.querySelectorAll(".pledge-filter-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.pledgeCategoryFilter = btn.getAttribute("data-pledge-cat");
        saveState();
        render();
      });
    });

    // Join pledge buttons
    container.querySelectorAll(".join-pledge-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-pledge-id");
        const joinedNow = togglePledgeJoined(id);
        render();
        window.VayuApp.showToast(
          joinedNow ? "Joined neighborhood campaign!" : "Left campaign"
        );
      });
    });

    // Share & Download buttons
    const shareBtn = document.getElementById("share-btn");
    if (shareBtn) {
      shareBtn.addEventListener("click", function () {
        const text = `VayuWise Smog Brief (${city.name}): Live AQI ${t.aqi != null ? t.aqi : "—"} (${t.category}). Safest Outdoor Window: ${t.cleanWindowRange} (${t.cleanWindowAqi}). View daily clean-air plan: https://vayuwise.in`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(function () {});
        }
        const orig = shareBtn.innerHTML;
        shareBtn.innerHTML = '<span class="material-symbols-outlined text-[18px]">done</span><span>Link Copied!</span>';
        window.VayuApp.showToast("WhatsApp brief & link copied to clipboard");
        setTimeout(function () {
          shareBtn.innerHTML = orig;
        }, 2000);
      });
    }

    const downloadBtn = document.getElementById("download-btn");
    if (downloadBtn) {
      downloadBtn.addEventListener("click", function () {
        const orig = downloadBtn.innerHTML;
        downloadBtn.innerHTML = '<span class="material-symbols-outlined text-[18px]">hourglass_empty</span><span>Generating...</span>';
        setTimeout(function () {
          downloadShareablePng(city, t);
          downloadBtn.innerHTML = '<span class="material-symbols-outlined text-[18px]">check_circle</span><span>Downloaded!</span>';
          window.VayuApp.showToast("Smog brief PNG downloaded");
          setTimeout(function () {
            downloadBtn.innerHTML = orig;
          }, 1500);
        }, 350);
      });
    }
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES.community = { render };
})(window);
