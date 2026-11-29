const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadScriptsInSandbox } = require("./_browser-harness");

describe("VAYU_UI XSS neutralization and URL validation", () => {
  it("escapes HTML metacharacters and attribute quotes", () => {
    const win = loadScriptsInSandbox(["js/ui-components.js"]);
    const raw = `<img src=x onerror="window.__xss=1"> & 'single'`;
    const escaped = win.VAYU_UI.escapeHtml(raw);
    assert.equal(escaped.includes("<img"), false);
    assert.equal(escaped.includes("&lt;img"), true);
    assert.equal(escaped.includes("&quot;"), true);
    assert.equal(escaped.includes("&#39;"), true);
  });

  it("validates image URLs and navigation hashes against unsafe protocols", () => {
    const win = loadScriptsInSandbox(["js/ui-components.js"]);
    const { safeImageUrl, safeHashHref } = win.VAYU_UI;

    assert.equal(safeImageUrl("https://lh3.googleusercontent.com/a/avatar.png"), "https://lh3.googleusercontent.com/a/avatar.png");
    assert.equal(safeImageUrl("assets/vayuwise-icon.png"), "assets/vayuwise-icon.png");
    assert.equal(safeImageUrl("javascript:alert(1)"), "");
    assert.equal(safeImageUrl("data:text/html,<script>alert(1)</script>"), "");
    assert.equal(safeImageUrl("http://insecure.example.com/x.png"), "");

    assert.equal(safeHashHref("#action-plan/schedule"), "#action-plan/schedule");
    assert.equal(safeHashHref("/dashboard"), "/dashboard");
    assert.equal(safeHashHref("javascript:alert(1)"), "");
    assert.equal(safeHashHref("https://evil.example.com"), "");
  });

  it("escapes summary card fields and strips unsafe hrefs during rendering", () => {
    const win = loadScriptsInSandbox(["js/ui-components.js"]);
    const html = win.VAYU_UI.renderSummaryCard({
      tag: "<b>Tag</b>",
      badge: '<script>x</script>',
      title: '<img src=x onerror="alert(1)">Title',
      summary: '<svg onload=alert(1)>Summary',
      actionLabel: "<a>Go</a>",
      href: "javascript:alert(2)"
    });

    assert.equal(html.includes("<img"), false);
    assert.equal(html.includes("<script"), false);
    assert.equal(html.includes("<svg"), false);
    assert.equal(html.includes("javascript:"), false);
    assert.equal(html.includes("&lt;img"), true);
  });
});
