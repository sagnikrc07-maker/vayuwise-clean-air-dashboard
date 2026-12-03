const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const CODE_DIRS = ["api", "scripts", "js"];
const SKIP_FILES = new Set(["js/proxy-caps.local.js", "js/firebase-config.local.js"]);
const MAX_FN_LINES = 95;

const RE_ESC_CHAIN = new RegExp('\\.replace\\(/&/g,\\s*"&amp;"\\)');
const RE_VAR_DECL = /(?:^|[;{\s])var\s+[A-Za-z_$]/;
const RE_EMPTY_CATCH = /catch\s*(?:\([^)]*\))?\s*\{\s*\}/;
const RE_FN_HEADER = /^\s*(?:async\s+)?function\b/;
const RE_ARROW_OR_METHOD = /\)\s*(?:=>)?\s*\{\s*$/;

function collectFiles(dirRel, out) {
  const fullDir = path.join(ROOT, dirRel);
  if (!fs.existsSync(fullDir)) return;
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    const rel = (dirRel ? dirRel + "/" : "") + entry.name;
    if (entry.isDirectory()) {
      collectFiles(rel, out);
    } else if (entry.isFile() && entry.name.endsWith(".js") && !SKIP_FILES.has(rel)) {
      out.push(rel);
    }
  }
}

function stripStringsAndLineComments(line) {
  let out = "";
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const next = line[i + 1];
    if (!inSingle && !inDouble && !inTemplate && ch === "/" && next === "/") {
      break;
    }
    if (!inDouble && !inTemplate && ch === "'" && line[i - 1] !== "\\") {
      inSingle = !inSingle;
      out += " ";
      continue;
    }
    if (!inSingle && !inTemplate && ch === '"' && line[i - 1] !== "\\") {
      inDouble = !inDouble;
      out += " ";
      continue;
    }
    if (!inSingle && !inDouble && ch === "`" && line[i - 1] !== "\\") {
      inTemplate = !inTemplate;
      out += " ";
      continue;
    }
    out += (inSingle || inDouble || inTemplate) ? " " : ch;
  }
  return out;
}

function countBraces(cleanLine) {
  let delta = 0;
  for (let i = 0; i < cleanLine.length; i++) {
    if (cleanLine[i] === "{") delta++;
    else if (cleanLine[i] === "}") delta--;
  }
  return delta;
}

function analyzeFile(rel, code) {
  const errors = [];
  if (rel !== "js/utils.js" && rel !== "scripts/quality-check.js" && RE_ESC_CHAIN.test(code)) {
    errors.push(`${rel}: duplicate HTML escape chain detected (use window.VAYU_UTILS.escapeHtml)`);
  }
  const strippedEmptyCheck = code.replace(/\/\*[\s\S]*?\*\//g, "");
  if (RE_EMPTY_CATCH.test(strippedEmptyCheck)) {
    errors.push(`${rel}: empty catch block detected`);
  }

  const lines = code.split(/\r?\n/);
  const stack = [];
  let braceDepth = 0;
  let longestFn = { name: "", lines: 0, start: 0 };

  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx];
    const clean = stripStringsAndLineComments(raw);
    if (RE_VAR_DECL.test(clean)) {
      errors.push(`${rel}:${idx + 1}: forbidden 'var' declaration (use const/let)`);
    }

    const prevDepth = braceDepth;
    const isIife = idx === 0 && /^\s*\(function\b/.test(raw);
    const opensFn = !isIife && RE_FN_HEADER.test(raw) && clean.includes("{");
    braceDepth += countBraces(clean);

    if (opensFn && braceDepth > prevDepth) {
      stack.push({ name: raw.trim().slice(0, 64), startLine: idx + 1, targetDepth: prevDepth });
    }
    while (stack.length > 0 && braceDepth <= stack[stack.length - 1].targetDepth) {
      const doneFn = stack.pop();
      const span = idx - doneFn.startLine + 1;
      if (span > longestFn.lines) {
        longestFn = { name: doneFn.name, lines: span, start: doneFn.startLine };
      }
      if (span > MAX_FN_LINES && RE_ARROW_OR_METHOD.test(raw) === false) {
        errors.push(`${rel}:${doneFn.startLine}: function spans ${span} lines (limit ${MAX_FN_LINES}) — ${doneFn.name}`);
      } else if (span > MAX_FN_LINES) {
        errors.push(`${rel}:${doneFn.startLine}: function spans ${span} lines (limit ${MAX_FN_LINES}) — ${doneFn.name}`);
      }
    }
  }
  return { errors, longestFn };
}

function checkHtmlA11yAndCsp(errors) {
  const htmlPath = path.join(ROOT, "index.html");
  if (!fs.existsSync(htmlPath)) {
    errors.push("index.html: file missing");
    return;
  }
  const html = fs.readFileSync(htmlPath, "utf8");
  if (!html.includes('href="#main-content"')) {
    errors.push("index.html: missing skip-to-content link (#main-content)");
  }
  if (!html.includes('id="main-content"')) {
    errors.push("index.html: missing id=\"main-content\" landmark");
  }
  if (/on(click|load|error|change|submit)\s*=/i.test(html)) {
    errors.push("index.html: inline event handler attribute detected");
  }
  const scriptTags = html.match(/<script\b[^>]*>/gi) || [];
  for (const tag of scriptTags) {
    if (!/\bsrc\s*=/.test(tag)) {
      errors.push("index.html: inline <script> tag without src detected");
    }
  }
  const iconTags = html.match(/<span[^>]*material-symbols-outlined[^>]*>/gi) || [];
  for (const tag of iconTags) {
    if (!/\baria-hidden\s*=\s*"true"/.test(tag)) {
      errors.push(`index.html: decorative Material Symbols icon missing aria-hidden="true": ${tag.slice(0, 80)}`);
    }
  }
}

function runQualityAudit() {
  const files = [];
  for (const d of CODE_DIRS) collectFiles(d, files);

  const errors = [];
  let maxOverall = { rel: "", lines: 0, start: 0 };

  for (const rel of files) {
    const code = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const res = analyzeFile(rel, code);
    errors.push(...res.errors);
    if (res.longestFn.lines > maxOverall.lines) {
      maxOverall = { rel, lines: res.longestFn.lines, start: res.longestFn.start };
    }
  }

  checkHtmlA11yAndCsp(errors);

  if (errors.length > 0) {
    for (const err of errors) console.error("QUALITY FAIL:", err);
    process.exit(1);
  }
  console.log(
    `Quality & A11y audit OK across ${files.length} JS modules + index.html (max function: ${maxOverall.rel}:${maxOverall.start} = ${maxOverall.lines} lines).`
  );
}

runQualityAudit();
