const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadScriptsInSandbox } = require("./_browser-harness");

describe("VAYU_STATE security, prototype safety, and multi-user isolation", () => {
  it("strips prototype-pollution keys and caps bounded collections on hydration", () => {
    const hugeActions = Array.from({ length: 65 }, (_, i) => ({
      id: `act-${i}`,
      title: `Action ${i}`,
      category: "indoor",
      cost: "Free"
    }));
    const hugePlans = Array.from({ length: 40 }, (_, i) => ({
      id: `plan-${i}`,
      activity: `Walk ${i}`,
      startHour: 17,
      durationMins: 30
    }));
    const validChats = Array.from({ length: 28 }, (_, i) => ({
      question: `Q${i}`,
      reply: { badge: "B", intro: "I", steps: [{ title: "S", desc: "D" }], impact: "M" }
    }));
    validChats.push({ question: "corrupted-missing-reply" });

    const payloadJson = JSON.stringify({
      theme: "dark",
      guestMode: true,
      onboarded: true,
      customActions: hugeActions,
      customPlans: hugePlans,
      chatHistory: validChats,
      user: {
        uid: "u1",
        displayName: "Alice",
        email: "alice@example.com",
        photoURL: "javascript:alert(1)"
      }
    }).slice(0, -1) + ',"__proto__":{"pollutedFlag":true},"profile":{"constructor":{"prototype":{"evil":1}},"dailyElectricityTier":"5-12 kWh/day"}}';

    const win = loadScriptsInSandbox(["js/data.js", "js/state.js"], {
      initialLocalStorage: {
        vayuwise_state_v3: payloadJson
      }
    });

    assert.equal(({}).pollutedFlag, undefined);
    assert.equal(({}).evil, undefined);
    assert.equal(win.VAYU_STATE.state.customActions.length, 50);
    assert.equal(win.VAYU_STATE.state.customPlans.length, 30);
    // Corrupted chat entry filtered out and remaining entries capped at 20
    assert.equal(win.VAYU_STATE.state.chatHistory.length, 20);
    // Rejects javascript: URI scheme in photoURL
    assert.equal(win.VAYU_STATE.state.user.photoURL, "");
  });

  it("isolates persisted state strictly per authenticated UID", () => {
    const win = loadScriptsInSandbox(["js/data.js", "js/state.js"]);
    const st = win.VAYU_STATE;

    st.bindAuthenticatedUser({ uid: "uid_alice", displayName: "Alice", email: "alice@test.dev", photoURL: "https://example.com/a.png" });
    st.addCustomAction({ title: "Alice Only HEPA Action", category: "indoor", cost: "Free" });
    assert.equal(st.state.customActions.length, 1);
    assert.equal(st.state.user.photoURL, "https://example.com/a.png");

    st.bindAuthenticatedUser({ uid: "uid_bob", displayName: "Bob", email: "bob@test.dev", photoURL: "https://example.com/b.png" });
    assert.equal(st.state.customActions.length, 0);

    st.bindAuthenticatedUser({ uid: "uid_alice", displayName: "Alice", email: "alice@test.dev", photoURL: "https://example.com/a.png" });
    assert.equal(st.state.customActions.length, 1);
    assert.equal(st.state.customActions[0].title, "Alice Only HEPA Action");
  });

  it("never stores OAuth bearer tokens or third-party API keys in browser Web Storage", () => {
    const win = loadScriptsInSandbox(
      ["js/data.js", "js/live-telemetry.js", "js/google-tasks.js", "js/ai-engine.js"],
      {
        initialLocalStorage: {
          vayuwise_tomtom_key: "LEAKED_TT",
          vayuwise_gmaps_key: "LEAKED_GM",
          vayuwise_ai_prefs_v1: JSON.stringify({ preferredModel: "gemini-4-hydrogen", geminiApiKey: "LEAKED_GEM" })
        },
        initialSessionStorage: {
          vayuwise_gtasks_token_v1: JSON.stringify({ accessToken: "LEGACY_TOKEN", email: "u@ex.com" })
        }
      }
    );

    win.VAYU_AI.loadPrefs();
    win.VAYU_TASKS.setSessionToken("in-memory-oauth-token", "u@ex.com", 60000);

    const lsDump = win.localStorage._dump();
    const ssDump = win.sessionStorage._dump();
    assert.equal(lsDump.vayuwise_tomtom_key, undefined);
    assert.equal(lsDump.vayuwise_gmaps_key, undefined);
    assert.equal(String(lsDump.vayuwise_ai_prefs_v1 || "").includes("LEAKED_GEM"), false);
    assert.equal(ssDump.vayuwise_gtasks_token_v1, undefined);
    assert.equal(win.VAYU_TASKS.isConnected(), true);

    win.VAYU_TASKS.clearSessionToken();
    assert.equal(win.VAYU_TASKS.isConnected(), false);
  });
});
