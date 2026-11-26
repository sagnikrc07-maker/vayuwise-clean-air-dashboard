(function (window) {
  "use strict";

  const CACHE_KEY = "vayuwise_live_cache_v2";
  const TOMTOM_KEY_STORAGE = "vayuwise_tomtom_key";
  const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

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

  function getTomTomKey() {
    try {
      const local = window.localStorage.getItem(TOMTOM_KEY_STORAGE);
      if (local && local.trim()) return local.trim();
    } catch (e) { }
    if (window.VAYU_TOMTOM_KEY && window.VAYU_TOMTOM_KEY !== "YOUR_TOMTOM_KEY") {
      return window.VAYU_TOMTOM_KEY;
    }
    return null;
  }

  function setTomTomKey(key) {
    try {
      const clean = (key || "").trim();
      if (clean) {
        window.localStorage.setItem(TOMTOM_KEY_STORAGE, clean);
      } else {
        window.localStorage.removeItem(TOMTOM_KEY_STORAGE);
      }
    } catch (e) { }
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
      corridors
    };
  }

  async function fetchTomTomForCity(city, key) {
    if (!key || !city.trafficPoint) return null;
    try {
      const url = `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?point=${encodeURIComponent(city.trafficPoint)}&unit=KMPH&key=${encodeURIComponent(key)}`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const seg = data && data.flowSegmentData;
      if (!seg || !seg.freeFlowSpeed) return null;
      const ratio = Math.max(0, Math.min(1, 1 - seg.currentSpeed / seg.freeFlowSpeed));
      const congestionPct = Math.round(ratio * 100);
      let level = "Smooth";
      let tone = "secondary";
      if (congestionPct >= 60) { level = "Severe Congestion"; tone = "error"; }
      else if (congestionPct >= 38) { level = "Heavy Traffic"; tone = "tertiary"; }
      else if (congestionPct >= 20) { level = "Moderate Flow"; tone = "secondary"; }

      return {
        mode: "tomtom-live",
        sourceLabel: "TomTom Live Traffic Flow API",
        congestionPct,
        level,
        tone,
        currentSpeedKmh: seg.currentSpeed,
        freeFlowSpeedKmh: seg.freeFlowSpeed,
        corridors: (city.corridors || []).map(function (c, i) {
          const factor = i === 0 ? 1 : c.peakFactor || 1;
          const pct = Math.min(96, Math.max(5, Math.round(congestionPct * factor)));
          return {
            name: c.name,
            congestionPct: pct,
            estSpeedKmh: Math.max(8, Math.round(seg.freeFlowSpeed * (1 - pct / 110))),
            status: pct >= 55 ? "Heavy" : pct >= 30 ? "Moderate" : "Flowing"
          };
        })
      };
    } catch (e) {
      return null;
    }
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
      const responses = await Promise.all([fetch(aqUrl), fetch(wxUrl)]);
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
      // Still check optional TomTom live traffic if key configured
      const ttKey = getTomTomKey();
      if (ttKey) {
        const tt = await fetchTomTomForCity(city, ttKey);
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
      const [aqRes, wxRes] = await Promise.all([fetch(aqUrl), fetch(wxUrl)]);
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
        const ttKey = getTomTomKey();
        if (ttKey) {
          const tt = await fetchTomTomForCity(city, ttKey);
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

  async function reverseGeocodeCoords(lat, lon) {
    try {
      const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const g = await res.json();
      const locality = g.locality || g.city || g.principalSubdivision || "";
      const city = g.city || g.locality || g.principalSubdivision || "Your Location";
      const country = g.countryCode || g.countryName || "";
      const region = g.principalSubdivision || "";
      return {
        city,
        locality,
        region,
        country,
        displayName: country ? `${city}, ${country}` : city
      };
    } catch (e) {
      return null;
    }
  }

  function buildDynamicCityFromCoords(lat, lon, meta, detectedVia) {
    const shortName = (meta && (meta.city || meta.locality)) || "Live Location";
    const locality = (meta && meta.locality) || shortName;
    const region = (meta && meta.region) || (meta && meta.country) || "Local Area";
    const displayName = (meta && meta.displayName) || `${shortName} (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
    return {
      id: "live",
      isLiveLocation: true,
      detectedVia: detectedVia || "ip",
      name: displayName,
      shortName,
      region,
      lat: Number(lat),
      lon: Number(lon),
      trafficPoint: `${Number(lat).toFixed(4)},${Number(lon).toFixed(4)}`,
      station: `${locality !== shortName ? locality + ", " : ""}${shortName} (${detectedVia === "gps" ? "Live GPS" : "Live Web Location"})`,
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

  function tryBrowserGeolocation() {
    return new Promise(function (resolve) {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }
      let settled = false;
      const timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, 4500);
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            via: "gps"
          });
        },
        function () {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 4000, maximumAge: 300000 }
      );
    });
  }

  async function tryIpGeolocation() {
    try {
      const res = await fetch("https://get.geojs.io/v1/ip/geo.json");
      if (!res.ok) return null;
      const d = await res.json();
      const lat = parseFloat(d.latitude);
      const lon = parseFloat(d.longitude);
      if (isNaN(lat) || isNaN(lon)) return null;
      const city = d.city || d.region || "Live Location";
      const country = d.country_code || d.country || "";
      return {
        lat,
        lon,
        via: "ip",
        meta: {
          city,
          locality: city,
          region: d.region || country,
          country,
          displayName: country ? `${city}, ${country}` : city
        }
      };
    } catch (e) {
      return null;
    }
  }

  async function detectAndSyncUserLocation(options) {
    const opts = options || {};
    const switchActive = opts.switchActive !== false;
    let coords = opts.promptGps !== false ? await tryBrowserGeolocation() : null;
    let meta = null;

    if (coords) {
      meta = await reverseGeocodeCoords(coords.lat, coords.lon);
    } else if (opts.forceIpFallback !== false) {
      const ipGeo = await tryIpGeolocation();
      if (ipGeo) {
        coords = { lat: ipGeo.lat, lon: ipGeo.lon, via: "ip" };
        meta = ipGeo.meta;
      }
    }

    if (!coords) {
      return { ok: false, error: "Could not detect live location automatically." };
    }

    const cityObj = buildDynamicCityFromCoords(coords.lat, coords.lon, meta, coords.via);
    if (window.VAYU_STATE && window.VAYU_STATE.setLiveLocation) {
      window.VAYU_STATE.setLiveLocation(cityObj, switchActive);
    }
    status.locationNote = `${coords.via === "gps" ? "GPS" : "Live IP"} · ${cityObj.name}`;

    await Promise.all([
      fetchAllCitiesLive(true),
      fetchCityHourlyLive("live", true)
    ]);

    return { ok: true, city: cityObj, via: coords.via };
  }

  function getStatus() {
    return Object.assign({}, status, {
      hasTomTomKey: Boolean(getTomTomKey()),
      citiesCount: Object.keys(window.VAYU_DATA.CITIES).length
    });
  }

  window.VAYU_LIVE = {
    detectAndSyncUserLocation,
    fetchAllCitiesLive,
    fetchCityHourlyLive,
    getCityLiveTelemetry,
    getCityTraffic,
    getStatus,
    getTomTomKey,
    setTomTomKey
  };
})(window);
