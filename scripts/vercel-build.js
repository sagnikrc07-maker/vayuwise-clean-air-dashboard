const fs = require("fs");
const path = require("path");

const outPath = path.join(__dirname, "..", "js", "proxy-caps.local.js");
const examplePath = path.join(__dirname, "..", "js", "proxy-caps.example.js");
const e = process.env;

// Only expose non-secret boolean capability flags in static client config; private API keys stay strictly server-side in /api/*
const caps = {
  gemini: Boolean(e.GEMINI_API_KEY && e.GEMINI_API_KEY.trim() && e.GEMINI_API_KEY !== "YOUR_GEMINI_API_KEY"),
  maps: Boolean(e.GOOGLE_MAPS_API_KEY && e.GOOGLE_MAPS_API_KEY.trim() && e.GOOGLE_MAPS_API_KEY !== "YOUR_GOOGLE_MAPS_API_KEY"),
  tomtom: Boolean(e.TOMTOM_API_KEY && e.TOMTOM_API_KEY.trim() && e.TOMTOM_API_KEY !== "YOUR_TOMTOM_KEY")
};

if (caps.gemini || caps.maps || caps.tomtom) {
  const out =
    "// Generated at build time from environment variables (server secrets excluded)\n" +
    "window.VAYU_PROXY_CAPS = " + JSON.stringify(caps, null, 2) + ";\n";
  fs.writeFileSync(outPath, out, "utf8");
  console.log("Generated js/proxy-caps.local.js (capability flags only)");
} else if (!fs.existsSync(outPath) && fs.existsSync(examplePath)) {
  fs.copyFileSync(examplePath, outPath);
  console.log("Fallback: copied js/proxy-caps.example.js to js/proxy-caps.local.js");
}
