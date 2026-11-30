const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadScriptsInSandbox } = require("./_browser-harness");

describe("Shared VAYU_UTILS primitives", () => {
  const { window } = loadScriptsInSandbox(["js/utils.js"]);
  const U = window.VAYU_UTILS;

  it("escapes HTML special characters and strips tags safely", () => {
    assert.equal(U.escapeHtml('<img src="x" onerror=\'a\'>&'), "&lt;img src=&quot;x&quot; onerror=&#39;a&#39;&gt;&amp;");
    assert.equal(U.escapeHtml(null), "");
    assert.equal(U.stripHtmlTags("<b>Safe</b> <i>Text</i>"), "Safe Text");
  });

  it("validates image URLs and internal hash links strictly", () => {
    assert.equal(U.safeImageUrl("https://lh3.googleusercontent.com/avatar.png"), "https://lh3.googleusercontent.com/avatar.png");
    assert.equal(U.safeImageUrl("javascript:alert(1)"), "");
    assert.equal(U.safeImageUrl("http://insecure.example.com/a.png"), "");
    assert.equal(U.safeHashHref("#ai-assistant"), "#ai-assistant");
    assert.equal(U.safeHashHref("javascript:evil()"), "");
  });

  it("strips prototype-pollution keys and handles malformed JSON cleanly", () => {
    const parsed = U.safeJsonParse('{"city":"Kolkata","__proto__":{"polluted":true},"nested":{"constructor":"x"}}', null);
    assert.equal(parsed.city, "Kolkata");
    assert.equal(Object.prototype.hasOwnProperty.call(parsed, "__proto__"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(parsed.nested, "constructor"), false);
    assert.equal(U.safeJsonParse("{bad-json", "fallback"), "fallback");
  });

  it("reads and writes storage defensively even when storage throws", () => {
    const broken = {
      getItem() { throw new Error("SecurityError"); },
      setItem() { throw new Error("QuotaExceededError"); },
      removeItem() { throw new Error("SecurityError"); }
    };
    assert.equal(U.readStorage(broken, "k", "def"), "def");
    assert.equal(U.writeStorage(broken, "k", "v"), false);
    assert.equal(U.removeStorage(broken, "k"), false);
  });

  it("formats 12-hour clock windows and hour labels accurately", () => {
    assert.deepEqual(Object.assign({}, U.parseTimeStr("06:30")), { hr: 6, min: 30, floatHour: 6.5, inputVal: "06:30" });
    assert.equal(U.formatTime12h(0, 5), "12:05 AM");
    assert.equal(U.formatTime12h(13, 0), "1:00 PM");
    assert.equal(U.formatEndTime12h(23, 30, 60), "12:30 AM");
    assert.deepEqual(Object.assign({}, U.formatHourLabel(14)), { short: "2P", full: "2:00 PM" });
  });
});
