/**
 * Shared security and validation utilities for VayuWise Vercel serverless proxies.
 */

function applySecurityHeaders(res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
}

function isAllowedOrigin(req) {
  const headers = (req && req.headers) || {};
  const host = String(headers.host || "").trim().toLowerCase();
  const origin = headers.origin;
  const referer = headers.referer;

  if (origin) {
    if (!host) return false;
    try {
      return new URL(origin).host.toLowerCase() === host;
    } catch (e) {
      return false;
    }
  }

  if (referer && host) {
    try {
      return new URL(referer).host.toLowerCase() === host;
    } catch (e) {
      return false;
    }
  }

  return true;
}

function isValidCoords(lat, lon) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function sanitizeTextInput(val, maxLen) {
  if (typeof val !== "string") return "";
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLen || 256);
}

module.exports = {
  applySecurityHeaders,
  isAllowedOrigin,
  isValidCoords,
  sanitizeTextInput
};
