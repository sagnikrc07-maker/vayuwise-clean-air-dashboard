# Reads .env and generates gitignored js/firebase-config.local.js without printing secrets
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$envPath = Join-Path $root ".env"
$outPath = Join-Path $root "js\firebase-config.local.js"

if (-not (Test-Path $envPath)) {
  Write-Error "Missing .env file. Copy .env.example to .env first."
  exit 1
}

$vars = @{}
Get-Content $envPath | ForEach-Object {
  $line = $_.Trim()
  if ($line -and -not $line.StartsWith("#") -and $line -match '^([A-Z0-9_]+)=(.*)$') {
    $vars[$matches[1]] = $matches[2].Trim()
  }
}

$content = @"
// Auto-generated from .env (gitignored; Firebase public web config only — do not expose private keys)
window.VAYU_FIREBASE_CONFIG = {
  apiKey: "$($vars['FIREBASE_API_KEY'])",
  authDomain: "$($vars['FIREBASE_AUTH_DOMAIN'])",
  projectId: "$($vars['FIREBASE_PROJECT_ID'])",
  storageBucket: "$($vars['FIREBASE_STORAGE_BUCKET'])",
  messagingSenderId: "$($vars['FIREBASE_MESSAGING_SENDER_ID'])",
  appId: "$($vars['FIREBASE_APP_ID'])",
  measurementId: "$($vars['FIREBASE_MEASUREMENT_ID'])"
};
window.VAYU_PROXY_CAPS = {
  gemini: false,
  maps: false,
  tomtom: false
};
"@

Set-Content -Path $outPath -Value $content -Encoding UTF8
Write-Output "Synced Firebase client config to js/firebase-config.local.js"
