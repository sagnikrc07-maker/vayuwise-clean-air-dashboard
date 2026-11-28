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
  const ai = {
    geminiApiKey: e.GEMINI_API_KEY || ""
  };
  const out =
    "// Generated at build time from environment variables\n" +
    "window.VAYU_FIREBASE_CONFIG = " + JSON.stringify(fb, null, 2) + ";\n" +
    "window.VAYU_MAPS_API_KEY = " + JSON.stringify(e.GOOGLE_MAPS_API_KEY || "") + ";\n" +
    "window.VAYU_AI_CONFIG = " + JSON.stringify(ai, null, 2) + ";\n";
  fs.writeFileSync(outPath, out, "utf8");
  console.log("Generated js/firebase-config.local.js from environment variables");
} else if (!fs.existsSync(outPath) && fs.existsSync(examplePath)) {
  fs.copyFileSync(examplePath, outPath);
  if (e.GOOGLE_MAPS_API_KEY) {
    fs.appendFileSync(outPath, "\nwindow.VAYU_MAPS_API_KEY = " + JSON.stringify(e.GOOGLE_MAPS_API_KEY) + ";\n", "utf8");
  }
  console.log("Fallback: copied js/firebase-config.example.js to js/firebase-config.local.js");
}
