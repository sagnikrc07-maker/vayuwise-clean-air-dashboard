(function (window) {
  "use strict";

  let pendingQuestion = null;

  function escapeText(str) {
    if (window.VAYU_AI && window.VAYU_AI.escapeHtml) {
      return window.VAYU_AI.escapeHtml(str);
    }
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildCopilotReply(question, city, t, profile) {
    const q = question.toLowerCase();
    const hasPurifier = (profile.filtration || []).includes("HEPA Purifier");
    const homeType = profile.homeType || "Apartment";
    const cleanWin = t.cleanWindowRange;

    if (q.includes("park") || q.includes("5 pm") || q.includes("outdoor") || q.includes("walk")) {
      const hour5 = (t.hourly && t.hourly[17]) || { aqi: t.aqi };
      const h5Aqi = hour5 && hour5.aqi != null ? hour5.aqi : "—";
      const isSafe = typeof h5Aqi === "number" && h5Aqi < 150;
      return {
        badge: isSafe ? "Outdoor Clearance" : "Evening Inversion",
        badgeTone: isSafe ? "bg-secondary-container/60 text-on-secondary-container" : "bg-error-container/50 text-error",
        intro: isSafe
          ? `At 5:00 PM in ${city.name}, projected AQI is <strong class="text-secondary font-semibold">${h5Aqi}</strong>, making short park visits acceptable for your household.`
          : `At 5:00 PM in ${city.name}, AQI is projected around <strong class="text-error font-semibold">${h5Aqi}</strong> as sunset cooling re-locks the ground inversion layer. Here is the safest adjustment:`,
        steps: [
          {
            title: `Shift park time into the ${cleanWin} clean pocket`,
            desc: `Solar thermal mixing drops outdoor AQI to ${t.cleanWindowAqi} during midday—roughly 45% cleaner than evening twilight.`
          },
          {
            title: "Use N95 protection if commuting after 4:30 PM",
            desc: `Traffic emissions surge near parks after dusk; sensitive groups (${profile.sensitivity}) face higher dose during brisk walking.`
          },
          {
            title: "Wash face and hands immediately upon returning indoors",
            desc: "Removes settled soot from hair and skin so coarse PM10 does not transfer onto pillows and sofas."
          }
        ],
        impact: "Shifting outdoor time from 5 PM to 2 PM cuts inhaled PM2.5 exposure by ~34% for children and seniors.",
        routineTask: {
          title: `Schedule outdoor park/walk within ${cleanWin} clean window`,
          topic: "Outdoor Timing",
          cost: "Free",
          timeBlock: "midday",
          category: "routines",
          why: "Avoids post-sunset radiation inversion buildup when particulates drop back to pedestrian height.",
          impactBadge: "~34% lower outdoor PM2.5 inhaled"
        }
      };
    }

    if (q.includes("weekend") || q.includes("errand")) {
      return {
        badge: "Low-Emission Errands",
        badgeTone: "bg-secondary-container/50 text-on-secondary-container",
        intro: `For ${city.name} (live AQI <strong class="font-semibold">${t.aqi}</strong>), chaining errands reduces cold-start exhaust and cuts household commute exposure:`,
        steps: [
          {
            title: `Combine grocery & pharmacy trips inside ${cleanWin}`,
            desc: "Avoid morning cold-start driving when engine catalytic converters take 4x longer to warm up in cooler air."
          },
          {
            title: "Use Metro / Rail for cross-sector travel over 4 km",
            desc: "Saves ~190g CO₂/km and removes hyper-local tailpipe soot from neighborhood lanes."
          },
          {
            title: "Keep cabin HVAC on Recirculate mode in slow traffic",
            desc: "Prevents outside diesel fumes from entering vehicle cabins while idling at signals."
          }
        ],
        impact: "Batching 3 errands into one midday loop saves ~3.1 kg CO₂e and halves roadside NO₂ exposure.",
        routineTask: {
          title: "Batch weekend errands into single midday trip",
          topic: "Low-Emission Transit",
          cost: "Free",
          timeBlock: "midday",
          category: "alternatives",
          why: "Eliminates multiple cold-start exhaust cycles and times travel with peak atmospheric dispersion.",
          impactBadge: "3.1 kg CO₂e avoided"
        }
      };
    }

    if (q.includes("sunset") || q.includes("worsen") || q.includes("why")) {
      return {
        badge: "Atmospheric Physics",
        badgeTone: "bg-surface-container-high text-on-surface",
        intro: `Winter smog spikes sharply after sunset in ${city.name} because of <strong class="font-semibold">radiative temperature inversion</strong>:`,
        steps: [
          {
            title: "Ground cools faster than air aloft after 4:30 PM",
            desc: "A heavy blanket of cold air forms near the ground, capped by warmer air acting like a lid below ~150 meters."
          },
          {
            title: "Evening commute & cooking emissions stack inside the lid",
            desc: "With vertical mixing paused, rush-hour exhaust and smoke accumulate at 2x–3x daytime concentration."
          },
          {
            title: "Seal perimeter doors & windows before 5:00 PM",
            desc: `Locking in cleaner ${cleanWin} indoor air keeps overnight PM2.5 significantly lower.`
          }
        ],
        impact: "Closing street-facing apertures by 4:45 PM slows evening infiltration by ~28%.",
        routineTask: {
          title: "Seal street-facing windows before 4:45 PM sunset drop",
          topic: "Inversion Shield",
          cost: "Free",
          timeBlock: "evening",
          category: "indoor",
          why: "Prevents rapidly thickening evening inversion smog from entering indoors.",
          impactBadge: "-28% evening infiltration"
        }
      };
    }

    if (q.includes("mask") || q.includes("school")) {
      return {
        badge: "School Shield",
        badgeTone: "bg-secondary-container/50 text-on-secondary-container",
        intro: `At AQI <strong class="font-semibold">${t.aqi}</strong>, filtration efficiency and facial seal matter more than brand price:`,
        steps: [
          {
            title: "Choose ISI / BIS certified N95 or KN95 (₹35–₹80 reusable 4–5 days)",
            desc: "Electrostatic melt-blown layer captures >95% of 0.3µm–2.5µm soot, unlike cloth or surgical masks."
          },
          {
            title: "Prioritize adjustable ear-loop or head-strap child sizes",
            desc: "Pinch the nose clip firmly before boarding—a small nose-bridge gap cuts filtration sharply."
          },
          {
            title: "Never wash N95 masks with water or soap",
            desc: "Moisture destroys electrostatic charge; air masks in a dry paper bag for 48 hours between uses."
          }
        ],
        impact: "Properly fitted budget N95s cut school commute PM2.5 inhalation by ~92%.",
        routineTask: {
          title: "Verify N95 nose-bridge fit for morning school commute",
          topic: "Personal Shield",
          cost: "Low Cost",
          timeBlock: "morning",
          category: "alternatives",
          why: "Maintains >90% fine particulate filtration during morning traffic.",
          impactBadge: "-92% commute soot inhaled"
        }
      };
    }

    const aqiDisp = t.aqi != null ? t.aqi : "—";
    const pmDisp = t.pm25 != null ? t.pm25 : "—";
    const routinesDesc = window.VAYU_STATE && window.VAYU_STATE.getAllEnergyFossilRoutines().length > 0
      ? window.VAYU_STATE.getAllEnergyFossilRoutines().slice(0, 2).join(", ")
      : "your indoor & commute routines";
    return {
      badge: "Location & Lifestyle",
      badgeTone: t.aqi != null && t.aqi > 200 ? "bg-error-container/50 text-error" : "bg-secondary-container/50 text-on-secondary-container",
      intro: `Grounded in ${city.name} telemetry (AQI <strong class="font-semibold">${aqiDisp}</strong>, PM2.5 ${pmDisp} µg/m³), your ${homeType.toLowerCase()} (${hasPurifier ? "HEPA equipped" : "no purifier"}), and ${profile.ventilationHabit || "clean-window venting"}:`,
      steps: [
        {
          title: hasPurifier ? "Indoor Air Shield: Run HEPA Auto/Sleep with doors shut" : "Indoor Air Shield: Seal door gaps & flush rooms during clean window",
          desc: hasPurifier
            ? `Keep apertures closed until ${cleanWin} to let your HEPA unit cycle bedroom air at full CADR.`
            : `Without HEPA filtration, limit cross-ventilation to ${cleanWin} (${t.cleanWindowAqi} AQI) and damp-mop floors.`
        },
        {
          title: `Low-Emission Routine: Batch ${(profile.commute || ["daily transit"])[0]} trips`,
          desc: `Timing travel during ${cleanWin} cuts rush-hour cold-start exhaust inhalation.`
        },
        {
          title: "Sustainable Alternative: Shift high-exhaust kitchen/heating loads",
          desc: `Reducing ${routinesDesc} via electric kettles/induction or exhaust hoods prevents indoor NO₂ buildup.`
        }
      ],
      impact: `Lowers overnight indoor PM2.5 by ~28–38% and avoids ~1.5 kg CO₂e today.`,
      routineTask: {
        title: `Apply ${cleanWin} indoor shield & low-emission routine (${city.shortName})`,
        topic: "AI Tailored Routine",
        cost: "Free",
        timeBlock: "midday",
        category: "indoor",
        why: `Tailored to ${city.name} live AQI (${aqiDisp}) and your household setup.`,
        impactBadge: "-30% indoor exposure · ~1.5 kg CO₂e saved"
      }
    };
  }

  function openSentContextDialog(city, t, profile, triggerEl) {
    if (!window.VAYU_UI) return;
    const { getHouseholdSummaryText, getAllEnergyFossilRoutines } = window.VAYU_STATE;
    const filtrationLabel = (profile.filtration || []).includes("HEPA Purifier") ? "HEPA Purifier" : "No Purifier";
    const routines = getAllEnergyFossilRoutines();

    window.VAYU_UI.openDialog({
      title: "Active Context Sent to AI",
      subtitle: "Telemetry and household variables factored into every Copilot answer.",
      returnFocusTo: triggerEl,
      bodyHtml: `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="p-3.5 rounded-xl bg-surface-container-low flex flex-col gap-1">
            <span class="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Live Telemetry</span>
            <strong class="font-headline-sm text-on-surface">${city.shortName} · AQI ${t.aqi != null ? t.aqi : "—"}</strong>
            <span class="font-body-sm text-[12px] text-on-surface-variant">PM2.5: ${t.pm25 != null ? t.pm25 : "—"} µg/m³ · ${t.category}</span>
          </div>
          <div class="p-3.5 rounded-xl bg-surface-container-low flex flex-col gap-1">
            <span class="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Safe Aeration Window</span>
            <strong class="font-headline-sm text-on-surface">${t.cleanWindowRange}</strong>
            <span class="font-body-sm text-[12px] text-on-surface-variant">Expected ~${t.cleanWindowAqi} AQI</span>
          </div>
          <div class="p-3.5 rounded-xl bg-surface-container-low flex flex-col gap-1">
            <span class="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Household Profile</span>
            <strong class="font-headline-sm text-on-surface">${getHouseholdSummaryText()}</strong>
            <span class="font-body-sm text-[12px] text-on-surface-variant">${profile.sensitivity}</span>
          </div>
          <div class="p-3.5 rounded-xl bg-surface-container-low flex flex-col gap-1">
            <span class="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Energy &amp; Home Setup</span>
            <strong class="font-headline-sm text-on-surface">${profile.homeType} · ${filtrationLabel}</strong>
            <span class="font-body-sm text-[12px] text-on-surface-variant">${routines.length > 0 ? routines.slice(0, 3).join(", ") : "No routines logged yet"}</span>
          </div>
        </div>
        <div class="p-3.5 rounded-xl bg-secondary-container/25 border border-secondary/20 flex items-center justify-between gap-2">
          <span class="font-body-sm text-body-sm text-on-surface">Model Confidence</span>
          <strong class="font-label-sm text-label-sm text-on-secondary-container">99% Grounded (${t.alertTag})</strong>
        </div>
      `,
      footerHtml: `<a href="#household-profile" id="dlg-ai-edit-hh" class="px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold hover:opacity-90">Edit Household Profile →</a>`,
      onMount: function (ctx) {
        const lnk = document.getElementById("dlg-ai-edit-hh");
        if (lnk) lnk.addEventListener("click", ctx.close);
      }
    });
  }

  function openModelSwitcherDialog(triggerEl, onUpdated) {
    if (!window.VAYU_UI || !window.VAYU_AI) return;
    const status = window.VAYU_AI.getStatus();
    const curModel = status.prefs.preferredModel;

    const optionsHtml = status.catalog
      .map(function (m) {
        const selected = m.id === curModel;
        return `
          <button type="button" data-model-pick="${m.id}" class="dlg-model-pick w-full text-left p-3 rounded-xl transition-colors flex items-center justify-between gap-2 ${
            selected ? "bg-secondary-container/45 border border-secondary/35 font-semibold" : "bg-surface-container-low/70 hover:bg-surface-container-low"
          }">
            <div class="flex flex-col min-w-0">
              <span class="font-label-md text-label-md text-on-surface">${m.label}</span>
              <span class="font-body-sm text-[12px] text-on-surface-variant truncate">${m.desc}</span>
            </div>
            <span class="px-2 py-0.5 rounded-full font-label-sm text-[11px] shrink-0 ${selected ? "bg-secondary text-on-secondary font-bold" : "bg-surface-container-lowest text-on-surface-variant"}">${m.tier}</span>
          </button>
        `;
      })
      .join("");

    window.VAYU_UI.openDialog({
      title: "Select AI Model Tier",
      subtitle: status.hasLivePath ? "Live AI provider ready" : "Telemetry fallback active (configure key in Settings for live LLM)",
      returnFocusTo: triggerEl,
      bodyHtml: `<div class="flex flex-col gap-2">${optionsHtml}</div>`,
      footerHtml: `<a href="#settings/ai-engine" id="dlg-goto-ai-settings" class="px-4 py-2 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-semibold hover:opacity-90">Configure API Keys &amp; Provider →</a>`,
      onMount: function (ctx) {
        ctx.bodyEl.querySelectorAll(".dlg-model-pick").forEach(function (btn) {
          btn.addEventListener("click", function () {
            const chosen = btn.getAttribute("data-model-pick");
            window.VAYU_AI.savePrefs({ preferredModel: chosen });
            ctx.close();
            if (onUpdated) onUpdated();
            window.VayuApp.showToast("AI model preference updated");
          });
        });
        const cfgLink = document.getElementById("dlg-goto-ai-settings");
        if (cfgLink) cfgLink.addEventListener("click", ctx.close);
      }
    });
  }

  function renderAiArticle(msg, idx) {
    const r = msg.reply;
    const initials = window.VAYU_STATE ? window.VAYU_STATE.getUserInitials() : "VW";
    const modelBadge = r.aiMeta && r.aiMeta.label ? r.aiMeta.label : "Telemetry Protocol";
    const isLiveModel = Boolean(r.aiMeta && r.aiMeta.isLiveAi);

    const stepsHtml = r.steps
      .map(function (st, sIdx) {
        return `
          <div class="flex items-start gap-space-sm">
            <div class="w-6 h-6 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center font-label-sm text-label-sm font-bold shrink-0 mt-0.5">${sIdx + 1}</div>
            <div class="flex flex-col gap-0.5">
              <h2 class="font-headline-sm text-headline-sm text-on-surface font-bold">${st.title}</h2>
              <p class="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">${st.desc}</p>
            </div>
          </div>
        `;
      })
      .join("");

    return `
      <div class="flex justify-end items-end gap-space-sm pl-8">
        <div class="flex flex-col items-end gap-1 max-w-xl">
          <div class="bg-surface-container-low border border-outline-variant/60 text-on-surface rounded-2xl rounded-tr-sm px-4 py-3">
            <p class="font-body-md text-body-md leading-relaxed text-on-surface font-medium">${escapeText(msg.question)}</p>
          </div>
          <span class="font-label-sm text-label-sm text-on-surface-variant pr-1">${msg.time}</span>
        </div>
        <div class="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center shrink-0 mb-5">
          <span class="font-label-sm text-[11px] font-bold text-on-surface">${initials}</span>
        </div>
      </div>

      <div class="flex items-start gap-space-sm pr-2 sm:pr-8">
        <div class="w-8 h-8 rounded-full bg-secondary text-on-secondary flex items-center justify-center shrink-0 mt-1">
          <span class="material-symbols-outlined text-[18px]">neurology</span>
        </div>
        <article class="flex-1 bg-surface-container-lowest border border-outline-variant/60 rounded-2xl rounded-tl-sm p-5 sm:p-6 flex flex-col gap-space-md">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-surface-container">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-headline-sm text-headline-sm text-on-surface font-bold">VayuWise Intelligence</span>
              <span class="font-label-sm text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${isLiveModel ? "bg-secondary-container text-on-secondary-container" : "bg-surface-container text-on-surface-variant"}">
                ${escapeText(modelBadge)}
              </span>
            </div>
            <span class="font-label-sm text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${r.badgeTone}">${r.badge}</span>
          </div>

          <p class="font-body-md text-body-md text-on-surface leading-relaxed">${r.intro}</p>
          <div class="space-y-space-sm pl-1">${stepsHtml}</div>

          <div class="bg-secondary-container/25 border border-secondary/20 p-3.5 rounded-xl flex items-start gap-2.5">
            <span class="material-symbols-outlined text-secondary text-[20px] shrink-0 mt-0.5">eco</span>
            <div class="flex flex-col gap-0.5">
              <span class="font-label-md text-label-md font-bold text-on-secondary-container">Direct Impact of Your Choice</span>
              <p class="font-body-sm text-body-sm text-on-surface">${r.impact}</p>
            </div>
          </div>

          <div class="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-surface-container">
            <div class="flex items-center gap-2 flex-wrap">
              <button class="ai-add-routine-btn inline-flex items-center gap-1.5 bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold px-4 py-1.5 rounded-full hover:opacity-90 transition-opacity" data-msg-idx="${idx}" type="button">
                <span class="material-symbols-outlined text-[16px]">${msg.addedToRoutine ? "check_circle" : "add_task"}</span>
                <span>${msg.addedToRoutine ? "Added to Plan" : "Add to Today's Plan"}</span>
              </button>
              <button class="ai-copy-protocol-btn inline-flex items-center gap-1.5 bg-surface-container-low text-on-surface font-label-sm text-label-sm font-medium px-3.5 py-1.5 rounded-full hover:bg-surface-container transition-colors" data-msg-idx="${idx}" type="button">
                <span class="material-symbols-outlined text-[16px]">content_copy</span>
                <span>Copy</span>
              </button>
            </div>
            <div class="flex items-center gap-1 text-on-surface-variant">
              <button aria-label="Helpful response" class="ai-feedback-btn p-1 rounded hover:bg-surface-container transition-colors ${msg.feedback === "up" ? "text-secondary bg-secondary-container/40" : ""}" data-msg-idx="${idx}" data-vote="up" type="button">
                <span class="material-symbols-outlined text-[18px]">thumb_up</span>
              </button>
              <button aria-label="Not helpful" class="ai-feedback-btn p-1 rounded hover:bg-surface-container transition-colors ${msg.feedback === "down" ? "text-error bg-error-container/40" : ""}" data-msg-idx="${idx}" data-vote="down" type="button">
                <span class="material-symbols-outlined text-[18px]">thumb_down</span>
              </button>
            </div>
          </div>
        </article>
      </div>
    `;
  }

  function render() {
    const container = document.getElementById("page-ai-assistant");
    if (!container) return;

    const { state, getCity, getTelemetry, addCustomAction, saveState } = window.VAYU_STATE;
    const city = getCity();
    const t = getTelemetry();
    const profile = state.profile;

    if (!profile.onboardingCompleted) {
      container.innerHTML = `
        <div class="max-w-[780px] w-full mx-auto px-space-md sm:px-space-lg py-space-xl page-enter">
          <section id="ai-setup-gate" class="bg-surface-container-lowest rounded-2xl p-space-lg sm:p-space-xl flex flex-col gap-space-lg">
            <div class="flex flex-col gap-space-xs">
              <span class="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-semibold">
                ${city.name} · ${t.aqi != null ? "Live AQI " + t.aqi : "Syncing"}
              </span>
              <h1 class="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight">
                Tell Us Your Location &amp; Lifestyle Before Asking AI
              </h1>
              <p class="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                Complete your 3-step location and household setup so Copilot responses reflect your local air quality and appliances.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-space-md">
              <button id="ai-goto-onboarding-btn" type="button" class="inline-flex items-center gap-2 px-space-lg py-3 rounded-full bg-secondary text-on-secondary font-label-md text-label-md font-semibold hover:opacity-90">
                <span>Answer Location &amp; Lifestyle Questions</span>
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
              </button>
              <a href="#dashboard" class="px-space-md py-2.5 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface font-label-md text-label-md font-medium">
                View Live Dashboard
              </a>
            </div>
          </section>
        </div>
      `;
      const gotoBtn = document.getElementById("ai-goto-onboarding-btn");
      if (gotoBtn) {
        gotoBtn.addEventListener("click", function () {
          state.postOnboardingRoute = "ai-assistant";
          state.onboardingStep = 1;
          saveState();
          window.location.hash = "#onboarding";
        });
      }
      return;
    }

    const aiStatus = window.VAYU_AI ? window.VAYU_AI.getStatus() : null;
    const activeModelShort = aiStatus ? aiStatus.activeTargetLabel : "Telemetry";

    const emptyChatHtml = `
      <div class="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 flex flex-col gap-2">
        <h2 class="font-headline-sm text-headline-sm text-on-surface font-bold">Ask VayuWise Copilot</h2>
        <p class="font-body-md text-body-md text-on-surface-variant leading-relaxed">
          Pick a suggested prompt below or ask your own question grounded in live conditions for <strong class="text-on-surface">${city.name}</strong> (AQI <strong class="tabular-nums">${t.aqi != null ? t.aqi : "—"}</strong>).
        </p>
      </div>
    `;

    const pendingHtml = pendingQuestion
      ? `
        <div class="flex justify-end items-end gap-space-sm pl-8">
          <div class="bg-surface-container-low border border-outline-variant/60 text-on-surface rounded-2xl rounded-tr-sm px-4 py-3">
            <p class="font-body-md text-body-md text-on-surface font-medium">${escapeText(pendingQuestion.question)}</p>
          </div>
        </div>
        <div class="flex items-start gap-space-sm pr-2 sm:pr-8">
          <div class="w-8 h-8 rounded-full bg-secondary text-on-secondary flex items-center justify-center shrink-0 mt-1">
            <span class="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
          </div>
          <div class="flex-1 bg-surface-container-lowest border border-outline-variant/60 rounded-2xl rounded-tl-sm p-5">
            <span class="font-body-sm text-body-sm text-on-surface-variant">Reasoning with <strong class="text-on-surface">${escapeText(activeModelShort)}</strong>...</span>
          </div>
        </div>
      `
      : "";

    const threadHtml = state.chatHistory.length > 0 || pendingQuestion
      ? state.chatHistory.map(renderAiArticle).join("") + pendingHtml
      : emptyChatHtml;

    container.innerHTML = `
      <div class="max-w-3xl w-full mx-auto px-space-md sm:px-space-lg py-space-xl flex flex-col justify-between gap-space-lg min-h-[calc(100vh-5rem)] page-enter">
        <div class="flex flex-col gap-space-lg">
          <header class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pb-space-md border-b border-surface-container-high">
            <div class="flex flex-col gap-0.5">
              <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg font-bold text-on-surface tracking-tight">
                Smog Copilot
              </h1>
              <p class="font-body-sm text-body-sm text-on-surface-variant">
                ${city.shortName} · Live AQI ${t.aqi != null ? t.aqi : "Syncing"} · Cleanest window ${t.cleanWindowRange}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button id="ai-view-context-btn" type="button" class="px-3.5 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/60 font-label-sm text-label-sm font-semibold text-on-surface hover:bg-surface-container-low transition-colors">
                View Sent Context
              </button>
              <button id="ai-model-dlg-btn" type="button" class="px-3.5 py-1.5 rounded-full bg-secondary-container/60 text-on-secondary-container font-label-sm text-label-sm font-semibold hover:opacity-90 transition-opacity">
                Model: ${escapeText(activeModelShort)}
              </button>
              ${state.chatHistory.length > 0
                ? `<button id="ai-clear-chat-btn" type="button" class="px-3 py-1.5 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface font-label-sm text-[11px] font-semibold">Clear</button>`
                : ""
              }
            </div>
          </header>

          <div class="flex flex-col gap-space-lg" id="chat-thread">${threadHtml}</div>
        </div>

        <div class="flex flex-col gap-space-sm pt-space-md">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${window.VAYU_DATA.INITIAL_CHAT_PROMPTS.map(function (prompt) {
              return `<button type="button" data-prompt="${prompt.replace(/"/g, "&quot;")}" class="ai-chip-btn bg-surface-container-lowest border border-outline-variant/60 text-on-surface-variant hover:text-on-surface hover:bg-surface-container px-3 py-1.5 rounded-full font-label-sm text-[12px] font-medium transition-colors">${prompt}</button>`;
            }).join("")}
          </div>

          <form id="ai-chat-form" class="bg-surface-container-lowest border border-outline-variant/80 rounded-2xl p-2 pl-4 flex items-center justify-between focus-within:border-secondary transition-colors">
            <input
              id="ai-chat-input"
              class="w-full bg-transparent border-none outline-none font-body-sm text-body-sm text-on-surface placeholder:text-on-surface-variant/70 mr-2"
              placeholder="Ask about indoor air hacks, evening ventilation, or commutes..."
              type="text"
            />
            <div class="flex items-center gap-1 shrink-0">
              <button id="ai-attach-btn" aria-label="Insert local context prompt" title="Insert context prompt" class="p-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-full" type="button">
                <span class="material-symbols-outlined text-[19px]">attach_file</span>
              </button>
              <button id="ai-voice-btn" aria-label="Insert ventilation prompt" title="Insert ventilation prompt" class="p-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-full" type="button">
                <span class="material-symbols-outlined text-[19px]">mic</span>
              </button>
              <button aria-label="Ask Copilot" class="w-9 h-9 bg-secondary text-on-secondary rounded-full flex items-center justify-center hover:opacity-90 ml-1" type="submit">
                <span class="material-symbols-outlined text-[18px]">arrow_upward</span>
              </button>
            </div>
          </form>

          <p class="font-label-sm text-[11px] text-on-surface-variant/75 text-center">
            For environmental guidance only. Seek medical care immediately for breathing difficulty or asthma attacks.
          </p>
        </div>
      </div>
    `;

    async function submitQuestion(text) {
      if (pendingQuestion) return;
      const cleaned = (text || "").trim();
      if (!cleaned) return;
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      if (!window.VAYU_AI) {
        const reply = buildCopilotReply(cleaned, city, t, profile);
        state.chatHistory.push({ question: cleaned, time: timeStr, addedToRoutine: false, feedback: null, reply });
        saveState();
        render();
        return;
      }

      pendingQuestion = { question: cleaned, time: timeStr };
      render();

      try {
        const reply = await window.VAYU_AI.askCopilot(cleaned, city, t, profile, state.chatHistory, buildCopilotReply);
        state.chatHistory.push({ question: cleaned, time: timeStr, addedToRoutine: false, feedback: null, reply });
        saveState();
      } finally {
        pendingQuestion = null;
        render();
        const thread = document.getElementById("chat-thread");
        if (thread && thread.lastElementChild) {
          thread.lastElementChild.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
    }

    const ctxBtn = document.getElementById("ai-view-context-btn");
    if (ctxBtn) {
      ctxBtn.addEventListener("click", function () {
        openSentContextDialog(city, t, profile, ctxBtn);
      });
    }

    const modelBtn = document.getElementById("ai-model-dlg-btn");
    if (modelBtn) {
      modelBtn.addEventListener("click", function () {
        openModelSwitcherDialog(modelBtn, function () { render(); });
      });
    }

    container.querySelectorAll(".ai-chip-btn").forEach(function (chip) {
      chip.addEventListener("click", function () {
        submitQuestion(chip.getAttribute("data-prompt"));
      });
    });

    const form = document.getElementById("ai-chat-form");
    const input = document.getElementById("ai-chat-input");
    if (form && input) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        submitQuestion(input.value);
      });
    }

    const attachBtn = document.getElementById("ai-attach-btn");
    if (attachBtn && input) {
      attachBtn.addEventListener("click", function () {
        input.value = `Given ${city.name} ${t.aqi != null ? "AQI " + t.aqi : "live air quality"} and ${profile.homeType}, what should I change tonight?`;
        input.focus();
      });
    }
    const voiceBtn = document.getElementById("ai-voice-btn");
    if (voiceBtn && input) {
      voiceBtn.addEventListener("click", function () {
        input.value = "When is the safest 20-minute window to air out our living room?";
        input.focus();
      });
    }

    container.querySelectorAll(".ai-add-routine-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = parseInt(btn.getAttribute("data-msg-idx"), 10);
        const msg = state.chatHistory[idx];
        if (!msg || msg.addedToRoutine) return;
        msg.addedToRoutine = true;
        const rt = msg.reply.routineTask;
        if (rt && addCustomAction) {
          addCustomAction(Object.assign({ directImpactHeadline: msg.reply.impact, isAiGenerated: true, isCustom: true }, rt));
        }
        saveState();
        render();
        window.VayuApp.showToast("AI plan added to Today's Action Plan");
      });
    });

    container.querySelectorAll(".ai-copy-protocol-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = parseInt(btn.getAttribute("data-msg-idx"), 10);
        const msg = state.chatHistory[idx];
        if (!msg) return;
        const text = `${msg.reply.badge}\n\n` + msg.reply.steps.map(function (s, i) { return `${i + 1}. ${s.title}\n   ${s.desc}`; }).join("\n\n") + `\n\n${msg.reply.impact}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(function () {});
        }
        window.VayuApp.showToast("Protocol copied to clipboard");
      });
    });

    const clearChatBtn = document.getElementById("ai-clear-chat-btn");
    if (clearChatBtn) {
      clearChatBtn.addEventListener("click", function () {
        state.chatHistory = [];
        saveState();
        render();
        window.VayuApp.showToast("Conversation cleared");
      });
    }

    container.querySelectorAll(".ai-feedback-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = parseInt(btn.getAttribute("data-msg-idx"), 10);
        const vote = btn.getAttribute("data-vote");
        if (!state.chatHistory[idx]) return;
        state.chatHistory[idx].feedback = state.chatHistory[idx].feedback === vote ? null : vote;
        saveState();
        render();
      });
    });
  }

  window.VAYU_PAGES = window.VAYU_PAGES || {};
  window.VAYU_PAGES["ai-assistant"] = { render };
})(window);
