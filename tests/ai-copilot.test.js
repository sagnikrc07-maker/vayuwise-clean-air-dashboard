const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadScriptsInSandbox } = require("./_browser-harness");

describe("VAYU_AI context builder, JSON extractor, and Smog Copilot intent diversity", () => {
  it("extracts balanced JSON objects even with markdown fences or trailing text", () => {
    const win = loadScriptsInSandbox(["js/ui-components.js", "js/ai-engine.js"]);
    const raw = '```json\n{"badge":"Test","steps":[{"title":"A","desc":"B"}]}\n```\nExtra trailing commentary {"ignored":true}';
    const parsed = win.VAYU_AI.extractJson(raw);
    assert.equal(parsed.badge, "Test");
    assert.equal(parsed.steps[0].title, "A");
  });

  it("includes all 24 hourly forecast entries in environmental context prompts", () => {
    const win = loadScriptsInSandbox(["js/data.js", "js/ui-components.js", "js/ai-engine.js"]);
    const city = win.VAYU_DATA.CITIES.kolkata;
    const hourly = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      label: `${h}h`,
      full: `${h === 0 ? 12 : h > 12 ? h - 12 : h}:00 ${h >= 12 ? "PM" : "AM"}`,
      aqi: 90 + h
    }));
    const ctx = win.VAYU_AI.buildEnvironmentalContext(city, { aqi: 155, pm25: 62, hourly }, {});
    assert.equal(ctx.includes("6:00 AM:96"), true);
    assert.equal(ctx.includes("5:00 PM:107"), true);
    assert.equal(ctx.includes("11:00 PM:113"), true);
  });

  it("produces distinct, hour-accurate replies across park time, windows, kitchen, and inversion questions", () => {
    const win = loadScriptsInSandbox(["js/data.js", "js/ui-components.js", "js/pages/aiAssistant.js"]);
    const copilot = win.VAYU_PAGES["ai-assistant"];
    const city = win.VAYU_DATA.CITIES.kolkata;

    const hourly = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      full: `${h === 0 ? 12 : h > 12 ? h - 12 : h}:00 ${h >= 12 ? "PM" : "AM"}`,
      aqi: h === 6 ? 168 : h === 14 ? 88 : h === 17 ? 155 : 130,
      pm25: h === 6 ? 78 : h === 14 ? 29 : 65,
      windKmh: 6,
      note: h === 6 ? "Early commuter buildup" : ""
    }));
    const telemetry = {
      aqi: 155,
      pm25: 65,
      windKmh: 6.4,
      cleanWindowRange: "1:00 PM – 4:00 PM",
      cleanWindowAqi: "~88",
      hourly
    };
    const profile = { filtration: ["Natural Ventilation Only"], sensitivity: "Asthma / Wheezing", healthConditions: ["Asthma / Wheezing"] };

    const park6am = copilot.buildCopilotReply("is it safe for the park at 6am", city, telemetry, profile);
    assert.equal(park6am.intro.includes("6:00 AM"), true);
    assert.equal(park6am.intro.includes("168"), true);
    assert.equal(park6am.intro.includes("5:00 PM"), false);

    const winReply = copilot.buildCopilotReply("can I open bedroom windows right now", city, telemetry, profile);
    const cookReply = copilot.buildCopilotReply("why does gas cooking spike indoor pollution", city, telemetry, profile);
    const sunsetReply = copilot.buildCopilotReply("why does evening air worsen at sunset", city, telemetry, profile);

    assert.equal(park6am.badge !== winReply.badge, true);
    assert.equal(winReply.badge !== cookReply.badge, true);
    assert.equal(cookReply.badge !== sunsetReply.badge, true);
    assert.equal(winReply.badge, "Keep Apertures Sealed");
    assert.equal(cookReply.badge, "Kitchen & Indoor Smoke Shield");
    assert.equal(sunsetReply.badge, "Atmospheric Dispersion Physics");
  });
});
