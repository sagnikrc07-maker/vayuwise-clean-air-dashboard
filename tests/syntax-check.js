const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const TARGET_DIRS = ["api", "scripts", "js", "tests"];

function collectJsFiles(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectJsFiles(full, out);
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      out.push(full);
    }
  }
}

const files = [];
for (const d of TARGET_DIRS) {
  collectJsFiles(path.join(ROOT, d), files);
}

let failures = 0;
for (const file of files) {
  const code = fs.readFileSync(file, "utf8");
  try {
    new vm.Script(code, { filename: file });
  } catch (err) {
    failures++;
    console.error(`Syntax error in ${path.relative(ROOT, file)}: ${err.message}`);
  }
}

if (failures > 0) {
  process.exit(1);
}
console.log(`Syntax OK across ${files.length} JavaScript files.`);
