const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadScriptsInSandbox } = require("./_browser-harness");

describe("VAYU_RECO and VAYU_CUSTOM_PLAN logic", () => {
  it("calibrates sensitivity thresholds strictly to AQI 100+ for sensitive signed-in households", () => {
    const win = loadScriptsInSandbox(["js/data.js", "js/recommendations.js", "js/custom-plan-advisor.js"]);
    const cp = win.VAYU_CUSTOM_PLAN;

    const guestSens = cp.getSensitivityContext({ user: null, profile: { healthConditions: ["Asthma / Wheezing"] } });
    assert.equal(guestSens.isSensitive, false);
    assert.equal(guestSens.avoidThreshold, 150);

    const sensitiveAuth = cp.getSensitivityContext({
      user: { uid: "u1" },
      profile: { healthConditions: ["Asthma / Wheezing"], hasChildrenUnder12: true }
    });
    assert.equal(sensitiveAuth.isSensitive, true);
    assert.equal(sensitiveAuth.avoidThreshold, 100);
    assert.equal(sensitiveAuth.cautionThreshold, 76);
  });

  it("evaluates activity timing cleanly against EPA/VayuWise AQI limits", () => {
    const win = loadScriptsInSandbox(["js/data.js", "js/recommendations.js", "js/custom-plan-advisor.js"]);
    const cp = win.VAYU_CUSTOM_PLAN;

    const city = win.VAYU_DATA.CITIES.delhi;
    const sampleHourly = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      aqi: h >= 13 && h <= 15 ? 85 : 185,
      pm25: h >= 13 && h <= 15 ? 28 : 95,
      windKmh: 9
    }));
    const telemetry = { aqi: 185, pm25: 95, cleanWindowRange: "1:00 PM – 4:00 PM", cleanWindowAqi: "~85", hourly: sampleHourly };

    const rushVerdict = cp.buildTimingVerdict({
      activity: "Evening Walk",
      startTime: "18:00",
      durationMins: 45,
      city,
      telemetry,
      state: { user: null, profile: {} }
    });
    assert.equal(rushVerdict.tier, "avoid");
    assert.equal(rushVerdict.chipLabel, "Avoid Time");

    const cleanVerdict = cp.buildTimingVerdict({
      activity: "Evening Walk",
      startTime: "14:00",
      durationMins: 45,
      city,
      telemetry,
      state: { user: { uid: "u1" }, profile: { healthConditions: ["None of the above"] } }
    });
    assert.equal(cleanVerdict.tier, "good");
    assert.equal(cleanVerdict.chipLabel, "Breathable");
  });

  it("generates three distinct categories for AI fallback suggestions", () => {
    const win = loadScriptsInSandbox(["js/data.js", "js/recommendations.js"]);
    const city = win.VAYU_DATA.CITIES.delhi;
    const suggestions = win.VAYU_RECO.generateAiSuggestions(
      "bedroom sleep",
      city,
      { aqi: 210, pm25: 112, windKmh: 4, cleanWindowRange: "1:00 PM – 4:00 PM" },
      { homeType: "Apartment", commute: ["Metro"], gasBurnerRoutines: ["Morning Tea"] }
    );

    assert.equal(suggestions.length, 3);
    assert.deepEqual(
      Array.from(suggestions, (s) => s.category),
      ["indoor", "routines", "alternatives"]
    );
  });
});
