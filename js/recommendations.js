(function (window) {
  "use strict";

  function formatNamesList(profile) {
    const names = (profile.members || [])
      .map(function (m) { return m.name ? m.name.trim() : ""; })
      .filter(Boolean);
    if (names.length === 0) {
      const count = (profile.members || []).length || 1;
      return count === 1 ? "your household" : `all ${count} household members`;
    }
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} & ${names[1]}`;
    return `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
  }

  function hasCommute(profile, keyword) {
    return (profile.commute || []).some(function (c) {
      return c.toLowerCase().includes(keyword.toLowerCase());
    });
  }

  function getTailoredActions(city, t, profile) {
    const p = profile || {};
    const aqi = t && t.aqi != null ? t.aqi : null;
    const pm25 = t && t.pm25 != null ? t.pm25 : null;
    const wind = t && t.windKmh != null ? Number(t.windKmh) : null;
    const isHighPollution = aqi == null || aqi > 150;
    const isSevere = aqi != null && aqi > 200;
    const cleanWin = (t && t.cleanWindowRange && t.cleanWindowRange !== "Syncing...") ? t.cleanWindowRange : "1:00 PM – 4:00 PM";
    const cleanAqi = t && t.cleanWindowAqi && t.cleanWindowAqi !== "—" ? t.cleanWindowAqi : "lowest hourly";
    const householdLabel = formatNamesList(p);
    const hasHepa = (p.filtration || []).includes("HEPA Purifier");
    const hasAc = (p.filtration || []).includes("AC");
    const gasRoutines = p.gasBurnerRoutines || [];
    const elecRoutines = p.electricityRoutines || [];
    const fossilRoutines = p.fossilFuelRoutines || [];
    const hasGasCooking = gasRoutines.length > 0;
    const hasPetrolOrTwoWheeler =
      hasCommute(p, "petrol") || hasCommute(p, "two-wheeler") || fossilRoutines.some(function (f) { return f.toLowerCase().includes("petrol"); });
    const hasEv = hasCommute(p, "electric") || elecRoutines.some(function (e) { return e.toLowerCase().includes("ev"); });
    const hasIncense = fossilRoutines.some(function (f) { return f.toLowerCase().includes("incense") || f.toLowerCase().includes("coil"); });
    const hasBiomass = fossilRoutines.some(function (f) { return f.toLowerCase().includes("wood") || f.toLowerCase().includes("leaf"); });
    const hasKidsOrSeniors = (p.kids || 0) > 0 || (p.seniors || 0) > 0 || (p.sensitivity && p.sensitivity !== "No Known Respiratory Condition");
    const ventHabit = p.ventilationHabit || "Afternoon Clean-Window Only";
    const outdoorAct = p.outdoorActivity || "Evening Outdoor Walks";
    const locationName = (city && (city.shortName || city.name)) || "your area";

    const items = [];

    // 1. INDOOR AIR QUALITY HACK (Priority #1 — Most important pillar)
    items.push({
      id: "tailored-indoor-perimeter",
      timeBlock: isHighPollution ? "evening" : "midday",
      category: "indoor",
      isPriorityIndoor: true,
      cost: hasHepa ? "Free" : "Low Cost",
      topic: "Indoor Air Shield • Core Hack",
      title: hasHepa
        ? `Seal bedroom gaps after dusk & run HEPA Auto/Sleep in ${locationName}`
        : `Wet-cloth door-gap seal & evening infiltration lock for ${householdLabel}`,
      why: aqi != null
        ? `In ${locationName} right now (AQI ${aqi}${pm25 != null ? `, PM2.5 ${pm25} µg/m³` : ""}), evening cooling drops mixing height and pulls fine soot indoors through bottom door gaps.`
        : `Door gaps allow outdoor combustion particulates into bedrooms after sunset, especially with your ${p.homeType || "home"} setup.`,
      directImpactHeadline: hasHepa
        ? "Cuts overnight bedroom PM2.5 by ~45–60% & extends filter life ~30%"
        : "Blocks ~28–38% overnight outdoor PM2.5 infiltration with zero electricity",
      directImpactDetail: hasKidsOrSeniors
        ? `Directly protects ${householdLabel} (${p.sensitivity}) during continuous 7–8 hour sleep exposure.`
        : `Maintains cleaner sleep air overnight in your ${(p.homeType || "home").toLowerCase()} without purifier spikes.`,
      impactBadge: hasHepa ? "-50% bedroom PM2.5 overnight" : "-32% overnight PM2.5 infiltration",
      impactIcon: "bedtime",
      co2Kg: hasHepa ? 0.2 : 0.4,
      pm25ReductionPct: hasHepa ? 24 : 18,
      cleanAirHrs: 3.0,
      dashboardPriority: {
        title: hasHepa ? `Run HEPA Sleep mode & seal doors tonight (${locationName})` : `Seal bedroom door gaps tonight (${locationName})`,
        tag: "Indoor Hack #1",
        tagClass: "bg-secondary-container text-on-secondary-container",
        desc: hasHepa
          ? `AQI ${aqi != null ? aqi : "—"} outdoors: keeping apertures shut maximizes CADR cycles.`
          : `Prevents overnight outdoor soot (PM2.5 ${pm25 != null ? pm25 + " µg/m³" : "load"}) from seeping under doors.`
      }
    });

    // 2. INDOOR AIR QUALITY HACK #2: Clean-Window Ventilation Timing
    items.push({
      id: "tailored-indoor-ventilation",
      timeBlock: "midday",
      category: "indoor",
      isPriorityIndoor: true,
      cost: "Free",
      topic: "Indoor Air Quality Hack",
      title: `Flush indoor CO₂ only during ${locationName}'s clean pocket (${cleanWin})`,
      why: ventHabit === "Morning & Evening Open"
        ? `Opening windows morning/evening pulls heavy rush-hour exhaust indoors. In ${locationName}, atmospheric dispersion peaks around ${cleanWin} (${cleanAqi} AQI${wind != null ? `, ${wind} km/h wind` : ""}).`
        : `Syncing 20-minute cross-ventilation strictly to ${cleanWin} renews oxygen without trapping peak morning/night smog.`,
      directImpactHeadline: "Cuts trapped indoor CO₂/VOCs ~28% while dodging peak outdoor soot",
      directImpactDetail: `By shifting window opening to ${cleanWin}, your indoor baseline stays significantly cleaner through evening cooling.`,
      impactBadge: "~28% lower indoor CO₂ & VOC load",
      impactIcon: "air",
      co2Kg: 0.3,
      pm25ReductionPct: 14,
      cleanAirHrs: 2.0
    });

    // 3. INDOOR AIR QUALITY HACK #3: Indoor Resuspension & Smoke Elimination
    items.push({
      id: "tailored-indoor-surface",
      timeBlock: "morning",
      category: "indoor",
      isPriorityIndoor: true,
      cost: "Free",
      topic: "Indoor Air Quality Hack",
      title: hasIncense
        ? "Wet-mop floors daily & pause indoor incense/mosquito coils tonight"
        : "Microfiber wet-wipe sills & wet-mop floors instead of dry brooming",
      why: hasIncense
        ? "You logged incense/coil burning in your routine—one burning coil or incense cone indoors spikes PM2.5 far above hazardous roadside air inside closed rooms."
        : "Dry sweeping loft-lifts settled heavy PM2.5 and road dust right back into breathing height for several hours.",
      directImpactHeadline: hasIncense
        ? "Eliminates ~65% indoor smoke peaks & saves 1+ hour clean-air lung recovery"
        : "Cuts indoor particle resuspension spikes by ~30–35%",
      directImpactDetail: `Protects indoor surfaces where ${householdLabel} spend most hours indoors today.`,
      impactBadge: hasIncense ? "-65% indoor smoke spike" : "-35% indoor dust resuspension",
      impactIcon: "cleaning_services",
      co2Kg: 0.3,
      pm25ReductionPct: 20,
      cleanAirHrs: 1.5,
      dashboardPriority: {
        title: hasIncense ? "Skip indoor incense/coils & wet-mop today" : "Wet-mop instead of dry sweeping indoors",
        tag: "Indoor Shield",
        tagClass: "bg-surface-container-high text-on-surface",
        desc: hasIncense
          ? "Stops acute indoor combustion PM2.5 inside sealed rooms."
          : "Prevents settled road particulate resuspension at breathing height."
      }
    });

    // 4. INDOOR AIR QUALITY HACK #4 / SUSTAINABLE ALTERNATIVE: Kitchen Combustion
    if (hasGasCooking) {
      items.push({
        id: "tailored-alt-kitchen",
        timeBlock: "evening",
        category: "alternatives",
        cost: "Low Cost",
        topic: "Kitchen Sustainable Swap",
        title: `Shift tea/water boiling & simmering to electric kettle or induction in ${locationName}`,
        why: `Your profile includes ${gasRoutines.slice(0, 2).join(" & ")}. Open LPG/PNG gas flames release high NO₂ and ultrafine aerosols inside kitchens.`,
        directImpactHeadline: "Lowers kitchen NO₂ peaks ~40% & saves ~0.8 kg CO₂e/day",
        directImpactDetail: "Direct health win: removes acute indoor nitrogen dioxide irritation during evening meal prep.",
        impactBadge: "-40% kitchen NO₂ exposure",
        impactIcon: "heat_pump",
        co2Kg: 0.8,
        pm25ReductionPct: 15,
        cleanAirHrs: 1.2,
        dashboardPriority: {
          title: "Run kitchen exhaust & swap gas boiling to electric",
          tag: "Kitchen Hack",
          tagClass: "bg-secondary-container text-on-secondary-container",
          desc: "Directly cuts indoor NO₂ and cooking aerosols during meal prep."
        }
      });
    } else {
      items.push({
        id: "tailored-alt-kitchen-vent",
        timeBlock: "evening",
        category: "indoor",
        isPriorityIndoor: true,
        cost: "Free",
        topic: "Indoor Air Quality Hack",
        title: "Use lid-on pressure cooking & run exhaust fan + cracked kitchen window",
        why: "Even short high-heat tempering/frying produces sharp ultrafine cooking aerosol spikes indoors.",
        directImpactHeadline: "Reduces kitchen ultrafine PM2.5 buildup by ~38%",
        directImpactDetail: "Prevents cooking aerosols from drifting into bedrooms and living spaces.",
        impactBadge: "-38% kitchen aerosol buildup",
        impactIcon: "mode_fan",
        co2Kg: 0.4,
        pm25ReductionPct: 14,
        cleanAirHrs: 1.0,
        dashboardPriority: {
          title: "Ventilate kitchen while cooking & use lid-on prep",
          tag: "Indoor Hack",
          tagClass: "bg-secondary-container text-on-secondary-container",
          desc: "Prevents cooking aerosols from spreading across living areas."
        }
      });
    }

    // 5. LOW-EMISSION DAILY ROUTINE #1: Tailored Commute & Errands
    if (hasPetrolOrTwoWheeler) {
      items.push({
        id: "tailored-routine-commute",
        timeBlock: "morning",
        category: "routines",
        cost: "Free",
        topic: "Low-Emission Daily Routine",
        title: `Batch short petrol/two-wheeler trips & shift one commute in ${locationName} to transit/carpool`,
        why: `Your household uses petrol/two-wheeler commutes. Cold-start engines emit dense tailpipe NO₂ and PM2.5 in morning air${isSevere ? ` when ${locationName} AQI is ${aqi}` : ""}.`,
        directImpactHeadline: "Avoids ~2.6 kg CO₂e & eliminates local cold-start soot near neighborhood lanes",
        directImpactDetail: "Also cuts roadside NO₂/soot inhalation for members waiting in peak traffic.",
        impactBadge: "2.6 kg CO₂ & tailpipe NOx avoided",
        impactIcon: "directions_subway",
        co2Kg: 2.6,
        pm25ReductionPct: 10,
        cleanAirHrs: 1.4
      });
    } else if (hasEv) {
      items.push({
        id: "tailored-routine-ev",
        timeBlock: "midday",
        category: "routines",
        cost: "Free",
        topic: "Low-Emission Daily Routine",
        title: `Keep HVAC on Recirculate in ${locationName} traffic & charge EV off-peak`,
        why: "While your EV emits zero tailpipe exhaust, cabin air intake in congested corridors pulls ambient diesel NO₂ inside.",
        directImpactHeadline: "Cuts in-cabin PM2.5 by ~65% & reduces grid coal-peak demand ~1.1 kg CO₂",
        directImpactDetail: "Maintains clean zero-emission travel while shielding passengers inside busy traffic.",
        impactBadge: "-65% in-cabin traffic soot",
        impactIcon: "electric_car",
        co2Kg: 1.4,
        pm25ReductionPct: 12,
        cleanAirHrs: 1.2
      });
    } else {
      items.push({
        id: "tailored-routine-errands",
        timeBlock: "midday",
        category: "routines",
        cost: "Free",
        topic: "Low-Emission Daily Routine",
        title: `Shift ${outdoorAct.toLowerCase()} & local errands to ${cleanWin} in ${locationName}`,
        why: `${locationName}'s forecast drops to ${cleanAqi} AQI around ${cleanWin}, sparing lungs from morning/evening rush pollution.`,
        directImpactHeadline: "Lowers outdoor inhaled particulate dose by ~34% today",
        directImpactDetail: `Preserves outdoor exercise for ${householdLabel} while dodging stagnant evening trapping.`,
        impactBadge: "-34% inhaled outdoor dose",
        impactIcon: "schedule",
        co2Kg: 0.7,
        pm25ReductionPct: 10,
        cleanAirHrs: 1.6
      });
    }

    // 6. LOW-EMISSION DAILY ROUTINE #2: Electricity & Fuel Burning
    if (hasBiomass) {
      items.push({
        id: "tailored-routine-no-burning",
        timeBlock: "evening",
        category: "routines",
        cost: "Free",
        topic: "Zero-Combustion Routine",
        title: "Compost dry garden/organic waste & swap open biomass heat for layered/electric warmth",
        why: "Open wood, coal, or leaf burning releases toxic PAH smoke that settles across neighboring balconies.",
        directImpactHeadline: "Prevents ~4.2 kg CO₂e + dense hyper-local biomass smoke tonight",
        directImpactDetail: "Direct neighborhood win: keeps particulate levels significantly safer around your building perimeter.",
        impactBadge: "4.2 kg CO₂ & heavy smoke averted",
        impactIcon: "compost",
        co2Kg: 4.2,
        pm25ReductionPct: 16,
        cleanAirHrs: 1.8
      });
    } else {
      items.push({
        id: "tailored-routine-electricity",
        timeBlock: "midday",
        category: "routines",
        cost: "Free",
        topic: "Low-Emission Electricity Routine",
        title: elecRoutines.length > 0
          ? `Clean AC/geyser filters, set AC 24°C recirculate & batch appliance loads`
          : "Turn off standby heaters/lights & clean ceiling/exhaust blades weekly",
        why: "Lowering peak thermal grid electricity demand reduces regional thermal power plant SO₂ and fine soot emissions.",
        directImpactHeadline: "Saves ~1.3 kg CO₂e daily & keeps indoor mechanical airflow dust-free",
        directImpactDetail: "Reduces electricity draw while keeping circulating indoor air free of trapped dust.",
        impactBadge: "1.3 kg CO₂e grid power saved",
        impactIcon: "bolt",
        co2Kg: 1.3,
        pm25ReductionPct: 8,
        cleanAirHrs: 0.8
      });
    }

    // 7. SUSTAINABLE ALTERNATIVE #2: Personal Shield / Clean Filtration Upgrade
    items.push({
      id: "tailored-alt-shield",
      timeBlock: "morning",
      category: "alternatives",
      cost: p.budget === "Zero-Cost Habits Only" ? "Free" : hasHepa ? "Low Cost" : "Upgrade",
      topic: "Sustainable Alternative",
      title: isHighPollution
        ? `Switch from cloth masks to BIS/ISI reusable N95 respirators during ${locationName} commutes`
        : "Adopt carpool/public transit swaps + washable indoor doormat dust trap",
      why: isHighPollution
        ? `With ${locationName} currently at AQI ${aqi}, cloth/surgical masks leak >65% of ultrafine combustion soot.`
        : "Shoes carry outdoor road dust indoors onto carpets; entryway wet-wipe mats cut indoor dust accumulation.",
      directImpactHeadline: isHighPollution
        ? "Filters >95% of toxic PM2.5 during commutes (reusable 4–5 days/filter)"
        : "Reduces tracked-in heavy road particulates indoors by ~22%",
      directImpactDetail: `Immediate direct protection for ${householdLabel} whenever stepping outside in ${locationName}.`,
      impactBadge: isHighPollution ? "-92% commute PM2.5 inhaled" : "-22% tracked-in road soot",
      impactIcon: isHighPollution ? "masks" : "eco",
      co2Kg: 0.5,
      pm25ReductionPct: 14,
      cleanAirHrs: 1.0
    });

    // If AC is active without HEPA, include AC filter clean hack
    if (hasAc && !hasHepa) {
      items.push({
        id: "tailored-indoor-ac-recirc",
        timeBlock: "evening",
        category: "indoor",
        isPriorityIndoor: true,
        cost: "Free",
        topic: "Indoor Air Quality Hack",
        title: "Rinse split-AC mesh filters weekly & set AC mode strictly to Closed Recirculate",
        why: "Dust-laden AC vents re-blow fine particulates and lower indoor air quality when windows are sealed.",
        directImpactHeadline: "Improves indoor recirculation efficiency ~18% & saves ~8% AC power",
        directImpactDetail: "Zero-cost upgrade that stops trapped particles from recirculating indoors.",
        impactBadge: "+18% cleaner AC circulation",
        impactIcon: "ac_unit",
        co2Kg: 0.6,
        pm25ReductionPct: 11,
        cleanAirHrs: 1.0
      });
    }

    return items;
  }

  function getDashboardPriorityActions(city, t, profile) {
    const all = getTailoredActions(city, t, profile);
    return all.filter(function (item) {
      return Boolean(item.dashboardPriority);
    }).slice(0, 3);
  }

  function generateAiSuggestions(focusInput, city, t, profile) {
    const p = profile || {};
    const aqi = t && t.aqi != null ? t.aqi : null;
    const pm25 = t && t.pm25 != null ? t.pm25 : null;
    const wind = t && t.windKmh != null ? t.windKmh : "calm";
    const locName = (city && (city.shortName || city.name)) || "your city";
    const focus = (focusInput || "").trim();
    const householdLabel = formatNamesList(p);
    const cleanWin = (t && t.cleanWindowRange && t.cleanWindowRange !== "Syncing...") ? t.cleanWindowRange : "afternoon clean pocket";
    const stamp = Date.now().toString(36).slice(-4);
    const aqiText = aqi != null ? `AQI ${aqi}${pm25 != null ? ` (PM2.5 ${pm25} µg/m³)` : ""}` : "current ambient load";

    const focusLower = focus.toLowerCase();
    const indoorFocus = focusLower.includes("cook") || focusLower.includes("kitchen")
      ? `Isolate ${locName} kitchen exhaust & keep bedroom doors sealed during meal prep`
      : focusLower.includes("sleep") || focusLower.includes("kid") || focusLower.includes("night")
      ? `Create a sealed clean-air sleeping room for ${householdLabel} tonight`
      : `Deploy damp-microfiber sill wipe + under-door draft block for ${aqiText}`;

    return [
      {
        id: `ai-gen-indoor-${stamp}`,
        timeBlock: "evening",
        category: "indoor",
        cost: "Free",
        topic: "AI Indoor Air Hack",
        title: indoorFocus,
        why: `Generated for ${locName} (${aqiText}, ${wind} km/h wind) & ${p.homeType || "home"} setup${focus ? ` regarding "${focus}"` : ""}. Blocks nighttime outdoor infiltration spikes.`,
        directImpactHeadline: "Cuts bedroom PM2.5 buildup by ~30–40% overnight",
        directImpactDetail: `Protects ${householdLabel} during peak cooling hours when outdoor particulates concentrate indoors.`,
        impactBadge: "-35% overnight indoor PM2.5",
        impactIcon: "auto_awesome",
        co2Kg: 0.4,
        pm25ReductionPct: 18,
        cleanAirHrs: 2.0,
        isCustom: true,
        isAiGenerated: true
      },
      {
        id: `ai-gen-routine-${stamp}`,
        timeBlock: "midday",
        category: "routines",
        cost: "Free",
        topic: "AI Low-Emission Routine",
        title: `Cluster ${locName} commutes & chores inside ${cleanWin}${focus ? ` (${focus.slice(0, 28)})` : ""}`,
        why: `Tailored to ${locName}'s Open-Meteo clean dispersion window (${cleanWin}) and your household commutes (${(p.commute || ["Daily transit"]).slice(0, 2).join(", ")}).`,
        directImpactHeadline: "Cuts ~1.9 kg CO₂e + lowers peak inhaled soot by ~32%",
        directImpactDetail: "Reduces tailpipe cold-starts and limits exposure to rush-hour street exhaust.",
        impactBadge: "1.9 kg CO₂e & rush soot saved",
        impactIcon: "neurology",
        co2Kg: 1.9,
        pm25ReductionPct: 11,
        cleanAirHrs: 1.5,
        isCustom: true,
        isAiGenerated: true
      },
      {
        id: `ai-gen-alt-${stamp}`,
        timeBlock: "morning",
        category: "alternatives",
        cost: "Low Cost",
        topic: "AI Sustainable Alternative",
        title: (p.gasBurnerRoutines || []).length > 0
          ? `Replace one daily gas-burner boil with covered electric kettle & lid-on prep`
          : `Pair entryway wet shoe mat with washable damp-wipe curtain/screen on ${locName} road side`,
        why: `Recommended because of your ${p.budget || "budget-friendly"} preference and active ${(p.gasBurnerRoutines || []).length > 0 ? "gas cooking" : "home ventilation"} profile at ${aqiText}.`,
        directImpactHeadline: (p.gasBurnerRoutines || []).length > 0
          ? "Cuts indoor kitchen NO₂ ~36% & saves ~0.7 kg CO₂e/day"
          : "Captures ~25% incoming road soot at road-facing windows",
        directImpactDetail: "Small daily hardware/habit shift delivering immediate measurable air improvement.",
        impactBadge: (p.gasBurnerRoutines || []).length > 0 ? "-36% indoor NO₂ spike" : "-25% road-side infiltration",
        impactIcon: "eco",
        co2Kg: 0.7,
        pm25ReductionPct: 13,
        cleanAirHrs: 1.1,
        isCustom: true,
        isAiGenerated: true
      }
    ];
  }

  window.VAYU_RECO = {
    getTailoredActions,
    getDashboardPriorityActions,
    generateAiSuggestions
  };
})(window);
