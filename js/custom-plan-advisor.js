(function (window) {
  "use strict";

  const U = window.VAYU_UTILS;

  const QUICK_PLANS = [
    { label: "Evening Walk", prompt: "Evening Walk", defaultTime: "18:00", defaultDur: 45, icon: "directions_walk" },
    { label: "Morning Run", prompt: "Morning Run", defaultTime: "06:30", defaultDur: 45, icon: "directions_run" },
    { label: "Cycling", prompt: "Cycling", defaultTime: "17:00", defaultDur: 60, icon: "directions_bike" },
    { label: "Commute", prompt: "Daily Commute", defaultTime: "08:30", defaultDur: 30, icon: "commute" },
    { label: "Kids Park", prompt: "Kids Park Visit", defaultTime: "16:30", defaultDur: 45, icon: "park" }
  ];

  const DURATIONS = [
    { mins: 30, label: "30 min" },
    { mins: 45, label: "45 min" },
    { mins: 60, label: "1 hr" },
    { mins: 90, label: "1.5 hr" }
  ];

  function createEmptyDraft() {
    return {
      id: null,
      activity: "",
      startTime: "18:00",
      durationMins: 45,
      routeStart: "",
      routeEnd: "",
      stage: 1,
      timingEval: null,
      routeEval: null,
      combined: null
    };
  }

  function createDraftFromPlan(plan) {
    if (!plan) return createEmptyDraft();
    return {
      id: plan.id || null,
      activity: plan.activity || "",
      startTime: plan.startTime || "18:00",
      durationMins: plan.durationMins || 45,
      routeStart: plan.routeStart || "",
      routeEnd: plan.routeEnd || "",
      stage: plan.routeEval ? 3 : 2,
      timingEval: plan.timingEval || null,
      routeEval: plan.routeEval || null,
      combined: plan.combined || null
    };
  }

  /** Determine sensitive-group AQI cutoffs from profile conditions and demographics. */
  function getSensitivityContext(state) {
    const st = state || (window.VAYU_STATE && window.VAYU_STATE.state) || {};
    if (!st.user) {
      return {
        isSensitive: false,
        reasons: [],
        cautionThreshold: 91,
        avoidThreshold: 150,
        badgeNote: "Standard US AQI / WHO thresholds"
      };
    }

    const p = st.profile || {};
    const activeConds = Array.isArray(p.healthConditions)
      ? p.healthConditions.filter(function (c) { return c && c !== "None of the above"; })
      : [];
    if (activeConds.length === 0 && p.sensitivity && p.sensitivity !== "No Known Respiratory Condition") {
      activeConds.push(p.sensitivity);
    }

    const reasons = activeConds.slice();
    if (p.hasChildrenUnder12 || (p.kids || 0) > 0) reasons.push("Children <12");
    if (p.hasSeniorsOver60 || (p.seniors || 0) > 0) reasons.push("Seniors 60+");

    const isSensitive = reasons.length > 0;
    return {
      isSensitive,
      reasons,
      cautionThreshold: isSensitive ? 76 : 91,
      avoidThreshold: isSensitive ? 100 : 150,
      badgeNote: isSensitive
        ? `Strict threshold (AQI 100+ · ${reasons.slice(0, 2).join(", ")})`
        : "Personalized standard threshold"
    };
  }

  function findCleanestWindowFromHourly(hourly, currentAqi, telemetry) {
    if (Array.isArray(hourly) && hourly.length > 0) {
      let bestStart = 13;
      let bestAvg = 9999;
      for (let h = 6; h <= 21; h++) {
        const cur = hourly[h];
        const nxt = hourly[(h + 1) % 24];
        if (!cur || cur.aqi == null) continue;
        const avg = nxt && nxt.aqi != null ? Math.round((cur.aqi + nxt.aqi) / 2) : cur.aqi;
        if (avg < bestAvg) {
          bestAvg = avg;
          bestStart = h;
        }
      }
      if (bestAvg < 9999) {
        return {
          range: `${U.formatTime12h(bestStart, 0)} – ${U.formatTime12h((bestStart + 2) % 24, 0)}`,
          aqi: bestAvg,
          startHour: bestStart
        };
      }
    }
    if (telemetry && telemetry.cleanWindowRange && !telemetry.cleanWindowRange.includes("Syncing")) {
      const parsed = parseInt(String(telemetry.cleanWindowAqi || "").replace(/\D+/g, ""), 10);
      return {
        range: telemetry.cleanWindowRange,
        aqi: !isNaN(parsed) ? parsed : Math.max(40, (currentAqi || 110) - 25),
        startHour: typeof telemetry.bestHourIdx === "number" ? telemetry.bestHourIdx : 14
      };
    }
    return null;
  }

  function formatAltWindowText(cleanAlt, slotAqi, sens) {
    if (cleanAlt && cleanAlt.aqi <= slotAqi - 12 && cleanAlt.aqi < sens.avoidThreshold) {
      return ` ${cleanAlt.range} is significantly cleaner at ~AQI ${cleanAlt.aqi}.`;
    }
    if (cleanAlt && cleanAlt.aqi <= slotAqi - 8) {
      return ` ${cleanAlt.range} eases down to ~AQI ${cleanAlt.aqi}.`;
    }
    return slotAqi >= sens.avoidThreshold
      ? " Air stays dense across nearby hours today — consider an indoor swap."
      : "";
  }

  /** Score the breathability and advisory text for a scheduled outdoor time window. */
  function buildTimingVerdict(opts) {
    const parsedTime = U.parseTimeStr(opts.startTime);
    const startDisplay = U.formatTime12h(parsedTime.hr, parsedTime.min);
    const endDisplay = U.formatEndTime12h(parsedTime.hr, parsedTime.min, opts.durationMins);
    const t = opts.telemetry || {};
    const sample = opts.slotSample || null;
    const sens = opts.sensitivity || getSensitivityContext(opts.state);
    const actLower = ((opts.activity || "outdoor activity").trim()).toLowerCase();

    const hourly = Array.isArray(t.hourly) ? t.hourly : [];
    const hrSlot = hourly[parsedTime.hr] || null;
    const slotAqi = sample && sample.aqi != null ? sample.aqi
      : hrSlot && hrSlot.aqi != null ? hrSlot.aqi
        : t.aqi != null ? t.aqi : 110;
    const slotPm25 = sample && sample.pm25 != null ? sample.pm25
      : hrSlot && hrSlot.pm25 != null ? hrSlot.pm25
        : t.pm25 != null ? t.pm25 : 35;

    const cleanAlt = findCleanestWindowFromHourly(hourly, slotAqi, t);
    const isRush = (parsedTime.hr >= 7 && parsedTime.hr <= 10) || (parsedTime.hr >= 17 && parsedTime.hr <= 21);
    const altCleanerText = formatAltWindowText(cleanAlt, slotAqi, sens);
    const sensClause = sens.isSensitive && sens.reasons.length > 0
      ? ` Because your profile lists ${sens.reasons.slice(0, 2).join(" & ")}, VayuWise uses a stricter AQI 100+ threshold.`
      : "";

    let tier = "good";
    let statusTitle = "Breathable · Proper Timing";
    let chipLabel = "Breathable";
    let comment = "";

    const slotWind = sample && sample.windKmh != null ? sample.windKmh : t.windKmh;
    if (slotAqi >= sens.avoidThreshold) {
      tier = "avoid";
      statusTitle = "Dense Pollution — Avoid This Time";
      chipLabel = "Avoid Time";
      const driver = slotPm25 >= 55 ? "elevated fine soot" : isRush ? "rush-hour exhaust trapping" : "elevated particulates";
      comment = `Dense pollution expected at ${startDisplay} (AQI ${slotAqi} · ${driver}, PM2.5 ${slotPm25} µg/m³). Avoid doing your ${actLower} at this time.${altCleanerText}${sensClause}`;
    } else if (slotAqi >= sens.cautionThreshold) {
      tier = "caution";
      statusTitle = "Caution · Suboptimal Timing";
      chipLabel = "Caution";
      const rushHint = isRush
        ? "Evening/morning traffic buildup is lifting roadside NO₂ and fine soot."
        : "Moderate particulate buildup is present in this slot.";
      comment = `${startDisplay} sits in moderate caution territory (AQI ${slotAqi} · PM2.5 ${slotPm25} µg/m³). ${rushHint}${altCleanerText}${sens.isSensitive ? sensClause : ""}`;
    } else {
      const windPhrase = slotWind && slotWind !== "—" ? `with ${slotWind} km/h dispersion` : "with steady air dispersion";
      comment = `${startDisplay} looks breathable (AQI ${slotAqi} · PM2.5 ${slotPm25} µg/m³) ${windPhrase} — good time for your ${actLower}.${sens.isSensitive ? " Safely below your sensitive AQI 100 limit." : ""}`;
    }

    const slotPm10 = sample && sample.pm10 != null ? sample.pm10 : t.pm10;
    const slotNo2 = sample && sample.no2Ppb != null ? sample.no2Ppb : t.no2;
    const slotO3 = sample && sample.o3Ug != null ? sample.o3Ug : t.o3;

    return {
      tier,
      statusTitle,
      chipLabel,
      comment,
      slotAqi,
      slotPm25,
      slotPm10: slotPm10 != null ? slotPm10 : "—",
      slotNo2: slotNo2 != null ? slotNo2 : "—",
      slotO3: slotO3 != null ? slotO3 : "—",
      slotWind: slotWind != null ? slotWind : "—",
      startDisplay,
      endDisplay,
      cleanAlt,
      sensitivityUsed: sens
    };
  }

  /** Combine time-slot evaluation and optional route evaluation into an actionable verdict. */
  function buildCombinedVerdict(timingEval, routeEval) {
    if (!routeEval) {
      return {
        code: timingEval.tier,
        chipLabel: timingEval.chipLabel,
        headline: timingEval.statusTitle,
        actionAdvice: timingEval.tier === "avoid"
          ? "Reschedule to the cleaner window or switch to an indoor routine today (wear an N95 mask if going out)."
          : timingEval.tier === "caution"
            ? "Pace intensity gently and favor shaded inner lanes away from intersections."
            : "Selected time slot looks safe for breathing comfortably."
      };
    }

    const timeAvoid = timingEval.tier === "avoid";
    const routeAvoid = routeEval.routeTier === "avoid";

    if (timeAvoid && routeAvoid) {
      const threshold = timingEval.sensitivityUsed ? timingEval.sensitivityUsed.avoidThreshold : 150;
      const altAlt = timingEval.cleanAlt && timingEval.cleanAlt.aqi <= timingEval.slotAqi - 10 && timingEval.cleanAlt.aqi < threshold
        ? `shift to ${timingEval.cleanAlt.range} along an inner park lane`
        : "move this session indoors today";
      return {
        code: "avoid_both",
        chipLabel: "Avoid Both",
        headline: "Avoid Both This Time & Route",
        actionAdvice: `Both your ${timingEval.startDisplay} timing and "${routeEval.routeLabel}" corridor show heavy pollution exposure. Best choice: ${altAlt} — wear a fitted N95 mask if this trip is unavoidable.`
      };
    }
    if (!timeAvoid && routeAvoid) {
      return {
        code: "avoid_route",
        chipLabel: "Avoid Route",
        headline: "Timing Acceptable — Avoid This Route",
        actionAdvice: `Your ${timingEval.startDisplay} window is workable (${timingEval.slotAqi} AQI), but "${routeEval.routeLabel}" carries dense corridor buildup (Peak AQI ${routeEval.peakAqi} · ${routeEval.maxNo2Ppb} ppb NO₂). Avoid this route — take parallel inner residential streets or a neighborhood park, or wear an N95 mask.`
      };
    }
    if (timeAvoid && !routeAvoid) {
      return {
        code: "avoid_time",
        chipLabel: "Avoid Time",
        headline: "Route Looks Better — Avoid This Time",
        actionAdvice: `"${routeEval.routeLabel}" has lower roadside exhaust density, so keep the route if helpful — just avoid the ${timingEval.startDisplay} slot (AQI ${timingEval.slotAqi}) and shift to ${timingEval.cleanAlt ? timingEval.cleanAlt.range : "the cleanest daytime window"} instead (or wear an N95 mask if fixed).`
      };
    }
    if (routeEval.routeTier === "mixed") {
      return {
        code: "mixed",
        chipLabel: timingEval.tier === "caution" ? "Caution" : "Mixed Route",
        headline: "Mixed Route — Limit Arterial Exposure",
        actionAdvice: `${routeEval.routeComment} Prefer inner park loops or quiet lanes and stay hydrated.`
      };
    }
    if (timingEval.tier === "caution") {
      return {
        code: "caution",
        chipLabel: "Caution",
        headline: "Moderate Air Along Route — Monitor Effort",
        actionAdvice: `"${routeEval.routeLabel}" is relatively steady along the path, though ${timingEval.startDisplay} sits at AQI ${timingEval.slotAqi}. Keep exertion moderate.`
      };
    }
    return {
      code: "breathable",
      chipLabel: "Breathable",
      headline: "Healthy Timing & Breathable Route",
      actionAdvice: `Both ${timingEval.startDisplay} (AQI ${timingEval.slotAqi}) and "${routeEval.routeLabel}" (Avg AQI ${routeEval.avgAqi}) show healthy dispersion and low corridor traffic exhaust.`
    };
  }

  function parseRouteInput(startRaw, endRaw) {
    const s = (startRaw || "").trim();
    const e = (endRaw || "").trim();
    if (!s) return null;
    if (e) return { startText: s, endText: e, displayLabel: `${s} → ${e}`, isPair: true };
    const arrowParts = s.split(/\s*(?:->|→|—>|to)\s*/i).filter(Boolean);
    if (arrowParts.length >= 2) {
      const first = arrowParts[0].trim();
      const rest = arrowParts.slice(1).join(" ").trim();
      return { startText: first, endText: rest, displayLabel: `${first} → ${rest}`, isPair: true };
    }
    return { startText: s, endText: "", displayLabel: s, isPair: false };
  }

  /** Aggregate multi-segment air samples into a single route hazard assessment. */
  function evaluateRouteSamples(samples, parsedRoute, timingEval, sensitivity) {
    const sens = sensitivity || timingEval.sensitivityUsed || getSensitivityContext();
    const peakAqi = Math.max.apply(null, samples.map(function (s) { return s.aqi; }));
    const minAqi = Math.min.apply(null, samples.map(function (s) { return s.aqi; }));
    const avgAqi = Math.round(samples.reduce(function (acc, s) { return acc + s.aqi; }, 0) / samples.length);
    const maxNo2Ppb = Math.max.apply(null, samples.map(function (s) { return s.no2Ppb; }));
    const maxPm25 = Math.max.apply(null, samples.map(function (s) { return s.pm25; }));
    const hasArterial = samples.some(function (s) { return s.roadProfile === "arterial"; });
    const hasPark = samples.some(function (s) { return s.roadProfile === "park"; });
    const sensPrefix = sens.isSensitive && sens.reasons.length > 0
      ? `Adjusted for your saved sensitivity (${sens.reasons[0]}): `
      : "";

    let routeTier = "healthy";
    let routeTitle = "Healthy & Breathable Route";
    let routeComment = `${sensPrefix}"${parsedRoute.displayLabel}" shows balanced air quality across all sampled segments (Avg AQI ${avgAqi} · NO₂ ${maxNo2Ppb} ppb) with low corridor congestion.`;

    if (peakAqi >= sens.avoidThreshold || (hasArterial && maxNo2Ppb >= 35 && peakAqi >= sens.cautionThreshold)) {
      routeTier = "avoid";
      routeTitle = "Dense Pollution — Avoid This Route";
      routeComment = `${sensPrefix}High exposure along "${parsedRoute.displayLabel}" (Peak AQI ${peakAqi} · PM2.5 ${maxPm25} µg/m³ · NO₂ ${maxNo2Ppb} ppb). Avoid this route${hasArterial ? " due to heavy arterial exhaust buildup" : " due to stagnant particle density"} and move toward inner residential streets, a green park, or an indoor space.`;
    } else if (peakAqi >= sens.cautionThreshold || (hasArterial && maxNo2Ppb >= 18) || (peakAqi - minAqi >= 15)) {
      routeTier = "mixed";
      routeTitle = "Mixed Route · Watch Corridor Sections";
      routeComment = hasArterial && hasPark
        ? `${sensPrefix}Mixed exposure: elevated roadside NO₂ (~${maxNo2Ppb} ppb) near the main road stretch vs cleaner dispersion (AQI ${minAqi}) inside the park/inner segment.`
        : `${sensPrefix}Moderate variation along "${parsedRoute.displayLabel}" (Peak AQI ${peakAqi} · NO₂ ${maxNo2Ppb} ppb). Favor inner residential lanes over main junctions to trim traffic exhaust.`;
    }

    return {
      routeLabel: parsedRoute.displayLabel,
      startText: parsedRoute.startText,
      endText: parsedRoute.endText,
      routeTier,
      routeTitle,
      routeComment,
      peakAqi,
      minAqi,
      avgAqi,
      maxNo2Ppb,
      maxPm25,
      segments: samples
    };
  }

  async function evaluateTimingWithLiveTelemetry(opts) {
    const parsedTime = U.parseTimeStr(opts.startTime);
    const sens = getSensitivityContext(opts.state);
    let slotSample = null;
    if (!opts.state.simulateSevereSmog && window.VAYU_LIVE && window.VAYU_LIVE.fetchRouteAirQualitySample) {
      const pts = await window.VAYU_LIVE.fetchRouteAirQualitySample(
        [{ label: opts.city.shortName, shortName: opts.city.shortName, lat: opts.city.lat, lon: opts.city.lon, roadProfile: "local" }],
        parsedTime.floatHour,
        opts.durationMins
      );
      if (Array.isArray(pts) && pts[0]) slotSample = pts[0];
    }

    return buildTimingVerdict({
      activity: opts.activity,
      startTime: parsedTime.inputVal,
      durationMins: opts.durationMins,
      city: opts.city,
      telemetry: opts.telemetry,
      state: opts.state,
      slotSample,
      sensitivity: sens
    });
  }

  function buildRouteSamplePoints(startGeo, endGeo, parsedRoute) {
    if (endGeo) {
      const midProfile = startGeo.roadProfile === "arterial" || endGeo.roadProfile === "arterial"
        ? "arterial"
        : startGeo.roadProfile === "park" && endGeo.roadProfile === "park" ? "park" : "local";
      return [
        { label: "Start", shortName: parsedRoute.startText, lat: startGeo.lat, lon: startGeo.lon, roadProfile: startGeo.roadProfile },
        { label: "Midpoint", shortName: "Mid-route", lat: (startGeo.lat + endGeo.lat) / 2, lon: (startGeo.lon + endGeo.lon) / 2, roadProfile: midProfile },
        { label: "End", shortName: parsedRoute.endText, lat: endGeo.lat, lon: endGeo.lon, roadProfile: endGeo.roadProfile }
      ];
    }
    const delta = 0.0038;
    return [
      { label: "Entry", shortName: `${parsedRoute.startText} Entry`, lat: startGeo.lat + delta, lon: startGeo.lon, roadProfile: startGeo.roadProfile },
      { label: "Center", shortName: parsedRoute.startText, lat: startGeo.lat, lon: startGeo.lon, roadProfile: startGeo.roadProfile },
      { label: "Return Loop", shortName: `${parsedRoute.startText} Loop`, lat: startGeo.lat - delta, lon: startGeo.lon + delta * 0.7, roadProfile: startGeo.roadProfile }
    ];
  }

  function buildFallbackSamples(samplePoints, opts) {
    const telemetry = opts.telemetry || {};
    const baseAqi = opts.timingEval ? opts.timingEval.slotAqi : (telemetry.aqi || 120);
    const baseNo2Ug = telemetry.no2Ug || 24;
    return samplePoints.map(function (pt) {
      const mult = pt.roadProfile === "arterial" ? 1.15 : pt.roadProfile === "park" ? 0.91 : 1.0;
      const no2Mult = pt.roadProfile === "arterial" ? 1.32 : pt.roadProfile === "park" ? 0.78 : 1.0;
      const no2Ug = Math.round(baseNo2Ug * no2Mult);
      return {
        label: pt.label,
        shortName: pt.shortName,
        lat: pt.lat,
        lon: pt.lon,
        roadProfile: pt.roadProfile,
        aqi: Math.max(10, Math.min(500, Math.round(baseAqi * mult))),
        baseAqi,
        pm25: telemetry.pm25 || 35,
        pm10: telemetry.pm10 || 45,
        no2Ppb: Math.round(no2Ug / 1.88),
        no2Ug,
        o3Ug: telemetry.o3 || 40,
        windKmh: telemetry.windKmh || "6.0"
      };
    });
  }

  async function evaluateRouteAndTiming(opts) {
    const parsedTime = U.parseTimeStr(opts.startTime);
    const sens = getSensitivityContext(opts.state);
    const parsedRoute = parseRouteInput(opts.routeStart, opts.routeEnd);
    if (!parsedRoute) return { ok: false, error: "Enter a starting landmark, park, road, or start → end point." };
    if (!window.VAYU_LIVE || !window.VAYU_LIVE.forwardGeocodePlace) {
      return { ok: false, error: "Live geocoding service is still initializing." };
    }

    const startGeo = await window.VAYU_LIVE.forwardGeocodePlace(parsedRoute.startText, opts.city);
    if (!startGeo) {
      return {
        ok: false,
        error: `Could not locate "${parsedRoute.startText}" near ${opts.city.shortName}. Try a well-known park, road, or neighborhood (e.g., "Central Park" or "Sector 1 -> Eco Park").`
      };
    }

    const endGeo = (parsedRoute.isPair && parsedRoute.endText)
      ? await window.VAYU_LIVE.forwardGeocodePlace(parsedRoute.endText, opts.city)
      : null;
    const samplePoints = buildRouteSamplePoints(startGeo, endGeo, parsedRoute);

    let sampled = null;
    if (!opts.state.simulateSevereSmog && window.VAYU_LIVE.fetchRouteAirQualitySample) {
      sampled = await window.VAYU_LIVE.fetchRouteAirQualitySample(samplePoints, parsedTime.floatHour, opts.durationMins);
    }
    if (!Array.isArray(sampled) || sampled.length === 0) {
      sampled = buildFallbackSamples(samplePoints, opts);
    }

    const timingEval = opts.timingEval || buildTimingVerdict({
      activity: opts.activity,
      startTime: parsedTime.inputVal,
      durationMins: opts.durationMins,
      city: opts.city,
      telemetry: opts.telemetry,
      state: opts.state,
      slotSample: sampled[0],
      sensitivity: sens
    });
    const routeEval = evaluateRouteSamples(sampled, parsedRoute, timingEval, sens);
    return { ok: true, timingEval, routeEval, combined: buildCombinedVerdict(timingEval, routeEval) };
  }

  const VERDICT_THEMES = {
    good: {
      pillCls: "bg-secondary/15 text-secondary border border-secondary/35",
      chipCls: "bg-secondary-container/70 text-on-secondary-container border border-secondary/35",
      dotCls: "bg-secondary",
      cardCls: "bg-secondary-container/25 border border-secondary/30",
      icon: "check_circle"
    },
    caution: {
      pillCls: "bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/35",
      chipCls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35",
      dotCls: "bg-amber-500",
      cardCls: "bg-amber-500/10 border border-amber-500/30",
      icon: "warning"
    },
    avoid: {
      pillCls: "bg-error-container/70 text-on-error-container border border-error/40",
      chipCls: "bg-error-container/60 text-on-error-container border border-error/40",
      dotCls: "bg-error",
      cardCls: "bg-error-container/35 border border-error/35",
      icon: "gpp_maybe"
    }
  };

  function getVerdictTheme(code) {
    if (code === "good" || code === "breathable" || code === "healthy") return VERDICT_THEMES.good;
    if (code === "caution" || code === "mixed") return VERDICT_THEMES.caution;
    return VERDICT_THEMES.avoid;
  }

  function buildSavedPlansStripHtml(plans, activePlanId) {
    if (!plans || plans.length === 0) return "";
    const rows = plans.map(function (pl) {
      const code = (pl.combined && pl.combined.code) || (pl.timingEval && pl.timingEval.tier) || "good";
      const chipLabel = (pl.combined && pl.combined.chipLabel) || (pl.timingEval && pl.timingEval.chipLabel) || "Checked";
      const tm = getVerdictTheme(code);
      const isSelected = activePlanId && activePlanId === pl.id;
      const timeTxt = (pl.timingEval && pl.timingEval.startDisplay) || U.parseTimeStr(pl.startTime).inputVal;
      const routeTxt = pl.routeEval ? pl.routeEval.routeLabel : "No route added";
      const summaryTxt = (pl.combined && pl.combined.actionAdvice) || (pl.timingEval && pl.timingEval.comment) || "";

      return `
        <div class="rounded-2xl p-3.5 bg-surface-container-low/80 border ${isSelected ? "border-secondary/60" : "border-outline-variant/45"} flex flex-col gap-2 transition-colors">
          <div class="flex items-start justify-between gap-2">
            <div class="flex flex-col gap-0.5 min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="font-label-md text-[13.5px] font-bold text-on-surface">${U.escapeHtml(pl.activity)}</span>
                <span class="px-2 py-0.5 rounded-full font-label-sm text-[11px] font-bold ${tm.pillCls}">${U.escapeHtml(chipLabel)}</span>
              </div>
              <span class="font-body-sm text-[12px] text-on-surface-variant">
                ${U.escapeHtml(timeTxt)} · ${U.escapeHtml(pl.durationMins || 45)} min · ${U.escapeHtml(routeTxt)}
              </span>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" data-gtask-plan="${U.escapeHtml(pl.id)}" class="cp-gtask-plan-btn px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant/60 hover:border-secondary/60 font-label-sm text-[11px] font-semibold text-secondary transition-colors" title="Add reminder alert to Google Tasks">+ Task</button>
              <button type="button" data-edit-plan="${U.escapeHtml(pl.id)}" class="cp-edit-plan-btn px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant/60 hover:border-secondary/60 font-label-sm text-[11px] font-semibold text-on-surface transition-colors">Edit</button>
              <button type="button" data-del-plan="${U.escapeHtml(pl.id)}" aria-label="Delete ${U.escapeHtml(pl.activity)}" class="cp-del-plan-btn w-7 h-7 rounded-full flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">delete</span>
              </button>
            </div>
          </div>
          ${summaryTxt ? `<p class="font-body-sm text-[12px] text-on-surface-variant leading-relaxed">${U.escapeHtml(summaryTxt)}</p>` : ""}
        </div>
      `;
    }).join("");

    return `
      <div class="flex flex-col gap-2 pt-3 border-t border-surface-container">
        <div class="flex items-center justify-between gap-2">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Saved Custom Plans Today (${plans.length})</span>
        </div>
        <div class="flex flex-col gap-2">${rows}</div>
      </div>
    `;
  }

  function buildStage1FormHtml(draft, city, sens, loadingMsg) {
    const quickChipsHtml = QUICK_PLANS.map(function (qp) {
      const active = draft.activity.trim().toLowerCase() === qp.prompt.toLowerCase();
      return `
        <button type="button" data-qp-prompt="${U.escapeHtml(qp.prompt)}" data-qp-time="${qp.defaultTime}" data-qp-dur="${qp.defaultDur}"
          class="cp-quick-chip inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label-sm text-[12px] font-semibold border transition-colors ${active ? "bg-secondary text-on-secondary border-secondary" : "bg-surface-container-low text-on-surface-variant hover:text-on-surface border-outline-variant/50"}">
          <span class="material-symbols-outlined text-[15px]" aria-hidden="true">${qp.icon}</span>
          <span>${U.escapeHtml(qp.label)}</span>
        </button>
      `;
    }).join("");

    const durationsHtml = DURATIONS.map(function (d) {
      const active = draft.durationMins === d.mins;
      return `
        <button type="button" data-dur-mins="${d.mins}"
          class="cp-dur-btn px-3 py-1.5 rounded-full font-label-sm text-[12px] font-semibold border transition-colors ${active ? "bg-secondary text-on-secondary border-secondary" : "bg-surface-container-low text-on-surface-variant hover:text-on-surface border-outline-variant/50"}">${U.escapeHtml(d.label)}</button>
      `;
    }).join("");

    return `
      <form id="cp-stage1-form" class="flex flex-col gap-3.5 rounded-2xl bg-surface-container-low/75 border border-outline-variant/50 p-4">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-secondary">Step 1 · Plan &amp; Timing</span>
          <span class="font-label-sm text-[11px] text-on-surface-variant">${U.escapeHtml(city.shortName)} · ${U.escapeHtml(sens.badgeNote)}</span>
        </div>
        <div class="flex flex-wrap gap-1.5">${quickChipsHtml}</div>
        <div class="flex flex-col gap-1.5">
          <label for="cp-activity-input" class="font-label-sm text-[11px] uppercase tracking-wider font-semibold text-on-surface-variant">What are you planning?</label>
          <input id="cp-activity-input" type="text" value="${U.escapeHtml(draft.activity)}" placeholder="e.g., Go for an evening walk"
            class="w-full bg-surface-container-lowest border border-outline-variant/65 focus:border-secondary rounded-xl px-3.5 py-2.5 font-body-sm text-body-sm text-on-surface placeholder:text-on-surface-variant/70 outline-none" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="flex flex-col gap-1.5">
            <label for="cp-time-input" class="font-label-sm text-[11px] uppercase tracking-wider font-semibold text-on-surface-variant">Start Time</label>
            <input id="cp-time-input" type="time" value="${U.escapeHtml(U.parseTimeStr(draft.startTime).inputVal)}"
              class="w-full bg-surface-container-lowest border border-outline-variant/65 focus:border-secondary rounded-xl px-3.5 py-2 font-body-sm text-body-sm text-on-surface outline-none tabular-nums" />
          </div>
          <div class="flex flex-col gap-1.5">
            <span class="font-label-sm text-[11px] uppercase tracking-wider font-semibold text-on-surface-variant">Duration</span>
            <div class="flex flex-wrap gap-1.5 pt-0.5">${durationsHtml}</div>
          </div>
        </div>
        <div class="flex items-center justify-between gap-2 pt-1 flex-wrap">
          ${draft.id ? '<button type="button" id="cp-new-draft-btn" class="px-3.5 py-2 rounded-full bg-surface-container-lowest border border-outline-variant/60 text-on-surface-variant hover:text-on-surface font-label-sm text-[12px] font-semibold">+ New Plan</button>' : "<span></span>"}
          <button id="cp-check-timing-btn" type="submit" ${loadingMsg ? "disabled" : ""}
            class="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-bold hover:opacity-90 disabled:opacity-60 transition-opacity">
            <span class="material-symbols-outlined text-[17px]" aria-hidden="true">air</span>
            <span>Check Timing &amp; Air Quality</span>
          </button>
        </div>
      </form>
    `;
  }

  function buildTimingCardHtml(draft, loadingMsg) {
    if (!draft.timingEval) return "";
    const te = draft.timingEval;
    const tm = getVerdictTheme(te.tier);
    const metrics = [
      { label: "PM2.5", val: `${te.slotPm25} µg/m³` },
      { label: "PM10", val: `${te.slotPm10} µg/m³` },
      { label: "NO₂", val: `${te.slotNo2} ppb` },
      { label: "Wind", val: `${te.slotWind} km/h` }
    ];
    const metricCells = metrics.map(function (m) {
      return `
        <div class="rounded-xl bg-surface-container-lowest/75 px-2 py-1.5">
          <span class="block font-label-sm text-[10px] uppercase text-on-surface-variant">${m.label}</span>
          <span class="font-label-sm text-[12px] font-bold text-on-surface tabular-nums">${U.escapeHtml(m.val)}</span>
        </div>
      `;
    }).join("");

    const routePromptHtml = draft.stage >= 2 ? `
      <form id="cp-route-form" class="mt-1 pt-3 border-t border-outline-variant/35 flex flex-col gap-2.5">
        <p class="font-body-sm text-[13px] font-medium text-on-surface leading-snug">
          What's your route for this <strong>${U.escapeHtml((draft.activity || "outdoor plan").toLowerCase())}</strong>? Add your road, park, or start → end point to check if the air along the way is breathable.
        </p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input id="cp-route-start" type="text" value="${U.escapeHtml(draft.routeStart)}" aria-label="Starting park, road, or landmark"
            placeholder="Start / road / park (or Start → End)"
            class="w-full bg-surface-container-lowest border border-outline-variant/65 focus:border-secondary rounded-xl px-3 py-2 font-body-sm text-[13px] text-on-surface placeholder:text-on-surface-variant/70 outline-none" />
          <input id="cp-route-end" type="text" value="${U.escapeHtml(draft.routeEnd)}" aria-label="Destination or loop (optional)"
            placeholder="Destination / Loop (optional)"
            class="w-full bg-surface-container-lowest border border-outline-variant/65 focus:border-secondary rounded-xl px-3 py-2 font-body-sm text-[13px] text-on-surface placeholder:text-on-surface-variant/70 outline-none" />
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button id="cp-skip-route-btn" type="button"
            class="px-3 py-1.5 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-lowest/60 font-label-sm text-[12px] font-semibold transition-colors">Skip route</button>
          <button id="cp-check-route-btn" type="submit" ${loadingMsg ? "disabled" : ""}
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-[12.5px] font-bold hover:opacity-90 disabled:opacity-60 transition-opacity">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">route</span>
            <span>Check Route AQI</span>
          </button>
        </div>
      </form>
    ` : "";

    return `
      <div id="cp-timing-verdict-card" class="rounded-2xl p-4 ${tm.cardCls} flex flex-col gap-3">
        <div class="flex items-start justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-[20px] text-on-surface" aria-hidden="true">${tm.icon}</span>
            <span class="font-headline-sm text-[15px] font-bold text-on-surface">${U.escapeHtml(te.statusTitle)}</span>
          </div>
          <span class="px-2.5 py-0.5 rounded-full font-label-sm text-[11px] font-bold tabular-nums ${tm.pillCls}">
            ${U.escapeHtml(te.startDisplay)} · AQI ${te.slotAqi}
          </span>
        </div>
        <p id="cp-timing-comment" class="font-body-sm text-body-sm text-on-surface leading-relaxed">${U.escapeHtml(te.comment)}</p>
        <div class="grid grid-cols-4 gap-2 text-center">${metricCells}</div>
        ${routePromptHtml}
      </div>
    `;
  }

  function buildRouteCardHtml(draft) {
    if (!draft.routeEval || !draft.combined) return "";
    const combTm = getVerdictTheme(draft.combined.code);
    const segmentCards = draft.routeEval.segments.map(function (seg) {
      const profLabel = seg.roadProfile === "arterial" ? "Main Corridor" : seg.roadProfile === "park" ? "Park / Inner" : "Local Street";
      return `
        <div class="rounded-xl bg-surface-container-lowest/80 border border-outline-variant/40 px-3 py-2 flex flex-col gap-0.5">
          <div class="flex items-center justify-between gap-1">
            <span class="font-label-sm text-[11px] font-bold text-secondary">${U.escapeHtml(seg.label)}</span>
            <span class="font-label-sm text-[10px] text-on-surface-variant">${U.escapeHtml(profLabel)}</span>
          </div>
          <span class="font-label-md text-[13px] font-bold text-on-surface truncate">${U.escapeHtml(seg.shortName)}</span>
          <span class="font-body-sm text-[11.5px] text-on-surface-variant tabular-nums">AQI ${seg.aqi} · PM2.5 ${seg.pm25} · NO₂ ${seg.no2Ppb} ppb</span>
        </div>
      `;
    }).join("");

    const gtaskButton = draft.id ? `
      <div class="flex justify-end pt-1">
        <button id="cp-add-route-gtask-btn" type="button" data-gtask-plan="${U.escapeHtml(draft.id)}"
          class="cp-gtask-plan-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-lowest/90 border border-outline-variant/60 hover:border-secondary/60 font-label-sm text-[11.5px] font-semibold text-on-surface transition-colors">
          <span class="material-symbols-outlined text-[15px] text-secondary" aria-hidden="true">task_alt</span>
          <span>Add Alert to Google Tasks</span>
        </button>
      </div>
    ` : "";

    return `
      <div id="cp-route-verdict-card" class="rounded-2xl p-4 ${combTm.cardCls} flex flex-col gap-3">
        <div class="flex items-start justify-between gap-2 flex-wrap">
          <div class="flex flex-col gap-0.5">
            <span class="font-label-sm text-[11px] uppercase tracking-wider font-bold text-on-surface-variant">Route Breathability Verdict</span>
            <span class="font-headline-sm text-[15px] font-bold text-on-surface">${U.escapeHtml(draft.combined.headline)}</span>
          </div>
          <span class="px-2.5 py-0.5 rounded-full font-label-sm text-[11px] font-bold ${combTm.pillCls}">${U.escapeHtml(draft.combined.chipLabel)}</span>
        </div>
        <p id="cp-combined-advice" class="font-body-sm text-body-sm text-on-surface leading-relaxed">${U.escapeHtml(draft.combined.actionAdvice)}</p>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">${segmentCards}</div>
        ${gtaskButton}
      </div>
    `;
  }

  function persistDraftPlan(ctrl) {
    const city = window.VAYU_STATE.getCity();
    const d = ctrl.draft;
    const saved = window.VAYU_STATE.upsertCustomPlan({
      id: d.id,
      cityId: city.id,
      cityName: city.name,
      activity: d.activity || "Outdoor Plan",
      startTime: U.parseTimeStr(d.startTime).inputVal,
      durationMins: d.durationMins,
      routeStart: d.routeStart,
      routeEnd: d.routeEnd,
      timingEval: d.timingEval,
      routeEval: d.routeEval,
      combined: d.combined
    });
    if (saved) d.id = saved.id;
    if (typeof ctrl.onUpdated === "function") ctrl.onUpdated();
  }

  async function handleStage1Submit(ctrl, actEl, timeEl) {
    const { state, getCity, getTelemetry } = window.VAYU_STATE;
    const chosenAct = ((actEl && actEl.value) || ctrl.draft.activity || "").trim() || "Evening Walk";
    const chosenTime = ((timeEl && timeEl.value) || ctrl.draft.startTime || "18:00").trim();
    ctrl.draft.activity = chosenAct;
    ctrl.draft.startTime = chosenTime;
    ctrl.errorMsg = "";
    ctrl.loadingMsg = `Checking forecasted AQI & dispersion for ${chosenTime}...`;
    ctrl.render();

    const tEval = await evaluateTimingWithLiveTelemetry({
      activity: chosenAct,
      startTime: chosenTime,
      durationMins: ctrl.draft.durationMins,
      city: getCity(),
      telemetry: getTelemetry(),
      state
    });

    ctrl.loadingMsg = "";
    ctrl.draft.timingEval = tEval;
    ctrl.draft.stage = Math.max(2, ctrl.draft.stage);

    if (ctrl.draft.routeStart && ctrl.draft.routeStart.trim()) {
      ctrl.loadingMsg = `Re-checking route exposure for ${chosenTime}...`;
      ctrl.render();
      const rRes = await evaluateRouteAndTiming({
        activity: chosenAct,
        startTime: chosenTime,
        durationMins: ctrl.draft.durationMins,
        routeStart: ctrl.draft.routeStart,
        routeEnd: ctrl.draft.routeEnd,
        timingEval: tEval,
        city: getCity(),
        telemetry: getTelemetry(),
        state
      });
      ctrl.loadingMsg = "";
      if (rRes.ok) {
        ctrl.draft.routeEval = rRes.routeEval;
        ctrl.draft.combined = rRes.combined;
        ctrl.draft.stage = 3;
      }
    } else {
      ctrl.draft.combined = buildCombinedVerdict(tEval, null);
    }

    persistDraftPlan(ctrl);
    ctrl.render();
    const timingEl = document.getElementById("cp-timing-verdict-card");
    if (timingEl) timingEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    const nextInput = document.getElementById("cp-route-start");
    if (nextInput && !ctrl.draft.routeStart) nextInput.focus();
  }

  async function handleRouteSubmit(ctrl, rStartEl, rEndEl) {
    const { state, getCity, getTelemetry } = window.VAYU_STATE;
    const rs = (rStartEl && rStartEl.value ? rStartEl.value : ctrl.draft.routeStart).trim();
    const re = (rEndEl && rEndEl.value ? rEndEl.value : ctrl.draft.routeEnd).trim();
    ctrl.draft.routeStart = rs;
    ctrl.draft.routeEnd = re;
    if (!rs) {
      ctrl.errorMsg = "Enter a park, road, landmark, or Start → End route to check.";
      ctrl.render();
      return;
    }

    ctrl.errorMsg = "";
    ctrl.loadingMsg = `Geocoding route & sampling AQI segments for "${rs}"...`;
    ctrl.render();

    const res = await evaluateRouteAndTiming({
      activity: ctrl.draft.activity || "Outdoor Plan",
      startTime: ctrl.draft.startTime,
      durationMins: ctrl.draft.durationMins,
      routeStart: rs,
      routeEnd: re,
      timingEval: ctrl.draft.timingEval,
      city: getCity(),
      telemetry: getTelemetry(),
      state
    });

    ctrl.loadingMsg = "";
    if (!res.ok) {
      ctrl.errorMsg = res.error || "Unable to sample that route.";
      ctrl.render();
      return;
    }

    ctrl.draft.timingEval = res.timingEval;
    ctrl.draft.routeEval = res.routeEval;
    ctrl.draft.combined = res.combined;
    ctrl.draft.stage = 3;
    persistDraftPlan(ctrl);
    ctrl.render();
    const rVerdictEl = document.getElementById("cp-route-verdict-card");
    if (rVerdictEl) rVerdictEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    window.VayuApp.showToast(`Route analyzed · ${ctrl.draft.combined.chipLabel}`);
  }

  async function handlePlanGoogleTaskSync(ctrl, pid, btn) {
    const { getCity, getCustomPlans } = window.VAYU_STATE;
    const target = getCustomPlans().find(function (p) { return p.id === pid; });
    if (!target || !window.VAYU_TASKS) return;

    btn.disabled = true;
    if (!window.VAYU_TASKS.isConnected()) {
      if (!window.VAYU_DB || !window.VAYU_DB.connectGoogleTasks) {
        btn.disabled = false;
        ctrl.errorMsg = "Google Tasks authorization requires HTTP/HTTPS Firebase Auth hosting.";
        ctrl.render();
        return;
      }
      const authRes = await window.VAYU_DB.connectGoogleTasks();
      if (!authRes || !authRes.ok) {
        btn.disabled = false;
        ctrl.errorMsg = (authRes && authRes.error) || "Google Tasks authorization failed.";
        ctrl.render();
        return;
      }
    }

    try {
      const res = await window.VAYU_TASKS.createTaskForCustomPlan(target, getCity());
      if (res.ok) {
        window.VayuApp.showToast(res.skippedDuplicate ? "Plan alert already synced to Google Tasks" : "Added custom plan alert to Google Tasks");
      } else {
        ctrl.errorMsg = res.error || "Unable to add task.";
      }
    } catch (err) {
      ctrl.errorMsg = err && err.message ? err.message : "Failed to push Google Task.";
    }
    btn.disabled = false;
    ctrl.render();
  }

  function bindSavedPlanButtons(ctrl) {
    const { getCustomPlans, removeCustomPlan } = window.VAYU_STATE;
    const bodyEl = ctrl.ctx.bodyEl;

    bodyEl.querySelectorAll(".cp-edit-plan-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = getCustomPlans().find(function (p) { return p.id === btn.getAttribute("data-edit-plan"); });
        if (!target) return;
        ctrl.draft = createDraftFromPlan(target);
        ctrl.errorMsg = "";
        ctrl.render();
      });
    });

    bodyEl.querySelectorAll(".cp-gtask-plan-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        handlePlanGoogleTaskSync(ctrl, btn.getAttribute("data-gtask-plan"), btn);
      });
    });

    bodyEl.querySelectorAll(".cp-del-plan-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const pid = btn.getAttribute("data-del-plan");
        removeCustomPlan(pid);
        if (ctrl.draft.id === pid) ctrl.draft = createEmptyDraft();
        if (typeof ctrl.onUpdated === "function") ctrl.onUpdated();
        ctrl.render();
        window.VayuApp.showToast("Custom plan removed");
      });
    });
  }

  function bindAdvisorHandlers(ctrl) {
    const bodyEl = ctrl.ctx.bodyEl;
    const actEl = document.getElementById("cp-activity-input");
    const timeEl = document.getElementById("cp-time-input");
    const s1Form = document.getElementById("cp-stage1-form");
    const routeForm = document.getElementById("cp-route-form");
    const rStartEl = document.getElementById("cp-route-start");
    const rEndEl = document.getElementById("cp-route-end");

    if (actEl) actEl.addEventListener("input", function () { ctrl.draft.activity = actEl.value; });
    if (timeEl) timeEl.addEventListener("input", function () { ctrl.draft.startTime = timeEl.value || "18:00"; });
    if (rStartEl) rStartEl.addEventListener("input", function () { ctrl.draft.routeStart = rStartEl.value; });
    if (rEndEl) rEndEl.addEventListener("input", function () { ctrl.draft.routeEnd = rEndEl.value; });

    bodyEl.querySelectorAll(".cp-quick-chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        ctrl.draft.activity = chip.getAttribute("data-qp-prompt") || "";
        ctrl.draft.startTime = chip.getAttribute("data-qp-time") || ctrl.draft.startTime;
        ctrl.draft.durationMins = parseInt(chip.getAttribute("data-qp-dur"), 10) || 45;
        ctrl.errorMsg = "";
        ctrl.render();
        const focusEl = document.getElementById("cp-activity-input");
        if (focusEl) focusEl.focus();
      });
    });

    bodyEl.querySelectorAll(".cp-dur-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        ctrl.draft.durationMins = parseInt(btn.getAttribute("data-dur-mins"), 10) || 45;
        ctrl.render();
      });
    });

    const newDraftBtn = document.getElementById("cp-new-draft-btn");
    if (newDraftBtn) {
      newDraftBtn.addEventListener("click", function () {
        ctrl.draft = createEmptyDraft();
        ctrl.errorMsg = "";
        ctrl.render();
      });
    }

    if (s1Form) {
      s1Form.addEventListener("submit", function (e) {
        e.preventDefault();
        handleStage1Submit(ctrl, actEl, timeEl);
      });
    }

    if (routeForm) {
      routeForm.addEventListener("submit", function (e) {
        e.preventDefault();
        handleRouteSubmit(ctrl, rStartEl, rEndEl);
      });
    }

    const skipBtn = document.getElementById("cp-skip-route-btn");
    if (skipBtn) {
      skipBtn.addEventListener("click", function () {
        ctrl.draft.routeStart = "";
        ctrl.draft.routeEnd = "";
        ctrl.draft.routeEval = null;
        ctrl.draft.combined = buildCombinedVerdict(ctrl.draft.timingEval, null);
        persistDraftPlan(ctrl);
        ctrl.ctx.close();
        window.VayuApp.showToast(`Saved ${ctrl.draft.activity} · ${ctrl.draft.combined.chipLabel}`);
      });
    }

    bindSavedPlanButtons(ctrl);
  }

  /** Open the two-stage Custom Plan & Route AQI Advisor modal. */
  function openAdvisorDialog(options) {
    if (!window.VAYU_UI || !window.VAYU_STATE) return;
    const opts = options || {};
    const { state, getCity, getCustomPlans } = window.VAYU_STATE;
    const city = getCity();
    const sens = getSensitivityContext(state);
    const initialPlan = opts.planId ? getCustomPlans().find(function (p) { return p.id === opts.planId; }) : null;

    const ctrl = {
      ctx: null,
      draft: createDraftFromPlan(initialPlan),
      loadingMsg: "",
      errorMsg: "",
      onUpdated: opts.onUpdated,
      render: function () {
        const curCity = getCity();
        const statusHtml = ctrl.loadingMsg
          ? `<div class="rounded-xl bg-surface-container-low border border-outline-variant/50 px-3.5 py-2.5 flex items-center gap-2 font-body-sm text-body-sm text-on-surface-variant"><span class="material-symbols-outlined text-[18px] text-secondary animate-spin" aria-hidden="true">progress_activity</span><span>${U.escapeHtml(ctrl.loadingMsg)}</span></div>`
          : ctrl.errorMsg
            ? `<div id="cp-error-banner" class="rounded-xl bg-error-container/60 border border-error/40 px-3.5 py-2.5 font-body-sm text-[12.5px] text-on-error-container">${U.escapeHtml(ctrl.errorMsg)}</div>`
            : "";

        ctrl.ctx.setBody(`
          <div class="flex flex-col gap-3.5">
            ${buildStage1FormHtml(ctrl.draft, curCity, sens, ctrl.loadingMsg)}
            ${statusHtml}
            ${buildTimingCardHtml(ctrl.draft, ctrl.loadingMsg)}
            ${buildRouteCardHtml(ctrl.draft)}
            ${buildSavedPlansStripHtml(getCustomPlans(), ctrl.draft.id)}
          </div>
        `);
        bindAdvisorHandlers(ctrl);
      }
    };

    window.VAYU_UI.openDialog({
      title: "Custom Plan & Route AQI Advisor",
      subtitle: `Check outdoor timing & route breathability in ${city.shortName}.`,
      size: "lg",
      returnFocusTo: opts.triggerEl,
      bodyHtml: "<div></div>",
      onMount: function (ctx) {
        ctrl.ctx = ctx;
        ctrl.render();
      }
    });
  }

  /** Re-score all saved custom plans when active city or sensitivity settings change. */
  async function reevaluateAllPlans(onUpdated) {
    if (!window.VAYU_STATE) return;
    const { state, getCity, getTelemetry, saveState } = window.VAYU_STATE;
    const plans = Array.isArray(state.customPlans) ? state.customPlans : [];
    if (plans.length === 0) return;

    const city = getCity();
    const telemetry = getTelemetry();
    const sens = getSensitivityContext(state);
    const updated = [];

    for (let i = 0; i < plans.length; i++) {
      const pl = plans[i];
      const nextTiming = buildTimingVerdict({
        activity: pl.activity,
        startTime: pl.startTime,
        durationMins: pl.durationMins,
        city,
        telemetry,
        state,
        sensitivity: sens
      });

      let nextRoute = pl.routeEval || null;
      if (pl.routeStart && pl.routeStart.trim()) {
        if (pl.cityId !== city.id) {
          const rRes = await evaluateRouteAndTiming({
            activity: pl.activity,
            startTime: pl.startTime,
            durationMins: pl.durationMins,
            routeStart: pl.routeStart,
            routeEnd: pl.routeEnd,
            timingEval: nextTiming,
            city,
            telemetry,
            state
          });
          nextRoute = rRes.ok ? rRes.routeEval : null;
        } else if (nextRoute && Array.isArray(nextRoute.segments) && nextRoute.segments.length > 0) {
          const parsedRoute = parseRouteInput(pl.routeStart, pl.routeEnd) || { displayLabel: pl.routeStart, startText: pl.routeStart, endText: pl.routeEnd || "" };
          nextRoute = evaluateRouteSamples(nextRoute.segments, parsedRoute, nextTiming, sens);
        }
      }

      updated.push(Object.assign({}, pl, {
        cityId: city.id,
        cityName: city.name,
        timingEval: nextTiming,
        routeEval: nextRoute,
        combined: buildCombinedVerdict(nextTiming, nextRoute),
        updatedAtMs: Date.now()
      }));
    }

    state.customPlans = updated;
    saveState();
    if (typeof onUpdated === "function") onUpdated();
  }

  window.VAYU_CUSTOM_PLAN = {
    openAdvisorDialog,
    reevaluateAllPlans,
    getSensitivityContext,
    buildTimingVerdict,
    evaluateRouteSamples,
    buildCombinedVerdict,
    getVerdictTheme
  };
})(window);
