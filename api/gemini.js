// Vercel Serverless Proxy for Gemini AI models (keeps GEMINI_API_KEY strictly server-side)
const { applySecurityHeaders, isAllowedOrigin, sanitizeTextInput } = require("./_utils");

const MODEL_CASCADE = [
  {
    id: "gemini-3.1-flash-lite",
    label: "Gemini 3.1 Flash-Lite",
    timeoutMs: 6500,
    thinkingConfig: null
  },
  {
    id: "gemini-flash-lite-latest",
    label: "Gemini Flash-Lite",
    timeoutMs: 6500,
    thinkingConfig: null
  },
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    timeoutMs: 7000,
    thinkingConfig: { thinkingLevel: "low" }
  }
];

const PRIMARY_MODEL_ID = MODEL_CASCADE[0].id;
const TOTAL_CASCADE_BUDGET_MS = 21000;

function isTransientUpstreamStatus(status) {
  return status === 404 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function buildRequestPayload(modelSpec, sys, usr) {
  const generationConfig = {
    temperature: 0.45,
    maxOutputTokens: 2048,
    responseMimeType: "application/json"
  };
  if (modelSpec && modelSpec.thinkingConfig) {
    generationConfig.thinkingConfig = modelSpec.thinkingConfig;
  }
  return {
    systemInstruction: { parts: [{ text: sys }] },
    contents: [{ role: "user", parts: [{ text: usr }] }],
    generationConfig
  };
}

function parseUpstreamErrorMessage(text) {
  let msg = "Upstream AI service error";
  try {
    const parsedErr = JSON.parse(text);
    if (parsedErr && parsedErr.error && parsedErr.error.message) {
      msg = String(parsedErr.error.message).split("\n")[0].slice(0, 160);
    }
  } catch (err) {
    return msg;
  }
  return msg;
}

async function callModelOnce(modelSpec, apiKey, sys, usr, budgetLeftMs) {
  const timeoutMs = Math.max(2500, Math.min(modelSpec.timeoutMs, budgetLeftMs));
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, timeoutMs);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelSpec.id}:generateContent`;

  try {
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      signal: controller.signal,
      body: JSON.stringify(buildRequestPayload(modelSpec, sys, usr))
    });

    const text = await upstream.text().catch(function () { return ""; });
    if (!upstream.ok) {
      return {
        ok: false,
        status: upstream.status,
        transient: isTransientUpstreamStatus(upstream.status),
        error: parseUpstreamErrorMessage(text)
      };
    }

    const data = text ? JSON.parse(text) : {};
    data.vayuModel = modelSpec.id;
    data.vayuModelLabel = modelSpec.label;
    return { ok: true, status: 200, data };
  } catch (err) {
    const isAbort = Boolean(err && err.name === "AbortError");
    return {
      ok: false,
      status: isAbort ? 504 : 502,
      transient: true,
      error: isAbort ? "Upstream AI request timed out" : "Unable to reach upstream AI service"
    };
  } finally {
    clearTimeout(timer);
  }
}

async function handler(req, res) {
  applySecurityHeaders(res);

  if (!isAllowedOrigin(req)) {
    return res.status(403).json({ error: "Origin not permitted" });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const hasKey = Boolean(apiKey && apiKey !== "YOUR_GEMINI_API_KEY");

  if (req.method === "GET") {
    return res.status(200).json({
      configured: hasKey,
      model: PRIMARY_MODEL_ID,
      cascade: MODEL_CASCADE.map(function (m) { return m.id; })
    });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!hasKey) {
    return res.status(503).json({ error: "Gemini API key is not configured on the server." });
  }

  let body = req.body;
  if (typeof body === "string") {
    if (body.length > 32768) {
      return res.status(413).json({ error: "Request payload too large" });
    }
    try {
      body = JSON.parse(body);
    } catch (e) {
      return res.status(400).json({ error: "Invalid JSON body" });
    }
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "Invalid request payload" });
  }

  const rawSys = typeof body.systemInstruction === "string" ? body.systemInstruction : "";
  const rawUsr = typeof body.userPrompt === "string" ? body.userPrompt : "";
  if (rawSys.length > 8000 || rawUsr.length > 20000) {
    return res.status(400).json({ error: "Invalid prompt payload" });
  }

  const sys = sanitizeTextInput(rawSys, 8000);
  const usr = sanitizeTextInput(rawUsr, 20000);
  if (!sys || !usr) {
    return res.status(400).json({ error: "Invalid prompt payload" });
  }

  const deadline = Date.now() + TOTAL_CASCADE_BUDGET_MS;
  let lastFailure = { status: 503, error: "Upstream AI service unavailable" };

  for (let i = 0; i < MODEL_CASCADE.length; i++) {
    const budgetLeftMs = deadline - Date.now();
    if (budgetLeftMs < 2500) break;

    const attempt = await callModelOnce(MODEL_CASCADE[i], apiKey, sys, usr, budgetLeftMs);
    if (attempt.ok) {
      return res.status(200).json(attempt.data);
    }
    lastFailure = attempt;
    if (!attempt.transient) {
      break;
    }
  }

  return res.status(lastFailure.status || 502).json({
    error: lastFailure.error || "Upstream AI service error",
    status: lastFailure.status || 502
  });
}

handler.MODEL_CASCADE = MODEL_CASCADE;
handler.buildRequestPayload = buildRequestPayload;
module.exports = handler;
