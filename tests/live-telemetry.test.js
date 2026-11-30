const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadScriptsInSandbox } = require("./_browser-harness");

describe("Live telemetry calculations, EPA breakpoints & route parsing", () => {
  const { window } = loadScriptsInSandbox([
    "js/data.js",
    "js/state.js",
    "js/live-telemetry.js"
  ]);
  const live = window.VAYU_LIVE;

  it("computes US EPA PM2.5 AQI accurately across concentration breakpoints", () => {
    assert.equal(live.computeUsAqiFromPm25(null), null);
    assert.equal(live.computeUsAqiFromPm25(NaN), null);
    assert.equal(live.computeUsAqiFromPm25(0), 0);
    assert.equal(live.computeUsAqiFromPm25(9.0), 50);
    assert.equal(live.computeUsAqiFromPm25(35.4), 100);
    assert.equal(live.computeUsAqiFromPm25(55.4), 150);
    assert.equal(live.computeUsAqiFromPm25(125.4), 200);
    assert.equal(live.computeUsAqiFromPm25(225.4), 300);
    assert.equal(live.computeUsAqiFromPm25(500.4), 500);
    assert.equal(live.computeUsAqiFromPm25(620), 500);
  });

  it("classifies numeric US AQI brackets into expected health tiers", () => {
    assert.equal(live.classifyAqi(35).category, "Good Air");
    assert.equal(live.classifyAqi(85).category, "Moderate Air");
    assert.equal(live.classifyAqi(125).category, "Unhealthy (Sensitive)");
    assert.equal(live.classifyAqi(175).category, "Unhealthy");
    assert.equal(live.classifyAqi(250).category, "Very Unhealthy");
    assert.equal(live.classifyAqi(380).category, "Severe Smog");
  });

  it("parses single places vs multi-segment start-to-end corridor queries", () => {
    assert.equal(live.parseLocationOrRouteInput("   "), null);
    assert.deepEqual(Object.assign({}, live.parseLocationOrRouteInput("Ballygunge")), {
      isRoute: false,
      startText: "Ballygunge",
      endText: ""
    });
    assert.deepEqual(Object.assign({}, live.parseLocationOrRouteInput("Salt Lake -> Sector V")), {
      isRoute: true,
      startText: "Salt Lake",
      endText: "Sector V"
    });
    assert.deepEqual(Object.assign({}, live.parseLocationOrRouteInput("Park Street to Esplanade")), {
      isRoute: true,
      startText: "Park Street",
      endText: "Esplanade"
    });
  });

  it("classifies arterial roads vs green park spaces consistently", () => {
    assert.equal(live.classifyPlaceProfile("EM Bypass Junction", "", "", []), "arterial");
    assert.equal(live.classifyPlaceProfile("Rabindra Sarovar Park", "", "", []), "park");
    assert.equal(live.classifyPlaceProfile("NH-19 Highway", "", "", []), "arterial");
    assert.equal(live.classifyPlaceProfile("Hindustan Road", "", "", []), "local");
  });

  it("builds dynamic city telemetry descriptor and traffic proxy safely", () => {
    const cityObj = live.buildDynamicCityFromCoords(22.5726, 88.3639, {
      displayName: "Park Street, Kolkata",
      shortName: "Park Street",
      locality: "Park Street",
      region: "West Bengal",
      source: "nominatim"
    }, "gps");

    assert.equal(cityObj.id, "live");
    assert.equal(cityObj.isLiveLocation, true);
    assert.equal(cityObj.trafficPoint, "22.5726,88.3639");
    assert.equal(cityObj.corridors.length, 3);

    const proxy = live.computeTrafficProxy(cityObj, { nitrogen_dioxide: 60, carbon_monoxide: 1100 }, { wind_speed_10m: 5.5 });
    assert.equal(proxy.mode, "emission-proxy");
    assert.equal(proxy.congestionPct >= 14 && proxy.congestionPct <= 95, true);
    assert.equal(proxy.corridors.length, 3);
  });
});
