const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const utils = require("../api/_utils");
const geminiHandler = require("../api/gemini");
const trafficHandler = require("../api/traffic");
const geocodeHandler = require("../api/geocode");

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
}

describe("Serverless API proxy security utilities", () => {
  it("enforces same-host Origin and Referer checks", () => {
    assert.equal(utils.isAllowedOrigin({ headers: { host: "vayuwise.vercel.app", origin: "https://vayuwise.vercel.app" } }), true);
    assert.equal(utils.isAllowedOrigin({ headers: { host: "vayuwise.vercel.app", origin: "https://evil.example.com" } }), false);
    assert.equal(utils.isAllowedOrigin({ headers: { host: "vayuwise.vercel.app", referer: "https://evil.example.com/attack" } }), false);
    assert.equal(utils.isAllowedOrigin({ headers: { host: "vayuwise.vercel.app", origin: "not a url" } }), false);
  });

  it("validates geographic coordinates strictly within WGS84 bounds", () => {
    assert.equal(utils.isValidCoords(28.6139, 77.2090), true);
    assert.equal(utils.isValidCoords(-90, 180), true);
    assert.equal(utils.isValidCoords(91, 77), false);
    assert.equal(utils.isValidCoords(28, 181), false);
    assert.equal(utils.isValidCoords(NaN, 77), false);
  });

  it("strips ASCII control characters and limits length in text queries", () => {
    assert.equal(utils.sanitizeTextInput("  hello\u0000world\u0007  ", 20), "helloworld");
    assert.equal(utils.sanitizeTextInput("abcdef", 3), "abc");
  });
});

describe("API proxy handlers", () => {
  it("blocks cross-origin requests with 403 across all handlers", async () => {
    for (const handler of [geminiHandler, trafficHandler, geocodeHandler]) {
      const res = createMockRes();
      await handler({ method: "GET", headers: { host: "vayuwise.vercel.app", origin: "https://attacker.tld" }, query: {} }, res);
      assert.equal(res.statusCode, 403);
      assert.equal(res.headers["cache-control"], "no-store");
      assert.equal(res.headers["x-content-type-options"], "nosniff");
      assert.equal(res.headers["x-frame-options"], "DENY");
    }
  });

  it("rejects disallowed HTTP methods cleanly", async () => {
    const resGemini = createMockRes();
    await geminiHandler({ method: "DELETE", headers: { host: "localhost" } }, resGemini);
    assert.equal(resGemini.statusCode, 405);

    const resTraffic = createMockRes();
    await trafficHandler({ method: "POST", headers: { host: "localhost" }, query: {} }, resTraffic);
    assert.equal(resTraffic.statusCode, 405);

    const resGeocode = createMockRes();
    await geocodeHandler({ method: "POST", headers: { host: "localhost" }, query: {} }, resGeocode);
    assert.equal(resGeocode.statusCode, 405);
  });

  it("validates Gemini payload bounds and unconfigured server state", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const resGet = createMockRes();
      await geminiHandler({ method: "GET", headers: { host: "localhost" } }, resGet);
      assert.equal(resGet.statusCode, 200);
      assert.equal(resGet.body.configured, false);

      process.env.GEMINI_API_KEY = "dummy-server-key";
      const resBad = createMockRes();
      await geminiHandler({
        method: "POST",
        headers: { host: "localhost" },
        body: { systemInstruction: "sys", userPrompt: "x".repeat(20001) }
      }, resBad);
      assert.equal(resBad.statusCode, 400);
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it("validates Traffic & Geocode coordinates cleanly", async () => {
    const prevTt = process.env.TOMTOM_API_KEY;
    const prevGm = process.env.GOOGLE_MAPS_API_KEY;
    process.env.TOMTOM_API_KEY = "dummy-tt";
    process.env.GOOGLE_MAPS_API_KEY = "dummy-gm";
    try {
      const resBadPoint = createMockRes();
      await trafficHandler({ method: "GET", headers: { host: "localhost" }, query: { point: "95.0,77.0" } }, resBadPoint);
      assert.equal(resBadPoint.statusCode, 400);

      const resBadGeo = createMockRes();
      await geocodeHandler({ method: "GET", headers: { host: "localhost" }, query: { mode: "reverse", lat: "200", lon: "77" } }, resBadGeo);
      assert.equal(resBadGeo.statusCode, 400);

      const resBadMode = createMockRes();
      await geocodeHandler({ method: "GET", headers: { host: "localhost" }, query: { mode: "admin" } }, resBadMode);
      assert.equal(resBadMode.statusCode, 400);
    } finally {
      if (prevTt === undefined) delete process.env.TOMTOM_API_KEY;
      else process.env.TOMTOM_API_KEY = prevTt;
      if (prevGm === undefined) delete process.env.GOOGLE_MAPS_API_KEY;
      else process.env.GOOGLE_MAPS_API_KEY = prevGm;
    }
  });

  it("proxies Traffic & Geocode happy paths and unconfigured key responses", async () => {
    const prevTt = process.env.TOMTOM_API_KEY;
    const prevGm = process.env.GOOGLE_MAPS_API_KEY;
    const prevFetch = globalThis.fetch;
    const calledUrls = [];

    delete process.env.TOMTOM_API_KEY;
    delete process.env.GOOGLE_MAPS_API_KEY;
    const unconfTt = createMockRes();
    await trafficHandler({ method: "GET", headers: { host: "localhost" }, query: { point: "22.57,88.36" } }, unconfTt);
    assert.equal(unconfTt.body.configured, false);

    const unconfGm = createMockRes();
    await geocodeHandler({ method: "GET", headers: { host: "localhost" }, query: { mode: "reverse", lat: "22.57", lon: "88.36" } }, unconfGm);
    assert.equal(unconfGm.body.configured, false);

    process.env.TOMTOM_API_KEY = "dummy-tt";
    process.env.GOOGLE_MAPS_API_KEY = "dummy-gm";
    globalThis.fetch = async (url) => {
      calledUrls.push(String(url));
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, flowSegmentData: { currentSpeed: 28, freeFlowSpeed: 50 }, status: "OK", results: [] })
      };
    };

    try {
      const okTt = createMockRes();
      await trafficHandler({ method: "GET", headers: { host: "localhost" }, query: { point: "22.5726,88.3639" } }, okTt);
      assert.equal(okTt.statusCode, 200);
      assert.equal(okTt.body.flowSegmentData.currentSpeed, 28);
      assert.equal(calledUrls[0].includes("api.tomtom.com/traffic"), true);

      const okRev = createMockRes();
      await geocodeHandler({ method: "GET", headers: { host: "localhost" }, query: { mode: "reverse", lat: "22.5726", lon: "88.3639" } }, okRev);
      assert.equal(okRev.statusCode, 200);
      assert.equal(calledUrls[1].includes("latlng=22.572600,88.363900"), true);

      const okFwd = createMockRes();
      await geocodeHandler({ method: "GET", headers: { host: "localhost" }, query: { mode: "forward", q: "Salt Lake", bounds: "22.2,88.0|22.9,88.7" } }, okFwd);
      assert.equal(okFwd.statusCode, 200);
      assert.equal(calledUrls[2].includes("address=Salt%20Lake"), true);
      assert.equal(calledUrls[2].includes("bounds="), true);
    } finally {
      globalThis.fetch = prevFetch;
      if (prevTt === undefined) delete process.env.TOMTOM_API_KEY;
      else process.env.TOMTOM_API_KEY = prevTt;
      if (prevGm === undefined) delete process.env.GOOGLE_MAPS_API_KEY;
      else process.env.GOOGLE_MAPS_API_KEY = prevGm;
    }
  });

  it("falls back automatically across Gemini model cascade on transient 503", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    const prevFetch = globalThis.fetch;
    const calledUrls = [];
    process.env.GEMINI_API_KEY = "dummy-server-key";

    globalThis.fetch = async (url, init) => {
      calledUrls.push({ url: String(url), body: JSON.parse(init.body) });
      if (calledUrls.length === 1) {
        return {
          ok: false,
          status: 503,
          text: async () => JSON.stringify({ error: { message: "High demand" } })
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ badge: "Safe 6 AM" }) }] } }]
        })
      };
    };

    try {
      const res = createMockRes();
      await geminiHandler({
        method: "POST",
        headers: { host: "vayuwise.vercel.app", origin: "https://vayuwise.vercel.app" },
        body: { systemInstruction: "Respond JSON", userPrompt: "is 6am park safe?" }
      }, res);

      assert.equal(res.statusCode, 200);
      assert.equal(calledUrls.length, 2);
      assert.equal(calledUrls[0].url.includes("gemini-3.1-flash-lite"), true);
      assert.equal(calledUrls[1].url.includes("gemini-flash-lite-latest"), true);
      assert.equal(res.body.vayuModel, "gemini-flash-lite-latest");

      const h2Spec = geminiHandler.MODEL_CASCADE.find((m) => m.id === "gemini-4-hydrogen");
      assert.equal(Boolean(h2Spec && h2Spec.thinkingConfig && h2Spec.thinkingConfig.thinkingLevel === "low"), true);
    } finally {
      globalThis.fetch = prevFetch;
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it("does not cascade onto fallback models when upstream rejects with 400", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    const prevFetch = globalThis.fetch;
    let callCount = 0;
    process.env.GEMINI_API_KEY = "dummy-server-key";

    globalThis.fetch = async () => {
      callCount++;
      return {
        ok: false,
        status: 400,
        text: async () => JSON.stringify({ error: { message: "Invalid argument" } })
      };
    };

    try {
      const res = createMockRes();
      await geminiHandler({
        method: "POST",
        headers: { host: "localhost" },
        body: { systemInstruction: "sys", userPrompt: "question" }
      }, res);
      assert.equal(res.statusCode, 400);
      assert.equal(callCount, 1);
    } finally {
      globalThis.fetch = prevFetch;
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
    }
  });
});
