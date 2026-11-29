// Vercel Serverless Proxy for Gemini 4 Hydrogen (keeps GEMINI_API_KEY strictly server-side)
const { applySecurityHeaders, isAllowedOrigin, sanitizeTextInput } = require("./_utils");

const MODEL_ID = "gemini-4-hydrogen";

module.exports = async function handler(req, res) {
  applySecurityHeaders(res);

  if (!isAllowedOrigin(req)) {
    return res.status(403).json({ error: "Origin not permitted" });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const hasKey = Boolean(apiKey && apiKey !== "YOUR_GEMINI_API_KEY");

  if (req.method === "GET") {
    return res.status(200).json({ configured: hasKey, model: MODEL_ID });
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

  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, 18000);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_ID}:generateContent`;
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: "user", parts: [{ text: usr }] }],
        generationConfig: {
          temperature: 0.45,
          maxOutputTokens: 4096,
          responseMimeType: "application/json"
        }
      })
    });

    const text = await upstream.text().catch(function () { return ""; });
    if (!upstream.ok) {
      let msg = "Upstream AI service error";
      try {
        const parsedErr = JSON.parse(text);
        if (parsedErr && parsedErr.error && parsedErr.error.message) {
          msg = String(parsedErr.error.message).split("\n")[0].slice(0, 160);
        }
      } catch (e) {}
      return res.status(upstream.status).json({ error: msg, status: upstream.status });
    }

    const data = text ? JSON.parse(text) : {};
    return res.status(200).json(data);
  } catch (err) {
    const isAbort = err && err.name === "AbortError";
    return res.status(isAbort ? 504 : 502).json({
      error: isAbort ? "Upstream AI request timed out" : "Unable to reach upstream AI service"
    });
  } finally {
    clearTimeout(timer);
  }
};
