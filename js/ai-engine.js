(function (window) {
  "use strict";

  const AI_PREFS_KEY = "vayuwise_ai_prefs_v1";
  const EXCLUSIVE_MODEL_ID = "gemini-3.1-flash-lite";
  const EXCLUSIVE_MODEL_LABEL = "Gemini AI";
  const REQUEST_TIMEOUT_MS = 24000;
  const MAX_RETRY_ATTEMPTS = 2;

  const MODEL_CATALOG = [
    {
      id: EXCLUSIVE_MODEL_ID,
      label: EXCLUSIVE_MODEL_LABEL,
      shortLabel: EXCLUSIVE_MODEL_LABEL,
      tier: "Live Server Proxy Cascade",
      desc: "Multi-model Gemini AI cascade (3.1 Flash-Lite, Flash-Lite, and 4 Hydrogen) powering VayuWise air briefs, Copilot Q&A & clean-air planning."
    }
  ];

  const CASCADE_MODELS = ["gemini-3.1-flash-lite", "gemini-flash-lite-latest", "gemini-4-hydrogen"];

  const DEFAULT_PREFS = {
    preferredModel: EXCLUSIVE_MODEL_ID,
    providerMode: "server-proxy"
  };

  let lastRunStatus = {
    source: "fallback",
    model: EXCLUSIVE_MODEL_ID,
    label: EXCLUSIVE_MODEL_LABEL,
    isLiveAi: false,
    error: null,
    checkedAt: null
  };

  const briefCache = {};
  const briefInFlight = {};
  let proxyDisabledReason = null;

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadPrefs() {
    try {
      const raw = window.localStorage.getItem(AI_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Object.prototype.hasOwnProperty.call(parsed, "geminiApiKey")) {
          // Scrub any legacy client-side secret from browser storage
          window.localStorage.setItem(AI_PREFS_KEY, JSON.stringify(DEFAULT_PREFS));
        }
      }
    } catch (e) { }
    return Object.assign({}, DEFAULT_PREFS);
  }

  function savePrefs() {
    const next = Object.assign({}, DEFAULT_PREFS);
    try {
      window.localStorage.setItem(AI_PREFS_KEY, JSON.stringify(next));
    } catch (e) { }
    return next;
  }

  let liveProbePromise = null;
  let liveProbeConfigured = null;

  function isProxyConfigured() {
    if (typeof window !== "undefined" && window.location && window.location.protocol === "file:") {
      return false;
    }
    if (liveProbeConfigured === true) {
      return true;
    }
    const caps = typeof window !== "undefined" ? window.VAYU_PROXY_CAPS : null;
    if (caps && typeof caps.gemini === "boolean") {
      return caps.gemini;
    }
    return false;
  }

  function hasLiveCredentials() {
    return isProxyConfigured() && !proxyDisabledReason;
  }

  async function ensureProxyReady() {
    if (proxyDisabledReason) return false;
    if (isProxyConfigured()) return true;
    if (typeof window === "undefined" || !window.location || window.location.protocol === "file:") {
      return false;
    }
    if (/(?:github\.io)$/i.test(window.location.hostname || "") || typeof fetch !== "function") {
      return false;
    }
    if (liveProbeConfigured !== null) return liveProbeConfigured;
    if (!liveProbePromise) {
      liveProbePromise = fetch("/api/gemini?check=1")
        .then(function (r) {
          if (!r.ok) {
            if (r.status === 404 || r.status === 405 || r.status === 501) {
              proxyDisabledReason = "proxy-unavailable";
            }
            liveProbeConfigured = false;
            return false;
          }
          return r.json().then(function (d) {
            liveProbeConfigured = Boolean(d && d.configured);
            return liveProbeConfigured;
          });
        })
        .catch(function () {
          liveProbeConfigured = false;
          return false;
        })
        .finally(function () {
          liveProbePromise = null;
        });
    }
    return liveProbePromise;
  }

  function extractFirstJsonObject(text) {
    const start = text.indexOf("{");
    if (start < 0) return null;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === "\"") {
          inString = false;
        }
        continue;
      }
      if (ch === "\"") {
        inString = true;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0) {
          return text.slice(start, i + 1);
        }
      }
    }
    return null;
  }

  function extractJson(rawText) {
    const cleaned = String(rawText || "")
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch (e) {
      const balanced = extractFirstJsonObject(cleaned);
      if (balanced) {
        return JSON.parse(balanced);
      }
      throw new Error("Gemini AI did not return valid JSON");
    }
  }

  function buildEnvironmentalContext(city, t, profile) {
    const p = profile || {};
    const st = window.VAYU_STATE ? window.VAYU_STATE.state : null;
    const isGuest = !(st && st.user);
    const activeHealth = (Array.isArray(p.healthConditions) ? p.healthConditions : []).filter(function (h) {
      return h && h !== "None of the above";
    });
    const isSensitive = !isGuest && (
      activeHealth.length > 0 ||
      p.hasChildrenUnder12 ||
      p.hasSeniorsOver60 ||
      (p.kids || 0) > 0 ||
      (p.seniors || 0) > 0 ||
      (p.sensitivity && p.sensitivity !== "No Known Respiratory Condition")
    );
    const commuteList = (Array.isArray(p.commuteModes) && p.commuteModes.length > 0 ? p.commuteModes : p.commute) || ["Unspecified"];
    const outdoorList = Array.isArray(p.outdoorRoutines) && p.outdoorRoutines.length > 0
      ? p.outdoorRoutines.join(", ")
      : p.outdoorActivity || "General outdoor timing";

    const hourlyPeek = Array.isArray(t && t.hourly) && t.hourly.length > 0
      ? t.hourly
        .map(function (h) {
          return `${h.full || h.label}:${h.aqi}${h.pm25 != null ? "(PM2.5=" + h.pm25 + ")" : ""}`;
        })
        .join(", ")
      : "Unavailable";

    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const lines = [
      `LOCATION: ${(city && city.name) || "Unknown"} (Station: ${(city && city.station) || "Open-Meteo"})`,
      `CURRENT LOCAL CLOCK TIME: ${nowTime}`,
      `LIVE TELEMETRY (${t && t.isLiveWeb ? "Live Open-Meteo" : "Telemetry"}):`,
      `- US AQI: ${t && t.aqi != null ? t.aqi : "Unknown"} (${(t && t.category) || "Unknown"})`,
      `- PM2.5: ${t && t.pm25 != null ? t.pm25 + " µg/m³" : "Unknown"}, PM10: ${t && t.pm10 != null ? t.pm10 + " µg/m³" : "Unknown"}, NO2: ${t && t.no2 != null ? t.no2 + " ppb" : "Unknown"}`,
      `- CO: ${t && t.co != null ? t.co + " µg/m³" : "—"}, O3: ${t && t.o3 != null ? t.o3 + " µg/m³" : "—"}, SO2: ${t && t.so2 != null ? t.so2 + " µg/m³" : "—"}`,
      `- Wind: ${t && t.windKmh != null ? t.windKmh + " km/h" : "—"}, Temp: ${t && t.tempC != null ? t.tempC + "°C" : "—"}, Humidity: ${t && t.humidity != null ? t.humidity + "%" : "—"}`,
      `- Cleanest Outdoor Window: ${(t && t.cleanWindowRange) || "Afternoon"} (Forecast AQI: ${(t && t.cleanWindowAqi) || "—"})`,
      `- Safe Outdoor Limit For This User: ${isSensitive ? "AQI < 100 (Strict Sensitive Household Limit)" : "AQI < 150 (Standard Outdoor Limit)"}`,
      `- Full 24h Hourly AQI Forecast: ${hourlyPeek}`
    ];

    if (isGuest) {
      lines.push("USER MODE: Guest Session (provide general city-wide clean-air advice).");
    } else {
      lines.push("USER MODE: Personalized Google Profile:");
      lines.push(`- Household Size: ${p.familySizeTier || p.memberCount || "2-3"} (Children <12: ${p.hasChildrenUnder12 ? "Yes" : "No"}, Seniors 60+: ${p.hasSeniorsOver60 ? "Yes" : "No"})`);
      lines.push(`- Daily Electricity: ${p.dailyElectricityTier || "5-12 kWh/day"} | Appliances: ${(p.appliances || p.filtration || []).join(", ") || "Standard"}`);
      lines.push(`- Fuel & Commute: ${p.dailyFuelTier || "Light"} (${(p.fuelTypes || []).join(", ") || "Petrol"}) | Modes: ${commuteList.join(", ")} | Timing: ${(p.commuteTiming || ["Morning"]).join(", ")}`);
      lines.push(`- Outdoor Routines: ${outdoorList} (Preferred: ${p.preferredOutdoorWindow || "Flexible"})`);
      lines.push(`- Respiratory Sensitivity: ${activeHealth.length > 0 ? activeHealth.join(", ") : p.sensitivity || "None"}`);
    }

    return lines.join("\n");
  }

  function delayMs(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function callGeminiHydrogenSingle(systemInstruction, userPrompt) {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch("/api/gemini", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ systemInstruction, userPrompt })
      });

      if (!res.ok) {
        const errText = await res.text().catch(function () { return ""; });
        let cleanMsg = errText.slice(0, 180);
        try {
          const parsedErr = JSON.parse(errText);
          if (parsedErr && parsedErr.error) {
            cleanMsg = typeof parsedErr.error === "string"
              ? parsedErr.error
              : (parsedErr.error.message || "").split("\n")[0].trim();
          }
        } catch (e) { }
        const err = new Error(`Gemini 4 Hydrogen HTTP ${res.status}: ${cleanMsg || "Unavailable"}`);
        err.status = res.status;
        if (res.status === 404 || res.status === 405 || res.status === 501 || res.status === 503 || (res.status === 429 && /PerDay|per day/i.test(errText))) {
          err.noRetry = true;
        }
        throw err;
      }

      const data = await res.json();
      const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      const text = Array.isArray(parts)
        ? parts
          .filter(function (p) { return p && !p.thought && typeof p.text === "string"; })
          .map(function (p) { return p.text; })
          .join("\n")
        : "";
      if (!text.trim()) {
        throw new Error("Empty response from Gemini service");
      }
      return {
        parsed: extractJson(text),
        model: data.vayuModel || EXCLUSIVE_MODEL_ID,
        label: data.vayuModelLabel || EXCLUSIVE_MODEL_LABEL
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async function runAiJson(systemInstruction, userPrompt, opts) {
    const allowProbe = opts && opts.allowProbe;
    const ready = allowProbe ? true : await ensureProxyReady();
    if (!ready) {
      throw new Error("Gemini server proxy is not configured for this host.");
    }

    let lastErr = null;
    for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
      try {
        const result = await callGeminiHydrogenSingle(systemInstruction, userPrompt);
        proxyDisabledReason = null;
        liveProbeConfigured = true;
        lastRunStatus = {
          source: "server-proxy",
          model: result.model,
          label: result.label,
          isLiveAi: true,
          error: null,
          checkedAt: Date.now()
        };
        return {
          parsed: result.parsed,
          model: result.model,
          label: result.label,
          source: "server-proxy"
        };
      } catch (err) {
        lastErr = err;
        const st = err && err.status;
        if (st === 404 || st === 405 || st === 501) {
          proxyDisabledReason = "proxy-unavailable";
        }
        const retryable = !(err && err.noRetry) && (st === 429 || st === 500 || st === 502 || st === 503 || st === 504 || (err && err.name === "AbortError"));
        if (!retryable || attempt === MAX_RETRY_ATTEMPTS) {
          break;
        }
        await delayMs((st === 429 ? 1500 : 700) * attempt);
      }
    }

    lastRunStatus = {
      source: "server-proxy",
      model: EXCLUSIVE_MODEL_ID,
      label: EXCLUSIVE_MODEL_LABEL,
      isLiveAi: false,
      error: lastErr && lastErr.message ? lastErr.message : "Request failed",
      checkedAt: Date.now()
    };
    throw lastErr || new Error("Gemini AI request failed.");
  }

  function sanitizeCopilotReply(raw, city, t, fallbackReply, meta) {
    const r = raw && typeof raw === "object" ? raw : {};
    const validTone =
      t && t.aqi != null && t.aqi > 200
        ? "bg-error-container/50 text-error"
        : "bg-secondary-container/50 text-on-secondary-container";

    const stepsRaw = Array.isArray(r.steps) ? r.steps : [];
    const steps = stepsRaw
      .filter(function (s) { return s && (s.title || s.desc); })
      .slice(0, 4)
      .map(function (s) {
        return {
          title: String(s.title || "Action Step"),
          desc: String(s.desc || "")
        };
      });

    if (steps.length === 0 && fallbackReply && Array.isArray(fallbackReply.steps)) {
      return Object.assign({}, fallbackReply, { aiMeta: meta });
    }

    const rtRaw = r.routineTask && typeof r.routineTask === "object" ? r.routineTask : {};
    const allowedCats = ["indoor", "routines", "alternatives"];
    const allowedBlocks = ["morning", "midday", "evening"];
    const allowedCosts = ["Free", "Low Cost", "Upgrade"];

    const routineTask = {
      title: String(rtRaw.title || (fallbackReply && fallbackReply.routineTask && fallbackReply.routineTask.title) || `Clean-air step for ${city.shortName}`).slice(0, 120),
      topic: String(rtRaw.topic || "AI Tailored Protocol").slice(0, 40),
      cost: allowedCosts.indexOf(rtRaw.cost) >= 0 ? rtRaw.cost : "Free",
      timeBlock: allowedBlocks.indexOf(rtRaw.timeBlock) >= 0 ? rtRaw.timeBlock : "midday",
      category: allowedCats.indexOf(rtRaw.category) >= 0 ? rtRaw.category : "indoor",
      why: String(rtRaw.why || `Generated for ${city.name} live AQI (${t && t.aqi != null ? t.aqi : "live"}).`),
      impactBadge: String(rtRaw.impactBadge || "Measured exposure cut").slice(0, 48)
    };

    const rawIntro = String(r.intro || (fallbackReply && fallbackReply.intro) || "").replace(/<\/?[^>]+(>|$)/g, "").trim();

    return {
      badge: String(r.badge || "Tailored Air Protocol"),
      badgeTone: validTone,
      intro: rawIntro,
      steps,
      impact: String(r.impact || (fallbackReply && fallbackReply.impact) || ""),
      routineTask,
      aiMeta: meta
    };
  }

  async function askCopilot(question, city, t, profile, chatHistory, fallbackFn) {
    const fallbackReply = typeof fallbackFn === "function" ? fallbackFn(question, city, t, profile) : null;
    const proxyReady = await ensureProxyReady();
    if (!proxyReady) {
      return Object.assign({}, fallbackReply, {
        aiMeta: {
          isLiveAi: false,
          source: "fallback",
          model: "telemetry-protocol",
          label: "Telemetry Protocol",
          fallbackReason: "Missing Gemini API key on server."
        }
      });
    }

    const systemInstruction = [
      "You are VayuWise Intelligence, an environmental health & clean-air strategist.",
      "CRITICAL: Directly answer the EXACT question, time of day (e.g. 6:00 AM vs 5:00 PM vs right now), activity, or room asked by the user using the Full 24h Hourly AQI Forecast provided.",
      "Do NOT substitute a different hour or give a generic recycled answer—make every protocol uniquely specific to the user's question and live data.",
      "Prioritize practical Indoor Air Quality Hacks, Low-Emission Daily Routines, and Sustainable Alternatives suited to the user's household profile and live Open-Meteo AQI telemetry.",
      "Always state the concrete quantified direct impact (indoor PM2.5 %, CO2 kg saved, NO2 reduction).",
      "NEVER give emergency medical prescriptions; remind users concisely when outdoor air is hazardous.",
      "Output PLAIN TEXT inside JSON string values (never HTML tags).",
      "Return STRICT JSON matching this exact schema (no markdown fences):",
      "{",
      '  "badge": "Short 2-4 word protocol label",',
      '  "intro": "2 concise sentences directly addressing the question using the user live AQI and profile context.",',
      '  "steps": [',
      '    {"title": "Actionable step 1", "desc": "Concrete why + timing/how"},',
      '    {"title": "Actionable step 2", "desc": "Concrete why + timing/how"},',
      '    {"title": "Actionable step 3", "desc": "Concrete why + timing/how"}',
      "  ],",
      '  "impact": "Single clear sentence quantifying the Direct Impact of choosing this protocol.",',
      '  "routineTask": {',
      '    "title": "Action title <= 85 chars",',
      '    "topic": "Short tag",',
      '    "cost": "Free | Low Cost | Upgrade",',
      '    "timeBlock": "morning | midday | evening",',
      '    "category": "indoor | routines | alternatives",',
      '    "why": "One sentence grounded in live telemetry",',
      '    "impactBadge": "Short metric <= 35 chars"',
      "  }",
      "}"
    ].join("\n");

    const historyText = (chatHistory || [])
      .filter(function (m) {
        return m && m.reply && (!m.reply.aiMeta || m.reply.aiMeta.isLiveAi);
      })
      .slice(-3)
      .map(function (m) {
        const badge = m.reply && m.reply.badge ? m.reply.badge : "";
        return `User: ${m.question}\nAssistant (${badge}): ${m.reply && m.reply.impact ? m.reply.impact : ""}`;
      })
      .join("\n\n");

    const userPrompt = [
      buildEnvironmentalContext(city, t, profile),
      historyText ? `\nRECENT CONVERSATION:\n${historyText}` : "",
      `\nCURRENT USER QUESTION:\n${question}`
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const res = await runAiJson(systemInstruction, userPrompt);
      return sanitizeCopilotReply(res.parsed, city, t, fallbackReply, {
        isLiveAi: true,
        source: res.source,
        model: res.model,
        label: res.label
      });
    } catch (err) {
      return Object.assign({}, fallbackReply, {
        aiMeta: {
          isLiveAi: false,
          source: "fallback",
          model: "telemetry-protocol",
          label: "Telemetry Protocol",
          fallbackReason: err && err.message ? err.message : "Gemini 4 Hydrogen unavailable"
        }
      });
    }
  }

  async function generatePlans(focusQuery, city, t, profile, fallbackPlans) {
    const fallback = Array.isArray(fallbackPlans) ? fallbackPlans : [];
    const proxyReady = await ensureProxyReady();
    if (!proxyReady) {
      return {
        items: fallback,
        aiMeta: {
          isLiveAi: false,
          model: "telemetry-protocol",
          label: "Telemetry Protocol"
        }
      };
    }

    const systemInstruction = [
      "You are VayuWise Environmental Planner powered exclusively by Gemini 4 Hydrogen.",
      "Generate EXACTLY 3 personalized daily clean-air action cards tailored to the live city AQI telemetry, weather, home setup, and energy/commute routines.",
      "Item 1 MUST have category 'indoor' (Indoor Air Quality Hack — highest leverage).",
      "Item 2 MUST have category 'routines' (Low-Emission Daily Routine).",
      "Item 3 MUST have category 'alternatives' (Sustainable Alternative).",
      "Return STRICT JSON matching this schema (no markdown fences):",
      "{",
      '  "plans": [',
      "    {",
      '      "category": "indoor | routines | alternatives",',
      '      "timeBlock": "morning | midday | evening",',
      '      "cost": "Free | Low Cost | Upgrade",',
      '      "topic": "Short 2-3 word label",',
      '      "title": "Specific, immediately actionable step tailored to city & home",',
      '      "why": "1 concise sentence citing live metrics/conditions",',
      '      "directImpactHeadline": "Quantified direct effect headline",',
      '      "directImpactDetail": "Why this helps household health/emissions directly",',
      '      "impactBadge": "Short badge <= 32 chars",',
      '      "co2Kg": 0.8,',
      '      "pm25ReductionPct": 16,',
      '      "cleanAirHrs": 1.5',
      "    }",
      "  ]",
      "}"
    ].join("\n");

    const userPrompt = [
      buildEnvironmentalContext(city, t, profile),
      focusQuery && focusQuery.trim() ? `\nUSER FOCUS REQUEST: "${focusQuery.trim()}"` : "\nUSER FOCUS REQUEST: General daily plan for current conditions."
    ].join("\n");

    try {
      const res = await runAiJson(systemInstruction, userPrompt);
      const list = res.parsed && Array.isArray(res.parsed.plans) ? res.parsed.plans : [];
      if (list.length === 0) throw new Error("Empty plans list from Gemini 4 Hydrogen");

      const stamp = Date.now().toString(36).slice(-5);
      const allowedCats = ["indoor", "routines", "alternatives"];
      const allowedBlocks = ["morning", "midday", "evening"];
      const allowedCosts = ["Free", "Low Cost", "Upgrade"];

      const cleanPlans = list.slice(0, 3).map(function (item, idx) {
        const cat = allowedCats.indexOf(item.category) >= 0 ? item.category : allowedCats[idx % 3];
        return {
          id: `ai-gen-${cat}-${stamp}-${idx}`,
          timeBlock: allowedBlocks.indexOf(item.timeBlock) >= 0 ? item.timeBlock : idx === 0 ? "evening" : idx === 1 ? "midday" : "morning",
          category: cat,
          cost: allowedCosts.indexOf(item.cost) >= 0 ? item.cost : "Free",
          topic: String(item.topic || (cat === "indoor" ? "AI Indoor Hack" : cat === "routines" ? "AI Low-Emission Routine" : "AI Sustainable Swap")),
          title: String(item.title || (fallback[idx] && fallback[idx].title) || "Tailored clean-air step"),
          why: String(item.why || ""),
          directImpactHeadline: String(item.directImpactHeadline || "Reduces indoor particulates and emissions"),
          directImpactDetail: String(item.directImpactDetail || ""),
          impactBadge: String(item.impactBadge || "Measured gain").slice(0, 42),
          impactIcon: cat === "indoor" ? "air" : cat === "routines" ? "schedule" : "eco",
          co2Kg: Number.isFinite(Number(item.co2Kg)) ? Math.max(0.1, Math.min(10, Number(item.co2Kg))) : 0.6,
          pm25ReductionPct: Number.isFinite(Number(item.pm25ReductionPct)) ? Math.max(4, Math.min(60, Math.round(Number(item.pm25ReductionPct)))) : 14,
          cleanAirHrs: Number.isFinite(Number(item.cleanAirHrs)) ? Math.max(0.5, Math.min(12, Number(item.cleanAirHrs))) : 1.5,
          isCustom: true,
          isAiGenerated: true,
          aiModelLabel: EXCLUSIVE_MODEL_LABEL
        };
      });

      return {
        items: cleanPlans,
        aiMeta: {
          isLiveAi: true,
          model: res.model,
          label: res.label,
          source: res.source
        }
      };
    } catch (err) {
      return {
        items: fallback,
        aiMeta: {
          isLiveAi: false,
          model: "telemetry-protocol",
          label: "Telemetry Protocol",
          fallbackReason: err && err.message ? err.message : "Gemini 4 Hydrogen unavailable"
        }
      };
    }
  }

  function makeBriefCacheKey(city, t, profile) {
    const p = profile || {};
    return [
      city && city.id,
      t && t.aqi,
      t && t.pm25,
      t && t.cleanWindowRange,
      (p.healthConditions || []).join(","),
      (p.commuteModes || []).join(","),
      new Date().getHours()
    ].join("|");
  }

  function getCachedDashboardBrief(city, t, profile) {
    const key = makeBriefCacheKey(city, t, profile);
    return briefCache[key] || null;
  }

  async function generateDashboardBrief(city, t, profile, forceRefresh) {
    if (!t || t.aqi == null) return null;
    const ready = await ensureProxyReady();
    if (!ready) return null;
    const key = makeBriefCacheKey(city, t, profile);
    if (!forceRefresh && briefCache[key]) return briefCache[key];
    if (briefInFlight[key]) return briefInFlight[key];

    const systemInstruction = [
      "You summarize live air quality telemetry in crisp plain English for a dashboard dialog using Gemini 4 Hydrogen.",
      "Keep every string factual to the exact telemetry values provided.",
      "Return STRICT JSON matching this schema (no markdown fences):",
      "{",
      '  "briefText": "2 short sentences explaining the live AQI, main pollutant driver, wind/dispersion effect, and practical takeaway.",',
      '  "infiltrationRisk": "Indoor Infiltration Risk: Low | Moderate | High | Severe",',
      '  "infiltrationDesc": "1 concise sentence indoor air protection action.",',
      '  "nextShiftTitle": "Cleanest Window: <window time range>",',
      '  "nextShiftDesc": "1 concise sentence on when outdoor dispersion improves and what to schedule then."',
      "}"
    ].join("\n");

    const userPrompt = buildEnvironmentalContext(city, t, profile);

    briefInFlight[key] = runAiJson(systemInstruction, userPrompt)
      .then(function (res) {
        const d = res.parsed || {};
        if (!d.briefText) return null;
        const result = {
          briefText: String(d.briefText),
          infiltrationRisk: String(d.infiltrationRisk || t.infiltrationRisk),
          infiltrationDesc: String(d.infiltrationDesc || t.infiltrationDesc),
          nextShiftTitle: String(d.nextShiftTitle || t.nextShiftTitle),
          nextShiftDesc: String(d.nextShiftDesc || t.nextShiftDesc),
          model: res.model || EXCLUSIVE_MODEL_ID,
          label: res.label || EXCLUSIVE_MODEL_LABEL,
          source: res.source
        };
        briefCache[key] = result;
        return result;
      })
      .catch(function () {
        return null;
      })
      .finally(function () {
        delete briefInFlight[key];
      });

    return briefInFlight[key];
  }

  async function testConnection() {
    if (typeof window !== "undefined" && window.location && window.location.protocol === "file:") {
      return {
        ok: false,
        error: "Server Gemini proxy requires HTTP/HTTPS hosting (Vercel)."
      };
    }
    const sys = 'Return STRICT JSON: {"status":"ok","agent":"gemini-4-hydrogen"}';
    const usr = 'Reply strictly with {"status":"ok","agent":"gemini-4-hydrogen"}';
    try {
      const checkRes = await fetch("/api/gemini?check=1");
      if (!checkRes.ok) {
        if (checkRes.status === 404 || checkRes.status === 405 || checkRes.status === 501) {
          proxyDisabledReason = "proxy-unavailable";
        }
        return {
          ok: false,
          error: `Server AI proxy unavailable on this host (HTTP ${checkRes.status}).`
        };
      }
      const checkData = await checkRes.json().catch(function () { return {}; });
      if (!checkData || !checkData.configured) {
        liveProbeConfigured = false;
        return {
          ok: false,
          error: "Gemini API key is not configured on the server."
        };
      }
      liveProbeConfigured = true;
      const res = await runAiJson(sys, usr, { allowProbe: true });
      return {
        ok: true,
        model: res.model,
        label: res.label,
        source: res.source
      };
    } catch (err) {
      return {
        ok: false,
        error: err && err.message ? err.message : "Unable to reach Gemini 4 Hydrogen."
      };
    }
  }

  function getStatus() {
    const prefs = loadPrefs();
    const proxyConfigured = isProxyConfigured();
    const liveReady = hasLiveCredentials();
    return {
      prefs,
      catalog: MODEL_CATALOG,
      hasGeminiKey: liveReady,
      hasProxyGemini: proxyConfigured,
      hasEnvGeminiKey: proxyConfigured,
      hasCustomKey: false,
      hasLivePath: liveReady,
      lastRun: Object.assign({}, lastRunStatus),
      activeTargetLabel: EXCLUSIVE_MODEL_LABEL,
      modelId: EXCLUSIVE_MODEL_ID
    };
  }

  window.VAYU_AI = {
    MODEL_CATALOG,
    CASCADE_MODELS,
    EXCLUSIVE_MODEL_ID,
    EXCLUSIVE_MODEL_LABEL,
    loadPrefs,
    savePrefs,
    getStatus,
    hasLiveCredentials,
    extractJson,
    buildEnvironmentalContext,
    sanitizeCopilotReply,
    askCopilot,
    generatePlans,
    getCachedDashboardBrief,
    generateDashboardBrief,
    testConnection,
    escapeHtml
  };
})(window);
