const fs = require("fs");
const path = require("path");

const outPath = path.join(__dirname, "..", "js", "firebase-config.local.js");
const examplePath = path.join(__dirname, "..", "js", "firebase-config.example.js");
const e = process.env;

if (e.FIREBASE_API_KEY && e.FIREBASE_PROJECT_ID) {
  const fb = {
    apiKey: e.FIREBASE_API_KEY,
    authDomain: e.FIREBASE_AUTH_DOMAIN || "",
    projectId: e.FIREBASE_PROJECT_ID || "",
    storageBucket: e.FIREBASE_STORAGE_BUCKET || "",
    messagingSenderId: e.FIREBASE_MESSAGING_SENDER_ID || "",
    appId: e.FIREBASE_APP_ID || "",
    measurementId: e.FIREBASE_MEASUREMENT_ID || ""
  };
  // Only expose non-secret boolean capability flags in static client config; private API keys stay strictly server-side in /api/*
  const caps = {
    gemini: Boolean(e.GEMINI_API_KEY && e.GEMINI_API_KEY.trim() && e.GEMINI_API_KEY !== "YOUR_GEMINI_API_KEY"),
    maps: Boolean(e.GOOGLE_MAPS_API_KEY && e.GOOGLE_MAPS_API_KEY.trim() && e.GOOGLE_MAPS_API_KEY !== "YOUR_GOOGLE_MAPS_API_KEY"),
    tomtom: Boolean(e.TOMTOM_API_KEY && e.TOMTOM_API_KEY.trim() && e.TOMTOM_API_KEY !== "YOUR_TOMTOM_KEY")
  };
  const out =
    "// Generated at build time from environment variables (server secrets excluded)\n" +
    "window.VAYU_FIREBASE_CONFIG = " + JSON.stringify(fb, null, 2) + ";\n" +
    "window.VAYU_PROXY_CAPS = " + JSON.stringify(caps, null, 2) + ";\n";
  fs.writeFileSync(outPath, out, "utf8");
  console.log("Generated js/firebase-config.local.js (Firebase public config + capability flags only)");
} else if (!fs.existsSync(outPath) && fs.existsSync(examplePath)) {
  fs.copyFileSync(examplePath, outPath);
  console.log("Fallback: copied js/firebase-config.example.js to js/firebase-config.local.js");
}
