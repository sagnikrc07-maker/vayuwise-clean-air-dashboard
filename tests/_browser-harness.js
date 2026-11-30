const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");

function createStorageMock(initial) {
  const store = Object.assign({}, initial || {});
  return {
    getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; },
    clear() { for (const k of Object.keys(store)) delete store[k]; },
    _dump() { return Object.assign({}, store); }
  };
}

function createBrowserSandbox(options) {
  const opts = options || {};
  const ls = createStorageMock(opts.initialLocalStorage);
  const ss = createStorageMock(opts.initialSessionStorage);
  const classSet = new Set();

  const dummyEl = () => ({
    classList: {
      toggle() {},
      add() {},
      remove() {},
      contains() { return false; }
    },
    addEventListener() {},
    removeEventListener() {},
    querySelectorAll() { return []; },
    querySelector() { return null; },
    setAttribute() {},
    removeAttribute() {},
    getAttribute() { return ""; },
    focus() {},
    innerHTML: "",
    textContent: ""
  });

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Set,
    Map,
    Promise,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout,
    clearTimeout,
    AbortController,
    URL,
    localStorage: ls,
    sessionStorage: ss,
    location: { protocol: "https:", hostname: "vayuwise.vercel.app", hash: "#dashboard" },
    navigator: { geolocation: null },
    document: {
      documentElement: {
        classList: {
          toggle(cls, force) {
            if (force === undefined) {
              if (classSet.has(cls)) classSet.delete(cls);
              else classSet.add(cls);
            } else if (force) {
              classSet.add(cls);
            } else {
              classSet.delete(cls);
            }
          },
          add(cls) { classSet.add(cls); },
          remove(cls) { classSet.delete(cls); },
          contains(cls) { return classSet.has(cls); }
        }
      },
      body: dummyEl(),
      createElement() { return dummyEl(); },
      getElementById() { return dummyEl(); },
      querySelector() { return dummyEl(); },
      querySelectorAll() { return []; },
      addEventListener() {},
      removeEventListener() {}
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  return sandbox;
}

function loadScriptsInSandbox(relPaths, options) {
  const sandbox = createBrowserSandbox(options);
  const pathsToLoad = relPaths.slice();
  const utilsRel = "js/utils.js";
  if (!pathsToLoad.includes(utilsRel) && fs.existsSync(path.join(ROOT, utilsRel))) {
    pathsToLoad.unshift(utilsRel);
  }
  for (const rel of pathsToLoad) {
    const code = fs.readFileSync(path.join(ROOT, rel), "utf8");
    vm.runInNewContext(code, sandbox, { filename: rel });
  }
  return sandbox;
}

module.exports = {
  createBrowserSandbox,
  loadScriptsInSandbox
};
