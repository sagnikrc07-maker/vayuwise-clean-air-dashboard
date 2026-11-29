// Vercel Serverless Proxy for TomTom Live Traffic Flow (keeps TOMTOM_API_KEY strictly server-side)
const { applySecurityHeaders, isAllowedOrigin, isValidCoords } = require("./_utils");

module.exports = async function handler(req, res) {
  applySecurityHeaders(res);

  if (!isAllowedOrigin(req)) {
    return res.status(403).json({ error: "Origin not permitted" });
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const key = (process.env.TOMTOM_API_KEY || "").trim();
  if (!key || key === "YOUR_TOMTOM_KEY") {
    return res.status(200).json({ configured: false, flowSegmentData: null });
  }

  const point = String((req.query && req.query.point) || "").trim();
  const match = point.match(/^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match || !isValidCoords(Number(match[1]), Number(match[2]))) {
    return res.status(400).json({ error: "Invalid point coordinates" });
  }

  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, 7500);

  try {
    const url = `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?point=${encodeURIComponent(point)}&unit=KMPH&key=${encodeURIComponent(key)}`;
    const upstream = await fetch(url, { signal: controller.signal });
    if (!upstream.ok) {
      return res.status(upstream.status).json({ configured: true, flowSegmentData: null });
    }
    const data = await upstream.json();
    const seg = data && data.flowSegmentData ? {
      currentSpeed: data.flowSegmentData.currentSpeed,
      freeFlowSpeed: data.flowSegmentData.freeFlowSpeed
    } : null;
    return res.status(200).json({ configured: true, flowSegmentData: seg });
  } catch (e) {
    return res.status(502).json({ configured: true, flowSegmentData: null });
  } finally {
    clearTimeout(timer);
  }
};
