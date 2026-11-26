(function (window) {
  "use strict";

  const AI_PREFS_KEY = "vayuwise_ai_prefs_v1";
  const FIREBASE_AI_SDK_URL = "https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js";
  const REQUEST_TIMEOUT_MS = 18000;

  // Ordered from strongest frontier reasoning model down to reliable flash fallback
  const MODEL_CATALOG = [
    {
      id: "auto",
      label: "Auto Best (Gemini 4 Carbon → Neon)",
      shortLabel: "Auto Best · Gemini 4",
      tier: "Recommended",
      desc: "Automatically selects the strongest frontier Gemini model enabled for your project/key."
    },
    {
      id: "gemini-4-carbon",
      label: "Gemini 4 Carbon",
      shortLabel: "Gemini 4 Carbon",
      tier: "Frontier Flagship",
      desc: "Strongest reasoning model for deep air-quality analysis, multi-factor household optimization & exact impact estimates."
    },
    {
      id: "gemini-4-neon",
      label: "Gemini 4 Neon",
      shortLabel: "Gemini 4 Neon",
      tier: "Frontier Balanced",
      desc: "Frontier-grade multi-step reasoning tuned for fast end-to-end environmental guidance."
    },
    {
      id: "gemini-4-hydrogen",
      label: "Gemini 4 Hydrogen",
      shortLabel: "Gemini 4 Hydrogen",
      tier: "Fast Agentic",
      desc: "High-efficiency Gemini 4 model for snappy everyday planning and low-latency Q&A."
    },
    {
      id: "gemini-3.1-pro-preview",
      label: "Gemini 3.1 Pro",
      shortLabel: "Gemini 3.1 Pro",
      tier: "Pro Reasoning",
      desc: "Deep 1M-context reasoning across meteorological forecasts and home emission schedules."
    },
    {
      id: "gemini-2.5-flash",
      label: "Gemini 2.5 Flash",
      shortLabel: "Gemini 2.5 Flash",
      tier: "Stable Fallback",
      desc: "Broadly available multimodal model compatible with free Google AI Studio & Firebase AI tiers."
    },
    {
      id: "gemini-3.5-flash-lite",
      label: "Gemini 3.5 Flash-Lite",
      shortLabel: "Gemini 3.5 Flash-Lite",
      tier: "Ultra-Fast",
      desc: "Ultra-low latency lightweight fallback model."
    }
  ];

  const CASCADE_MODELS = [
    "gemini-4-carbon",
    "gemini-4-neon",
    "gemini-4-hydrogen",
    "gemini-3.1-pro-preview",
    "gemini-2.5-flash",
    "gemini-3.5-flash-lite"
  ];

  const DEFAULT_PREFS = {
    preferredModel: "auto",
    providerMode: "auto", // auto | gemini-key | firebase-ai | openai-compat
    geminiApiKey: "",
    openaiBaseUrl: "https://api.openai.com/v1",
    openaiModel: "gpt-4.1",
    openaiApiKey: ""
  };

  let firebaseAiModPromise = null;
  let firebaseAiDisabledReason = null;
  let lastRunStatus = {
    source: "fallback",
    model: null,
    label: "Telemetry Protocol",
    isLiveAi: false,
    error: null,
    checkedAt: null
  };

  const briefCache = {};
  const briefInFlight = {};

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
      if (!raw) return Object.assign({}, DEFAULT_PREFS);
      return Object.assign({}, DEFAULT_PREFS, JSON.parse(raw) || {});
    } catch (e) {
      return Object.assign({}, DEFAULT_PREFS);
    }
  }

  function savePrefs(patch) {
    const next = Object.assign(loadPrefs(), patch || {});
    try {
      window.localStorage.setItem(AI_PREFS_KEY, JSON.stringify(next));
    } catch (e) {}
    if (patch && ("geminiApiKey" in patch || "providerMode" in patch || "preferredModel" in patch)) {
      firebaseAiDisabledReason = null;
    }
    return next;
  }

  function getGeminiKey() {
    const prefs = loadPrefs();
    if (prefs.geminiApiKey && prefs.geminiApiKey.trim()) {
      return prefs.geminiApiKey.trim();
    }
    const envCfg = window.VAYU_AI_CONFIG;
    if (
      envCfg &&
      envCfg.geminiApiKey &&
      envCfg.geminiApiKey !== "YOUR_GEMINI_API_KEY" &&
      envCfg.geminiApiKey.trim()
    ) {
      return envCfg.geminiApiKey.trim();
    }
    return "";
  }

  function getModelMeta(modelId) {
    return (
      MODEL_CATALOG.find(function (m) {
        return m.id === modelId;
      }) || {
        id: modelId,
        label: modelId,
        shortLabel: modelId,
        tier: "Custom"
      }
    );
  }

  function getModelOrder(preferredModel) {
    if (!preferredModel || preferredModel === "auto") {
      return CASCADE_MODELS.slice();
    }
    const rest = CASCADE_MODELS.filter(function (id) {
      return id !== preferredModel;
    });
    return [preferredModel].concat(rest);
  }

  function hasLiveCredentials() {
    const prefs = loadPrefs();
    if (prefs.providerMode === "openai-compat") {
      return Boolean(prefs.openaiApiKey && prefs.openaiApiKey.trim());
    }
    if (getGeminiKey()) return true;
    const fbReady = Boolean(window.VAYU_DB && window.VAYU_DB.getFirebaseApp && window.VAYU_DB.getFirebaseApp());
    return prefs.providerMode !== "gemini-key" && fbReady && !firebaseAiDisabledReason;
  }

  function withTimeout(promise, ms, label) {
    let timer = null;
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        timer = setTimeout(function () {
          reject(new Error(label || "AI request timed out"));
        }, ms);
      })
    ]).finally(function () {
      if (timer) clearTimeout(timer);
    });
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
      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      if (start >= 0 && end > start) {
        return JSON.parse(cleaned.slice(start, end + 1));
      }
      throw new Error("Model did not return valid JSON");
    }
  }

  function buildEnvironmentalContext(city, t, profile) {
    const p = profile || {};
    const membersSummary = (p.members || [])
      .map(function (m, idx) {
        const nm = (m.name && m.name.trim()) || "Member " + (idx + 1);
        return `${nm} (${m.role || "Adult"}, commute: ${m.commute || "Unspecified"})`;
      })
      .join("; ");

    const hourlyPeek = Array.isArray(t && t.hourly) && t.hourly.length > 0
      ? t.hourly
          .filter(function (_, idx) { return idx % 3 === 0; })
          .map(function (h) { return `${h.full || h.label}: AQI ${h.aqi}`; })
          .join(", ")
      : "Unavailable";

    return [
      `LOCATION: ${(city && city.name) || "Unknown"} (Station: ${(city && city.station) || "Open-Meteo"})`,
      `LIVE TELEMETRY (${t && t.isLiveWeb ? "Live Open-Meteo" : "Telemetry"}):`,
      `- US AQI: ${t && t.aqi != null ? t.aqi : "Unknown"} (${(t && t.category) || "Unknown"})`,
      `- PM2.5: ${t && t.pm25 != null ? t.pm25 + " µg/m³" : "Unknown"}, PM10: ${t && t.pm10 != null ? t.pm10 + " µg/m³" : "Unknown"}, NO2: ${t && t.no2 != null ? t.no2 + " ppb" : "Unknown"}`,
      `- CO: ${t && t.co != null ? t.co + " µg/m³" : "—"}, O3: ${t && t.o3 != null ? t.o3 + " µg/m³" : "—"}, SO2: ${t && t.so2 != null ? t.so2 + " µg/m³" : "—"}`,
      `- Wind: ${t && t.windKmh != null ? t.windKmh + " km/h" : "—"}, Temp: ${t && t.tempC != null ? t.tempC + "°C" : "—"}, Humidity: ${t && t.humidity != null ? t.humidity + "%" : "—"}`,
      `- Cleanest Outdoor Window: ${(t && t.cleanWindowRange) || "Afternoon"} (Forecast AQI: ${(t && t.cleanWindowAqi) || "—"})`,
      `- Hourly Trend: ${hourlyPeek}`,
      `HOUSEHOLD PROFILE:`,
      `- Household: ${p.householdName || "User Household"}, ${p.memberCount || 1} member(s): ${membersSummary || "1 Adult"}`,
      `- Respiratory Sensitivity: ${p.sensitivity || "None noted"}`,
      `- Home & Filtration: ${p.homeType || "Apartment"} | Filtration: ${(p.filtration || []).join(", ") || "None"} | Window Habit: ${p.ventilationHabit || "Afternoon Clean-Window"}`,
      `- Outdoor Routine: ${p.outdoorActivity || "Evening walks"} | Budget Preference: ${p.budget || "Budget-Friendly"}`,
      `- Electricity Routines: ${(p.electricityRoutines || []).join(", ") || "None listed"}`,
      `- Gas Burner Routines: ${(p.gasBurnerRoutines || []).join(", ") || "None listed"}`,
      `- Fossil Fuel Routines: ${(p.fossilFuelRoutines || []).join(", ") || "None listed"}`,
      p.customRoutineNote ? `- Notes: ${p.customRoutineNote}` : ""
    ]
      .filter(Boolean)
      .join("\n");
  }

  async function callGeminiRest(apiKey, modelId, systemInstruction, userPrompt) {
    const controller = new AbortController();
    const timer = setTimeout(function () {
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    try {
      const endpoint =
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const body = {
        systemInstruction: {
          parts: [{ text: systemInstruction }]
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }]
          }
        ],
        generationConfig: {
          temperature: 0.45,
          maxOutputTokens: 1400,
          responseMimeType: "application/json"
        }
      };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const errText = await res.text().catch(function () { return ""; });
        const err = new Error(`Gemini REST ${res.status}: ${errText.slice(0, 220)}`);
        err.status = res.status;
        err.body = errText;
        throw err;
      }

      const data = await res.json();
      const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      const text = Array.isArray(parts)
        ? parts.map(function (p) { return p.text || ""; }).join("\n")
        : "";
      if (!text.trim()) {
        throw new Error("Empty response from Gemini API");
      }
      return extractJson(text);
    } finally {
      clearTimeout(timer);
    }
  }

  async function getFirebaseAiModule() {
    if (!firebaseAiModPromise) {
      firebaseAiModPromise = import(FIREBASE_AI_SDK_URL);
    }
    return firebaseAiModPromise;
  }

  async function callFirebaseAi(modelId, systemInstruction, userPrompt) {
    const fbApp = window.VAYU_DB && window.VAYU_DB.getFirebaseApp && window.VAYU_DB.getFirebaseApp();
    if (!fbApp) {
      throw new Error("Firebase app not initialized");
    }
    const aiMod = await getFirebaseAiModule();
    const ai = aiMod.getAI(fbApp, { backend: new aiMod.GoogleAIBackend() });
    const model = aiMod.getGenerativeModel(ai, {
      model: modelId,
      systemInstruction: systemInstruction,
      generationConfig: {
        temperature: 0.45,
        maxOutputTokens: 1400,
        responseMimeType: "application/json"
      }
    });
    const res = await withTimeout(model.generateContent(userPrompt), REQUEST_TIMEOUT_MS, "Firebase AI timeout");
    const text = res && res.response && typeof res.response.text === "function" ? res.response.text() : "";
    if (!text.trim()) {
      throw new Error("Empty response from Firebase AI Logic");
    }
    return extractJson(text);
  }

  async function callOpenAiCompat(prefs, systemInstruction, userPrompt) {
    const apiKey = (prefs.openaiApiKey || "").trim();
    if (!apiKey) throw new Error("Missing OpenAI-compatible API key");
    const baseUrl = (prefs.openaiBaseUrl || "https://api.openai.com/v1").trim().replace(/\/+$/, "");
    const modelName = (prefs.openaiModel || "gpt-4.1").trim();

    const controller = new AbortController();
    const timer = setTimeout(function () {
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: modelName,
          temperature: 0.45,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: userPrompt }
          ]
        })
      });
      if (!res.ok) {
        const errText = await res.text().catch(function () { return ""; });
        const err = new Error(`OpenAI-compat ${res.status}: ${errText.slice(0, 220)}`);
        err.status = res.status;
        throw err;
      }
      const data = await res.json();
      const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (!content) throw new Error("Empty OpenAI-compatible response");
      return {
        parsed: extractJson(content),
        model: modelName,
        label: modelName,
        source: "openai-compat"
      };
    } finally {
      clearTimeout(timer);
    }
  }

  function isFatalAuthOrQuotaError(err, source) {
    const msg = ((err && (err.message || err.code || err.customErrorData || "")) || "").toLowerCase();
    const st = err && err.status;
    if (st === 401 || st === 403 || msg.includes("api_key_invalid") || msg.includes("invalid api key") || msg.includes("permission") || msg.includes("forbidden")) {
      if (source === "firebase-ai") {
        firebaseAiDisabledReason = "Firebase AI Logic API is not enabled on this Firebase project yet (enable in Firebase Console → AI Logic, or add a Gemini API key above).";
      }
      return true;
    }
    if (
      msg.includes("firebasevertexai") ||
      msg.includes("not enabled") ||
      msg.includes("has not been used") ||
      msg.includes("api-not-enabled") ||
      msg.includes("billing")
    ) {
      if (source === "firebase-ai") {
        firebaseAiDisabledReason = "Firebase AI Logic API is not enabled in Firebase Console yet.";
      }
      return true;
    }
    return false;
  }

  async function runAiJson(systemInstruction, userPrompt, opts) {
    const prefs = loadPrefs();
    const options = opts || {};
    const allowFirebase = options.allowFirebase !== false;
    const geminiKey = getGeminiKey();
    const models = getModelOrder(prefs.preferredModel);

    // 1. OpenAI-compatible mode if explicitly selected
    if (prefs.providerMode === "openai-compat" && prefs.openaiApiKey && prefs.openaiApiKey.trim()) {
      const out = await callOpenAiCompat(prefs, systemInstruction, userPrompt);
      lastRunStatus = {
        source: "openai-compat",
        model: out.model,
        label: out.label,
        isLiveAi: true,
        error: null,
        checkedAt: Date.now()
      };
      return out;
    }

    let lastErr = null;

    // 2. Direct Gemini Developer API (if key configured locally or via .env sync)
    if (geminiKey && prefs.providerMode !== "firebase-ai") {
      for (let i = 0; i < models.length; i++) {
        const modelId = models[i];
        try {
          const parsed = await callGeminiRest(geminiKey, modelId, systemInstruction, userPrompt);
          const meta = getModelMeta(modelId);
          lastRunStatus = {
            source: "gemini-key",
            model: modelId,
            label: meta.shortLabel,
            isLiveAi: true,
            error: null,
            checkedAt: Date.now()
          };
          return { parsed, model: modelId, label: meta.shortLabel, source: "gemini-key" };
        } catch (err) {
          lastErr = err;
          if (isFatalAuthOrQuotaError(err, "gemini-key")) break;
        }
      }
    }

    // 3. Firebase AI Logic SDK (zero-key client SDK using existing Firebase config)
    const fbApp = window.VAYU_DB && window.VAYU_DB.getFirebaseApp && window.VAYU_DB.getFirebaseApp();
    if (allowFirebase && fbApp && prefs.providerMode !== "gemini-key" && !firebaseAiDisabledReason) {
      for (let j = 0; j < models.length; j++) {
        const modelId = models[j];
        try {
          const parsed = await callFirebaseAi(modelId, systemInstruction, userPrompt);
          const meta = getModelMeta(modelId);
          lastRunStatus = {
            source: "firebase-ai",
            model: modelId,
            label: meta.shortLabel,
            isLiveAi: true,
            error: null,
            checkedAt: Date.now()
          };
          return { parsed, model: modelId, label: meta.shortLabel, source: "firebase-ai" };
        } catch (err) {
          lastErr = err;
          if (isFatalAuthOrQuotaError(err, "firebase-ai")) break;
        }
      }
    }

    throw lastErr || new Error("No live Gemini API key or active Firebase AI Logic backend configured.");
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
          title: escapeHtml(s.title || "Action Step"),
          desc: escapeHtml(s.desc || "")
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

    return {
      badge: escapeHtml(r.badge || "Tailored Air Protocol"),
      badgeTone: validTone,
      intro: escapeHtml(r.intro || (fallbackReply && fallbackReply.intro) || ""),
      steps,
      impact: escapeHtml(r.impact || (fallbackReply && fallbackReply.impact) || ""),
      routineTask,
      aiMeta: meta
    };
  }

  async function askCopilot(question, city, t, profile, chatHistory, fallbackFn) {
    const fallbackReply = typeof fallbackFn === "function" ? fallbackFn(question, city, t, profile) : null;
    if (!hasLiveCredentials()) {
      const reason = firebaseAiDisabledReason || "Add a Gemini API key or enable Firebase AI Logic in Settings for generative AI replies.";
      return Object.assign({}, fallbackReply, {
        aiMeta: {
          isLiveAi: false,
          source: "fallback",
          model: "telemetry-protocol",
          label: "Telemetry Protocol",
          fallbackReason: reason
        }
      });
    }

    const systemInstruction = [
      "You are VayuWise Intelligence, an elite environmental health & clean-air strategist.",
      "Prioritize practical Indoor Air Quality Hacks FIRST, plus Low-Emission Daily Routines and Sustainable Alternatives suited to the household's location, budget, appliances, and live Open-Meteo AQI telemetry.",
      "Always state the concrete quantified direct impact (indoor PM2.5 %, CO2 kg saved, NO2 reduction).",
      "NEVER give emergency medical prescriptions; remind users concisely when outdoor air is hazardous.",
      "Return STRICT JSON matching this exact schema (no markdown fences):",
      "{",
      '  "badge": "Short 2-4 word protocol label",',
      '  "intro": "2 concise sentences directly addressing the question using the user live AQI, members, and setup.",',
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
      .slice(-4)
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
          fallbackReason: err && err.message ? err.message : "Live AI unavailable"
        }
      });
    }
  }

  async function generatePlans(focusQuery, city, t, profile, fallbackPlans) {
    const fallback = Array.isArray(fallbackPlans) ? fallbackPlans : [];
    if (!hasLiveCredentials()) {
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
      "You are VayuWise Environmental Planner.",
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
      if (list.length === 0) throw new Error("Empty plans list from model");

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
          topic: escapeHtml(item.topic || (cat === "indoor" ? "AI Indoor Hack" : cat === "routines" ? "AI Low-Emission Routine" : "AI Sustainable Swap")),
          title: escapeHtml(item.title || (fallback[idx] && fallback[idx].title) || "Tailored clean-air step"),
          why: escapeHtml(item.why || ""),
          directImpactHeadline: escapeHtml(item.directImpactHeadline || "Reduces indoor particulates and emissions"),
          directImpactDetail: escapeHtml(item.directImpactDetail || ""),
          impactBadge: escapeHtml(String(item.impactBadge || "Measured gain").slice(0, 42)),
          impactIcon: cat === "indoor" ? "air" : cat === "routines" ? "schedule" : "eco",
          co2Kg: Number.isFinite(Number(item.co2Kg)) ? Math.max(0.1, Math.min(10, Number(item.co2Kg))) : 0.6,
          pm25ReductionPct: Number.isFinite(Number(item.pm25ReductionPct)) ? Math.max(4, Math.min(60, Math.round(Number(item.pm25ReductionPct)))) : 14,
          cleanAirHrs: Number.isFinite(Number(item.cleanAirHrs)) ? Math.max(0.5, Math.min(12, Number(item.cleanAirHrs))) : 1.5,
          isCustom: true,
          isAiGenerated: true,
          aiModelLabel: res.label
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
          fallbackReason: err && err.message ? err.message : "Live AI unavailable"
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
      (p.filtration || []).join(","),
      p.sensitivity || "",
      new Date().getHours()
    ].join("|");
  }

  function getCachedDashboardBrief(city, t, profile) {
    const key = makeBriefCacheKey(city, t, profile);
    return briefCache[key] || null;
  }

  async function generateDashboardBrief(city, t, profile, forceRefresh) {
    if (!t || t.aqi == null || !hasLiveCredentials()) return null;
    const key = makeBriefCacheKey(city, t, profile);
    if (!forceRefresh && briefCache[key]) return briefCache[key];
    if (briefInFlight[key]) return briefInFlight[key];

    const systemInstruction = [
      "You summarize live air quality telemetry in crisp plain English for a dashboard widget.",
      "Keep every string factual to the exact telemetry values provided.",
      "Return STRICT JSON matching this schema (no markdown fences):",
      "{",
      '  "briefText": "2 short sentences explaining the live AQI, main pollutant driver, wind/dispersion effect, and practical household takeaway.",',
      '  "infiltrationRisk": "Indoor Infiltration Risk: Low | Moderate | High | Severe",',
      '  "infiltrationDesc": "1 concise sentence indoor air protection action matching their setup.",',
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
          briefText: escapeHtml(d.briefText),
          infiltrationRisk: escapeHtml(d.infiltrationRisk || t.infiltrationRisk),
          infiltrationDesc: escapeHtml(d.infiltrationDesc || t.infiltrationDesc),
          nextShiftTitle: escapeHtml(d.nextShiftTitle || t.nextShiftTitle),
          nextShiftDesc: escapeHtml(d.nextShiftDesc || t.nextShiftDesc),
          model: res.model,
          label: res.label,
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
    firebaseAiDisabledReason = null;
    const sys = 'Return STRICT JSON: {"status":"ok","note":"Connected to VayuWise"}';
    const usr = 'Reply strictly with {"status":"ok","note":"Ready"}';
    try {
      const res = await runAiJson(sys, usr, { allowFirebase: true });
      return {
        ok: true,
        model: res.model,
        label: res.label,
        source: res.source
      };
    } catch (err) {
      return {
        ok: false,
        error: err && err.message ? err.message : "Unable to connect to live AI provider."
      };
    }
  }

  function getStatus() {
    const prefs = loadPrefs();
    const geminiKey = getGeminiKey();
    const fbApp = window.VAYU_DB && window.VAYU_DB.getFirebaseApp && window.VAYU_DB.getFirebaseApp();
    return {
      prefs,
      catalog: MODEL_CATALOG,
      hasGeminiKey: Boolean(geminiKey),
      hasOpenAiKey: Boolean(prefs.openaiApiKey && prefs.openaiApiKey.trim()),
      hasFirebaseApp: Boolean(fbApp),
      hasLivePath: hasLiveCredentials(),
      firebaseAiDisabledReason,
      lastRun: Object.assign({}, lastRunStatus),
      activeTargetLabel:
        prefs.providerMode === "openai-compat" && prefs.openaiModel
          ? prefs.openaiModel
          : getModelMeta(prefs.preferredModel).shortLabel
    };
  }

  window.VAYU_AI = {
    MODEL_CATALOG,
    CASCADE_MODELS,
    loadPrefs,
    savePrefs,
    getStatus,
    hasLiveCredentials,
    askCopilot,
    generatePlans,
    getCachedDashboardBrief,
    generateDashboardBrief,
    testConnection,
    escapeHtml
  };
})(window);
