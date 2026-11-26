(function (window) {
  "use strict";

  const CITIES = {
    delhi: {
      id: "delhi",
      name: "New Delhi, IN",
      shortName: "New Delhi",
      region: "NCR",
      lat: 28.6139,
      lon: 77.2090,
      trafficPoint: "28.6289,77.2410", // ITO / Ring Road arterial
      station: "Anand Vihar & ITO Cluster, New Delhi",
      cluster: "Anand Vihar & South Delhi Cluster",
      neighborhoodFilterLabel: "New Delhi Neighborhoods",
      neighborhoods: ["All Delhi NCR", "Anand Vihar & East Delhi", "South Delhi (GK & Saket)", "Vasant Kunj & Dwarka"],
      corridors: [
        { name: "Ring Road (ITO – Ashram)", peakFactor: 1.15 },
        { name: "NH-24 / Ghazipur Border", peakFactor: 1.10 },
        { name: "Outer Ring Rd (Munirka)", peakFactor: 0.95 }
      ],
      severe: {
        aqi: 368, category: "Severe Smog", standard: "US AQI Standard",
        categoryDesc: "Category 5 · Hazardous to all demographics",
        pm25: 218, pm25Note: "14.5x WHO 24h guide",
        pm10: 310, pm10Note: "High coarse particulates",
        no2: 64, no2Note: "Dense traffic emissions",
        co: 2100, o3: 14, so2: 48,
        tempC: 14.2, humidity: 74, windKmh: 3.1, windDir: 295, boundaryM: 115,
        alertTitle: "Emergency Atmospheric Notice", alertTag: "Ground Trapping Event",
        alertMsg: "Severe Winter Inversion Active — Morning smog is trapped near ground level. Use N95 masks for school commutes and move seniors' walks indoors until 1:00 PM.",
        briefDepressed: "78%",
        briefText: "Cold stagnant air is trapping diesel and industrial particulates close to the soil line. Ventilation efficiency is currently depressed by <strong>78%</strong>. Keep all street-facing windows sealed through morning hours.",
        infiltrationRisk: "Indoor Infiltration Risk: High",
        infiltrationDesc: "Operate mechanical HEPA filters on fan speed 3; avoid opening balcony apertures.",
        nextShiftTitle: "Next Airflow Shift: ~12:45 PM",
        nextShiftDesc: "Solar thermal convective mixing begins breaking boundary cap, creating a 3-hour relief pocket.",
        confidence: "Confidence: 94% · ECMWF Assimilation",
        cleanWindowRange: "1:00 PM – 4:00 PM", cleanWindowAqi: "~195",
        cleanWindowSummary: "Boundary layer unlatched · Sun heating",
        bestHourIdx: 14, bestHourDesc: "Ideal for dog walks & brief outdoor errands", cleanIndices: [13, 14, 15],
        hourly: [
          { label: "12A", full: "12:00 AM", aqi: 372, note: "Overnight inversion locking ground soot" },
          { label: "1A", full: "1:00 AM", aqi: 380, note: "Boundary layer dropping below 110m" },
          { label: "2A", full: "2:00 AM", aqi: 388, note: "Heavy freight corridor diesel buildup" },
          { label: "3A", full: "3:00 AM", aqi: 392, note: "Stagnant wind < 2 km/h" },
          { label: "4A", full: "4:00 AM", aqi: 395, note: "Pre-dawn radiative cooling peak" },
          { label: "5A", full: "5:00 AM", aqi: 390, note: "High morning humidity trapping PM2.5" },
          { label: "6A", full: "6:00 AM", aqi: 405, note: "Early commuter & biomass spike" },
          { label: "7A", full: "7:00 AM", aqi: 412, note: "Peak morning rush hour lock" },
          { label: "8A", full: "8:00 AM", aqi: 388, note: "School bus corridors congested" },
          { label: "9A", full: "9:00 AM", aqi: 368, note: "Simulated peak reading · Keep windows sealed", isNow: true },
          { label: "10A", full: "10:00 AM", aqi: 340, note: "Early solar warming beginning" },
          { label: "11A", full: "11:00 AM", aqi: 290, note: "Inversion ceiling slowly lifting" },
          { label: "12P", full: "12:00 PM", aqi: 235, note: "Transition toward convective mixing" },
          { label: "1P", full: "1:00 PM", aqi: 202, note: "Clean window opening for brief errands" },
          { label: "2P", full: "2:00 PM", aqi: 192, note: "Ideal for dog walks & brief outdoor errands" },
          { label: "3P", full: "3:00 PM", aqi: 195, note: "Optimal cross-ventilation pocket" },
          { label: "4P", full: "4:00 PM", aqi: 210, note: "Seal home again as sun dips" },
          { label: "5P", full: "5:00 PM", aqi: 255, note: "Evening cooling starts re-trapping" },
          { label: "6P", full: "6:00 PM", aqi: 285, note: "Evening commute surge" },
          { label: "7P", full: "7:00 PM", aqi: 315, note: "Boundary cap locks below 150m" },
          { label: "8P", full: "8:00 PM", aqi: 345, note: "Avoid outdoor workouts tonight" },
          { label: "9P", full: "9:00 PM", aqi: 360, note: "Dense winter haze accumulating" },
          { label: "10P", full: "10:00 PM", aqi: 375, note: "Activate night indoor seal protocol" },
          { label: "11P", full: "11:00 PM", aqi: 382, note: "Overnight inversion persists" }
        ]
      }
    },
    mumbai: {
      id: "mumbai",
      name: "Mumbai, IN",
      shortName: "Mumbai",
      region: "Maharashtra",
      lat: 19.0760,
      lon: 72.8777,
      trafficPoint: "19.0652,72.8644", // BKC / Western Express Hwy
      station: "Bandra Kurla Complex & Worli, Mumbai",
      cluster: "Bandra, Dadar & Lower Parel",
      neighborhoodFilterLabel: "Mumbai Wards",
      neighborhoods: ["All Mumbai", "Bandra & Khar", "Powai & Chandivali", "South Mumbai"],
      corridors: [
        { name: "Western Express Hwy (BKC)", peakFactor: 1.18 },
        { name: "Eastern Express / Sion", peakFactor: 1.08 },
        { name: "Bandra-Worli Sea Link", peakFactor: 0.85 }
      ]
    },
    bengaluru: {
      id: "bengaluru",
      name: "Bengaluru, IN",
      shortName: "Bengaluru",
      region: "Karnataka",
      lat: 12.9716,
      lon: 77.5946,
      trafficPoint: "12.9177,77.6238", // Silk Board / ORR
      station: "Hebbal & Silk Board Cluster, Bengaluru",
      cluster: "Indiranagar, Koramangala & Hebbal",
      neighborhoodFilterLabel: "Bengaluru Zones",
      neighborhoods: ["All Bengaluru", "Indiranagar & East", "Koramangala & HSR", "Hebbal & North"],
      corridors: [
        { name: "Outer Ring Rd (Marathahalli)", peakFactor: 1.25 },
        { name: "Silk Board – Hosur Rd", peakFactor: 1.22 },
        { name: "Hebbal Flyover (NH-44)", peakFactor: 1.05 }
      ]
    },
    hyderabad: {
      id: "hyderabad",
      name: "Hyderabad, IN",
      shortName: "Hyderabad",
      region: "Telangana",
      lat: 17.3850,
      lon: 78.4867,
      trafficPoint: "17.4435,78.3772", // HITEC City / Madhapur
      station: "Sanathnagar & Jubilee Hills, Hyderabad",
      cluster: "HITEC City, Banjara Hills & Secunderabad",
      neighborhoodFilterLabel: "Hyderabad Zones",
      neighborhoods: ["All Hyderabad", "HITEC City & Gachibowli", "Jubilee & Banjara Hills", "Secunderabad"],
      corridors: [
        { name: "HITEC City – Gachibowli ORR", peakFactor: 1.14 },
        { name: "Punjagutta – Ameerpet", peakFactor: 1.10 },
        { name: "PVNR Expressway", peakFactor: 0.90 }
      ]
    },
    chennai: {
      id: "chennai",
      name: "Chennai, IN",
      shortName: "Chennai",
      region: "Tamil Nadu",
      lat: 13.0827,
      lon: 80.2707,
      trafficPoint: "13.0102,80.2157", // Guindy / Anna Salai
      station: "Alandur & Manali Industrial, Chennai",
      cluster: "Guindy, Adyar & Anna Salai",
      neighborhoodFilterLabel: "Chennai Zones",
      neighborhoods: ["All Chennai", "Adyar & OMR", "Anna Nagar & Central", "Guindy & Velachery"],
      corridors: [
        { name: "Anna Salai (Mount Rd)", peakFactor: 1.12 },
        { name: "OMR IT Expressway", peakFactor: 1.08 },
        { name: "Kathipara – Guindy", peakFactor: 1.16 }
      ]
    },
    kolkata: {
      id: "kolkata",
      name: "Kolkata, IN",
      shortName: "Kolkata",
      region: "West Bengal",
      lat: 22.5726,
      lon: 88.3639,
      trafficPoint: "22.5448,88.3962", // EM Bypass / Science City
      station: "Ballygunge & Victoria Memorial, Kolkata",
      cluster: "Salt Lake, Park Street & Ballygunge",
      neighborhoodFilterLabel: "Kolkata Wards",
      neighborhoods: ["All Kolkata", "Salt Lake & New Town", "Park Street & Ballygunge", "Howrah Corridor"],
      corridors: [
        { name: "EM Bypass (Science City)", peakFactor: 1.15 },
        { name: "AJC Bose Rd Flyover", peakFactor: 1.12 },
        { name: "Vidyasagar Setu Approach", peakFactor: 1.02 }
      ]
    },
    pune: {
      id: "pune",
      name: "Pune, IN",
      shortName: "Pune",
      region: "Maharashtra",
      lat: 18.5204,
      lon: 73.8567,
      trafficPoint: "18.5913,73.7389", // Hinjewadi / Wakad
      station: "Shivajinagar & Lohegaon, Pune",
      cluster: "Kothrud, Baner & Hinjewadi",
      neighborhoodFilterLabel: "Pune Zones",
      neighborhoods: ["All Pune", "Baner & Hinjewadi", "Kothrud & Shivajinagar", "Viman Nagar & Kharadi"],
      corridors: [
        { name: "Hinjewadi – Wakad Bypass", peakFactor: 1.20 },
        { name: "University Chowk – Baner", peakFactor: 1.12 },
        { name: "Nagar Rd (Kharadi)", peakFactor: 1.06 }
      ]
    },
    ahmedabad: {
      id: "ahmedabad",
      name: "Ahmedabad, IN",
      shortName: "Ahmedabad",
      region: "Gujarat",
      lat: 23.0225,
      lon: 72.5714,
      trafficPoint: "23.0300,72.5070", // SG Highway
      station: "Maninagar & Navrangpura, Ahmedabad",
      cluster: "SG Highway, Navrangpura & Maninagar",
      neighborhoodFilterLabel: "Ahmedabad Zones",
      neighborhoods: ["All Ahmedabad", "SG Highway & Satellite", "Navrangpura & Ashram Rd", "Maninagar & East"],
      corridors: [
        { name: "SG Highway (Iskcon – Sola)", peakFactor: 1.12 },
        { name: "Ashram Road Corridor", peakFactor: 1.06 },
        { name: "SP Ring Road (Bopal)", peakFactor: 0.96 }
      ]
    },
    jaipur: {
      id: "jaipur",
      name: "Jaipur, IN",
      shortName: "Jaipur",
      region: "Rajasthan",
      lat: 26.9124,
      lon: 75.7873,
      trafficPoint: "26.8851,75.7963", // Tonk Road
      station: "Adarsh Nagar & Shastri Nagar, Jaipur",
      cluster: "Malviya Nagar, C-Scheme & Mansarovar",
      neighborhoodFilterLabel: "Jaipur Zones",
      neighborhoods: ["All Jaipur", "C-Scheme & MI Road", "Malviya Nagar & Tonk Rd", "Vaishali & Ajmer Rd"],
      corridors: [
        { name: "Tonk Road (Durgapura)", peakFactor: 1.08 },
        { name: "Ajmer Road (200ft Bypass)", peakFactor: 1.10 },
        { name: "JLN Marg", peakFactor: 0.92 }
      ]
    },
    lucknow: {
      id: "lucknow",
      name: "Lucknow, IN",
      shortName: "Lucknow",
      region: "Uttar Pradesh",
      lat: 26.8467,
      lon: 80.9462,
      trafficPoint: "26.8467,80.9896", // Gomti Nagar / Shaheed Path
      station: "Lalbagh & Gomti Nagar, Lucknow",
      cluster: "Gomti Nagar, Hazratganj & Aliganj",
      neighborhoodFilterLabel: "Lucknow Zones",
      neighborhoods: ["All Lucknow", "Gomti Nagar & Shaheed Path", "Hazratganj & Central", "Alambagh & Kanpur Rd"],
      corridors: [
        { name: "Shaheed Path Ring", peakFactor: 1.05 },
        { name: "Hazratganj – Vidhan Sabha", peakFactor: 1.12 },
        { name: "Kanpur Road (Amausi)", peakFactor: 1.08 }
      ]
    },
    gurugram: {
      id: "gurugram",
      name: "Gurugram, IN",
      shortName: "Gurugram",
      region: "NCR",
      lat: 28.4595,
      lon: 77.0266,
      trafficPoint: "28.4950,77.0895", // Cyber City / NH-48
      station: "Sector 51 NISE Station, Gurugram",
      cluster: "DLF Phase IV & Golf Course Road",
      neighborhoodFilterLabel: "Gurugram Sectors",
      neighborhoods: ["All Gurugram", "DLF Phase I–V", "Sohna Road Cluster", "Cyber City Corridor"],
      corridors: [
        { name: "NH-48 Cyber City Toll", peakFactor: 1.22 },
        { name: "Golf Course Extension Rd", peakFactor: 1.06 },
        { name: "Sohna Road", peakFactor: 1.08 }
      ]
    }
  };

  // Build pending state until real-time web API telemetry arrives (never show fabricated baseline AQI numbers)
  function buildPendingScenario(city) {
    return {
      isLiveWeb: false,
      isPending: true,
      aqi: null,
      category: "Syncing Live Feed",
      standard: "US AQI Standard",
      categoryDesc: `Fetching real-time readings for ${city.shortName} from Open-Meteo...`,
      pm25: null,
      pm25Note: "Syncing live PM2.5",
      pm10: null,
      pm10Note: "Syncing live PM10",
      no2: null,
      no2Ug: null,
      no2Note: "Syncing live NO₂",
      co: null,
      o3: null,
      so2: null,
      tempC: null,
      humidity: null,
      windKmh: null,
      windDir: null,
      boundaryM: null,
      alertTitle: "Syncing Live Web Telemetry",
      alertTag: "Open-Meteo Air Quality API",
      alertMsg: `Fetching live ${city.shortName} AQI, particulate matter, and wind dispersion data from Open-Meteo...`,
      briefDepressed: "—",
      briefText: `Waiting for real-time Open-Meteo air quality measurements for ${city.shortName}...`,
      infiltrationRisk: "Evaluating Indoor Risk...",
      infiltrationDesc: "Updates automatically as soon as live outdoor pollutant readings arrive.",
      nextShiftTitle: "Calculating Clean Window...",
      nextShiftDesc: "Scanning today's hourly Open-Meteo forecast for the lowest-AQI dispersion window.",
      confidence: "Pending Open-Meteo live sync",
      cleanWindowRange: "Syncing...",
      cleanWindowAqi: "—",
      cleanWindowSummary: "Fetching Open-Meteo hourly forecast",
      bestHourIdx: 14,
      bestHourDesc: "Calculating hourly dispersion forecast",
      cleanIndices: [13, 14, 15],
      hourly: []
    };
  }

  // Simulated severe-smog scenario used ONLY when the user turns on "Simulate Severe Winter Smog"
  function buildTemplateScenario(city) {
    const baseHourly = CITIES.delhi.severe.hourly;
    const scale = 0.78;
    const aqi = Math.max(28, Math.round(245 * (city.id === "gurugram" ? 1.35 : 1)));
    const pm25 = Math.round(aqi * 0.54);
    const pm10 = Math.round(pm25 * 1.45);
    const no2 = 52;
    return {
      aqi,
      category: aqi > 300 ? "Severe Smog" : aqi > 200 ? "Very Unhealthy" : "Unhealthy",
      standard: "US AQI Standard (Simulated)",
      categoryDesc: "Simulated winter inversion episode · Switch off simulator for live web AQI",
      pm25,
      pm25Note: `${(pm25 / 15).toFixed(1)}x WHO 24h guide`,
      pm10,
      pm10Note: "Simulated coarse particulates",
      no2,
      no2Note: "Simulated peak corridor exhaust",
      co: Math.round(no2 * 18),
      o3: 28,
      so2: 24,
      tempC: 18.0,
      humidity: 72,
      windKmh: 4.2,
      windDir: 270,
      boundaryM: 160,
      alertTitle: "Simulated Severe Smog Notice",
      alertTag: "Simulation Mode Active",
      alertMsg: `Simulated winter smog event for ${city.shortName}. Disable "Simulate Severe Winter Smog" above to view live Open-Meteo web AQI.`,
      briefDepressed: "66%",
      briefText: `Simulation active for ${city.shortName}: modeling stagnant boundary trapping where ventilation efficiency is depressed by <strong>66%</strong>.`,
      infiltrationRisk: "Indoor Infiltration Risk: High",
      infiltrationDesc: "Keep arterial-facing windows shut during rush hours.",
      nextShiftTitle: "Next Airflow Shift: ~1:15 PM",
      nextShiftDesc: "Afternoon solar heating opens a 3-hour dispersion window.",
      confidence: "Simulation Mode (Non-live)",
      cleanWindowRange: "1:00 PM – 4:00 PM",
      cleanWindowAqi: `~${Math.max(30, Math.round(aqi * 0.62))}`,
      cleanWindowSummary: "Simulated thermal lift",
      bestHourIdx: 14,
      bestHourDesc: "Best daytime pocket in severe scenario",
      cleanIndices: [13, 14, 15],
      hourly: baseHourly.map(function (h) {
        return Object.assign({}, h, {
          aqi: Math.max(25, Math.round(h.aqi * scale))
        });
      })
    };
  }

  Object.keys(CITIES).forEach(function (id) {
    if (!CITIES[id].severe) CITIES[id].severe = buildTemplateScenario(CITIES[id]);
    CITIES[id].baseline = buildPendingScenario(CITIES[id]);
  });

  const ACTION_PLAN_ITEMS = [
    {
      id: "action-1",
      timeBlock: "morning",
      category: "routines",
      cost: "Free",
      topic: "Urban Commute",
      title: "Batch morning errands & switch commute to Metro",
      why: "Cold-start car engines emit 3x more particulate exhaust during winter mornings when stagnant cold air traps soot at pedestrian level.",
      impactBadge: "2.6 kg CO₂ & NOx avoided today",
      impactIcon: "eco",
      co2Kg: 2.6,
      pm25ReductionPct: 12,
      cleanAirHrs: 1.5,
      defaultDone: false,
      dashboardPriority: {
        title: "Delay outdoor errands until 1:30 PM",
        tag: "High Impact",
        tagClass: "bg-error-container text-on-error-container",
        desc: "Avoid peak ground-level soot during morning rush hour while inversion layer is locked."
      }
    },
    {
      id: "action-2",
      timeBlock: "morning",
      category: "indoor",
      cost: "Free",
      topic: "Indoor Resuspension",
      title: "Wet-mop floors & skip indoor incense/aerosols",
      why: "Dry sweeping resuspends settled fine PM2.5 particles back into the breathing zone; morning incense adds concentrated combustion smoke indoors.",
      impactBadge: "~35% lower indoor PM2.5 spike",
      impactIcon: "air",
      co2Kg: 0.4,
      pm25ReductionPct: 20,
      cleanAirHrs: 1.0,
      defaultDone: false,
      dashboardPriority: {
        title: "Wet-mop instead of dry sweeping",
        tag: "Indoor Care",
        tagClass: "bg-surface-container-high text-on-surface",
        desc: "Prevents settled PM2.5 from re-suspending into living room breathing zone during sealed periods."
      }
    },
    {
      id: "action-3",
      timeBlock: "morning",
      category: "alternatives",
      cost: "Low Cost",
      topic: "Personal Protection",
      title: "Use certified N95 / FFP2 mask for morning school drop-off",
      why: "Standard cloth or surgical masks leak >65% of ultrafine PM2.5 particles; a fitted N95 filters >95% during peak 8 AM inversion commute.",
      impactBadge: "-92% inhaled soot on commute",
      impactIcon: "masks",
      co2Kg: 0.2,
      pm25ReductionPct: 14,
      cleanAirHrs: 0.8,
      defaultDone: false
    },
    {
      id: "action-4",
      timeBlock: "midday",
      category: "routines",
      topic: "Ventilation Sync",
      cost: "Free",
      title: "Ventilate rooms strictly between 1:30 PM – 3:30 PM",
      why: "Solar heating unlatches the boundary inversion cap, briefly dropping ambient outdoor PM2.5 by ~45% for safe air renewal.",
      impactBadge: "~28% lower indoor CO₂ & trapped VOCs",
      impactIcon: "change_circle",
      co2Kg: 0.5,
      pm25ReductionPct: 10,
      cleanAirHrs: 2.0,
      defaultDone: false
    },
    {
      id: "action-5",
      timeBlock: "evening",
      category: "alternatives",
      cost: "Low Cost",
      topic: "Kitchen Combustion",
      title: "Swap gas boiling for electric kettle / induction tonight",
      why: "Methane combustion releases significant NO₂ and ultrafine aerosols inside tightly sealed winter rooms.",
      impactBadge: "~40% less kitchen NO₂ exposure",
      impactIcon: "heat_pump",
      co2Kg: 0.8,
      pm25ReductionPct: 15,
      cleanAirHrs: 1.2,
      defaultDone: false,
      dashboardPriority: {
        title: "Run kitchen exhaust during lunch prep",
        tag: "Ventilation",
        tagClass: "bg-secondary-container text-on-secondary-container",
        desc: "Cooking emissions compound outdoor infiltration when windows remain sealed throughout the day."
      }
    },
    {
      id: "action-6",
      timeBlock: "evening",
      category: "indoor",
      cost: "Upgrade",
      topic: "Sleep Perimeter",
      title: "Seal bedroom door gaps with damp towel or run HEPA sleep mode",
      why: "Nighttime cold air infiltration accelerates after 8 PM; sealing under-door drafts prevents outdoor soot from creeping into sleeping zones.",
      impactBadge: "25–35% lower overnight PM2.5",
      impactIcon: "bedtime",
      co2Kg: 0.3,
      pm25ReductionPct: 18,
      cleanAirHrs: 2.5,
      defaultDone: false
    }
  ];

  const IMPACT_RANGES = {
    today: {
      chartTitle: "Live Outdoor vs. Estimated Household Exposure (Today Hourly)",
      xLabels: ["6A", "9A", "12P", "3P", "6P", "9P", "11P"],
      hourIndices: [6, 9, 12, 15, 18, 21, 23]
    },
    week: {
      chartTitle: "Outdoor Ambient vs. Estimated Household Exposure (7-Day Model)",
      xLabels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      hourIndices: [7, 9, 13, 15, 18, 20, 22]
    },
    month: {
      chartTitle: "Outdoor Ambient vs. Estimated Household Exposure (30-Day Model)",
      xLabels: ["Wk 1", "Wk 2", "Wk 3", "Wk 4", "Wk 5", "Wk 6", "Now"],
      hourIndices: [6, 8, 11, 14, 17, 20, 9]
    }
  };

  const BASE_LEDGER = [];

  const COMMUNITY_PLEDGES = [
    {
      id: "pledge-school", title: "No-Idling School Pickup Zone", badge: "Mobility",
      badgeClass: "bg-surface-container text-on-surface-variant", category: "Mobility",
      location: "School Corridors & Gates",
      description: "Parents pledge to cut car ignition while waiting in afternoon school pickup queues, keeping cold-soot exhaust away from children's breathing height.",
      impactIcon: "trending_down", impactText: "Estimated -18% PM2.5 at school gates", target: "Target: 200 Families", defaultJoined: false
    },
    {
      id: "pledge-carpool", title: "Commuter Carpool Week", badge: "Low Emission",
      badgeClass: "bg-tertiary-fixed text-on-tertiary-fixed", category: "Mobility",
      location: "Major Office Corridors",
      description: "Linking daily office commutes to replace single-occupancy petrol/diesel trips during peak morning inversion hours.",
      impactIcon: "directions_car", impactText: "Fewer cold-start exhaust trips", target: "Target: 150 Commuters", defaultJoined: false
    },
    {
      id: "pledge-rwa", title: "Zero Leaf-Burning RWA Watch", badge: "Community Alert",
      badgeClass: "bg-error-container text-on-error-container", category: "Civic",
      location: "Residential Sectors & Parks",
      description: "Equipping neighborhood night guards with warm blankets, thermal gear, and organic compost bins instead of street-side biomass waste fires.",
      impactIcon: "compost", impactText: "Prevents ground-level biomass soot", target: "Target: 300 Residents", defaultJoined: false
    },
    {
      id: "pledge-induction", title: "Clean-Fuel Kitchen Transition", badge: "Clean Energy",
      badgeClass: "bg-secondary-container text-on-secondary-container", category: "Clean Energy",
      location: "Residential Kitchens",
      description: "Shifting high-boil tasks from open biomass or unvented gas burners to vented exhaust cooking, electric kettles, or induction coils.",
      impactIcon: "bolt", impactText: "Cuts household indoor NO₂ peaks", target: "Target: 250 Households", defaultJoined: false
    }
  ];

  const INITIAL_CHAT_PROMPTS = [
    "Is it safe for the park at 5 PM?",
    "Low-emission weekend errand plan",
    "Why does winter smog worsen after sunset?",
    "Best budget mask for school commute"
  ];

  window.VAYU_DATA = {
    CITIES,
    ACTION_PLAN_ITEMS,
    IMPACT_RANGES,
    BASE_LEDGER,
    COMMUNITY_PLEDGES,
    INITIAL_CHAT_PROMPTS,
    buildPendingScenario,
    buildTemplateScenario
  };
})(window);
