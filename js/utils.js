/**
 * Shared sanitization, URL safety, storage, time formatting, and fetch utilities for VayuWise.
 * Loaded before data, telemetry, AI, state, and UI modules.
 */
(function (window) {
  "use strict";

  const UNSAFE_OBJECT_KEYS = {
    "__proto__": true,
    "constructor": true,
    "prototype": true
  };

  /**
   * Escapes HTML metacharacters and attribute quotes to prevent XSS in DOM templates.
   * @param {unknown} str
   * @returns {string}
   */
  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Strips any HTML tags from plain text values prior to escaping/rendering.
   * @param {unknown} str
   * @returns {string}
   */
  function stripHtmlTags(str) {
    return String(str == null ? "" : str).replace(/<\/?[^>]+(>|$)/g, "").trim();
  }

  /**
   * Allows only safe https:// image URLs or relative assets/ paths.
   * @param {unknown} url
   * @returns {string}
   */
  function safeImageUrl(url) {
    if (typeof url !== "string") return "";
    const trimmed = url.trim();
    if (!trimmed) return "";
    if (/^https:\/\//i.test(trimmed)) return trimmed;
    if (/^assets\/[a-zA-Z0-9._\/-]+$/i.test(trimmed)) return trimmed;
    return "";
  }

  /**
   * Allows only internal hash (#route) or relative root (/path) navigation URLs.
   * @param {unknown} href
   * @returns {string}
   */
  function safeHashHref(href) {
    if (typeof href !== "string") return "";
    const trimmed = href.trim();
    if (/^#[a-zA-Z0-9_\/-]*$/.test(trimmed)) return trimmed;
    if (/^\/[a-zA-Z0-9_\/.-]*$/.test(trimmed)) return trimmed;
    return "";
  }

  /**
   * Recursively strips prototype-pollution keys from deserialized JSON objects.
   * @param {unknown} val
   * @param {number} [depth]
   * @returns {unknown}
   */
  function stripUnsafeKeys(val, depth) {
    const d = depth || 0;
    if (d > 8 || val == null || typeof val !== "object") return val;
    if (Array.isArray(val)) {
      return val.map(function (item) { return stripUnsafeKeys(item, d + 1); });
    }
    const clean = {};
    Object.keys(val).forEach(function (k) {
      if (UNSAFE_OBJECT_KEYS[k]) return;
      clean[k] = stripUnsafeKeys(val[k], d + 1);
    });
    return clean;
  }

  /**
   * Parses JSON defensively and removes unsafe prototype keys.
   * @param {string} raw
   * @param {unknown} fallbackVal
   * @returns {unknown}
   */
  function safeJsonParse(raw, fallbackVal) {
    if (!raw || typeof raw !== "string") return fallbackVal;
    try {
      return stripUnsafeKeys(JSON.parse(raw), 0);
    } catch (err) {
      return fallbackVal;
    }
  }

  /**
   * Safely reads a string value from Web Storage, returning fallbackVal when blocked or unavailable.
   * @param {Storage} storage
   * @param {string} key
   * @param {string|null} [fallbackVal]
   * @returns {string|null}
   */
  function readStorage(storage, key, fallbackVal) {
    const fb = fallbackVal === undefined ? null : fallbackVal;
    try {
      if (!storage || typeof storage.getItem !== "function") return fb;
      const val = storage.getItem(key);
      return val === null ? fb : val;
    } catch (err) {
      return fb;
    }
  }

  /**
   * Safely writes a string value to Web Storage, returning true on success.
   * @param {Storage} storage
   * @param {string} key
   * @param {string} value
   * @returns {boolean}
   */
  function writeStorage(storage, key, value) {
    try {
      if (!storage || typeof storage.setItem !== "function") return false;
      storage.setItem(key, String(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  /**
   * Safely removes a key from Web Storage.
   * @param {Storage} storage
   * @param {string} key
   */
  function removeStorage(storage, key) {
    try {
      if (storage && typeof storage.removeItem === "function") {
        storage.removeItem(key);
      }
    } catch (err) {
      return false;
    }
    return true;
  }

  /**
   * Performs fetch with an explicit AbortController timeout.
   * @param {string} url
   * @param {RequestInit} [options]
   * @param {number} [timeoutMs]
   * @returns {Promise<Response>}
   */
  async function fetchWithTimeout(url, options, timeoutMs) {
    const ms = timeoutMs || 8000;
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, ms);
    try {
      const opts = Object.assign({}, options || {}, { signal: controller.signal });
      return await fetch(url, opts);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Parses an HH:MM time string into bounded 24h fields.
   * @param {string} timeStr
   * @returns {{hr:number, min:number, floatHour:number, inputVal:string}}
   */
  function parseTimeStr(timeStr) {
    const clean = String(timeStr || "18:00").trim();
    const m = clean.match(/^(\d{1,2}):(\d{2})$/);
    let hr = m ? parseInt(m[1], 10) : 18;
    let min = m ? parseInt(m[2], 10) : 0;
    if (isNaN(hr) || hr < 0 || hr > 23) hr = 18;
    if (isNaN(min) || min < 0 || min > 59) min = 0;
    return {
      hr,
      min,
      floatHour: hr + min / 60,
      inputVal: String(hr).padStart(2, "0") + ":" + String(min).padStart(2, "0")
    };
  }

  /**
   * Formats 24h hour/minute into 12-hour "H:MM AM/PM".
   * @param {number} hr24
   * @param {number} [min]
   * @returns {string}
   */
  function formatTime12h(hr24, min) {
    const h = ((hr24 % 24) + 24) % 24;
    const m = Math.max(0, Math.min(59, min || 0));
    const suffix = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
  }

  /**
   * Formats an activity end time from start hour/min + duration minutes.
   * @param {number} hr24
   * @param {number} min
   * @param {number} [durationMins]
   * @returns {string}
   */
  function formatEndTime12h(hr24, min, durationMins) {
    const total = hr24 * 60 + min + (durationMins || 30);
    return formatTime12h(Math.floor(total / 60) % 24, total % 60);
  }

  /**
   * Formats an hourly chart slot into short ("6A") and full ("6:00 AM") labels.
   * @param {number} hr24
   * @returns {{short:string, full:string}}
   */
  function formatHourLabel(hr24) {
    const h = ((hr24 % 24) + 24) % 24;
    if (h === 0) return { short: "12A", full: "12:00 AM" };
    if (h < 12) return { short: h + "A", full: h + ":00 AM" };
    if (h === 12) return { short: "12P", full: "12:00 PM" };
    return { short: (h - 12) + "P", full: (h - 12) + ":00 PM" };
  }

  window.VAYU_UTILS = {
    escapeHtml,
    stripHtmlTags,
    safeImageUrl,
    safeHashHref,
    stripUnsafeKeys,
    safeJsonParse,
    readStorage,
    writeStorage,
    removeStorage,
    fetchWithTimeout,
    parseTimeStr,
    formatTime12h,
    formatEndTime12h,
    formatHourLabel
  };
})(window);
