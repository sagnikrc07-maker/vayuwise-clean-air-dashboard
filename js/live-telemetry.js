(function (window) {
  "use strict";

  const CACHE_KEY = "vayuwise_live_cache_v2";
  const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
  const FETCH_TIMEOUT_MS = 8000;
  const geocodeCache = {};
  const geocodeCacheKeys = [];
  const proxyDisabled = { traffic: false, geocode: false };

  try {
    window.localStorage.removeItem("vayuwise_tomtom_key");
    window.localStorage.removeItem("vayuwise_gmaps_key");
  } catch (e) { }

  // Compute US EPA PM2.5 AQI only when an API omits precomputed us_aqi
  function computeUsAqiFromPm25(pm) {
    if (pm == null || isNaN(pm)) return null;
    const c = Math.floor(Math.max(0, Number(pm)) * 10) / 10;
    const bps = [
      [0.0, 9.0, 0, 50],
      [9.1, 35.4, 51, 100],
      [35.5, 55.4, 101, 150],
      [55.5, 125.4, 151, 200],
      [125.5, 225.4, 201, 300],
      [225.5, 325.4, 301, 400],
      [325.5, 500.4, 401, 500]
    ];
    for (let i = 0; i < bps.length; i++) {
      const b = bps[i];
      if (c <= b[1]) {
        return Math.round(((b[3] - b[2]) / (b[1] - b[0])) * (c - b[0]) + b[2]);
      }
    }
    return 500;
  }

  const liveCities = {}; // cityId -> live telemetry object
  const liveHourly = {}; // cityId -> { hourly, cleanIndices, bestHourIdx, cleanWindowRange, cleanWindowAqi, updatedAt }
  const liveTraffic = {}; // cityId -> traffic status object

  let status = {
    source: "Open-Meteo CAMS & Weather",
    trafficSource: "Live NO₂/CO Emission Proxy + IST Corridor Curve",
    isLive: false,
    isFetching: false,
    lastUpdatedText: "Syncing live Indian feed...",
    lastUpdatedMs: 0,
    error: null
  };

  async function fetchWithTimeout(url, options, timeoutMs) {
    const ms = timeoutMs || FETCH_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, ms);
    try {
      const opts = Object.assign({}, options || {}, { signal: controller.signal });
      return await fetch(url, opts);
    } finally {
      clearTimeout(timer);
    }
  }

  function canUseProxy(kind) {
    if (typeof window !== "undefined" && window.location && window.location.protocol === "file:") {
      return false;
    }
    if (proxyDisabled[kind]) return false;
    const caps = typeof window !== "undefined" ? window.VAYU_PROXY_CAPS : null;
    if (caps && typeof caps[kind === "traffic" ? "tomtom" : "maps"] === "boolean") {
      return Boolean(caps[kind === "traffic" ? "tomtom" : "maps"]);
    }
    return false;
  }

  function classifyAqi(aqi) {
    if (aqi <= 50) return { category: "Good Air", desc: "Category 1 · Clean air with minimal particulate load" };
    if (aqi <= 100) return { category: "Moderate Air", desc: "Category 2 · Acceptable; sensitive groups monitor prolonged exertion" };
    if (aqi <= 150) return { category: "Unhealthy (Sensitive)", desc: "Category 3 · Kids, seniors & asthma groups should wear masks outdoors" };
    if (aqi <= 200) return { category: "Unhealthy", desc: "Category 3 · Elevated ambient soot; reduce prolonged outdoor exertion" };
    if (aqi <= 300) return { category: "Very Unhealthy", desc: "Category 4 · Health alert; keep windows sealed & wear N95 outdoors" };
    return { category: "Severe Smog", desc: "Category 5 · Hazardous to all demographics" };
  }

  // Convert NO₂ µg/m³ to approximate ppb (1 ppb ≈ 1.88 µg/m³ at 25°C)
  function no2UgToPpb(ug) {
    return Math.round((ug || 0) / 1.88);
  }

  function getIstHour() {
    try {
      const istStr = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false });
      const hr = parseInt(istStr, 10);
      return isNaN(hr) ? new Date().getHours() : hr % 24;
    } catch (e) {
      return new Date().getHours();
    }
  }

  function computeTrafficProxy(city, aqCurr, wxCurr) {
    const no2Ug = aqCurr.nitrogen_dioxide || 20;
    const coUg = aqCurr.carbon_monoxide || 450;
    const windKmh = (wxCurr && wxCurr.wind_speed_10m) || 6;
    const hour = getIstHour();

    // Time-of-day IST urban rush curve (morning 8-11 AM, evening 5-9 PM)
    let rushWeight = 0.45;
    if ((hour >= 8 && hour <= 11) || (hour >= 17 && hour <= 21)) {
      rushWeight = 0.92;
    } else if (hour >= 12 && hour <= 16) {
      rushWeight = 0.68;
    } else if (hour >= 22 || hour <= 5) {
      rushWeight = 0.30;
    }

    // Normalize live NO2 + CO combustion intensity (0..100)
    const no2Score = Math.min(100, (no2Ug / 120) * 100);
    const coScore = Math.min(100, (coUg / 2400) * 100);
    const emissionIntensity = Math.round(no2Score * 0.55 + coScore * 0.45);
    const congestionPct = Math.min(95, Math.max(14, Math.round(emissionIntensity * 0.6 + rushWeight * 40)));

    let level = "Smooth";
    let tone = "secondary";
    if (congestionPct >= 72) { level = "Severe Congestion"; tone = "error"; }
    else if (congestionPct >= 52) { level = "Heavy Traffic"; tone = "tertiary"; }
    else if (congestionPct >= 34) { level = "Moderate Flow"; tone = "secondary"; }

    const corridors = (city.corridors || []).map(function (c) {
      const score = Math.min(98, Math.max(12, Math.round(congestionPct * (c.peakFactor || 1))));
      const estSpeed = Math.max(9, Math.round(52 * (1 - score / 115)));
      return {
        name: c.name,
        congestionPct: score,
        estSpeedKmh: estSpeed,
        status: score >= 70 ? "Heavy" : score >= 45 ? "Moderate" : "Flowing"
      };
    });

    return {
      mode: "emission-proxy",
      sourceLabel: "Live NO₂/CO Tailpipe Telemetry + IST Rush Curve",
      congestionPct,
      level,
      tone,
      emissionIntensity,
      no2Ug: Math.round(no2Ug),
      coMg: (coUg / 1000).toFixed(2),
      windDispersionKmh: Number(windKmh).toFixed(1),
      updatedAtText: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      corridors
    };
  }

  function classifyTrafficLevel(congestionPct, isTomTom) {
    const severeAt = isTomTom ? 60 : 72;
    const heavyAt = isTomTom ? 38 : 52;
    const moderateAt = isTomTom ? 20 : 34;
    if (congestionPct >= severeAt) return { level: "Severe Congestion", tone: "error" };
    if (congestionPct >= heavyAt) return { level: "Heavy Traffic", tone: "tertiary" };
    if (congestionPct >= moderateAt) return { level: "Moderate Flow", tone: "secondary" };
    return { level: "Smooth", tone: "secondary" };
  }

  async function fetchTomTomFlowSegment(pointStr) {
    if (!pointStr || !canUseProxy("traffic")) return null;
    try {
      const url = `/api/traffic?point=${encodeURIComponent(pointStr)}`;
      const res = await fetchWithTimeout(url);
      if (!res.ok) {
        if (res.status === 404 || res.status === 405 || res.status === 501) {
          proxyDisabled.traffic = true;
        }
        return null;
      }
      const data = await res.json();
      if (data && data.configured === false) {
        proxyDisabled.traffic = true;
        return null;
      }
      const seg = data && data.flowSegmentData;
      if (!seg || !seg.freeFlowSpeed) return null;
      const ratio = Math.max(0, Math.min(1, 1 - seg.currentSpeed / seg.freeFlowSpeed));
      const congestionPct = Math.round(ratio * 100);
      const cls = classifyTrafficLevel(congestionPct, true);
      return {
        congestionPct,
        level: cls.level,
        tone: cls.tone,
        currentSpeedKmh: Math.round(seg.currentSpeed),
        freeFlowSpeedKmh: Math.round(seg.freeFlowSpeed)
      };
    } catch (e) {
      return null;
    }
  }

  async function fetchTomTomForCity(city) {
    if (!city || !city.trafficPoint || !canUseProxy("traffic")) return null;
    const flow = await fetchTomTomFlowSegment(city.trafficPoint);
    if (!flow) return null;
    return {
      mode: "tomtom-live",
      sourceLabel: "TomTom Live Traffic Flow API",
      congestionPct: flow.congestionPct,
      level: flow.level,
      tone: flow.tone,
      currentSpeedKmh: flow.currentSpeedKmh,
      freeFlowSpeedKmh: flow.freeFlowSpeedKmh,
      updatedAtText: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      corridors: (city.corridors || []).map(function (c, i) {
        const factor = i === 0 ? 1 : c.peakFactor || 1;
        const pct = Math.min(96, Math.max(5, Math.round(flow.congestionPct * factor)));
        return {
          name: c.name,
          congestionPct: pct,
          estSpeedKmh: Math.max(8, Math.round(flow.freeFlowSpeedKmh * (1 - pct / 110))),
          status: pct >= 55 ? "Heavy" : pct >= 30 ? "Moderate" : "Flowing"
        };
      })
    };
  }

  function formatHourLabel(hr24) {
    if (hr24 === 0) return { short: "12A", full: "12:00 AM" };
    if (hr24 < 12) return { short: hr24 + "A", full: hr24 + ":00 AM" };
    if (hr24 === 12) return { short: "12P", full: "12:00 PM" };
    return { short: (hr24 - 12) + "P", full: (hr24 - 12) + ":00 PM" };
  }

  function buildTelemetryFromLive(city, aqCurr, wxCurr, hourlyData) {
    const rawUsAqi = aqCurr.us_aqi != null ? Math.round(aqCurr.us_aqi) : computeUsAqiFromPm25(aqCurr.pm2_5);
    if (rawUsAqi == null) return null;
    const aqi = rawUsAqi;
    const pm25 = aqCurr.pm2_5 != null ? Math.round(aqCurr.pm2_5) : 0;
    const pm10 = aqCurr.pm10 != null ? Math.round(aqCurr.pm10) : 0;
    const no2Ug = aqCurr.nitrogen_dioxide != null ? aqCurr.nitrogen_dioxide : 0;
    const no2Ppb = no2UgToPpb(no2Ug);
    const coUg = aqCurr.carbon_monoxide != null ? Math.round(aqCurr.carbon_monoxide) : 0;
    const o3Ug = aqCurr.ozone != null ? Math.round(aqCurr.ozone) : 0;
    const so2Ug = aqCurr.sulphur_dioxide != null ? Math.round(aqCurr.sulphur_dioxide) : 0;
    const windKmh = wxCurr && wxCurr.wind_speed_10m != null ? Number(wxCurr.wind_speed_10m).toFixed(1) : "—";
    const tempC = wxCurr && wxCurr.temperature_2m != null ? Number(wxCurr.temperature_2m).toFixed(1) : "—";
    const humidity = wxCurr && wxCurr.relative_humidity_2m != null ? Math.round(wxCurr.relative_humidity_2m) : "—";
    const cls = classifyAqi(aqi);
    const numericWind = Number(windKmh) || 0;
    const depressedPct = windKmh !== "—"
      ? Math.min(88, Math.max(6, Math.round(92 - Math.min(85, numericWind * 5.2))))
      : 50;

    const defaultHourly = (hourlyData && Array.isArray(hourlyData.hourly) && hourlyData.hourly.length > 0)
      ? hourlyData.hourly
      : [];
    const cleanIndices = (hourlyData && hourlyData.cleanIndices) || [13, 14, 15];
    const bestHourIdx = (hourlyData && typeof hourlyData.bestHourIdx === "number") ? hourlyData.bestHourIdx : 14;
    const cleanWindowRange = (hourlyData && hourlyData.cleanWindowRange) || "Pending hourly forecast";
    const cleanWindowAqi = (hourlyData && hourlyData.cleanWindowAqi) || "—";
    const boundaryM = (hourlyData && hourlyData.nowBoundaryM) || (aqi > 200 ? 140 : 620);

    const isHigh = aqi > 150;
    const isSevere = aqi > 250;

    return {
      isLiveWeb: true,
      isPending: false,
      aqi,
      category: cls.category,
      standard: "US AQI Standard",
      categoryDesc: cls.desc,
      pm25,
      pm25Note: `${(pm25 / 15).toFixed(1)}x WHO 24h guide`,
      pm10,
      pm10Note: pm10 > 150 ? "High coarse particulates" : pm10 > 50 ? "Moderate coarse dust" : "Low coarse dust",
      no2: no2Ppb,
      no2Ug: Math.round(no2Ug),
      no2Note: no2Ppb >= 40 ? "Heavy traffic exhaust" : no2Ppb >= 20 ? "Moderate urban traffic" : "Clean corridor flow",
      co: coUg,
      o3: o3Ug,
      so2: so2Ug,
      tempC,
      humidity,
      windKmh,
      boundaryM,
      alertTitle: isSevere ? "Emergency Atmospheric Notice" : isHigh ? "Live Urban Smog Advisory" : "Live Dispersion Status",
      alertTag: isSevere ? "Severe Trapping Event" : isHigh ? "Elevated Ambient Load" : "Clean Dispersion Window",
      alertMsg: isSevere
        ? `Live Open-Meteo reading for ${city.shortName} is AQI ${aqi} (${cls.category}). Keep street-facing windows sealed, wear N95 masks outdoors, and wait for the ${cleanWindowRange} dispersion pocket.`
        : isHigh
          ? `Live AQI in ${city.shortName} is ${aqi} with ${windKmh} km/h surface winds. Sensitive groups should wear masks near high-traffic corridors and prefer ${cleanWindowRange} for outdoor tasks.`
          : `Live AQI in ${city.shortName} is ${aqi} (${cls.category}) with ${windKmh} km/h surface breeze. Good conditions for cross-ventilation and outdoor activity.`,
      briefDepressed: `${depressedPct}%`,
      briefText: `Live Open-Meteo telemetry in ${city.shortName} shows <strong>${pm25} µg/m³ PM2.5</strong> and <strong>${Math.round(no2Ug)} µg/m³ NO₂</strong> with ${windKmh} km/h surface winds (boundary mixing ~${boundaryM}m). Ventilation dispersion is ${depressedPct > 50 ? "depressed by <strong>" + depressedPct + "%</strong>" : "operating efficiently"
        }.`,
      infiltrationRisk: isSevere ? "Indoor Infiltration Risk: High" : isHigh ? "Indoor Infiltration Risk: Moderate" : "Indoor Infiltration Risk: Low",
      infiltrationDesc: isSevere
        ? "Run HEPA filtration on high or seal under-door drafts; keep road-facing windows closed."
        : isHigh
          ? "Keep roadside windows closed during peak traffic; ventilate during cleaner afternoon window."
          : "Natural cross-ventilation is safe for flushing indoor CO₂.",
      nextShiftTitle: cleanWindowRange !== "Pending hourly forecast" ? `Cleanest Window: ${cleanWindowRange}` : "Forecast Syncing...",
      nextShiftDesc: cleanWindowAqi !== "—"
        ? `Hourly CAMS model projects minimum outdoor AQI ${cleanWindowAqi} during this pocket.`
        : "Fetching 24-hour Open-Meteo hourly dispersion forecast.",
      confidence: `Live Web · Open-Meteo (${aqCurr.time ? aqCurr.time.replace("T", " ") : "Now"} IST)`,
      cleanWindowRange,
      cleanWindowAqi,
      cleanWindowSummary: Number(windKmh) >= 9 ? "Active surface breeze" : "Convective solar mixing",
      bestHourIdx,
      bestHourDesc: defaultHourly[bestHourIdx] ? defaultHourly[bestHourIdx].note : "Lowest projected daytime AQI",
      cleanIndices,
      hourly: defaultHourly
    };
  }

  function saveCache() {
    try {
      window.localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          ts: Date.now(),
          liveCities,
          liveHourly,
          liveTraffic
        })
      );
    } catch (e) { }
  }

  function loadCache() {
    try {
      if (window.localStorage.getItem("vayuwise_live_cache_v1")) {
        window.localStorage.removeItem("vayuwise_live_cache_v1");
      }
      const raw = window.localStorage.getItem(CACHE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.liveCities) return false;
      const freshEnough = Date.now() - (parsed.ts || 0) < CACHE_TTL_MS;
      if (!freshEnough) return false;

      Object.keys(parsed.liveCities).forEach(function (cid) {
        const entry = parsed.liveCities[cid];
        if (entry && entry.isLiveWeb === true && typeof entry.aqi === "number") {
          liveCities[cid] = entry;
        }
      });
      Object.assign(liveHourly, parsed.liveHourly || {});
      Object.assign(liveTraffic, parsed.liveTraffic || {});
      if (Object.keys(liveCities).length > 0) {
        status.isLive = true;
        status.lastUpdatedMs = parsed.ts || Date.now();
        status.lastUpdatedText = "Live Web · " + new Date(status.lastUpdatedMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + " IST";
        return true;
      }
    } catch (e) { }
    return false;
  }

  loadCache();

  function getTargetCities() {
    const list = Object.values(window.VAYU_DATA.CITIES);
    if (window.VAYU_STATE && window.VAYU_STATE.state.liveLocation) {
      list.unshift(window.VAYU_STATE.state.liveLocation);
    }
    return list;
  }

  async function fetchAllCitiesLive(force) {
    const cacheFresh = !force && loadCache();
    const needsLiveLoc = Boolean(
      window.VAYU_STATE &&
      window.VAYU_STATE.state.liveLocation &&
      !liveCities["live"]
    );
    if (cacheFresh && Object.keys(liveCities).length >= 10 && !needsLiveLoc) {
      return true;
    }

    status.isFetching = true;
    status.error = null;

    const citiesArr = getTargetCities();
    const lats = citiesArr.map(function (c) { return c.lat; }).join(",");
    const lons = citiesArr.map(function (c) { return c.lon; }).join(",");

    const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,carbon_monoxide,ozone,sulphur_dioxide&timezone=auto`;
    const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m&timezone=auto`;

    try {
      const responses = await Promise.all([fetchWithTimeout(aqUrl), fetchWithTimeout(wxUrl)]);
      if (!responses[0].ok) throw new Error("AQ HTTP " + responses[0].status);
      const aqJson = await responses[0].json();
      const wxJson = responses[1].ok ? await responses[1].json() : [];

      const aqList = Array.isArray(aqJson) ? aqJson : [aqJson];
      const wxList = Array.isArray(wxJson) ? wxJson : [wxJson];

      citiesArr.forEach(function (city, idx) {
        const aqItem = aqList[idx];
        const wxItem = wxList[idx];
        if (!aqItem || !aqItem.current) return;
        const aqCurr = aqItem.current;
        const wxCurr = wxItem && wxItem.current ? wxItem.current : null;
        const built = buildTelemetryFromLive(city, aqCurr, wxCurr, liveHourly[city.id]);
        if (built) {
          liveCities[city.id] = built;
        }
        liveTraffic[city.id] = computeTrafficProxy(city, aqCurr, wxCurr);
      });

      status.isLive = Object.keys(liveCities).length > 0;
      status.isFetching = false;
      status.lastUpdatedMs = Date.now();
      status.lastUpdatedText = "Live Web · " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + " IST";
      saveCache();
      return true;
    } catch (err) {
      status.isFetching = false;
      status.error = err && err.message ? err.message : "Network unavailable";
      if (!status.isLive) {
        status.lastUpdatedText = "Live AQI unavailable (Click refresh)";
      }
      return false;
    }
  }

  async function fetchCityHourlyLive(cityId, force) {
    const city =
      (window.VAYU_STATE && window.VAYU_STATE.getCity ? window.VAYU_STATE.getCity(cityId) : null) ||
      window.VAYU_DATA.CITIES[cityId];
    if (!city) return null;

    const existing = liveHourly[cityId];
    if (!force && existing && Date.now() - existing.updatedAt < CACHE_TTL_MS) {
      // Still check optional TomTom live traffic if server proxy configured
      if (canUseProxy("traffic")) {
        const tt = await fetchTomTomForCity(city);
        if (tt) {
          liveTraffic[cityId] = Object.assign({}, liveTraffic[cityId] || {}, tt);
          status.trafficSource = "TomTom Live Traffic Flow API + Open-Meteo NO₂/CO";
        }
      }
      return existing;
    }

    const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}&longitude=${city.lon}&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,carbon_monoxide,ozone,sulphur_dioxide&hourly=us_aqi,pm2_5,pm10,nitrogen_dioxide&timezone=auto&forecast_days=1`;
    const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m&hourly=boundary_layer_height,wind_speed_10m&timezone=auto&forecast_days=1`;

    try {
      const [aqRes, wxRes] = await Promise.all([fetchWithTimeout(aqUrl), fetchWithTimeout(wxUrl)]);
      if (!aqRes.ok) throw new Error("Hourly AQ HTTP " + aqRes.status);
      const aqData = await aqRes.json();
      const wxData = wxRes.ok ? await wxRes.json() : null;

      const istNowHr = getIstHour();
      const aqTimes = (aqData.hourly && aqData.hourly.time) || [];
      const aqVals = (aqData.hourly && aqData.hourly.us_aqi) || [];
      const pm25Vals = (aqData.hourly && aqData.hourly.pm2_5) || [];
      const blhVals = (wxData && wxData.hourly && wxData.hourly.boundary_layer_height) || [];
      const windVals = (wxData && wxData.hourly && wxData.hourly.wind_speed_10m) || [];

      const hourly = [];
      let minAqi = 9999;
      let bestIdx = 14;

      for (let i = 0; i < 24; i++) {
        const pm25Val = pm25Vals[i] != null ? Math.round(pm25Vals[i]) : null;
        const computedAqi = aqVals[i] != null
          ? Math.round(aqVals[i])
          : computeUsAqiFromPm25(pm25Val);
        if (computedAqi == null) continue;
        const aqiVal = computedAqi;
        const blhVal = blhVals[i] != null ? Math.round(blhVals[i]) : null;
        const wVal = windVals[i] != null ? Number(windVals[i]).toFixed(1) : null;
        const lbl = formatHourLabel(i);

        // Prefer daytime window (9 AM - 5 PM) when finding cleanest outdoor window
        if (i >= 9 && i <= 17 && aqiVal < minAqi) {
          minAqi = aqiVal;
          bestIdx = hourly.length;
        }

        const isRush = (i >= 7 && i <= 10) || (i >= 17 && i <= 21);
        const note =
          i === istNowHr
            ? `Live Open-Meteo · PM2.5 ${pm25Val != null ? pm25Val : "—"} µg/m³${blhVal ? " · Mixing " + blhVal + "m" : ""}`
            : aqiVal <= 100
              ? `Clean pocket · PM2.5 ${pm25Val != null ? pm25Val : "—"} µg/m³${wVal ? " · Wind " + wVal + " km/h" : ""}`
              : isRush
                ? `Rush-hour buildup · PM2.5 ${pm25Val != null ? pm25Val : "—"} µg/m³`
                : `PM2.5 ${pm25Val != null ? pm25Val : "—"} µg/m³${blhVal ? " · Boundary " + blhVal + "m" : ""}`;

        hourly.push({
          label: lbl.short,
          full: lbl.full,
          aqi: aqiVal,
          pm25: pm25Val,
          isNow: i === istNowHr,
          note
        });
      }

      if (hourly.length === 0) return null;

      if (hourly[bestIdx] && bestIdx !== istNowHr) {
        hourly[bestIdx].note = `Cleanest daytime dispersion window · PM2.5 ${hourly[bestIdx].pm25} µg/m³`;
      }

      // Compute contiguous 3-hour clean window around bestIdx
      const startClean = Math.max(8, Math.min(20, bestIdx - 1));
      const cleanIndices = [startClean, startClean + 1, startClean + 2];
      const avgCleanAqi = Math.round(
        cleanIndices.reduce(function (s, idx) { return s + (hourly[idx] ? hourly[idx].aqi : minAqi); }, 0) / 3
      );
      const startLbl = formatHourLabel(cleanIndices[0]).full.replace(":00", ":00");
      const endLbl = formatHourLabel((cleanIndices[2] + 1) % 24).full;

      const parsedHourly = {
        hourly,
        cleanIndices,
        bestHourIdx: bestIdx,
        cleanWindowRange: `${startLbl} – ${endLbl}`,
        cleanWindowAqi: `~${avgCleanAqi}`,
        nowBoundaryM: blhVals[istNowHr] != null ? Math.round(blhVals[istNowHr]) : 280,
        updatedAt: Date.now()
      };

      liveHourly[cityId] = parsedHourly;

      if (aqData.current) {
        const wxCurr = wxData && wxData.current ? wxData.current : null;
        const builtCity = buildTelemetryFromLive(city, aqData.current, wxCurr, parsedHourly);
        if (builtCity) {
          liveCities[cityId] = builtCity;
        }
        const baseTraffic = computeTrafficProxy(city, aqData.current, wxCurr);
        if (canUseProxy("traffic")) {
          const tt = await fetchTomTomForCity(city);
          if (tt) {
            liveTraffic[cityId] = Object.assign({}, baseTraffic, tt);
            status.trafficSource = "TomTom Live Traffic Flow API + Open-Meteo NO₂/CO";
          } else {
            liveTraffic[cityId] = baseTraffic;
          }
        } else {
          liveTraffic[cityId] = baseTraffic;
        }
      }

      status.isLive = true;
      status.lastUpdatedMs = Date.now();
      status.lastUpdatedText = "Live Web · " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + " IST";
      saveCache();
      return parsedHourly;
    } catch (e) {
      return null;
    }
  }

  function getCityLiveTelemetry(cityId) {
    return liveCities[cityId] || null;
  }

  function getCityTraffic(cityId) {
    return liveTraffic[cityId] || null;
  }

  function differsText(a, b) {
    return Boolean(a && b && a.trim().toLowerCase() !== b.trim().toLowerCase());
  }

  // Shared formatting schema across Google Maps Geocoding API and fallback reverse-geocoders:
  // Prefers "Sublocality, Locality" (e.g. "Salt Lake, Kolkata") or "Locality, State" (e.g. "North Dumdum, West Bengal")
  function formatLocationLabel(parts) {
    const subloc = (parts.subloc || "").trim();
    const loc = (parts.loc || "").trim();
    const admin1 = (parts.admin1 || "").trim();
    const country = (parts.country || "").trim();

    let displayName = "";
    let shortName = "";
    if (subloc && loc && differsText(subloc, loc)) {
      displayName = `${subloc}, ${loc}`;
      shortName = subloc;
    } else if (loc && admin1 && differsText(loc, admin1)) {
      displayName = `${loc}, ${admin1}`;
      shortName = loc;
    } else if (subloc && admin1 && differsText(subloc, admin1)) {
      displayName = `${subloc}, ${admin1}`;
      shortName = subloc;
    } else {
      displayName = loc || subloc || admin1 || country || "Live Location";
      shortName = displayName;
    }

    return {
      source: parts.source || "reverse-geocode",
      city: loc || subloc || admin1 || "Live Location",
      locality: subloc || loc || displayName,
      shortName,
      region: admin1 || country || "Local Area",
      country,
      displayName
    };
  }

  function extractGoogleMapsComponents(results) {
    const picked = {};
    const priorityTypes = [
      "sublocality_level_1",
      "neighborhood",
      "sublocality_level_2",
      "sublocality",
      "locality",
      "postal_town",
      "administrative_area_level_2",
      "administrative_area_level_1",
      "country"
    ];
    for (let rIdx = 0; rIdx < Math.min(4, results.length); rIdx++) {
      const comps = (results[rIdx] && results[rIdx].address_components) || [];
      for (let tIdx = 0; tIdx < priorityTypes.length; tIdx++) {
        const typeKey = priorityTypes[tIdx];
        if (picked[typeKey]) continue;
        const found = comps.find(function (c) {
          return Array.isArray(c.types) && c.types.indexOf(typeKey) >= 0;
        });
        if (found && found.long_name) {
          picked[typeKey] = found.long_name;
        }
      }
    }
    return formatLocationLabel({
      source: "google-maps",
      subloc: picked.sublocality_level_1 || picked.neighborhood || picked.sublocality_level_2 || picked.sublocality,
      loc: picked.locality || picked.postal_town || picked.administrative_area_level_2,
      admin1: picked.administrative_area_level_1,
      country: picked.country
    });
  }

  async function reverseGeocodeGoogleMaps(lat, lon) {
    if (!canUseProxy("geocode")) return null;
    try {
      const url = `/api/geocode?mode=reverse&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
      const res = await fetchWithTimeout(url);
      if (!res.ok) {
        if (res.status === 404 || res.status === 405 || res.status === 501) {
          proxyDisabled.geocode = true;
        }
        return null;
      }
      const data = await res.json();
      if (data && data.configured === false) {
        proxyDisabled.geocode = true;
        return null;
      }
      if (!data || data.status !== "OK" || !Array.isArray(data.results) || data.results.length === 0) {
        return null;
      }
      return extractGoogleMapsComponents(data.results);
    } catch (e) {
      return null;
    }
  }

  async function reverseGeocodeBigDataCloud(lat, lon) {
    try {
      const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`;
      const res = await fetchWithTimeout(url);
      if (!res.ok) return null;
      const g = await res.json();
      if (!g) return null;
      return formatLocationLabel({
        source: "bigdatacloud",
        subloc: g.locality || "",
        loc: g.city || "",
        admin1: g.principalSubdivision || "",
        country: g.countryName || g.countryCode || ""
      });
    } catch (e) {
      return null;
    }
  }

  async function reverseGeocodeNominatim(lat, lon) {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=14&accept-language=en`;
      const res = await fetchWithTimeout(url);
      if (!res.ok) return null;
      const d = await res.json();
      const addr = (d && d.address) || {};
      return formatLocationLabel({
        source: "nominatim",
        subloc: addr.suburb || addr.neighbourhood || addr.quarter || addr.city_district || "",
        loc: addr.city || addr.town || addr.village || addr.municipality || "",
        admin1: addr.state || "",
        country: addr.country || ""
      });
    } catch (e) {
      return null;
    }
  }

  async function reverseGeocodeCoords(lat, lon) {
    if (canUseProxy("geocode")) {
      const gmapsMeta = await reverseGeocodeGoogleMaps(lat, lon);
      if (gmapsMeta && gmapsMeta.displayName) return gmapsMeta;
    }
    const bdcMeta = await reverseGeocodeBigDataCloud(lat, lon);
    if (bdcMeta && bdcMeta.displayName && bdcMeta.displayName !== "Live Location") return bdcMeta;
    const nomMeta = await reverseGeocodeNominatim(lat, lon);
    return nomMeta || bdcMeta;
  }

  function classifyPlaceProfile(text, osmCategory, osmType, gTypes) {
    const raw = (text || "").toLowerCase();
    const gList = Array.isArray(gTypes) ? gTypes.join(" ").toLowerCase() : "";
    const osm = ((osmCategory || "") + " " + (osmType || "")).toLowerCase();
    const isArterial =
      /\b(bypass|highway|nh[-\s]?\d+|expressway|ring road|flyover|main road|main rd|marg|sarani|arterial|junction|crossing|motorway|trunk)\b/i.test(raw) ||
      /\b(trunk|primary|motorway|motorway_link|primary_link)\b/i.test(osm) ||
      gList.indexOf("route") >= 0;
    const isGreen =
      /\b(park|garden|lake|maidan|forest|eco|trail|promenade|grove|botanical|riverfront|sanctuary|lawn|playground|sector|block|lane)\b/i.test(raw) ||
      /\b(park|garden|nature_reserve|footway|pedestrian|path|cycleway)\b/i.test(osm) ||
      gList.indexOf("park") >= 0 ||
      gList.indexOf("natural_feature") >= 0;
    if (isGreen && !/\b(bypass|highway|expressway)\b/i.test(raw)) return "park";
    if (isArterial) return "arterial";
    return "local";
  }

  async function forwardGeocodePlace(queryText, cityContext) {
    const q = (queryText || "").trim();
    if (!q) return null;

    const city = cityContext || (window.VAYU_STATE && window.VAYU_STATE.getCity ? window.VAYU_STATE.getCity() : null) || { name: "New Delhi", shortName: "Delhi", lat: 28.6139, lon: 77.2090 };
    const refLat = typeof city.lat === "number" ? city.lat : 28.6139;
    const refLon = typeof city.lon === "number" ? city.lon : 77.2090;

    // Support direct coordinate strings cleanly
    const coordMatch = q.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (coordMatch) {
      const latNum = parseFloat(coordMatch[1]);
      const lonNum = parseFloat(coordMatch[2]);
      if (!isNaN(latNum) && !isNaN(lonNum) && Math.abs(latNum) <= 90 && Math.abs(lonNum) <= 180) {
        return {
          lat: latNum,
          lon: lonNum,
          displayName: q,
          shortName: q,
          roadProfile: "local",
          source: "coordinates"
        };
      }
    }

    const cityHint = city.shortName || (city.name || "").split(",")[0] || "";
    const cacheKey = `${city.id || cityHint}:${q.toLowerCase()}`;
    if (geocodeCache[cacheKey]) {
      return Object.assign({}, geocodeCache[cacheKey]);
    }
    function cacheGeoResult(hit) {
      if (!hit) return null;
      if (!geocodeCache[cacheKey]) {
        geocodeCacheKeys.push(cacheKey);
        if (geocodeCacheKeys.length > 60) {
          const oldest = geocodeCacheKeys.shift();
          if (oldest) delete geocodeCache[oldest];
        }
      }
      geocodeCache[cacheKey] = hit;
      return Object.assign({}, hit);
    }

    const biasedQuery = cityHint && q.toLowerCase().indexOf(cityHint.toLowerCase()) < 0
      ? `${q}, ${cityHint}`
      : q;

    // 1. Google Maps Geocoding API via server proxy (when configured)
    if (canUseProxy("geocode")) {
      try {
        const bounds = `${(refLat - 0.35).toFixed(4)},${(refLon - 0.35).toFixed(4)}|${(refLat + 0.35).toFixed(4)},${(refLon + 0.35).toFixed(4)}`;
        const url = `/api/geocode?mode=forward&q=${encodeURIComponent(biasedQuery)}&bounds=${encodeURIComponent(bounds)}`;
        const res = await fetchWithTimeout(url);
        if (!res.ok) {
          if (res.status === 404 || res.status === 405 || res.status === 501) {
            proxyDisabled.geocode = true;
          }
        } else {
          const data = await res.json();
          if (data && data.configured === false) {
            proxyDisabled.geocode = true;
          } else if (data && data.status === "OK" && Array.isArray(data.results) && data.results.length > 0) {
            const top = data.results[0];
            const loc = top.geometry && top.geometry.location;
            if (loc && typeof loc.lat === "number" && distanceKm(refLat, refLon, loc.lat, loc.lng) <= 120) {
              return cacheGeoResult({
                lat: loc.lat,
                lon: loc.lng,
                displayName: top.formatted_address || q,
                shortName: q,
                roadProfile: classifyPlaceProfile(q, "", "", top.types),
                source: "google-maps"
              });
            }
          }
        }
      } catch (e) {}
    }

    // 2. OpenStreetMap Nominatim Geocoding (keyless default & fallback)
    async function tryNominatim(searchStr, useViewbox) {
      try {
        const vb = useViewbox
          ? `&viewbox=${(refLon - 0.45).toFixed(4)},${(refLat + 0.45).toFixed(4)},${(refLon + 0.45).toFixed(4)},${(refLat - 0.45).toFixed(4)}`
          : "";
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(searchStr)}${vb}&limit=5&addressdetails=1`;
        const res = await fetchWithTimeout(url);
        if (!res.ok) return null;
        const list = await res.json();
        if (!Array.isArray(list) || list.length === 0) return null;

        // Pick closest match within ~90km of active city
        let best = null;
        let bestDist = Infinity;
        list.forEach(function (item) {
          const la = parseFloat(item.lat);
          const lo = parseFloat(item.lon);
          if (isNaN(la) || isNaN(lo)) return;
          const dist = distanceKm(refLat, refLon, la, lo);
          if (dist <= 90 && dist < bestDist) {
            bestDist = dist;
            best = { item, lat: la, lon: lo, dist };
          }
        });
        if (!best && list[0]) {
          const la = parseFloat(list[0].lat);
          const lo = parseFloat(list[0].lon);
          if (!isNaN(la) && !isNaN(lo)) {
            best = { item: list[0], lat: la, lon: lo, dist: distanceKm(refLat, refLon, la, lo) };
          }
        }
        if (!best) return null;
        return {
          lat: best.lat,
          lon: best.lon,
          displayName: best.item.display_name || q,
          shortName: (best.item.name && best.item.name.trim()) || q,
          roadProfile: classifyPlaceProfile(q, best.item.category, best.item.type, null),
          source: "nominatim",
          distanceKm: Number(best.dist.toFixed(1))
        };
      } catch (e) {
        return null;
      }
    }

    const firstHit = await tryNominatim(biasedQuery, true);
    if (firstHit && (firstHit.distanceKm == null || firstHit.distanceKm <= 90)) return cacheGeoResult(firstHit);
    if (biasedQuery !== q) {
      const secondHit = await tryNominatim(q, true);
      if (secondHit && (secondHit.distanceKm == null || secondHit.distanceKm <= 90)) return cacheGeoResult(secondHit);
    }
    return cacheGeoResult(firstHit || null);
  }

  async function fetchRouteAirQualitySample(points, startHour, durationMins) {
    if (!Array.isArray(points) || points.length === 0) return null;
    const lats = points.map(function (p) { return Number(p.lat).toFixed(4); }).join(",");
    const lons = points.map(function (p) { return Number(p.lon).toFixed(4); }).join(",");
    const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide&hourly=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&timezone=auto&forecast_days=1`;
    const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=wind_speed_10m&hourly=wind_speed_10m&timezone=auto&forecast_days=1`;

    const hr0 = Math.max(0, Math.min(23, Math.floor(Number(startHour) || 0)));
    const spanHrs = Math.max(1, Math.min(3, Math.ceil(((Number(startHour) % 1) * 60 + (durationMins || 30)) / 60)));
    const hrIndices = [];
    for (let i = 0; i < spanHrs; i++) {
      hrIndices.push((hr0 + i) % 24);
    }

    function avgHourlyField(hourlyObj, key) {
      const arr = hourlyObj && Array.isArray(hourlyObj[key]) ? hourlyObj[key] : null;
      if (!arr) return null;
      const vals = hrIndices.map(function (idx) { return arr[idx]; }).filter(function (v) { return v != null && !isNaN(v); });
      if (vals.length === 0) return null;
      return vals.reduce(function (s, v) { return s + Number(v); }, 0) / vals.length;
    }

    try {
      const [aqRes, wxRes] = await Promise.all([fetchWithTimeout(aqUrl), fetchWithTimeout(wxUrl)]);
      if (!aqRes.ok) return null;
      const aqJson = await aqRes.json();
      const wxJson = wxRes.ok ? await wxRes.json() : [];
      const aqList = Array.isArray(aqJson) ? aqJson : [aqJson];
      const wxList = Array.isArray(wxJson) ? wxJson : [wxJson];

      return points.map(function (pt, idx) {
        const aqItem = aqList[idx] || aqList[0] || {};
        const wxItem = wxList[idx] || wxList[0] || {};
        const h = aqItem.hourly || {};
        const c = aqItem.current || {};
        const wh = (wxItem && wxItem.hourly) || {};
        const wc = (wxItem && wxItem.current) || {};

        const pm25Raw = avgHourlyField(h, "pm2_5");
        const pm25 = Math.round(pm25Raw != null ? pm25Raw : (c.pm2_5 || 0));
        const aqiRaw = avgHourlyField(h, "us_aqi");
        const aqiBase = aqiRaw != null ? Math.round(aqiRaw) : (computeUsAqiFromPm25(pm25) || (c.us_aqi || 0));
        const pm10 = Math.round(avgHourlyField(h, "pm10") != null ? avgHourlyField(h, "pm10") : (c.pm10 || 0));
        const no2UgRaw = avgHourlyField(h, "nitrogen_dioxide") != null ? avgHourlyField(h, "nitrogen_dioxide") : (c.nitrogen_dioxide || 0);
        const o3Ug = Math.round(avgHourlyField(h, "ozone") != null ? avgHourlyField(h, "ozone") : (c.ozone || 0));
        const windVal = avgHourlyField(wh, "wind_speed_10m");
        const windKmh = Number(windVal != null ? windVal : (wc.wind_speed_10m || 6)).toFixed(1);

        // Reflect micro-environment corridor contrast (busy arterial tailpipe NO2 vs park buffer)
        const no2Factor = pt.roadProfile === "arterial" ? 1.32 : pt.roadProfile === "park" ? 0.78 : 1.0;
        const aqiDelta = pt.roadProfile === "arterial" ? Math.round(Math.min(28, aqiBase * 0.12 + 6)) : pt.roadProfile === "park" ? -Math.round(Math.min(18, aqiBase * 0.08)) : 0;
        const aqi = Math.max(5, Math.min(500, aqiBase + aqiDelta));
        const no2Ug = Math.round(no2UgRaw * no2Factor);

        return {
          label: pt.label,
          shortName: pt.shortName || pt.label,
          lat: pt.lat,
          lon: pt.lon,
          roadProfile: pt.roadProfile || "local",
          aqi,
          baseAqi: aqiBase,
          pm25,
          pm10,
          no2Ppb: no2UgToPpb(no2Ug),
          no2Ug,
          o3Ug,
          windKmh
        };
      });
    } catch (e) {
      return null;
    }
  }

  function buildDynamicCityFromCoords(lat, lon, meta, detectedVia) {
    const displayName = (meta && meta.displayName) || `Location (${Number(lat).toFixed(2)}, ${Number(lon).toFixed(2)})`;
    const shortName = (meta && meta.shortName) || displayName;
    const locality = (meta && meta.locality) || shortName;
    const region = (meta && meta.region) || (meta && meta.country) || "Local Area";
    return {
      id: "live",
      isLiveLocation: true,
      detectedVia: detectedVia || "gps",
      geocodeSource: (meta && meta.source) || "reverse-geocode",
      googleMapsLabel: displayName,
      name: displayName,
      shortName,
      region,
      lat: Number(lat),
      lon: Number(lon),
      trafficPoint: `${Number(lat).toFixed(4)},${Number(lon).toFixed(4)}`,
      station: `${displayName} · Live Browser GPS`,
      cluster: `${shortName} Local Zone`,
      neighborhoodFilterLabel: `${shortName} Neighborhoods`,
      neighborhoods: [`All ${shortName}`, `${locality} Sector`, "Main Arterial Zone", "Residential Blocks"],
      corridors: [
        { name: `${shortName} Central Arterial`, peakFactor: 1.15 },
        { name: `${locality} Transit Ring`, peakFactor: 1.08 },
        { name: "Neighborhood Feeder Corridor", peakFactor: 0.94 }
      ],
      updatedAtMs: Date.now()
    };
  }

  function tryBrowserGeolocation(timeoutMs) {
    const ms = timeoutMs || 8000;
    return new Promise(function (resolve) {
      if (!navigator.geolocation) {
        resolve({ ok: false, reason: "unavailable" });
        return;
      }
      let settled = false;
      const timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          resolve({ ok: false, reason: "timeout" });
        }
      }, ms + 250);
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve({
            ok: true,
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            via: "gps"
          });
        },
        function (err) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          const code = err && err.code;
          const reason = code === 1 ? "denied" : code === 3 ? "timeout" : "unavailable";
          resolve({ ok: false, reason });
        },
        { enableHighAccuracy: false, timeout: ms, maximumAge: 300000 }
      );
    });
  }

  function distanceKm(lat1, lon1, lat2, lon2) {
    const toRad = function (d) { return (d * Math.PI) / 180; };
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  async function detectAndSyncUserLocation(options) {
    const opts = options || {};
    const switchActive = opts.switchActive !== false;
    const timeoutMs = opts.timeoutMs || 8000;
    const geo = await tryBrowserGeolocation(timeoutMs);

    if (!geo.ok) {
      // Case B: Silently and gracefully fall back to New Delhi (28.6139, 77.2090) without error modals
      if (opts.applyDefaultOnFail !== false && window.VAYU_STATE && window.VAYU_STATE.setDefaultLocationFallback) {
        window.VAYU_STATE.setDefaultLocationFallback();
      }
      status.locationNote = "New Delhi (Default)";
      if (opts.fetchTelemetry !== false) {
        await Promise.all([
          fetchAllCitiesLive(false),
          fetchCityHourlyLive("delhi", true)
        ]);
      }
      return {
        ok: false,
        mode: "default",
        reason: geo.reason,
        city: window.VAYU_DATA.CITIES.delhi
      };
    }

    // Case A: User allowed location sharing -> reverse-geocode (Google Maps primary / secondary fallback)
    const meta = await reverseGeocodeCoords(geo.lat, geo.lon);
    const cityObj = buildDynamicCityFromCoords(geo.lat, geo.lon, meta, "gps");
    if (window.VAYU_STATE && window.VAYU_STATE.setLiveLocation) {
      window.VAYU_STATE.setLiveLocation(cityObj, switchActive);
    }
    status.locationNote = `Live · ${cityObj.name}`;

    if (opts.fetchTelemetry !== false) {
      await Promise.all([
        fetchAllCitiesLive(true),
        fetchCityHourlyLive("live", true)
      ]);
    }

    return { ok: true, mode: "live", city: cityObj, via: "gps" };
  }

  async function maybeRefreshLiveInBackground(onUpdate) {
    if (!window.VAYU_STATE) return;
    const st = window.VAYU_STATE.state;
    if (st.locationMode !== "live") return;

    let permState = "unknown";
    try {
      if (navigator.permissions && navigator.permissions.query) {
        const perm = await navigator.permissions.query({ name: "geolocation" });
        permState = perm.state;
      }
    } catch (e) {}

    if (permState === "denied") {
      window.VAYU_STATE.setDefaultLocationFallback();
      await fetchCityHourlyLive("delhi", true);
      if (typeof onUpdate === "function") onUpdate();
      return;
    }

    if (permState === "granted") {
      const geo = await tryBrowserGeolocation(8000);
      if (!geo.ok) return;
      const cur = st.liveLocation;
      const movedKm = cur && typeof cur.lat === "number" ? distanceKm(cur.lat, cur.lon, geo.lat, geo.lon) : 999;
      if (movedKm > 1.5 || !cur || !cur.googleMapsLabel) {
        const meta = await reverseGeocodeCoords(geo.lat, geo.lon);
        const cityObj = buildDynamicCityFromCoords(geo.lat, geo.lon, meta, "gps");
        window.VAYU_STATE.setLiveLocation(cityObj, true);
        await Promise.all([fetchAllCitiesLive(true), fetchCityHourlyLive("live", true)]);
        if (typeof onUpdate === "function") onUpdate();
      }
    }
  }

  function getStatus() {
    return Object.assign({}, status, {
      hasTomTomKey: canUseProxy("traffic"),
      hasGoogleMapsKey: canUseProxy("geocode"),
      hasTomTomProxy: canUseProxy("traffic"),
      hasGoogleMapsProxy: canUseProxy("geocode"),
      citiesCount: Object.keys(window.VAYU_DATA.CITIES).length
    });
  }

  function parseLocationOrRouteInput(rawText) {
    const clean = (rawText || "").trim();
    if (!clean) return null;
    const match = clean.match(/^(.+?)\s*(?:→|->|=>|\bto\b)\s*(.+)$/i);
    if (match && match[1].trim() && match[2].trim()) {
      return { isRoute: true, startText: match[1].trim(), endText: match[2].trim() };
    }
    return { isRoute: false, startText: clean, endText: "" };
  }

  async function refreshTrafficLive(cityId) {
    const city = (cityId === "live" && window.VAYU_STATE && window.VAYU_STATE.state.liveLocation)
      ? window.VAYU_STATE.state.liveLocation
      : window.VAYU_DATA.CITIES[cityId];
    if (!city) return null;
    const hourlyRes = await fetchCityHourlyLive(cityId, true);
    if (!liveTraffic[cityId]) {
      const base = window.VAYU_STATE ? window.VAYU_STATE.getTraffic(cityId) : null;
      const tt = canUseProxy("traffic") ? await fetchTomTomForCity(city) : null;
      if (tt) {
        liveTraffic[cityId] = Object.assign({}, base || {}, tt);
      }
    }
    if (liveTraffic[cityId]) {
      liveTraffic[cityId].updatedAtText = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    }
    return {
      hourly: hourlyRes,
      traffic: liveTraffic[cityId] || null,
      telemetry: liveCities[cityId] || null,
      updatedAtText: status.lastUpdatedText
    };
  }

  async function checkTrafficForPlaceOrRoute(query, cityContext) {
    const parsed = parseLocationOrRouteInput(query);
    if (!parsed) {
      return { ok: false, error: "Enter a road, area, or Start → End route to check traffic." };
    }

    const city = cityContext || (window.VAYU_STATE && window.VAYU_STATE.getCity ? window.VAYU_STATE.getCity() : null);
    const startGeo = await forwardGeocodePlace(parsed.startText, city);
    if (!startGeo) {
      return { ok: false, error: `Could not find "${parsed.startText}". Try including the neighborhood or street name.` };
    }

    let endGeo = null;
    if (parsed.isRoute && parsed.endText) {
      endGeo = await forwardGeocodePlace(parsed.endText, city);
      if (!endGeo) {
        return { ok: false, error: `Found ${startGeo.shortName}, but could not locate "${parsed.endText}".` };
      }
    }

    const points = [{ label: parsed.isRoute ? "Start" : "Location", shortName: startGeo.shortName, lat: startGeo.lat, lon: startGeo.lon, roadProfile: startGeo.roadProfile }];
    let routeKm = null;
    if (endGeo) {
      routeKm = Number(distanceKm(startGeo.lat, startGeo.lon, endGeo.lat, endGeo.lon).toFixed(1));
      const midLat = (startGeo.lat + endGeo.lat) / 2;
      const midLon = (startGeo.lon + endGeo.lon) / 2;
      const midProfile = (startGeo.roadProfile === "park" && endGeo.roadProfile === "park") ? "park" : "arterial";
      points.push({ label: "Midpoint", shortName: `${startGeo.shortName}–${endGeo.shortName} corridor`, lat: midLat, lon: midLon, roadProfile: midProfile });
      points.push({ label: "End", shortName: endGeo.shortName, lat: endGeo.lat, lon: endGeo.lon, roadProfile: endGeo.roadProfile });
    }

    const lats = points.map(function (p) { return Number(p.lat).toFixed(4); }).join(",");
    const lons = points.map(function (p) { return Number(p.lon).toFixed(4); }).join(",");
    const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&current=us_aqi,pm2_5,nitrogen_dioxide,carbon_monoxide&timezone=auto&forecast_days=1`;
    const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=wind_speed_10m&timezone=auto&forecast_days=1`;
    const useTrafficProxy = canUseProxy("traffic");

    let aqList = [];
    let wxList = [];
    try {
      const [aqRes, wxRes] = await Promise.all([fetchWithTimeout(aqUrl), fetchWithTimeout(wxUrl)]);
      if (aqRes.ok) {
        const aqJson = await aqRes.json();
        aqList = Array.isArray(aqJson) ? aqJson : [aqJson];
      }
      if (wxRes.ok) {
        const wxJson = await wxRes.json();
        wxList = Array.isArray(wxJson) ? wxJson : [wxJson];
      }
    } catch (e) {}

    const ttFlows = await Promise.all(
      points.map(function (pt) {
        return useTrafficProxy ? fetchTomTomFlowSegment(`${pt.lat.toFixed(4)},${pt.lon.toFixed(4)}`) : Promise.resolve(null);
      })
    );

    const anyTomTom = ttFlows.some(Boolean);
    const segments = points.map(function (pt, idx) {
      const aqCurr = (aqList[idx] && aqList[idx].current) || (aqList[0] && aqList[0].current) || {};
      const wxCurr = (wxList[idx] && wxList[idx].current) || (wxList[0] && wxList[0].current) || {};
      const proxy = computeTrafficProxy({ corridors: [] }, aqCurr, wxCurr);
      const roadBoost = pt.roadProfile === "arterial" ? 1.14 : pt.roadProfile === "park" ? 0.68 : 0.94;
      const ttFlow = ttFlows[idx];
      const congestionPct = ttFlow
        ? ttFlow.congestionPct
        : Math.min(96, Math.max(12, Math.round(proxy.congestionPct * roadBoost)));
      const estSpeedKmh = ttFlow
        ? ttFlow.currentSpeedKmh
        : Math.max(9, Math.round(52 * (1 - congestionPct / 115)));
      const cls = classifyTrafficLevel(congestionPct, Boolean(ttFlow));
      const no2Ug = Math.round((aqCurr.nitrogen_dioxide || 22) * (pt.roadProfile === "arterial" ? 1.25 : pt.roadProfile === "park" ? 0.78 : 1));
      const aqi = aqCurr.us_aqi != null ? Math.round(aqCurr.us_aqi) : (computeUsAqiFromPm25(aqCurr.pm2_5) || 0);

      return {
        label: pt.label,
        name: pt.shortName,
        roadProfile: pt.roadProfile,
        congestionPct,
        estSpeedKmh,
        freeFlowSpeedKmh: ttFlow ? ttFlow.freeFlowSpeedKmh : 50,
        level: cls.level,
        status: congestionPct >= 65 ? "Heavy" : congestionPct >= 38 ? "Moderate" : "Flowing",
        aqi,
        no2Ug,
        source: ttFlow ? "TomTom Live Flow" : "Live NO₂/CO + Road Speed"
      };
    });

    const avgCongestion = Math.round(segments.reduce(function (s, x) { return s + x.congestionPct; }, 0) / segments.length);
    const avgSpeed = Math.round(segments.reduce(function (s, x) { return s + x.estSpeedKmh; }, 0) / segments.length);
    const maxCongestion = Math.max.apply(null, segments.map(function (x) { return x.congestionPct; }));
    const avgAqi = Math.round(segments.reduce(function (s, x) { return s + x.aqi; }, 0) / segments.length);
    const maxNo2 = Math.max.apply(null, segments.map(function (x) { return x.no2Ug; }));
    const overallCls = classifyTrafficLevel(maxCongestion, anyTomTom);

    return {
      ok: true,
      isRoute: Boolean(endGeo),
      title: endGeo ? `${startGeo.shortName} → ${endGeo.shortName}` : startGeo.shortName,
      subtitle: endGeo && routeKm != null ? `${routeKm} km span · ${startGeo.displayName.split(",")[0]} to ${endGeo.displayName.split(",")[0]}` : startGeo.displayName,
      congestionPct: avgCongestion,
      peakCongestionPct: maxCongestion,
      avgSpeedKmh: avgSpeed,
      avgAqi,
      maxNo2Ug: maxNo2,
      level: overallCls.level,
      tone: overallCls.tone,
      sourceLabel: anyTomTom ? "TomTom Live Traffic Flow + Open-Meteo" : "Live NO₂/CO + OpenStreetMap Road Telemetry",
      checkedAtText: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      segments
    };
  }

  window.VAYU_LIVE = {
    detectAndSyncUserLocation,
    maybeRefreshLiveInBackground,
    fetchAllCitiesLive,
    fetchCityHourlyLive,
    refreshTrafficLive,
    checkTrafficForPlaceOrRoute,
    getCityLiveTelemetry,
    getCityTraffic,
    getStatus,
    reverseGeocodeCoords,
    forwardGeocodePlace,
    fetchRouteAirQualitySample
  };
})(window);
