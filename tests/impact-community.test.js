const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadScriptsInSandbox } = require("./_browser-harness");

const ROOT = path.resolve(__dirname, "..");

describe("Impact Tracker & Community Simulator calculations", () => {
  const { window } = loadScriptsInSandbox([
    "js/data.js",
    "js/state.js",
    "js/recommendations.js",
    "js/pages/impactTracker.js",
    "js/pages/community.js"
  ]);
  const impact = window.VAYU_PAGES["impact-tracker"];
  const community = window.VAYU_PAGES.community;

  it("computes collective simulator CO2, PM2.5, and multiplier scaling", () => {
    const emptySim = community.computeSimulatorMetrics(100, { commute: false, burning: false, idling: false, cooking: false });
    assert.equal(emptySim.totalCo2, 0);
    assert.equal(emptySim.totalPm25, "0.0");
    assert.equal(emptySim.multiplier, 1);

    const fullSim = community.computeSimulatorMetrics(1000, { commute: true, burning: true, idling: true, cooking: true });
    assert.equal(fullSim.totalCo2, 40000);
    assert.equal(fullSim.totalPm25, "92.0");
    assert.equal(fullSim.multiplier, 1150);
    assert.equal(fullSim.barPct > 10 && fullSim.barPct <= 98, true);
  });

  it("maps impact chart values monotonically and caps PM2.5 reduction at 68%", () => {
    assert.equal(impact.valToY(320) < impact.valToY(210), true);
    assert.equal(impact.valToY(210) < impact.valToY(110), true);
    assert.equal(impact.valToY(110) < impact.valToY(60), true);

    const sampleItems = [
      { id: "a1", title: "Seal Doors", topic: "Indoor Shield", impactBadge: "-25%", co2Kg: 1.5, pm25ReductionPct: 40 },
      { id: "a2", title: "Batch Errands", topic: "Routine Shift", impactBadge: "-40%", co2Kg: 2.3, pm25ReductionPct: 45 }
    ];
    const summary = impact.computeImpactSummary(sampleItems, ["a1", "a2"], { pm25: 100 });
    assert.equal(summary.ledgerRows.length, 2);
    assert.equal(Number(summary.totalCo2.toFixed(1)), 3.8);
    assert.equal(summary.displayReductionPct, 68);
    assert.equal(summary.avgIndoorSavedUg, 68);
    assert.equal(summary.equivKm > 0, true);
  });

  it("models lower indoor PM2.5 with HEPA filtration and action deductions", () => {
    const liveHourly = Array.from({ length: 24 }, (_, idx) => ({ aqi: 120 + idx }));
    const seriesNoHepa = impact.buildLiveRangeSeries("today", { aqi: 180, pm25: 90, hourly: liveHourly }, { filtration: [] }, 0);
    const seriesHepa = impact.buildLiveRangeSeries("today", { aqi: 180, pm25: 90, hourly: liveHourly }, { filtration: ["HEPA Purifier"] }, 20);
    assert.equal(seriesHepa.hasLiveData, true);
    assert.equal(seriesHepa.indoorPts.length, seriesHepa.outdoorPts.length);
    assert.equal(seriesHepa.indoorPts[0] < seriesNoHepa.indoorPts[0], true);
  });
});

describe("Accessibility landmarks and heading hierarchy across index.html & pages", () => {
  it("provides skip-link, main landmark, live toast region, and page h1 headings", () => {
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    assert.equal(html.includes('href="#main-content"'), true);
    assert.equal(html.includes('id="main-content"'), true);
    assert.equal(html.includes('role="status"'), true);

    const pageFiles = [
      "js/pages/dashboard.js",
      "js/pages/actionPlan.js",
      "js/pages/impactTracker.js",
      "js/pages/aiAssistant.js",
      "js/pages/community.js",
      "js/pages/settings.js",
      "js/pages/auth.js",
      "js/pages/onboarding.js"
    ];
    for (const rel of pageFiles) {
      const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
      assert.equal(/<h1\b/.test(src), true, `${rel} must render an accessible <h1> heading`);
    }
  });
});
