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

  function getHeroCoreAdvisory(city, t, profile, isPersonalized) {
    const aqi = t && t.aqi != null ? Number(t.aqi) : null;
    const locName = (city && (city.shortName || city.name)) || "your neighborhood";
    const cleanWin = (t && t.cleanWindowRange && !t.cleanWindowRange.includes("Syncing") && !t.cleanWindowRange.includes("Pending"))
      ? t.cleanWindowRange
      : "4:00 PM – 7:00 PM";

    if (aqi == null) {
      return `Fetching live air quality & clean-window guidance for ${locName}...`;
    }

    if (!isPersonalized) {
      if (aqi <= 50) return `Good ambient air in ${locName} — safe for cross-ventilation and outdoor activity.`;
      if (aqi <= 100) return `Moderate air in ${locName}; safest outdoor window is ${cleanWin}.`;
      if (aqi <= 150) return `Sensitive groups reduce prolonged outdoor exertion in ${locName}; cleanest window ${cleanWin}.`;
      if (aqi <= 200) return `Elevated ambient soot in ${locName} — limit prolonged outdoor exertion; cleanest window ${cleanWin}.`;
      if (aqi <= 300) return `Very unhealthy pollution in ${locName} — keep windows sealed and wear N95 masks outdoors.`;
      return `Hazardous smog emergency in ${locName} — remain indoors with sealed rooms.`;
    }

    const p = profile || {};
    const cModes = (Array.isArray(p.commuteModes) && p.commuteModes.length > 0 ? p.commuteModes : p.commute) || ["Commute"];
    const cTime = (Array.isArray(p.commuteTiming) && p.commuteTiming[0]) || "morning";
    const activeHealth = (Array.isArray(p.healthConditions) ? p.healthConditions : []).filter(function (h) {
      return h && h !== "None of the above";
    });
    const outAct = (Array.isArray(p.outdoorRoutines) ? p.outdoorRoutines : []).filter(function (o) {
      return o && o !== "Mostly Indoors";
    });

    const openCommuteMode = cModes.find(function (m) {
      return /two-wheeler|walk|cycl|bus|auto/i.test(m);
    });
    const primaryMode = (openCommuteMode || cModes[0]).replace(" (AC)", "").toLowerCase();
    const healthNote = activeHealth.length > 0
      ? `${activeHealth[0].split(" / ")[0].toLowerCase()} shield active`
      : p.hasChildrenUnder12 || p.hasSeniorsOver60
        ? "children/senior indoor shield active"
        : `shift outdoor activity to ${cleanWin}`;

    if (aqi <= 50) {
      const actText = outAct.length > 0 ? outAct[0].toLowerCase() : `${primaryMode} commute`;
      return `Clean AQI ${aqi} in ${locName} — ideal for your ${actText} and opening rooms cleanly.`;
    }
    if (aqi <= 100) {
      if (activeHealth.length > 0) {
        return `Moderate AQI ${aqi} during ${cTime.toLowerCase()} ${primaryMode} — monitor ${activeHealth[0].split(" / ")[0].toLowerCase()} triggers.`;
      }
      return `Moderate AQI ${aqi} for your ${cTime.toLowerCase()} ${primaryMode} — cleanest dispersion around ${cleanWin}.`;
    }
    if (aqi <= 200) {
      if (openCommuteMode) {
        return `AQI ${aqi} during your ${cTime.toLowerCase()} ${primaryMode} commute — wear an N95 mask; ${healthNote}.`;
      }
      return `AQI ${aqi} during ${cTime.toLowerCase()} travel — keep cabin recirculate on; ${healthNote}.`;
    }
    return `High-risk AQI ${aqi} in ${locName} — avoid exposure during ${cTime.toLowerCase()} (${healthNote}).`;
  }

  function getSuggestiveRoutines(city, t, profile, isPersonalized) {
    const aqi = t && t.aqi != null ? Number(t.aqi) : null;
    const pm25 = t && t.pm25 != null ? t.pm25 : "—";
    const locName = (city && (city.shortName || city.name)) || "your city";
    const cleanWin = (t && t.cleanWindowRange && !t.cleanWindowRange.includes("Syncing") && !t.cleanWindowRange.includes("Pending"))
      ? t.cleanWindowRange
      : "1:00 PM – 4:00 PM";

    if (!isPersonalized) {
      return [
        {
          id: "guest-routine-vent",
          tag: "Ventilation",
          title: `Air out rooms strictly during ${cleanWin} in ${locName}`,
          summary: `Solar mixing opens a cleaner dispersion window around ${cleanWin}. Keep street-facing windows shut outside that pocket.`,
          impact: "-30% indoor soot trap"
        },
        {
          id: "guest-routine-mop",
          tag: "Indoor Air",
          title: "Wet-mop floors & damp-wipe sills instead of dry sweeping",
          summary: `Prevents settled PM2.5 (${pm25} µg/m³ outdoors) and fine road dust from lofting back into breathing zone.`,
          impact: "-35% dust resuspension"
        },
        {
          id: "guest-routine-mask",
          tag: "Commute Shield",
          title: aqi != null && aqi > 150
            ? `Wear an N95/FFP2 respirator outdoors today (AQI ${aqi})`
            : `Keep an N95 mask handy near heavy traffic corridors`,
          summary: "Cloth and loose surgical masks leak most fine combustion soot when AQI exceeds 100.",
          impact: ">90% PM2.5 filtration"
        },
        {
          id: "guest-routine-kitchen",
          tag: "Clean Cooking",
          title: "Cover pots with lids & turn on kitchen exhaust while cooking",
          summary: "Contains indoor NO₂ peaks and ultrafine cooking aerosols inside small apartments.",
          impact: "-38% kitchen aerosols"
        }
      ];
    }

    const p = profile || {};
    const cModes = (Array.isArray(p.commuteModes) && p.commuteModes.length > 0 ? p.commuteModes : p.commute) || ["Commute"];
    const cTime = (Array.isArray(p.commuteTiming) ? p.commuteTiming : []).join(", ") || "Morning 7–10 AM";
    const health = (Array.isArray(p.healthConditions) ? p.healthConditions : []).filter(function (h) { return h !== "None of the above"; });
    const outAct = (Array.isArray(p.outdoorRoutines) ? p.outdoorRoutines : []).filter(function (o) { return o !== "Mostly Indoors"; });
    const elecTier = p.dailyElectricityTier || "5-12 kWh/day";
    const fuelTier = p.dailyFuelTier || "Light <1L/day";
    const appliances = Array.isArray(p.appliances) ? p.appliances : [];

    const items = [];

    // 1. Commute timing + mode routine
    const openCommute = cModes.find(function (m) { return /two-wheeler|walk|cycl|bus|auto/i.test(m); });
    items.push({
      id: "pers-routine-commute",
      tag: cTime.split(",")[0] + " Commute",
      title: openCommute
        ? `Wear fitted N95 respirator & wrap eyewear on your ${openCommute} ride (${cTime})`
        : `Set Car/Metro cabin AC strictly to closed Recirculate during ${cTime}`,
      summary: `${locName} is at AQI ${aqi != null ? aqi : "—"}. Open transit exposure during rush windows concentrates ultrafine tailpipe soot.`,
      impact: openCommute ? "-92% commute PM2.5" : "-65% in-cabin NO₂"
    });

    // 2. Outdoor activity shift
    if (outAct.length > 0) {
      items.push({
        id: "pers-routine-outdoor",
        tag: "Outdoor Schedule",
        title: aqi != null && aqi <= 75
          ? `Great conditions for your ${outAct[0]} — prefer tree-lined paths away from arterials`
          : `Shift ${outAct[0]} into ${locName}'s cleanest window (${cleanWin})`,
        summary: `Preferred window: ${p.preferredOutdoorWindow || "Flexible"}. Shifting exercise away from inversion lock avoids deep-lung soot intake.`,
        impact: "-34% inhaled dose"
      });
    }

    // 3. Health / sensitive groups indoor seal
    const hasHepa = appliances.indexOf("Air Purifier") >= 0;
    items.push({
      id: "pers-routine-health",
      tag: health.length > 0 ? "Health Shield" : "Bedroom Seal",
      title: health.length > 0
        ? `Seal bedroom drafts & keep quick-relief/saline kit ready (${health[0].split(" / ")[0]})`
        : hasHepa
          ? "Seal door gaps at dusk & switch Air Purifier to Sleep/Auto"
          : "Place damp towel draft seal under bedroom doors before sleep",
      summary: health.length > 0
        ? `Calibrated for ${health.join(", ")}${p.hasChildrenUnder12 || p.hasSeniorsOver60 ? " & sensitive family members" : ""}. Stops night inversion seepage.`
        : `Blocks overnight outdoor PM2.5 infiltration (${pm25} µg/m³ outside) across closed rooms.`,
      impact: hasHepa ? "-50% night PM2.5" : "-32% infiltration"
    });

    // 4. Electricity micro-habit tied to tier & appliances
    items.push({
      id: "pers-routine-electricity",
      tag: elecTier + " Energy",
      title: appliances.indexOf("ACs") >= 0
        ? "Clean split-AC mesh filters & lock thermostat at 24–25°C recirculate"
        : appliances.indexOf("Electric Geyser") >= 0
          ? "Switch Electric Geyser & standby heaters off right after heated water ready"
          : "Cut overnight standby plugs & dust ceiling fan blades weekly",
      summary: `Based on your ${elecTier} usage tier${appliances.length ? " (" + appliances.join(", ") + ")" : ""}. Lowers peak regional coal/thermal grid soot.`,
      impact: "~1.2 kg CO₂e saved/day"
    });

    // 5. Fuel consumption micro-habit
    if (fuelTier !== "None / EV") {
      items.push({
        id: "pers-routine-fuel",
        tag: fuelTier + " Fuel",
        title: `Turn engine off at >30s signals & batch errands using ${(p.fuelTypes || ["fuel"])[0]}`,
        summary: `Cold starts and idling spike hyper-local PM2.5 around residential gates and school pickups.`,
        impact: "~1.8 kg CO₂ avoided"
      });
    }

    return items;
  }

  function getCuratedArticles(city, t, profile, isPersonalized) {
    const aqi = t && t.aqi != null ? t.aqi : 156;
    const pm25 = t && t.pm25 != null ? t.pm25 : 35;
    const locName = (city && (city.shortName || city.name)) || "your city";
    const cleanWin = (t && t.cleanWindowRange && !t.cleanWindowRange.includes("Syncing")) ? t.cleanWindowRange : "1:00 PM – 4:00 PM";

    if (!isPersonalized) {
      return [
        {
          id: "art-gen-pm25-pm10",
          tag: "Clean-Air Basics",
          readTime: "3 min read",
          title: "Understanding PM2.5 vs PM10",
          summary: "Why microscopic PM2.5 penetrates deeper than coarse dust and how both shape your US AQI.",
          takeaway: `In ${locName} right now, PM2.5 is ${pm25} µg/m³ — fine combustion & secondary soot particles remain airborne longer than coarse PM10 road dust.`,
          sections: [
            { heading: "Size & Lung Penetration", body: "PM10 particles (<10 µm) come from road dust and construction and largely settle in the nose and upper airway. PM2.5 (<2.5 µm) comes from exhaust, biomass burning, and power emissions—it passes straight into alveoli and the bloodstream." },
            { heading: "What It Means Today", body: "Surgical or cloth masks catch some coarse dust but leave gaps around PM2.5. Monitor PM2.5 guides even when visibility looks mildly hazy." }
          ]
        },
        {
          id: "art-gen-inversion",
          tag: "Atmospheric Science",
          readTime: "3 min read",
          title: "How Urban Smog Inversions Trap Pollution",
          summary: "Why morning & evening air feels heaviest and why afternoons briefly clear.",
          takeaway: `Watch for ${locName}'s daytime convective window (${cleanWin}), when sunlight lifts the thermal lid trapping ground emissions.`,
          sections: [
            { heading: "Cool Air Below Warm Lid", body: "After sunset, calm ground air cools quickly underneath warmer air aloft. Because cold dense air cannot rise through a warm ceiling, traffic and cooking plumes stack right at breathing height." },
            { heading: "Using Clean Windows", body: "Open cross-ventilating windows strictly during peak daytime solar mixing rather than opening windows at dusk." }
          ]
        },
        {
          id: "art-gen-masks",
          tag: "Practical Shield",
          readTime: "2 min read",
          title: "Choosing the Right Mask for High AQI",
          summary: "Matching cloth, surgical, and N95/FFP2 respirators to live AQI brackets.",
          takeaway: "Use well-sealed N95/KF94/FFP2 masks above AQI 150; replace once breathing resistance rises or fit loosens.",
          sections: [
            { heading: "Fit Beats Fabric", body: "Even a great filter fails if air leaks around the nose bridge. Pinch the metal nose clip and check cheeks on inhale." },
            { heading: "When to Mask", body: "Sensitive demographics should mask near heavy corridors above AQI 100; everyone benefits outdoors above AQI 150." }
          ]
        },
        {
          id: "art-gen-vent",
          tag: "Home Habits",
          readTime: "2 min read",
          title: "Timing Natural Ventilation Around Peak Traffic",
          summary: "Flush indoor CO₂ without letting morning and rush-hour exhaust inside.",
          takeaway: `Quick 15–20 minute cross-breezes during ${cleanWin} refresh indoor oxygen with minimal soot ingress.`,
          sections: [
            { heading: "Two Rooms, Opposite Sides", body: "Open opposite-facing vents briefly during calm midday dispersion instead of leaving a single roadside window cracked all day." }
          ]
        }
      ];
    }

    const p = profile || {};
    const health = (Array.isArray(p.healthConditions) ? p.healthConditions : []).filter(function (h) { return h !== "None of the above"; });
    const cModes = (Array.isArray(p.commuteModes) && p.commuteModes.length > 0 ? p.commuteModes : p.commute) || ["Daily Commute"];
    const outAct = (Array.isArray(p.outdoorRoutines) ? p.outdoorRoutines : []).filter(function (o) { return o !== "Mostly Indoors"; });
    const elecTier = p.dailyElectricityTier || "5-12 kWh/day";
    const fuelTier = p.dailyFuelTier || "Light <1L/day";
    const articles = [];

    if (health.length > 0 || p.hasChildrenUnder12 || p.hasSeniorsOver60) {
      const condName = health.length > 0 ? health[0] : "Children & Senior Sensitivity";
      articles.push({
        id: "art-pers-health",
        tag: "For Your Health Profile",
        readTime: "4 min read",
        title: `Managing ${condName.split(" / ")[0]} & Cold Allergies During Smog Inversions`,
        summary: `Calibrated for your household sensitivity profile at ${locName} AQI ${aqi}.`,
        takeaway: "Pre-sealing bedroom drafts before evening inversion and keeping bedroom PM2.5 low halves overnight airway irritation.",
        sections: [
          { heading: "Why Night Air Triggers Symptoms", body: `Even if afternoon air loosens around ${cleanWin}, chilled night air pulls fine PM2.5 indoors. Reactive airways respond within hours to overnight soot spikes.` },
          { heading: "Daily Protective Routine", body: "Keep nasal saline mist available post-commute, avoid burning incense/coils indoors, and switch fans/AC vents onto cleaned filters." }
        ]
      });
    }

    const hasTwoWheeler = cModes.some(function (m) { return /two-wheeler|walk|cycl/i.test(m); });
    articles.push({
      id: "art-pers-commute",
      tag: "Commute Protection",
      readTime: "3 min read",
      title: hasTwoWheeler
        ? "Two-Wheeler & Open-Air Smog Protection Guide"
        : `Shielding Your ${cModes[0]} Commute From Roadside NO₂`,
      summary: `Practical strategies for ${(p.commuteTiming || ["Morning"])[0]} travel in ${locName}.`,
      takeaway: hasTwoWheeler
        ? "Helmet-compatible strap N95 respirators + wrap glasses block peak roadside exhaust at traffic stops."
        : "Switching car HVAC from Fresh Air intake to closed Recirculate cuts roadside NO₂ in cabin by ~60%.",
      sections: [
        { heading: "Traffic Light Hotspots", body: "Concentrations within 15 meters of idling diesel vehicles run 2–4x higher than background neighborhood monitors." },
        { heading: "Smarter Timing & Seal", body: "Leave 10 minutes ahead of heavy bottle-necks when feasible and wear snug N95 filtration whenever AQI exceeds 120." }
      ]
    });

    articles.push({
      id: "art-pers-energy",
      tag: "Home Footprint",
      readTime: "3 min read",
      title: "Cutting Home Electricity & Standby Emissions",
      summary: `Micro-adjustments tailored to your ${elecTier} household usage tier.`,
      takeaway: `Trimming peak cooling/heating loads & standby draws on ${(p.appliances || ["home loads"]).join(", ")} saves ~1–2 kg CO₂e/day with zero comfort loss.`,
      sections: [
        { heading: "Cooling & Purifier Synergy", body: "Sealing window gaps lets both ACs and HEPA purifiers draw significantly lower wattage to keep bedrooms clean." },
        { heading: "Hot-Water & Standby Wins", body: "Set geyser timers or turn heating elements off once ready rather than cycling repeatedly all day." }
      ]
    });

    articles.push({
      id: "art-pers-outdoor",
      tag: "Activity Timing",
      readTime: "2 min read",
      title: outAct.length > 0
        ? `Timing ${outAct[0]} Around ${locName}'s Clean Air Window`
        : "Balancing Fresh-Air Ventilation & Particulate Filtration",
      summary: `Using ${cleanWin} dispersion forecasts for safer daily outdoor routines.`,
      takeaway: `Reserving outdoor effort for ${cleanWin} reduces deep-lung PM2.5 exposure by roughly a third.`,
      sections: [
        { heading: "Minute Ventilation Factor", body: "Brisk jogging or cycling increases breathing volume 4–8x compared to sitting, multiplying the inhaled dose if timed during morning inversion." }
      ]
    });

    if (fuelTier !== "None / EV") {
      articles.push({
        id: "art-pers-fuel",
        tag: "Clean Fuel Habits",
        readTime: "2 min read",
        title: `Lowering ${fuelTier} Cold-Start & Cooking NO₂ Plumes`,
        summary: `High-impact habits for ${(p.fuelTypes || ["fuel"]).join(", ")} routines.`,
        takeaway: "Warm engine trip-batching and covered kitchen ventilation prevent concentrated local soot near homes.",
        sections: [
          { heading: "Cold-Start Impact", body: "Short solo trips under 2 km emit disproportionate CO and NO₂ before catalytic converters reach operating temperature." }
        ]
      });
    }

    return articles;
  }

  window.VAYU_RECO = {
    getTailoredActions,
    getDashboardPriorityActions,
    generateAiSuggestions,
    getHeroCoreAdvisory,
    getSuggestiveRoutines,
    getCuratedArticles
  };
})(window);
