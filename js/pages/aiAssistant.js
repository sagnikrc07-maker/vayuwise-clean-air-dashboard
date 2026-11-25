(function (window) {
  "use strict";

  function buildCopilotReply(question, city, t, profile) {
    const q = question.toLowerCase();
    const hasPurifier = (profile.filtration || []).includes("HEPA Purifier");
    const homeType = profile.homeType || "Apartment";
    const cleanWin = t.cleanWindowRange;

    if (q.includes("park") || q.includes("5 pm") || q.includes("outdoor") || q.includes("walk")) {
      const hour5 = t.hourly[17] || { aqi: t.aqi };
      const isSafe = hour5.aqi < 150;
      return {
        badge: isSafe ? "Outdoor Clearance Window" : "Evening Inversion Warning",
        badgeTone: isSafe ? "bg-secondary-container/60 text-on-secondary-container" : "bg-error-container/50 text-error",
        intro: isSafe
          ? `At 5:00 PM in ${city.name}, projected AQI is <strong class="text-secondary font-semibold">${hour5.aqi}</strong>, making short park visits acceptable for your household.`
          : `At 5:00 PM in ${city.name}, AQI begins climbing back toward <strong class="text-error font-semibold">${hour5.aqi}</strong> as sunset cooling re-locks the ground inversion layer. Here is the safest timing adjustment:`,
        steps: [
          {
            title: `Shift park time into the ${cleanWin} clean pocket`,
            desc: `Solar thermal mixing drops outdoor AQI to ${t.cleanWindowAqi} during midday—roughly 45% cleaner than evening twilight.`
          },
          {
            title: "Use N95 protection if commuting after 4:30 PM",
            desc: `Traffic emissions surge near parks after dusk; kids and seniors (${profile.sensitivity}) face double particulate dose during brisk walking.`
          },
          {
            title: "Wash face and hands immediately upon returning indoors",
            desc: "Removes settled soot from hair and skin so coarse PM10 does not transfer onto pillows and sofa cushions."
          }
        ],
        impact: "Shifting outdoor time from 5 PM to 2 PM cuts inhaled PM2.5 exposure by ~34% for children and seniors.",
        routineTask: {
          title: `Schedule outdoor park/walk within ${cleanWin} clean window`,
          topic: "Outdoor Timing",
          cost: "Free",
          timeBlock: "midday",
          category: "routines",
          why: "Avoids post-sunset radiation inversion buildup when particulates drop back to pedestrian breathing level.",
          impactBadge: "~34% lower outdoor PM2.5 inhaled"
        }
      };
    }

    if (q.includes("weekend") || q.includes("errand")) {
      return {
        badge: "Low-Emission Errand Blueprint",
        badgeTone: "bg-secondary-container/50 text-on-secondary-container",
        intro: `For ${city.name} (live AQI <strong class="font-semibold">${t.aqi}</strong>), chaining errands reduces cold-start exhaust and cuts household commute exposure:`,
        steps: [
          {
            title: `Combine grocery & pharmacy trips inside ${cleanWin}`,
            desc: "Avoid morning cold-start driving when engine catalytic converters take 4x longer to warm up in winter air."
          },
          {
            title: "Use Metro / Rail for cross-sector travel over 4 km",
            desc: "Saves ~190g CO₂/km and removes hyper-local tailpipe soot from neighborhood school and market lanes."
          },
          {
            title: "Keep cabin HVAC on Recirculate mode in slow traffic",
            desc: "Prevents outside diesel fumes from entering vehicle cabins while idling at signals."
          }
        ],
        impact: "Batching 3 errands into one midday Metro/car loop saves ~3.1 kg CO₂e and halves roadside NO₂ exposure.",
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
        badge: "Atmospheric Physics Brief",
        badgeTone: "bg-surface-container-high text-on-surface",
        intro: `Winter smog spikes sharply after sunset in ${city.name} because of <strong class="font-semibold">radiative temperature inversion</strong>:`,
        steps: [
          {
            title: "Ground cools faster than air aloft after 4:30 PM",
            desc: "A heavy blanket of cold air forms near the soil, capped by warmer air above that acts like a lid below 120–150 meters."
          },
          {
            title: "Evening commute & cooking emissions stack inside the shallow lid",
            desc: "With vertical mixing paused, rush-hour diesel exhaust and biomass smoke accumulate at 2x–3x daytime concentration."
          },
          {
            title: "Seal perimeter doors & windows before 5:00 PM",
            desc: `Locking in cleaner ${cleanWin} indoor air before evening trapping starts keeps indoor PM2.5 significantly lower overnight.`
          }
        ],
        impact: "Closing street-facing apertures by 4:45 PM traps cleaner afternoon air inside and slows evening infiltration by ~28%.",
        routineTask: {
          title: "Seal street-facing windows before 4:45 PM sunset drop",
          topic: "Inversion Shield",
          cost: "Free",
          timeBlock: "evening",
          category: "indoor",
          why: "Prevents rapidly thickening evening inversion smog from entering after the afternoon clean window closes.",
          impactBadge: "-28% evening infiltration"
        }
      };
    }

    if (q.includes("mask") || q.includes("school")) {
      return {
        badge: "School Commute Protection",
        badgeTone: "bg-tertiary-fixed text-on-tertiary-fixed",
        intro: `At AQI <strong class="${t.aqi > 200 ? "text-error" : "text-secondary"} font-semibold">${t.aqi}</strong>, filtration efficiency and facial seal matter more than brand price:`,
        steps: [
          {
            title: "Choose ISI / BIS certified N95 or KN95 (₹35–₹80 reusable 4–5 days)",
            desc: "Electrostatic melt-blown layer captures >95% of 0.3µm–2.5µm soot, unlike cloth or surgical masks."
          },
          {
            title: "Prioritize head-strap or adjustable ear-loop child sizes",
            desc: "A 2mm gap around the nose bridge drops filtration efficiency by over 50%; pinch the nose clip firmly before boarding."
          },
          {
            title: "Never wash N95 masks with water or soap",
            desc: "Moisture destroys the electrostatic charge; air them in a dry paper bag for 48 hours between uses."
          }
        ],
        impact: "Properly fitted budget N95s cut school commute PM2.5 inhalation by ~92% for less than ₹15/day.",
        routineTask: {
          title: "Verify N95 nose-bridge fit for morning school commute",
          topic: "Personal Shield",
          cost: "Low Cost",
          timeBlock: "morning",
          category: "alternatives",
          why: "Eliminating nose-bridge leaks maintains >90% fine particulate filtration on morning commutes.",
          impactBadge: "-92% commute soot inhaled"
        }
      };
    }

    // Generic context-aware response
    return {
      badge: "Custom Household Protocol",
      badgeTone: t.aqi > 200 ? "bg-error-container/50 text-error" : "bg-secondary-container/50 text-on-secondary-container",
      intro: `Grounded in ${city.name} live telemetry (AQI <strong class="font-semibold">${t.aqi}</strong>, PM2.5 ${t.pm25} µg/m³) and your ${homeType.toLowerCase()} setup (${hasPurifier ? "HEPA equipped" : "no mechanical purifier"}):`,
      steps: [
        {
          title: `Time outdoor exposure to ${cleanWin} (${t.cleanWindowAqi} AQI)`,
          desc: "Convective solar mixing temporarily lifts the boundary cap, offering the day's cleanest air pocket."
        },
        {
          title: hasPurifier ? "Run HEPA purifier on Medium/Auto with windows shut" : "Deploy damp-cloth sealing & wet-mopping indoors",
          desc: hasPurifier
            ? "Keep doors closed to maximize CADR air changes per hour inside bedrooms."
            : "Without HEPA filtration, stopping dust resuspension and door-gap infiltration prevents overnight PM2.5 spikes."
        },
        {
          title: "Vent kitchen combustion strictly during meal prep",
          desc: `Your indoor setup (${(profile.indoorSources || ["Gas Stove"]).join(", ")}) benefits from active exhaust fans whenever cooking.`
        }
      ],
      impact: "Expected reduction: 25–38% lower indoor PM2.5 exposure across your household perimeter today.",
      routineTask: {
        title: `Follow ${cleanWin} ventilation & evening seal protocol`,
        topic: "Custom Routine",
        cost: "Free",
        timeBlock: "midday",
        category: "routines",
        why: "Tailored to current city dispersion forecast and your home's filtration profile.",
        impactBadge: "-30% indoor exposure"
      }
    };
  }

  function renderAiArticle(msg, idx) {
    const r = msg.reply;
    const initials = window.VAYU_STATE ? window.VAYU_STATE.getUserInitials() : "VW";
    const userPhoto = window.VAYU_STATE && window.VAYU_STATE.state.user && window.VAYU_STATE.state.user.photoURL;
    const stepsHtml = r.steps
      .map(function (st, sIdx) {
        return `
          <div class="flex items-start gap-space-sm">
            <div class="w-6 h-6 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center font-label-md text-label-md font-bold flex-shrink-0 mt-0.5">
              ${sIdx + 1}
            </div>
            <div class="flex flex-col gap-0.5">
              <h2 class="font-headline-sm text-headline-sm text-on-surface font-bold">${st.title}</h2>
              <p class="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">${st.desc}</p>
            </div>
          </div>
        `;
      })
      .join("");

    return `
      <!-- User Bubble -->
      <div class="flex justify-end items-end gap-space-sm pl-8">
        <div class="flex flex-col items-end gap-1 max-w-xl">
          <div class="bg-surface-container-low border border-outline-variant/70 text-on-surface rounded-2xl rounded-tr-sm p-4 shadow-sm">
            <p class="font-body-md text-body-md leading-relaxed text-on-surface font-medium">${msg.question}</p>
          </div>
          <span class="font-label-sm text-label-sm text-on-surface-variant pr-1">${msg.time}</span>
        </div>
        ${
          userPhoto
            ? `<img src="${userPhoto}" alt="User" class="w-8 h-8 rounded-full object-cover flex-shrink-0 mb-5 shadow-sm" />`
            : `<div class="w-8 h-8 rounded-full bg-surface-container-highest border border-outline-variant/60 flex items-center justify-center flex-shrink-0 mb-5 shadow-sm">
                <span class="font-label-sm text-label-sm font-bold text-on-surface">${initials}</span>
              </div>`
        }
      </div>

      <!-- AI Assistant Card -->
      <div class="flex items-start gap-space-sm pr-2 sm:pr-8">
        <div class="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
          <span class="material-symbols-outlined icon-filled text-[18px]">neurology</span>
        </div>
        <article class="flex-1 bg-surface-container-lowest border border-outline-variant/70 rounded-2xl rounded-tl-sm p-5 sm:p-6 shadow-sm flex flex-col gap-space-md">
          <div class="flex flex-wrap items-center justify-between gap-space-xs pb-space-xs border-b border-surface-container">
            <div class="flex items-center gap-space-xs">
              <span class="material-symbols-outlined icon-filled text-secondary text-[20px]">arrow_back_ios_new</span>
              <span class="font-headline-sm text-headline-sm text-on-surface font-bold">VayuWise Intelligence</span>
            </div>
            <span class="font-label-sm text-label-sm font-semibold px-2.5 py-0.5 rounded-full ${r.badgeTone}">
              ${r.badge}
            </span>
          </div>

          <p class="font-body-md text-body-md text-on-surface leading-relaxed">${r.intro}</p>

          <div class="space-y-space-md pl-1">${stepsHtml}</div>

          <div class="bg-secondary-container/30 border border-secondary/30 p-space-md rounded-xl flex items-start gap-space-sm">
            <span class="material-symbols-outlined icon-filled text-secondary text-[22px] flex-shrink-0 mt-0.5">eco</span>
            <div class="flex flex-col gap-0.5">
              <span class="font-label-md text-label-md font-bold text-on-secondary-container">Direct Impact Summary</span>
              <p class="font-body-sm text-body-sm text-on-surface-variant">${r.impact}</p>
            </div>
          </div>

          <div class="pt-space-xs flex flex-wrap items-center justify-between gap-space-sm border-t border-surface-container">
            <div class="flex items-center gap-space-xs flex-wrap">
              <button
                class="ai-add-routine-btn inline-flex items-center gap-1.5 bg-primary text-on-primary font-label-sm text-label-sm font-semibold px-4 py-2 rounded-full hover:bg-surface-container-highest hover:text-on-surface transition-colors shadow-sm"
                data-msg-idx="${idx}"
                type="button"
              >
                <span class="material-symbols-outlined text-[16px]">${msg.addedToRoutine ? "check_circle" : "add_task"}</span>
                <span>${msg.addedToRoutine ? "Added to Routine" : "Add to Today's Routine"}</span>
              </button>
              <button
                class="ai-copy-protocol-btn inline-flex items-center gap-1.5 bg-surface-container-lowest border border-outline-variant/80 text-on-surface font-label-sm text-label-sm font-medium px-3.5 py-2 rounded-full hover:bg-surface-container-low transition-colors"
                data-msg-idx="${idx}"
                type="button"
              >
                <span class="material-symbols-outlined text-[16px]">content_copy</span>
                <span>Copy Protocol</span>
              </button>
            </div>
            <div class="flex items-center gap-1 text-on-surface-variant">
              <span class="font-label-sm text-label-sm mr-1">Helpful?</span>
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

    const { state, getCity, getTelemetry, getHouseholdSummaryText, saveState } = window.VAYU_STATE;
    const city = getCity();
    const t = getTelemetry();
    const profile = state.profile;

    const defaultInitialMsg = {
      question: "I don't own an air purifier—how do I keep my bedroom air clean tonight for my kids?",
      time: "10:14 AM",
      addedToRoutine: false,
      feedback: null,
      reply: {
        badge: "Severe Smog Mitigation Protocol",
        badgeTone: "text-error bg-error-container/50",
        intro: `With outdoor AQI at <strong class="text-error font-semibold">${t.aqi}</strong> and stagnant cold air setting in tonight, here is a zero-cost physical containment protocol to shield your children's bedroom without a mechanical HEPA purifier:`,
        steps: [
          {
            title: "Seal door gaps with a rolled damp towel",
            desc: "Air infiltration accelerates through bottom door gaps as outdoor temperatures drop overnight. A damp cotton towel catches settling coarse soot and stops micro-drafts from common living areas."
          },
          {
            title: "Damp-wipe bedside surfaces 1 hour before sleep",
            desc: "Dry dust will resuspend as kids move during the night. Wiping sills, headboards, and side tables with a wet microfiber cloth captures ultrafine particulates permanently instead of aerosolizing them."
          },
          {
            title: "Zero incense, mosquito coils, or sprays indoors tonight",
            desc: "One burning mosquito coil emits particulate matter equal to 75–100 cigarettes. Use physical mosquito nets or closed-door vaporizers strictly prior to sealing the room."
          }
        ],
        impact: "Expected effect: Prevents 25–35% of overnight outdoor PM2.5 infiltration and eliminates indoor smoke spikes inside the sleeping perimeter.",
        routineTask: {
          title: "Seal kids' bedroom door gap with damp towel & damp-wipe sills",
          topic: "Zero-Cost Containment",
          cost: "Free",
          timeBlock: "evening",
          category: "indoor",
          why: "Blocks overnight infiltration drafts and eliminates resuspended bedside PM2.5 without a HEPA purifier.",
          impactBadge: "25–35% lower overnight PM2.5"
        }
      }
    };

    if (!state.chatHistory || state.chatHistory.length === 0) {
      state.chatHistory = [defaultInitialMsg];
      saveState();
    } else {
      // Keep first canned response AQI synchronized with live telemetry
      state.chatHistory[0].reply.intro = `With outdoor AQI at <strong class="${t.aqi > 200 ? "text-error" : "text-secondary"} font-semibold">${t.aqi}</strong> and ${
        t.aqi > 200 ? "stagnant cold air setting in tonight" : "moderate dispersion tonight"
      }, here is a zero-cost physical containment protocol to shield your children's bedroom without a mechanical HEPA purifier:`;
    }

    const threadHtml = state.chatHistory.map(renderAiArticle).join("");
    const filtrationLabel = (profile.filtration || []).includes("HEPA Purifier")
      ? "HEPA Purifier"
      : "No Purifier";
    const stoveLabel = (profile.indoorSources || ["Gas Stove"])[0] || "Gas Stove";

    container.innerHTML = `
      <div class="flex flex-col w-full page-enter">
        <div class="grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100vh-4rem)]">
          <!-- LEFT COLUMN: Main Chat & Copilot Workspace -->
          <section class="lg:col-span-8 flex flex-col justify-between px-space-md sm:px-space-lg lg:px-space-xl py-space-lg bg-surface">
            <div class="max-w-3xl w-full mx-auto flex flex-col gap-space-lg">
              <!-- Header & Telemetry Grounding Row -->
              <header class="flex flex-col gap-space-xs pb-space-sm border-b border-surface-container-highest">
                <div class="flex flex-wrap items-center justify-between gap-space-sm">
                  <h1 class="font-headline-md text-headline-md text-on-surface tracking-tight font-bold flex items-center gap-space-xs">
                    <span>VayuWise Smog Copilot</span>
                    <span class="material-symbols-outlined icon-filled text-secondary text-[22px]">auto_awesome</span>
                  </h1>
                  <span class="font-label-sm text-label-sm text-on-surface-variant">Updated 2m ago • ECMWF Inversion &amp; CPCB Sensor Feed</span>
                </div>
                <div class="flex flex-wrap items-center gap-space-sm">
                  <div class="inline-flex items-center gap-space-xs bg-surface-container-lowest border border-outline-variant/60 px-3 py-1 rounded-full shadow-sm">
                    <span class="w-2 h-2 rounded-full bg-secondary animate-pulse"></span>
                    <span class="font-label-sm text-label-sm text-on-surface font-semibold">Grounded in Live AQI (${t.aqi}) &amp; Your Household Profile</span>
                  </div>
                  <div class="inline-flex items-center gap-1.5 ${
                    t.aqi > 200 ? "bg-error-container/40 text-on-error-container" : "bg-secondary-container/40 text-on-secondary-container"
                  } px-2.5 py-0.5 rounded-full font-label-sm text-label-sm font-semibold">
                    <span class="material-symbols-outlined text-[14px]">${t.aqi > 200 ? "warning" : "verified"}</span>
                    <span>${t.aqi > 200 ? "Winter Stagnation Alert" : "Clean Dispersion Active"}</span>
                  </div>
                </div>
              </header>

              <!-- Chat Conversation Area -->
              <div class="flex flex-col gap-space-lg" id="chat-thread">
                <div class="flex items-center justify-center my-space-xs">
                  <span class="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant/80 bg-surface-container-high px-space-md py-1 rounded-full">
                    Today • ${t.alertTag}
                  </span>
                </div>
                ${threadHtml}
              </div>
            </div>

            <!-- Bottom Interactive Region -->
            <div class="max-w-3xl w-full mx-auto pt-space-lg flex flex-col gap-space-sm">
              <!-- Quick-Prompt Chips -->
              <div class="flex items-center gap-space-xs flex-wrap pb-1">
                ${window.VAYU_DATA.INITIAL_CHAT_PROMPTS.map(function (prompt) {
                  return `
                    <button
                      type="button"
                      data-prompt="${prompt.replace(/"/g, "&quot;")}"
                      class="ai-chip-btn inline-flex items-center gap-1 bg-surface-container-lowest border border-outline-variant/70 text-on-surface-variant hover:text-on-surface hover:bg-surface-container px-3.5 py-1.5 rounded-full font-label-sm text-label-sm font-medium whitespace-nowrap transition-colors shadow-xs"
                    >
                      <span>${prompt}</span>
                    </button>
                  `;
                }).join("")}
              </div>

              <!-- Chat Input Bar -->
              <form id="ai-chat-form" class="bg-surface-container-lowest border border-outline-variant/80 rounded-2xl p-2 pl-4 flex items-center justify-between shadow-sm focus-within:border-primary transition-colors">
                <div class="flex items-center gap-space-sm flex-1 mr-2">
                  <span class="material-symbols-outlined text-on-surface-variant text-[20px]">search_insights</span>
                  <input
                    id="ai-chat-input"
                    class="w-full bg-transparent border-none outline-none font-body-sm text-body-sm text-on-surface placeholder:text-on-surface-variant/70"
                    placeholder="Ask about your neighborhood, indoor air hacks, or child exposure..."
                    type="text"
                  />
                </div>
                <div class="flex items-center gap-1">
                  <button id="ai-attach-btn" aria-label="Attach household telemetry" title="Attach current household telemetry" class="p-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-full transition-colors" type="button">
                    <span class="material-symbols-outlined text-[20px]">attach_file</span>
                  </button>
                  <button id="ai-voice-btn" aria-label="Voice input" title="Use sample voice prompt" class="p-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-full transition-colors" type="button">
                    <span class="material-symbols-outlined text-[20px]">mic</span>
                  </button>
                  <button aria-label="Send query" class="w-9 h-9 bg-primary text-on-primary rounded-full flex items-center justify-center hover:opacity-90 transition-opacity ml-1 shadow-xs" type="submit">
                    <span class="material-symbols-outlined text-[18px]">arrow_upward</span>
                  </button>
                </div>
              </form>

              <p class="font-label-sm text-label-sm text-on-surface-variant/70 text-center pb-2">
                For environmental guidance only. Seek medical care immediately for breathing difficulty, chest tightness, or asthma attacks.
              </p>
            </div>
          </section>

          <!-- RIGHT COLUMN: Active Context Rail -->
          <aside class="lg:col-span-4 bg-surface-container-lowest/60 border-t lg:border-t-0 lg:border-l border-outline-variant/60 p-space-md sm:p-space-lg flex flex-col gap-space-lg">
            <div class="flex flex-col gap-space-xs pb-space-xs border-b border-surface-container">
              <div class="flex items-center justify-between">
                <span class="font-label-sm text-label-sm font-bold uppercase tracking-wider text-on-surface">Active Context Sent to AI</span>
                <a class="font-label-sm text-label-sm text-on-surface-variant hover:text-on-surface underline underline-offset-2" href="#household-profile">Edit Profile</a>
              </div>
              <p class="font-body-sm text-body-sm text-on-surface-variant leading-snug">
                The Copilot factors these live telemetry and household variables into every recommendation.
              </p>
            </div>

            <div class="flex flex-col gap-space-md">
              <div class="bg-surface-container-lowest border border-outline-variant/70 rounded-xl p-space-md shadow-xs flex flex-col gap-space-xs">
                <div class="flex items-center justify-between">
                  <span class="font-label-sm text-label-sm font-semibold text-on-surface-variant uppercase tracking-wider">Live Outdoor Telemetry</span>
                  <span class="flex items-center gap-1">
                    <span class="w-2 h-2 rounded-full ${t.aqi > 200 ? "bg-error" : "bg-secondary"}"></span>
                    <span class="font-label-sm text-label-sm ${t.aqi > 200 ? "text-error" : "text-secondary"} font-bold">${t.aqi > 200 ? "Hazardous" : "Moderate"}</span>
                  </span>
                </div>
                <div class="flex items-baseline justify-between pt-0.5">
                  <span class="font-headline-sm text-headline-sm font-bold text-on-surface tabular-nums">${city.name.replace(", IN", "")} • AQI ${t.aqi}</span>
                  <span class="font-label-sm text-label-sm font-medium ${t.aqi > 200 ? "text-error bg-error-container/40" : "text-secondary bg-secondary-container/40"} px-2 py-0.5 rounded">${t.category}</span>
                </div>
                <div class="flex flex-wrap items-center gap-space-xs pt-1 text-on-surface-variant font-label-sm text-label-sm">
                  <span class="bg-surface-container px-2 py-0.5 rounded tabular-nums">PM2.5: ${t.pm25} µg/m³</span>
                  <span class="bg-surface-container px-2 py-0.5 rounded">${t.alertTag}</span>
                </div>
              </div>

              <div class="bg-surface-container-lowest border border-outline-variant/70 rounded-xl p-space-md shadow-xs flex flex-col gap-space-xs">
                <div class="flex items-center justify-between">
                  <span class="font-label-sm text-label-sm font-semibold text-on-surface-variant uppercase tracking-wider">Next Safe Aeration Window</span>
                  <span class="font-label-sm text-label-sm text-secondary font-bold bg-secondary-container/40 px-2 py-0.5 rounded-full">Best Ventilation Pocket</span>
                </div>
                <div class="flex items-baseline justify-between pt-0.5">
                  <span class="font-headline-sm text-headline-sm font-bold text-on-surface">${t.cleanWindowRange}</span>
                  <span class="font-label-sm text-label-sm font-semibold text-secondary tabular-nums">${t.cleanWindowAqi} AQI</span>
                </div>
                <p class="font-body-sm text-body-sm text-on-surface-variant">${t.nextShiftDesc}</p>
              </div>

              <div class="bg-surface-container-lowest border border-outline-variant/70 rounded-xl p-space-md shadow-xs flex flex-col gap-space-xs">
                <div class="flex items-center justify-between">
                  <span class="font-label-sm text-label-sm font-semibold text-on-surface-variant uppercase tracking-wider">Household Profile</span>
                  <span class="material-symbols-outlined text-[18px] text-on-surface-variant">family_restroom</span>
                </div>
                <span class="font-headline-sm text-headline-sm font-bold text-on-surface pt-0.5">${getHouseholdSummaryText()}</span>
                <div class="flex flex-wrap items-center gap-space-xs pt-1">
                  <span class="font-label-sm text-label-sm font-semibold bg-tertiary-fixed text-on-tertiary-fixed px-2 py-0.5 rounded-full flex items-center gap-1">
                    <span class="material-symbols-outlined text-[13px]">vital_signs</span>
                    ${profile.sensitivity}
                  </span>
                </div>
              </div>

              <div class="bg-surface-container-lowest border border-outline-variant/70 rounded-xl p-space-md shadow-xs flex flex-col gap-space-xs">
                <div class="flex items-center justify-between">
                  <span class="font-label-sm text-label-sm font-semibold text-on-surface-variant uppercase tracking-wider">Energy, Fuel &amp; Indoor Setup</span>
                  <span class="material-symbols-outlined text-[18px] text-on-surface-variant">local_fire_department</span>
                </div>
                <span class="font-headline-sm text-headline-sm font-bold text-on-surface pt-0.5">${profile.homeType} • ${filtrationLabel}</span>
                <p class="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
                  ${
                    window.VAYU_STATE.getAllEnergyFossilRoutines().length > 0
                      ? "Active routines: " + window.VAYU_STATE.getAllEnergyFossilRoutines().slice(0, 3).join(", ") + "."
                      : "No energy or fossil-fuel routines configured yet. Complete household setup for tailored guidance."
                  }
                </p>
              </div>
            </div>

            <div class="mt-auto bg-surface-container-low border border-outline-variant/50 rounded-xl p-space-md flex flex-col gap-space-xs">
              <div class="flex items-center gap-1.5 text-on-surface">
                <span class="material-symbols-outlined text-[18px] text-secondary">psychology</span>
                <span class="font-label-md text-label-md font-bold">Why Context Matters</span>
              </div>
              <p class="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
                Without HEPA purifiers, physical door gaskets and strict cooking ventilation timings reduce bedtime PM2.5 by up to 40%.
              </p>
              <div class="pt-2 border-t border-surface-container flex items-center justify-between gap-2">
                <span class="font-label-sm text-label-sm text-on-surface-variant">Model Confidence</span>
                <span class="font-label-sm text-label-sm font-semibold text-on-secondary-fixed-variant bg-secondary-fixed px-2 py-0.5 rounded">
                  99% Match for ${t.aqi > 200 ? "Severe Inversion" : "Current Dispersion"}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    `;

    function submitQuestion(text) {
      const cleaned = (text || "").trim();
      if (!cleaned) return;
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const reply = buildCopilotReply(cleaned, city, t, profile);
      state.chatHistory.push({
        question: cleaned,
        time: timeStr,
        addedToRoutine: false,
        feedback: null,
        reply
      });
      saveState();
      render();
      // Scroll smoothly to the newest message
      const thread = document.getElementById("chat-thread");
      if (thread && thread.lastElementChild) {
        thread.lastElementChild.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }

    // Bind quick prompt chips
    container.querySelectorAll(".ai-chip-btn").forEach(function (chip) {
      chip.addEventListener("click", function () {
        submitQuestion(chip.getAttribute("data-prompt"));
      });
    });

    // Bind form submit
    const form = document.getElementById("ai-chat-form");
    const input = document.getElementById("ai-chat-input");
    if (form && input) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        submitQuestion(input.value);
      });
    }

    // Bind Attach / Voice helper buttons
    const attachBtn = document.getElementById("ai-attach-btn");
    if (attachBtn && input) {
      attachBtn.addEventListener("click", function () {
        input.value = `Given ${city.name} AQI ${t.aqi} and ${profile.homeType}, what should I change tonight?`;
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

    // Bind Add to Routine
    container.querySelectorAll(".ai-add-routine-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = parseInt(btn.getAttribute("data-msg-idx"), 10);
        const msg = state.chatHistory[idx];
        if (!msg || msg.addedToRoutine) return;
        msg.addedToRoutine = true;
        const rt = msg.reply.routineTask;
        if (rt) {
          const exists = (state.customActions || []).some(function (a) {
            return a.title === rt.title;
          });
          if (!exists) {
            state.customActions = (state.customActions || []).concat([
              Object.assign(
                {
                  id: "custom-" + Date.now(),
                  co2Kg: 0.6,
                  pm25ReductionPct: 14,
                  cleanAirHrs: 1.5,
                  impactIcon: "auto_awesome"
                },
                rt
              )
            ]);
          }
        }
        saveState();
        render();
        window.VayuApp.showToast("Protocol added to your Today's Action Plan");
      });
    });

    // Bind Copy Protocol
    container.querySelectorAll(".ai-copy-protocol-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = parseInt(btn.getAttribute("data-msg-idx"), 10);
        const msg = state.chatHistory[idx];
        if (!msg) return;
        const text =
          `${msg.reply.badge}\n\n` +
          msg.reply.steps.map(function (s, i) { return `${i + 1}. ${s.title}\n   ${s.desc}`; }).join("\n\n") +
          `\n\n${msg.reply.impact}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(function () {});
        }
        window.VayuApp.showToast("Protocol copied to clipboard");
      });
    });

    // Bind Feedback thumbs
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
