// Vercel Serverless Proxy for Google Maps Geocoding (keeps GOOGLE_MAPS_API_KEY strictly server-side)
const { applySecurityHeaders, isAllowedOrigin, isValidCoords, sanitizeTextInput } = require("./_utils");

module.exports = async function handler(req, res) {
  applySecurityHeaders(res);

  if (!isAllowedOrigin(req)) {
    return res.status(403).json({ error: "Origin not permitted" });
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const key = (process.env.GOOGLE_MAPS_API_KEY || "").trim();
  if (!key || key === "YOUR_GOOGLE_MAPS_API_KEY") {
    return res.status(200).json({ configured: false, status: "UNCONFIGURED", results: [] });
  }

  const mode = String((req.query && req.query.mode) || "forward");
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, 7500);

  try {
    let url = "";
    if (mode === "reverse") {
      const lat = Number(req.query && req.query.lat);
      const lon = Number(req.query && req.query.lon);
      if (!isValidCoords(lat, lon)) {
        return res.status(400).json({ error: "Invalid coordinates" });
      }
      url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat.toFixed(6)},${lon.toFixed(6)}&key=${encodeURIComponent(key)}`;
    } else if (mode === "forward") {
      const rawAddress = String((req.query && req.query.q) || "");
      const address = sanitizeTextInput(rawAddress, 160);
      const bounds = String((req.query && req.query.bounds) || "").trim();
      if (!address || rawAddress.trim().length > 160) {
        return res.status(400).json({ error: "Invalid address query" });
      }
      if (bounds && !/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?\|-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(bounds)) {
        return res.status(400).json({ error: "Invalid bounds parameter" });
      }
      url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}${bounds ? `&bounds=${encodeURIComponent(bounds)}` : ""}&key=${encodeURIComponent(key)}`;
    } else {
      return res.status(400).json({ error: "Invalid geocode mode" });
    }

    const upstream = await fetch(url, { signal: controller.signal });
    if (!upstream.ok) {
      return res.status(upstream.status).json({ configured: true, status: "ERROR", results: [] });
    }
    const data = await upstream.json();
    return res.status(200).json({
      configured: true,
      status: data && data.status,
      results: Array.isArray(data && data.results) ? data.results.slice(0, 3) : []
    });
  } catch (e) {
    return res.status(502).json({ configured: true, status: "ERROR", results: [] });
  } finally {
    clearTimeout(timer);
  }
};
