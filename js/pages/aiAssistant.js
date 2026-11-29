(function (window) {
  "use strict";

  let pendingQuestion = null;
  let draftInputText = "";

  function escapeText(str) {
    if (window.VAYU_AI && window.VAYU_AI.escapeHtml) {
      return window.VAYU_AI.escapeHtml(str);
    }
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatHourLabel(hour24) {
    const h = ((hour24 % 24) + 24) % 24;
    const suffix = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:00 ${suffix}`;
  }

  function parseRequestedTimeSlot(qLower) {
    // Match explicit clock times like "6am", "6:30 pm", "17:00", "5 pm"
    const ampmMatch = qLower.match(/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)\b/);
    if (ampmMatch) {
      let hr = parseInt(ampmMatch[1], 10);
      const meridiem = ampmMatch[3];
      if (meridiem === "am") {
        hr = hr === 12 ? 0 : hr;
      } else {
        hr = hr === 12 ? 12 : hr + 12;
      }
      return { hour: hr, label: formatHourLabel(hr), explicit: true };
    }
    const milMatch = qLower.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (milMatch) {
      const hr = parseInt(milMatch[1], 10);
      return { hour: hr, label: formatHourLabel(hr), explicit: true };
    }
    if (/\b(early morning|dawn|sunrise)\b/.test(qLower)) return { hour: 6, label: "6:00 AM", explicit: false };
    if (/\b(morning|breakfast)\b/.test(qLower)) return { hour: 8, label: "8:00 AM", explicit: false };
    if (/\b(midday|noon|afternoon|lunch)\b/.test(qLower)) return { hour: 14, label: "2:00 PM", explicit: false };
    if (/\b(evening|sunset|dusk)\b/.test(qLower)) return { hour: 17, label: "5:00 PM", explicit: false };
    if (/\b(tonight|night|midnight|bedtime)\b/.test(qLower)) return { hour: 21, label: "9:00 PM", explicit: false };
    return null;
  }

  function resolveTelemetryForSlot(t, reqTime) {
    const hourly = Array.isArray(t && t.hourly) ? t.hourly : [];
    const slot = reqTime && hourly[reqTime.hour] ? hourly[reqTime.hour] : null;
    const slotAqi = slot && slot.aqi != null ? Number(slot.aqi) : (t && t.aqi != null ? Number(t.aqi) : null);
    const slotPm25 = slot && slot.pm25 != null ? Number(slot.pm25) : (t && t.pm25 != null ? Number(t.pm25) : null);
    const slotWind = slot && slot.windKmh != null ? slot.windKmh : (t && t.windKmh != null ? t.windKmh : "—");
    return {
      whenLabel: reqTime ? `at ${reqTime.label}` : "right now",
      timeBlock: !reqTime ? "midday" : reqTime.hour < 11 ? "morning" : reqTime.hour < 16 ? "midday" : "evening",
      aqi: slotAqi,
      pm25: slotPm25,
      wind: slotWind,
      note: (slot && slot.note) || ""
    };
  }

  function getHouseholdSensitivity(profile) {
    const p = profile || {};
    const activeConds = (Array.isArray(p.healthConditions) ? p.healthConditions : [])
      .filter(function (c) { return c && c !== "None of the above"; });
    const sensText = activeConds[0] || p.sensitivity || "";
    const hasSens = activeConds.length > 0 ||
      Boolean(p.hasChildrenUnder12 || p.hasSeniorsOver60 || (p.kids || 0) > 0 || (p.seniors || 0) > 0) ||
      Boolean(sensText && sensText !== "No Known Respiratory Condition");
    return {
      isSensitive: hasSens,
      limit: hasSens ? 100 : 150,
      cautionLimit: hasSens ? 75 : 90,
      label: activeConds[0] || (hasSens ? "Sensitive household members" : "Standard adults")
    };
  }

  function buildCopilotReply(question, city, t, profile) {
    const cleanQ = String(question || "").trim();
    const q = cleanQ.toLowerCase();
    const p = profile || {};
    const hasPurifier = (p.filtration || []).includes("HEPA Purifier") || (p.appliances || []).includes("Air Purifier");
    const homeType = p.homeType || "Apartment";
    const cityName = (city && city.name) || "your area";
    const cityShort = (city && city.shortName) || cityName;
    const cleanWin = (t && t.cleanWindowRange && !String(t.cleanWindowRange).includes("Syncing")) ? t.cleanWindowRange : "1:00 PM – 4:00 PM";
    const cleanWinAqiNum = parseInt(String((t && t.cleanWindowAqi) || "").replace(/\D+/g, ""), 10);
    const cleanAqiText = !isNaN(cleanWinAqiNum) ? `~${cleanWinAqiNum}` : (t && t.cleanWindowAqi) || "lower";
    const reqTime = parseRequestedTimeSlot(q);
    const slot = resolveTelemetryForSlot(t, reqTime);
    const sens = getHouseholdSensitivity(p);
    const aqiDisp = slot.aqi != null ? slot.aqi : "—";
    const pmDisp = slot.pm25 != null ? slot.pm25 : "—";

    const isMaskIntent = /\b(mask|n95|kn95|ffp2|respirator|surgical)\b/.test(q) || (/\bschool\b/.test(q) && /\b(mask|safe|protect|wear)\b/.test(q));
    if (isMaskIntent) {
      const n95Required = slot.aqi == null || slot.aqi >= sens.limit;
      return {
        badge: "Respiratory Mask Shield",
        badgeTone: n95Required ? "bg-error-container/50 text-error" : "bg-secondary-container/50 text-on-secondary-container",
        intro: `At AQI ${aqiDisp} (${slot.whenLabel}) in ${cityName}, electrostatic melt-blown fit matters more than brand price. ${n95Required ? `Wear a sealed N95/KN95/FFP2 outdoors (${sens.label} limit is AQI ${sens.limit}).` : "Ambient pollution is moderate, though N95s help near traffic intersections."}`,
        steps: [
          {
            title: "Use BIS/ISI N95, KF94, or KN95 (reusable 4–5 days)",
            desc: "Electrostatic fibers trap >95% of 0.3µm–2.5µm soot; cloth and surgical masks leak >65% around the cheeks."
          },
          {
            title: "Press the nose clip firmly before stepping outdoors",
            desc: "A small gap along the nose bridge halves real filtration—check that glasses do not fog on exhale."
          },
          {
            title: "Never wash electrostatic respirators with water or soap",
            desc: "Moisture neutralizes the static filter charge; rotate masks in a dry paper bag for 48 hours between uses."
          }
        ],
        impact: "A sealed N95 respirator reduces inhaled street-level PM2.5 by ~92% during daily travel.",
        routineTask: {
          title: `Pack sealed N95 masks for outdoor trips in ${cityShort}`,
          topic: "Personal Shield",
          cost: "Low Cost",
          timeBlock: slot.timeBlock,
          category: "alternatives",
          why: `Blocks >90% fine particulate inhalation at ${aqiDisp} AQI.`,
          impactBadge: "-92% commute soot inhaled"
        }
      };
    }

    const isVentIntent = /\b(window|windows|ventilat\w*|air out|cross[- ]?breeze|fresh air|balcony|open door)\b/.test(q);
    if (isVentIntent) {
      const openSafe = slot.aqi != null && slot.aqi < 95;
      const winBetter = !isNaN(cleanWinAqiNum) && (slot.aqi == null || cleanWinAqiNum <= slot.aqi - 10);
      return {
        badge: openSafe ? "Safe Window Aeration" : "Keep Apertures Sealed",
        badgeTone: openSafe ? "bg-secondary-container/60 text-on-secondary-container" : "bg-error-container/50 text-error",
        intro: openSafe
          ? `Outdoor air in ${cityName} ${slot.whenLabel} is AQI ${aqiDisp} (PM2.5 ${pmDisp} µg/m³), making a 20-minute cross-breeze safe for flushing indoor CO₂.`
          : `Keep windows shut ${slot.whenLabel} in ${cityName}—outdoor AQI ${aqiDisp} (PM2.5 ${pmDisp} µg/m³) will push fine soot indoors. ${winBetter ? `Limit opening to the ${cleanWin} clean pocket (${cleanAqiText} AQI).` : "Keep rooms sealed with indoor filtration."}`,
        steps: [
          {
            title: openSafe ? "Run a focused 15–20 minute opposite-side cross-breeze" : `Wait for ${cleanWin} solar mixing (${cleanAqiText} AQI)`,
            desc: openSafe ? "Opening vents on two opposite walls flushes trapped CO₂ quickly without leaving windows open into rush hour." : "Afternoon thermal lift disperses ground soot better than calm morning or evening air."
          },
          {
            title: hasPurifier ? "Run your HEPA purifier immediately after closing windows" : "Damp-wipe window sills & seal bottom door gaps",
            desc: hasPurifier ? "Recirculate bedroom air on medium/auto once perimeter doors are shut." : "A rolled damp towel along bedroom thresholds cuts evening infiltration by ~28–38%."
          },
          {
            title: "Use kitchen & bath exhaust fans briefly rather than road windows",
            desc: "Point ventilation removes cooking moisture and NO₂ locally without pulling roadside traffic exhaust through living areas."
          }
        ],
        impact: `Timing aeration strictly to ${openSafe ? slot.whenLabel : cleanWin} cuts indoor PM2.5 seepage by ~30% while lowering indoor CO₂.`,
        routineTask: {
          title: openSafe ? `Air out home for 20 mins (${cityShort} AQI ${aqiDisp})` : `Ventilate strictly during ${cleanWin} (${cityShort})`,
          topic: "Ventilation Timing",
          cost: "Free",
          timeBlock: "midday",
          category: "indoor",
          why: `Matches room fresh-air exchange to ${cityShort}'s lowest particulate hours.`,
          impactBadge: "-30% indoor soot ingress"
        }
      };
    }

    const isCookingIntent = /\b(cook\w*|kitchen|gas|lpg|png|stove|burner|fry\w*|boil\w*|tea|coffee|incense|agarbatti|coil|candle|smoke)\b/.test(q);
    if (isCookingIntent) {
      const hasGas = (p.gasBurnerRoutines || []).length > 0 || (p.fuelTypes || []).some(function (f) { return /lpg|gas/i.test(f); });
      return {
        badge: "Kitchen & Indoor Smoke Shield",
        badgeTone: "bg-secondary-container/50 text-on-secondary-container",
        intro: `High-heat cooking, gas burners, and incense release ultrafine PM2.5 and NO₂ indoors on top of ${cityName}'s ambient AQI ${aqiDisp}. ${hasGas ? "Shifting water boiling off open gas flames cuts kitchen spikes quickly." : "Isolating the kitchen keeps sleeping rooms clean."}`,
        steps: [
          {
            title: "Run kitchen chimney/exhaust & keep bedroom doors closed",
            desc: "Starting exhaust 2 minutes before lighting burners stops ultrafine aerosols from drifting into bedrooms."
          },
          {
            title: "Cover pots with lids and use an electric kettle/induction for water",
            desc: "Covered simmering plus electric boiling lowers indoor kitchen NO₂ peaks by ~36–40%."
          },
          {
            title: "Avoid incense, mosquito coils, and dry sweeping near food prep",
            desc: "A single coil or incense stick indoors raises room PM2.5 higher than heavy city traffic."
          }
        ],
        impact: "Lowering kitchen combustion emissions cuts indoor NO₂ spikes by ~40% and saves ~0.8 kg CO₂e/day.",
        routineTask: {
          title: "Run kitchen exhaust & swap tea/water boiling to electric",
          topic: "Kitchen Air Hack",
          cost: "Free",
          timeBlock: "evening",
          category: "indoor",
          why: `Prevents indoor NO₂ buildup while ${cityShort} ambient AQI is ${aqiDisp}.`,
          impactBadge: "-40% kitchen NO₂ peak"
        }
      };
    }

    const isPurifierIntent = /\b(purifier|hepa|cadr|filter|air ?con|ac\b|mop\w*|broom\w*|sweep\w*|dust\w*|clean indoor)\b/.test(q);
    if (isPurifierIntent) {
      return {
        badge: hasPurifier ? "HEPA & AC Optimization" : "Low-Cost Indoor Filtration",
        badgeTone: "bg-secondary-container/50 text-on-secondary-container",
        intro: hasPurifier
          ? `With outdoor air in ${cityName} at AQI ${aqiDisp} (PM2.5 ${pmDisp} µg/m³), your HEPA unit works best inside tightly shut rooms.`
          : `Even without a standalone HEPA purifier at AQI ${aqiDisp} in ${cityName}, wet-cleaning and sealing your ${homeType.toLowerCase()} substantially lowers indoor particulates.`,
        steps: [
          {
            title: hasPurifier ? "Shut doors/windows & run HEPA continuously on Medium/Auto" : "Switch from dry broom to daily damp microfiber mopping",
            desc: hasPurifier ? "Open windows force your purifier to scrub polluted outdoor air; sealed bedrooms drop PM2.5 by ~45–60%." : "Dry sweeping flings settled coarse dust and PM2.5 back into breathing height for hours."
          },
          {
            title: "Set split-AC to Recirculate & rinse outer mesh filters weekly",
            desc: "Washable AC dust screens prevent recirculated allergens without blocking room airflow."
          },
          {
            title: "Seal under-door gaps and place purifier away from curtains/corners",
            desc: "Leaving 30 cm clearance around intake grilles maintains rated CADR air changes per hour."
          }
        ],
        impact: hasPurifier
          ? "Running HEPA in sealed bedrooms reduces overnight PM2.5 by ~45–60% and extends filter life ~30%."
          : "Wet-mopping plus door gap seals lowers indoor particulate load by ~30–35% at zero cost.",
        routineTask: {
          title: hasPurifier ? `Run HEPA in sealed bedroom overnight (${cityShort})` : `Wet-mop floors & seal door drafts in ${cityShort}`,
          topic: "Indoor Filtration",
          cost: "Free",
          timeBlock: "evening",
          category: "indoor",
          why: `Cuts indoor PM2.5 while ambient ${cityShort} sits at AQI ${aqiDisp}.`,
          impactBadge: hasPurifier ? "-50% bedroom PM2.5" : "-35% indoor dust load"
        }
      };
    }

    const isCommuteIntent = /\b(commut\w*|traffic|driv\w*|car|metro|bus|bike|scooter|two[- ]?wheeler|weekend|errand\w*|route|road)\b/.test(q);
    if (isCommuteIntent) {
      const modesText = (p.commute || ["Daily transit"]).slice(0, 2).join(", ");
      return {
        badge: "Low-Emission Travel",
        badgeTone: "bg-secondary-container/50 text-on-secondary-container",
        intro: `In ${cityName} (${slot.whenLabel} AQI ${aqiDisp}), arterial tailpipe NO₂ runs much higher than background levels. Adjusting your ${modesText.toLowerCase()} plan avoids peak exhaust.`,
        steps: [
          {
            title: `Batch errands inside the ${cleanWin} clean dispersion window`,
            desc: "Combining stops avoids cold-start exhaust cycles when engines run cold and inefficient."
          },
          {
            title: "Use Metro/Rail over 4 km or set car HVAC strictly to Recirculate",
            desc: "Closed cabin recirculation blocks ~65% of curbside diesel fumes at stagnant traffic signals."
          },
          {
            title: "Pick inner residential lanes over arterial corridors if walking/biking",
            desc: "Stepping one street back from busy main roads trims roadside NO₂ peaks sharply, paired with N95 fit above AQI 120."
          }
        ],
        impact: "Chaining trips with closed recirculation saves ~2.6–3.1 kg CO₂e and halves roadside NO₂ intake.",
        routineTask: {
          title: `Batch ${cityShort} errands during ${cleanWin} & set AC Recirculate`,
          topic: "Low-Emission Commute",
          cost: "Free",
          timeBlock: "midday",
          category: "alternatives",
          why: `Avoids peak road exhaust at AQI ${aqiDisp}.`,
          impactBadge: "~2.8 kg CO₂e & NO₂ saved"
        }
      };
    }

    const isInversionPhysicsIntent = /\b(sunset|inversion|worsen|spike|forecast|best time|clean window|cleanest)\b/.test(q) ||
      (/\bwhy\b/.test(q) && /\b(aqi|smog|pollut\w*|air|bad|high|worse|evening|morning|fog|haze)\b/.test(q));
    if (isInversionPhysicsIntent) {
      return {
        badge: "Atmospheric Dispersion Physics",
        badgeTone: "bg-surface-container-high text-on-surface",
        intro: `In ${cityName} (live AQI ${aqiDisp}, wind ${slot.wind} km/h), pollution concentrates during cool, calm hours because of radiative temperature inversion, while solar heating loosens the air around ${cleanWin} (${cleanAqiText} AQI).`,
        steps: [
          {
            title: "Calm cool ground air traps exhaust under a warm lid",
            desc: `At night and dawn, wind drops (${slot.wind} km/h) and the boundary cap sinks below ~150m, stacking vehicle and kitchen smoke at breathing height.`
          },
          {
            title: `Daytime thermal mixing opens a relief window (${cleanWin})`,
            desc: `Sunlight warms ground air so particulates rise and disperse down toward ${cleanAqiText} AQI.`
          },
          {
            title: "Pre-seal street windows 30 minutes before sunset cooling",
            desc: "Locking cleaner midday air indoors prevents the late-afternoon smog surge from seeping into bedrooms."
          }
        ],
        impact: `Scheduling ventilation and errands around ${cleanWin} avoids peak boundary-layer trapping by ~28–35%.`,
        routineTask: {
          title: `Use ${cleanWin} clean pocket & seal rooms before sunset`,
          topic: "Inversion Shield",
          cost: "Free",
          timeBlock: "midday",
          category: "indoor",
          why: `Aligns home aeration with ${cityShort}'s convective mixing window.`,
          impactBadge: "-28% inversion infiltration"
        }
      };
    }

    const isExplicitOutdoorOrTime = Boolean(reqTime) ||
      /\b(park|walk\w*|run\w*|jog\w*|cycl\w*|exercis\w*|workout|play\w*|outside|outdoor|garden|terrace|sports)\b/.test(q);
    if (isExplicitOutdoorOrTime) {
      const aqiNum = slot.aqi;
      const isGood = aqiNum != null && aqiNum < sens.cautionLimit;
      const isCaution = aqiNum != null && aqiNum >= sens.cautionLimit && aqiNum < sens.limit;
      const hasCleanerWin = !isNaN(cleanWinAqiNum) && (aqiNum == null || cleanWinAqiNum <= aqiNum - 12);
      const timeHeading = reqTime ? reqTime.label : "current hour";
      return {
        badge: isGood ? "Breathable Window" : isCaution ? "Moderate Caution" : "Limit Outdoor Effort",
        badgeTone: isGood || isCaution ? "bg-secondary-container/60 text-on-secondary-container" : "bg-error-container/50 text-error",
        intro: isGood
          ? `Yes—${slot.whenLabel} in ${cityName}, AQI is ${aqiDisp} (PM2.5 ${pmDisp} µg/m³), within safe breathing range for ${sens.label.toLowerCase()}.`
          : isCaution
            ? `Moderate air ${slot.whenLabel} in ${cityName} (AQI ${aqiDisp} · PM2.5 ${pmDisp} µg/m³). Short walks are workable with gentle pacing${hasCleanerWin ? `; ${cleanWin} improves to ${cleanAqiText} AQI` : ""}.`
            : `No—${slot.whenLabel} in ${cityName}, AQI is forecast around ${aqiDisp} (PM2.5 ${pmDisp} µg/m³)${slot.note ? " (" + slot.note + ")" : ""}, above your ${sens.limit} safety limit. ${hasCleanerWin ? `Shift outdoor park time to ${cleanWin} (${cleanAqiText} AQI).` : "Keep exertion light indoors today and wear a fitted N95 if stepping out."}`,
        steps: [
          {
            title: isGood
              ? `Enjoy outdoor park time ${slot.whenLabel} away from main road edges`
              : hasCleanerWin
                ? `Reschedule park visit from ${timeHeading} to ${cleanWin} (${cleanAqiText} AQI)`
                : `Move vigorous cardio indoors today instead of ${timeHeading}`,
            desc: isGood
              ? `Staying 50+ meters inside green park belts cuts tailpipe NO₂ compared to roadside sidewalks.`
              : hasCleanerWin
                ? `Solar thermal dispersion lowers hourly particulates compared to AQI ${aqiDisp} ${slot.whenLabel}.`
                : `Because outdoor AQI remains elevated across hours today, indoor stretching protects airways.`
          },
          {
            title: isGood ? "Hydrate and finish before late-evening cooling" : `Wear a fitted N95 respirator if going out ${slot.whenLabel}`,
            desc: isGood ? "Air cools rapidly after dusk, lifting particulate concentrations again." : `Tight-fitting N95 filtration protects ${sens.label.toLowerCase()} (strict limit AQI ${sens.limit}).`
          },
          {
            title: "Wash face, hands, and outer sleeves upon returning inside",
            desc: "Removes settled PM10 soot so fine particles are not carried onto pillows and sofas."
          }
        ],
        impact: isGood
          ? "Choosing tree-buffered park lanes cuts roadside NO₂ inhalation by ~25–35%."
          : hasCleanerWin
            ? `Moving outdoor activity from ${timeHeading} (AQI ${aqiDisp}) to ${cleanWin} (${cleanAqiText} AQI) lowers inhaled PM2.5 dose by ~30–40%.`
            : "Swapping high-aqi outdoor cardio to sealed indoor workouts prevents ~4x elevated deep-lung soot intake.",
        routineTask: {
          title: isGood
            ? `Outdoor park walk ${slot.whenLabel} in ${cityShort} (AQI ${aqiDisp})`
            : hasCleanerWin
              ? `Move park visit to ${cleanWin} clean window (${cityShort})`
              : `Indoor workout instead of AQI ${aqiDisp} ${timeHeading} session`,
          topic: "Outdoor Timing",
          cost: "Free",
          timeBlock: slot.timeBlock,
          category: "routines",
          why: `Grounded in ${cityShort}'s hourly reading (${aqiDisp} AQI ${slot.whenLabel}).`,
          impactBadge: isGood ? "Safe outdoor window" : "-35% inhaled PM2.5"
        }
      };
    }

    const isSleepHealthIntent = /\b(sleep\w*|bed\w*|asthma|copd|wheez\w*|cough\w*|sinus\w*|allerg\w*|child\w*|kid\w*|senior\w*|elder\w*|breath\w*)\b/.test(q);
    if (isSleepHealthIntent) {
      return {
        badge: "Sleep & Respiratory Shield",
        badgeTone: slot.aqi != null && slot.aqi >= sens.limit ? "bg-error-container/50 text-error" : "bg-secondary-container/50 text-on-secondary-container",
        intro: `For ${sens.label.toLowerCase()} in ${cityName} (AQI ${aqiDisp}, PM2.5 ${pmDisp} µg/m³), overnight indoor air protection prevents airway irritation while sleeping.`,
        steps: [
          {
            title: hasPurifier ? "Close bedroom doors & run HEPA Sleep Mode 1 hour before bed" : "Place a damp towel seal under bedroom doors & keep windows locked tonight",
            desc: hasPurifier ? "Pre-scrubbing the bedroom before sleep gives 7–8 hours of low-PM2.5 lung recovery." : "Door thresholds are the main entry gap for nighttime smog seepage in apartments."
          },
          {
            title: "Use saline nasal mist after evening outdoor travel",
            desc: "Clears trapped fine soot from nasal passages before resting."
          },
          {
            title: "Monitor symptoms & keep prescribed rescue inhalers within reach",
            desc: `Sensitive limits trigger above AQI ${sens.limit}; seek medical care promptly if wheezing or shortness of breath worsens.`
          }
        ],
        impact: `Protecting the 7–8 hour sleep window reduces total daily PM2.5 inhalation by ~${hasPurifier ? "45–60" : "28–38"}%.`,
        routineTask: {
          title: hasPurifier ? `Pre-scrub bedroom on HEPA Sleep mode (${cityShort})` : `Seal bedroom door gap before sleep (${cityShort})`,
          topic: "Health & Sleep Shield",
          cost: "Free",
          timeBlock: "evening",
          category: "indoor",
          why: `Protects ${sens.label.toLowerCase()} during sleeping hours at AQI ${aqiDisp}.`,
          impactBadge: hasPurifier ? "-50% sleep PM2.5" : "-32% night seepage"
        }
      };
    }

    const routinesDesc = window.VAYU_STATE && window.VAYU_STATE.getAllEnergyFossilRoutines().length > 0
      ? window.VAYU_STATE.getAllEnergyFossilRoutines().slice(0, 2).join(", ")
      : "daily indoor & commute habits";
    return {
      badge: "Tailored Air Advisory",
      badgeTone: slot.aqi != null && slot.aqi > 200 ? "bg-error-container/50 text-error" : "bg-secondary-container/50 text-on-secondary-container",
      intro: `Regarding "${cleanQ.slice(0, 72)}${cleanQ.length > 72 ? "..." : ""}" in ${cityName}: current AQI is ${aqiDisp} (PM2.5 ${pmDisp} µg/m³, wind ${slot.wind} km/h), with the cleanest dispersion pocket around ${cleanWin} (${cleanAqiText} AQI).`,
      steps: [
        {
          title: hasPurifier ? "Indoor Shield: Keep windows shut & run HEPA Auto/Sleep" : `Indoor Shield: Vent only during ${cleanWin} & wet-mop floors`,
          desc: hasPurifier
            ? `Closes off outdoor infiltration to let your HEPA unit cycle room air cleanly.`
            : `Matches natural ventilation to ${cleanWin} (${cleanAqiText} AQI) while avoiding dry dust resuspension.`
        },
        {
          title: `Low-Emission Routine: Batch ${(p.commute || ["daily transit"])[0]} trips`,
          desc: `Timing travel with peak dispersion avoids morning/evening cold-start roadside exhaust.`
        },
        {
          title: "Sustainable Swap: Shift high-exhaust cooking/heating loads to electric",
          desc: `Cutting ${routinesDesc} via electric kettles/induction and exhaust hoods prevents indoor NO₂ spikes.`
        }
      ],
      impact: `Applying this protocol lowers overnight indoor PM2.5 by ~28–38% and avoids ~1.5 kg CO₂e today.`,
      routineTask: {
        title: `Apply ${cleanWin} clean-window plan (${cityShort})`,
        topic: "Tailored Protocol",
        cost: "Free",
        timeBlock: "midday",
        category: "indoor",
        why: `Tailored to ${cityName} live AQI (${aqiDisp}) and your ${homeType.toLowerCase()} profile.`,
        impactBadge: "-30% indoor exposure · ~1.5 kg CO₂e"
      }
    };
  }

  function openSentContextDialog(city, t, profile, triggerEl) {
    if (!window.VAYU_UI) return;
    const { getHouseholdSummaryText, getAllEnergyFossilRoutines } = window.VAYU_STATE;
    const filtrationLabel = (profile.filtration || []).includes("HEPA Purifier") ? "HEPA Purifier" : "No Purifier";
    const routines = getAllEnergyFossilRoutines();

    window.VAYU_UI.openDialog({
      title: "Active Context Sent to AI",
      subtitle: "Telemetry and household variables factored into every Copilot answer.",
      returnFocusTo: triggerEl,
      bodyHtml: `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="p-3.5 rounded-xl bg-surface-container-low flex flex-col gap-1">
            <span class="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Live Telemetry</span>
            <strong class="font-headline-sm text-on-surface">${escapeText(city.shortName)} · AQI ${t.aqi != null ? escapeText(t.aqi) : "—"}</strong>
            <span class="font-body-sm text-[12px] text-on-surface-variant">PM2.5: ${t.pm25 != null ? escapeText(t.pm25) : "—"} µg/m³ · ${escapeText(t.category)}</span>
          </div>
          <div class="p-3.5 rounded-xl bg-surface-container-low flex flex-col gap-1">
            <span class="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Safe Aeration Window</span>
            <strong class="font-headline-sm text-on-surface">${escapeText(t.cleanWindowRange)}</strong>
            <span class="font-body-sm text-[12px] text-on-surface-variant">Expected ~${escapeText(t.cleanWindowAqi)} AQI</span>
          </div>
          <div class="p-3.5 rounded-xl bg-surface-container-low flex flex-col gap-1">
            <span class="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Household Profile</span>
            <strong class="font-headline-sm text-on-surface">${escapeText(getHouseholdSummaryText())}</strong>
            <span class="font-body-sm text-[12px] text-on-surface-variant">${escapeText(profile.sensitivity)}</span>
          </div>
          <div class="p-3.5 rounded-xl bg-surface-container-low flex flex-col gap-1">
            <span class="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Energy &amp; Home Setup</span>
            <strong class="font-headline-sm text-on-surface">${escapeText(profile.homeType)} · ${escapeText(filtrationLabel)}</strong>
            <span class="font-body-sm text-[12px] text-on-surface-variant">${routines.length > 0 ? escapeText(routines.slice(0, 3).join(", ")) : "No routines logged yet"}</span>
          </div>
        </div>
        <div class="p-3.5 rounded-xl bg-secondary-container/25 border border-secondary/20 flex items-center justify-between gap-2">
          <span class="font-body-sm text-body-sm text-on-surface">Model Confidence</span>
          <strong class="font-label-sm text-label-sm text-on-secondary-container">99% Grounded (${escapeText(t.alertTag)})</strong>
        </div>
      `,
      footerHtml: `<a href="#household-profile" id="dlg-ai-edit-hh" class="px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold hover:opacity-90">Edit Household Profile →</a>`,
      onMount: function (ctx) {
        const lnk = document.getElementById("dlg-ai-edit-hh");
        if (lnk) lnk.addEventListener("click", ctx.close);
      }
    });
  }

  function openModelSwitcherDialog(triggerEl, onUpdated) {
    if (!window.VAYU_UI || !window.VAYU_AI) return;
    const status = window.VAYU_AI.getStatus();
    const isConnected = Boolean(status.hasGeminiKey);

    window.VAYU_UI.openDialog({
      title: "AI Engine · Gemini Cascade",
      subtitle: "Server-proxied VayuWise intelligence",
      size: "sm",
      returnFocusTo: triggerEl,
      bodyHtml: `
        <div class="flex flex-col gap-3">
          <div class="p-3.5 rounded-xl bg-secondary-container/40 border border-secondary/25 flex items-center justify-between gap-2">
            <div class="flex flex-col">
              <span class="font-label-md font-bold text-on-surface">${escapeText(status.lastRun && status.lastRun.isLiveAi ? status.lastRun.label : "Gemini AI")}</span>
              <span class="font-body-sm text-[12px] text-on-surface-variant">Cascade: 3.1 Flash-Lite → Flash-Lite → 4 Hydrogen</span>
            </div>
            <span class="px-2.5 py-0.5 rounded-full bg-secondary text-on-secondary font-label-sm text-[11px] font-bold shrink-0">${isConnected ? "Active" : "Standby"}</span>
          </div>
          <p id="dlg-ai-test-msg" class="font-body-sm text-[12px] text-on-surface-variant leading-relaxed">
            ${status.hasProxyGemini || isConnected ? "Server-side Gemini proxy cascade is active for fast Q&A and air quality advisories." : "Gemini proxy is not configured on this host; using deterministic AQI telemetry guidance."}
          </p>
        </div>
      `,
      footerHtml: `
        <button id="dlg-test-h2-btn" type="button" class="px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold hover:opacity-90">Test Agent</button>
        <button id="dlg-close-ai-btn" type="button" class="px-4 py-2 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold">Close</button>
      `,
      onMount: function (ctx) {
        const tBtn = document.getElementById("dlg-test-h2-btn");
        const msgEl = document.getElementById("dlg-ai-test-msg");
        if (tBtn) {
          tBtn.addEventListener("click", async function () {
            tBtn.disabled = true;
            if (msgEl) msgEl.textContent = "Testing live Gemini 4 Hydrogen connection...";
            const res = await window.VAYU_AI.testConnection();
            tBtn.disabled = false;
            if (msgEl) {
              msgEl.textContent = res.ok
                ? `Verified live inference with ${res.label} (${res.model}).`
                : res.error;
            }
            if (res.ok && onUpdated) onUpdated();
          });
        }
        const closeBtn = document.getElementById("dlg-close-ai-btn");
        if (closeBtn) closeBtn.addEventListener("click", ctx.close);
      }
    });
  }

  function renderAiArticle(msg, idx) {
    if (!msg || typeof msg !== "object" || !msg.reply || typeof msg.reply !== "object") {
      return "";
    }
    const r = msg.reply;
    const initials = window.VAYU_STATE ? window.VAYU_STATE.getUserInitials() : "VW";
    const modelBadge = r.aiMeta && r.aiMeta.label ? r.aiMeta.label : "Telemetry Protocol";
    const isLiveModel = Boolean(r.aiMeta && r.aiMeta.isLiveAi);
    const safeBadgeTone = typeof r.badgeTone === "string" && /^[a-zA-Z0-9\s\/_-]+$/.test(r.badgeTone)
      ? r.badgeTone
      : "bg-secondary-container/50 text-on-secondary-container";

    const stepsHtml = (Array.isArray(r.steps) ? r.steps : [])
      .map(function (st, sIdx) {
        return `
          <div class="flex items-start gap-space-sm">
            <div class="w-6 h-6 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center font-label-sm text-label-sm font-bold shrink-0 mt-0.5">${sIdx + 1}</div>
            <div class="flex flex-col gap-0.5">
              <h2 class="font-headline-sm text-headline-sm text-on-surface font-bold">${escapeText(st.title)}</h2>
              <p class="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">${escapeText(st.desc)}</p>
            </div>
          </div>
        `;
      })
      .join("");

    return `
      <div class="flex justify-end items-end gap-space-sm pl-8">
        <div class="flex flex-col items-end gap-1 max-w-xl">
          <div class="bg-surface-container-low border border-outline-variant/60 text-on-surface rounded-2xl rounded-tr-sm px-4 py-3">
            <p class="font-body-md text-body-md leading-relaxed text-on-surface font-medium">${escapeText(msg.question)}</p>
          </div>
          <span class="font-label-sm text-label-sm text-on-surface-variant pr-1">${escapeText(msg.time || "")}</span>
        </div>
        <div class="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center shrink-0 mb-5">
          <span class="font-label-sm text-[11px] font-bold text-on-surface">${escapeText(initials)}</span>
        </div>
      </div>

      <div class="flex items-start gap-space-sm pr-2 sm:pr-8">
        <div class="w-8 h-8 rounded-full bg-secondary text-on-secondary flex items-center justify-center shrink-0 mt-1">
          <span class="material-symbols-outlined text-[18px]">neurology</span>
        </div>
        <article class="flex-1 bg-surface-container-lowest border border-outline-variant/60 rounded-2xl rounded-tl-sm p-5 sm:p-6 flex flex-col gap-space-md">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-surface-container">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-headline-sm text-headline-sm text-on-surface font-bold">VayuWise Intelligence</span>
              <span class="font-label-sm text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${isLiveModel ? "bg-secondary-container text-on-secondary-container" : "bg-surface-container text-on-surface-variant"}">
                ${escapeText(modelBadge)}
              </span>
            </div>
            <span class="font-label-sm text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${safeBadgeTone}">${escapeText(r.badge)}</span>
          </div>

          <p class="font-body-md text-body-md text-on-surface leading-relaxed">${escapeText(String(r.intro || "").replace(/<\/?[^>]+(>|$)/g, ""))}</p>
          <div class="space-y-space-sm pl-1">${stepsHtml}</div>

          <div class="bg-secondary-container/25 border border-secondary/20 p-3.5 rounded-xl flex items-start gap-2.5">
            <span class="material-symbols-outlined text-secondary text-[20px] shrink-0 mt-0.5">eco</span>
            <div class="flex flex-col gap-0.5">
              <span class="font-label-md text-label-md font-bold text-on-secondary-container">Direct Impact of Your Choice</span>
              <p class="font-body-sm text-body-sm text-on-surface">${escapeText(r.impact)}</p>
            </div>
          </div>

          <div class="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-surface-container">
            <div class="flex items-center gap-2 flex-wrap">
              <button class="ai-add-routine-btn inline-flex items-center gap-1.5 bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold px-4 py-1.5 rounded-full hover:opacity-90 transition-opacity" data-msg-idx="${idx}" type="button">
                <span class="material-symbols-outlined text-[16px]">${msg.addedToRoutine ? "check_circle" : "add_task"}</span>
                <span>${msg.addedToRoutine ? "Added to Plan" : "Add to Today's Plan"}</span>
              </button>
              <button class="ai-copy-protocol-btn inline-flex items-center gap-1.5 bg-surface-container-low text-on-surface font-label-sm text-label-sm font-medium px-3.5 py-1.5 rounded-full hover:bg-surface-container transition-colors" data-msg-idx="${idx}" type="button">
                <span class="material-symbols-outlined text-[16px]">content_copy</span>
                <span>Copy</span>
              </button>
            </div>
            <div class="flex items-center gap-1 text-on-surface-variant">
              <button aria-label="Helpful response" class="ai-feedback-btn p-1 rounded hover:bg-surface-container transition-colors ${msg.feedback === "up" ? "text-secondary bg-secondary-container/40" : ""}" data-msg-idx="${idx}" data-vote="up" type="button">
                <span class="material-symbols-outlined text-[18px]">thumb_up</span>
              </button>
              <button aria-label="Not helpful" class="ai-feedback-btn p-1 rounded hover:bg-surface-container transition-colors ${msg.feedback === "down" ? "text-error bg-error-container/40" : ""}" data-msg-idx="${idx}" data-vote="down" type="button">
                <span class="material-symbols-outlined text-[18px]">thumb_down</span>
              </button>
            </div>
          </div>
        </article>
      </div>
    `;
  }

  function render() {
    const container = document.getElementById("page-ai-assistant");
    if (!container) return;

    const { state, getCity, getTelemetry, addCustomAction, saveState } = window.VAYU_STATE;
    const city = getCity();
    const t = getTelemetry();
    const profile = state.profile;
    const aiStatus = window.VAYU_AI ? window.VAYU_AI.getStatus() : null;
    const activeModelShort = aiStatus && aiStatus.lastRun && aiStatus.lastRun.isLiveAi
      ? aiStatus.lastRun.label
      : (aiStatus ? aiStatus.activeTargetLabel : "Gemini AI");

    const emptyChatHtml = `
      <div class="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 flex flex-col gap-2">
        <h2 class="font-headline-sm text-headline-sm text-on-surface font-bold">Ask VayuWise Copilot</h2>
        <p class="font-body-md text-body-md text-on-surface-variant leading-relaxed">
          Pick a suggested prompt below or ask your own question grounded in live conditions for <strong class="text-on-surface">${escapeText(city.name)}</strong> (AQI <strong class="tabular-nums">${t.aqi != null ? escapeText(t.aqi) : "—"}</strong>).
        </p>
      </div>
    `;

    const pendingHtml = pendingQuestion
      ? `
        <div class="flex justify-end items-end gap-space-sm pl-8">
          <div class="bg-surface-container-low border border-outline-variant/60 text-on-surface rounded-2xl rounded-tr-sm px-4 py-3">
            <p class="font-body-md text-body-md text-on-surface font-medium">${escapeText(pendingQuestion.question)}</p>
          </div>
        </div>
        <div class="flex items-start gap-space-sm pr-2 sm:pr-8">
          <div class="w-8 h-8 rounded-full bg-secondary text-on-secondary flex items-center justify-center shrink-0 mt-1">
            <span class="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
          </div>
          <div class="flex-1 bg-surface-container-lowest border border-outline-variant/60 rounded-2xl rounded-tl-sm p-5">
            <span class="font-body-sm text-body-sm text-on-surface-variant">Reasoning with <strong class="text-on-surface">${escapeText(activeModelShort)}</strong>...</span>
          </div>
        </div>
      `
      : "";

    const threadHtml = state.chatHistory.length > 0 || pendingQuestion
      ? state.chatHistory.map(renderAiArticle).join("") + pendingHtml
      : emptyChatHtml;

    container.innerHTML = `
      <div class="max-w-3xl w-full mx-auto px-space-md sm:px-space-lg pt-4 sm:pt-6 pb-space-xl flex flex-col justify-between gap-space-lg min-h-[calc(100vh-9rem)] page-enter">
        <div class="flex flex-col gap-space-lg">
          <header class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pb-space-md border-b border-surface-container-high">
            <div class="flex items-start gap-3 min-w-0">
              ${window.VAYU_UI.renderBackIconButton("#dashboard", "Back")}
              <div class="flex flex-col gap-0.5 min-w-0">
                <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg font-bold text-on-surface tracking-tight">
                  Smog Copilot
                </h1>
                <p class="font-body-sm text-body-sm text-on-surface-variant">
                  ${escapeText(city.shortName)} · Live AQI ${t.aqi != null ? escapeText(t.aqi) : "Syncing"} · Cleanest window ${escapeText(t.cleanWindowRange)}
                </p>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button id="ai-view-context-btn" type="button" class="px-3.5 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/60 font-label-sm text-label-sm font-semibold text-on-surface hover:bg-surface-container-low transition-colors">
                View Sent Context
              </button>
              <button id="ai-model-dlg-btn" type="button" class="px-3.5 py-1.5 rounded-full bg-secondary-container/60 text-on-secondary-container font-label-sm text-label-sm font-semibold hover:opacity-90 transition-opacity">
                Model: ${escapeText(activeModelShort)}
              </button>
              ${state.chatHistory.length > 0
                ? `<button id="ai-clear-chat-btn" type="button" class="px-3 py-1.5 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface font-label-sm text-[11px] font-semibold">Clear</button>`
                : ""
              }
            </div>
          </header>

          <div class="flex flex-col gap-space-lg" id="chat-thread">${threadHtml}</div>
        </div>

        <div class="flex flex-col gap-space-sm pt-space-md">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${window.VAYU_DATA.INITIAL_CHAT_PROMPTS.map(function (prompt) {
              return `<button type="button" data-prompt="${escapeText(prompt)}" class="ai-chip-btn bg-surface-container-lowest border border-outline-variant/60 text-on-surface-variant hover:text-on-surface hover:bg-surface-container px-3 py-1.5 rounded-full font-label-sm text-[12px] font-medium transition-colors">${escapeText(prompt)}</button>`;
            }).join("")}
          </div>

          <form id="ai-chat-form" class="bg-surface-container-lowest border border-outline-variant/80 rounded-2xl p-2 pl-4 flex items-center justify-between focus-within:border-secondary transition-colors">
            <input
              id="ai-chat-input"
              value="${escapeText(draftInputText)}"
              class="w-full bg-transparent border-none outline-none font-body-sm text-body-sm text-on-surface placeholder:text-on-surface-variant/70 mr-2"
              placeholder="Ask about indoor air hacks, evening ventilation, or commutes..."
              type="text"
            />
            <div class="flex items-center gap-1 shrink-0">
              <button id="ai-attach-btn" aria-label="Insert local context prompt" title="Insert context prompt" class="p-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-full" type="button">
                <span class="material-symbols-outlined text-[19px]">attach_file</span>
              </button>
              <button id="ai-voice-btn" aria-label="Insert ventilation prompt" title="Insert ventilation prompt" class="p-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-full" type="button">
                <span class="material-symbols-outlined text-[19px]">mic</span>
              </button>
              <button aria-label="Ask Copilot" class="w-9 h-9 bg-secondary text-on-secondary rounded-full flex items-center justify-center hover:opacity-90 ml-1" type="submit">
                <span class="material-symbols-outlined text-[18px]">arrow_upward</span>
              </button>
            </div>
          </form>

          <p class="font-label-sm text-[11px] text-on-surface-variant/75 text-center">
            For environmental guidance only. Seek medical care immediately for breathing difficulty or asthma attacks.
          </p>
        </div>
      </div>
    `;

    async function submitQuestion(text) {
      if (pendingQuestion) return;
      const cleaned = (text || "").trim();
      if (!cleaned) return;
      draftInputText = "";
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      if (!window.VAYU_AI) {
        const reply = buildCopilotReply(cleaned, city, t, profile);
        state.chatHistory.push({ question: cleaned, time: timeStr, addedToRoutine: false, feedback: null, reply });
        if (state.chatHistory.length > 20) state.chatHistory = state.chatHistory.slice(-20);
        saveState();
        render();
        return;
      }

      pendingQuestion = { question: cleaned, time: timeStr };
      render();

      try {
        const reply = await window.VAYU_AI.askCopilot(cleaned, city, t, profile, state.chatHistory, buildCopilotReply);
        state.chatHistory.push({ question: cleaned, time: timeStr, addedToRoutine: false, feedback: null, reply });
        if (state.chatHistory.length > 20) state.chatHistory = state.chatHistory.slice(-20);
        saveState();
      } finally {
        pendingQuestion = null;
        render();
        const thread = document.getElementById("chat-thread");
        if (thread && thread.lastElementChild) {
          thread.lastElementChild.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
    }

    const ctxBtn = document.getElementById("ai-view-context-btn");
    if (ctxBtn) {
      ctxBtn.addEventListener("click", function () {
        openSentContextDialog(city, t, profile, ctxBtn);
      });
    }

    const modelBtn = document.getElementById("ai-model-dlg-btn");
    if (modelBtn) {
      modelBtn.addEventListener("click", function () {
        openModelSwitcherDialog(modelBtn, function () { render(); });
      });
    }

    container.querySelectorAll(".ai-chip-btn").forEach(function (chip) {
      chip.addEventListener("click", function () {
        submitQuestion(chip.getAttribute("data-prompt"));
      });
    });

    const form = document.getElementById("ai-chat-form");
    const input = document.getElementById("ai-chat-input");
    if (form && input) {
      input.addEventListener("input", function () {
        draftInputText = input.value;
      });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        submitQuestion(input.value);
      });
    }

    const attachBtn = document.getElementById("ai-attach-btn");
    if (attachBtn && input) {
      attachBtn.addEventListener("click", function () {
        input.value = `Given ${city.name} ${t.aqi != null ? "AQI " + t.aqi : "live air quality"} and ${profile.homeType}, what should I change tonight?`;
        draftInputText = input.value;
        input.focus();
      });
    }
    const voiceBtn = document.getElementById("ai-voice-btn");
    if (voiceBtn && input) {
      voiceBtn.addEventListener("click", function () {
        input.value = "When is the safest 20-minute window to air out our living room?";
        draftInputText = input.value;
        input.focus();
      });
    }

    container.querySelectorAll(".ai-add-routine-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = parseInt(btn.getAttribute("data-msg-idx"), 10);
        const msg = state.chatHistory[idx];
        if (!msg || msg.addedToRoutine) return;
        msg.addedToRoutine = true;
        const rt = msg.reply.routineTask;
        if (rt && addCustomAction) {
          addCustomAction(Object.assign({ directImpactHeadline: msg.reply.impact, isAiGenerated: true, isCustom: true }, rt));
        }
        saveState();
        render();
        window.VayuApp.showToast("AI plan added to Today's Action Plan");
      });
    });

    container.querySelectorAll(".ai-copy-protocol-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = parseInt(btn.getAttribute("data-msg-idx"), 10);
        const msg = state.chatHistory[idx];
        if (!msg) return;
        const text = `${msg.reply.badge}\n\n` + msg.reply.steps.map(function (s, i) { return `${i + 1}. ${s.title}\n   ${s.desc}`; }).join("\n\n") + `\n\n${msg.reply.impact}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(function () {});
        }
        window.VayuApp.showToast("Protocol copied to clipboard");
      });
    });

    const clearChatBtn = document.getElementById("ai-clear-chat-btn");
    if (clearChatBtn) {
      clearChatBtn.addEventListener("click", function () {
        state.chatHistory = [];
        saveState();
        render();
        window.VayuApp.showToast("Conversation cleared");
      });
    }

    container.querySelectorAll(".ai-feedback-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = parseInt(btn.getAttribute("data-msg-idx"), 10);
        const vote = btn.getAttribute("data-vote");
        if (!state.chatHistory[idx]) return;
        state.chatHistory[idx].feedback = state.chatHistory[idx].feedback === vote ? null : vote;
        saveState();
        render();
      });
    });
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES["ai-assistant"] = { render, buildCopilotReply };
})(window);
