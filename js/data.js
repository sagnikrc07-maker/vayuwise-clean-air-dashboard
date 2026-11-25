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
      },
      baseline: {
        aqi: 186, category: "Unhealthy", standard: "US AQI Standard",
        categoryDesc: "Category 3 · Unhealthy ambient air; sensitive groups reduce exertion",
        pm25: 140, pm25Note: "9.3x WHO 24h guide",
        pm10: 142, pm10Note: "Elevated fine & coarse load",
        no2: 47, no2Note: "High urban traffic NO₂",
        co: 2100, o3: 10, so2: 53,
        tempC: 16.5, humidity: 67, windKmh: 3.5, windDir: 285, boundaryM: 220,
        alertTitle: "Urban Pollution & Dispersion Notice", alertTag: "Moderate Wind Mixing",
        alertMsg: "Elevated PM2.5 and evening arterial NO₂ detected across Delhi NCR. Keep roadside windows closed during commute peaks and ventilate during afternoon mixing.",
        briefDepressed: "48%",
        briefText: "Light winds (3.5 km/h) are slowing afternoon dispersion across central Delhi. Afternoon convective mixing offers the best outdoor relief pocket.",
        infiltrationRisk: "Indoor Infiltration Risk: Moderate–High",
        infiltrationDesc: "Avoid opening road-facing windows during morning/evening rush hours.",
        nextShiftTitle: "Next Clean Pocket: Afternoon Mixing",
        nextShiftDesc: "Afternoon solar heating increases vertical mixing height for safer errands.",
        confidence: "Confidence: 95% · Open-Meteo CAMS",
        cleanWindowRange: "1:00 PM – 4:00 PM", cleanWindowAqi: "~138",
        cleanWindowSummary: "Solar mixing · Lower road soot",
        bestHourIdx: 14, bestHourDesc: "Best afternoon pocket for brief outdoor errands", cleanIndices: [13, 14, 15],
        hourly: [
          { label: "12A", full: "12:00 AM", aqi: 196, note: "Overnight settling" },
          { label: "1A", full: "1:00 AM", aqi: 194, note: "Calm nighttime" },
          { label: "2A", full: "2:00 AM", aqi: 190, note: "Light freight corridor" },
          { label: "3A", full: "3:00 AM", aqi: 188, note: "Stable boundary layer" },
          { label: "4A", full: "4:00 AM", aqi: 186, note: "Cool pre-dawn air" },
          { label: "5A", full: "5:00 AM", aqi: 192, note: "Morning mist forming" },
          { label: "6A", full: "6:00 AM", aqi: 204, note: "Commute starting" },
          { label: "7A", full: "7:00 AM", aqi: 218, note: "Morning rush buildup" },
          { label: "8A", full: "8:00 AM", aqi: 208, note: "School corridor traffic" },
          { label: "9A", full: "9:00 AM", aqi: 186, note: "Dispersion beginning", isNow: true },
          { label: "10A", full: "10:00 AM", aqi: 168, note: "Winds lifting haze" },
          { label: "11A", full: "11:00 AM", aqi: 152, note: "Improving visibility" },
          { label: "12P", full: "12:00 PM", aqi: 142, note: "Midday warming" },
          { label: "1P", full: "1:00 PM", aqi: 136, note: "Cleanest daytime stretch" },
          { label: "2P", full: "2:00 PM", aqi: 132, note: "Best afternoon pocket for brief outdoor errands" },
          { label: "3P", full: "3:00 PM", aqi: 138, note: "Cross-ventilate bedrooms" },
          { label: "4P", full: "4:00 PM", aqi: 148, note: "Winds tapering down" },
          { label: "5P", full: "5:00 PM", aqi: 168, note: "Evening rush starting" },
          { label: "6P", full: "6:00 PM", aqi: 182, note: "Arterial corridor buildup" },
          { label: "7P", full: "7:00 PM", aqi: 194, note: "Close roadside windows" },
          { label: "8P", full: "8:00 PM", aqi: 198, note: "Peak evening traffic density" },
          { label: "9P", full: "9:00 PM", aqi: 192, note: "Evening settling" },
          { label: "10P", full: "10:00 PM", aqi: 186, note: "Late evening baseline" },
          { label: "11P", full: "11:00 PM", aqi: 184, note: "Overnight steady haze" }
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

  // Fill baseline/severe defaults for cities that share the template structure cleanly
  function buildTemplateScenario(city, isSevere) {
    const baseHourly = CITIES.delhi[isSevere ? "severe" : "baseline"].hourly;
    const scale = isSevere ? 0.78 : 0.45;
    const aqi = Math.max(28, Math.round((isSevere ? 245 : 76) * (city.id === "gurugram" ? 1.35 : 1)));
    const pm25 = Math.round(aqi * (isSevere ? 0.54 : 0.34));
    const pm10 = Math.round(pm25 * 1.45);
    const no2 = Math.round(isSevere ? 52 : 22);
    return {
      aqi,
      category: aqi > 300 ? "Severe Smog" : aqi > 200 ? "Very Unhealthy" : aqi > 150 ? "Unhealthy" : aqi > 100 ? "Sensitive" : aqi > 50 ? "Moderate" : "Good",
      standard: "US AQI Standard",
      categoryDesc: aqi > 200 ? "Category 4–5 · Limit outdoor exertion & seal doors" : "Category 2 · Acceptable urban air with mild traffic load",
      pm25,
      pm25Note: `${(pm25 / 15).toFixed(1)}x WHO 24h guide`,
      pm10,
      pm10Note: aqi > 150 ? "Elevated urban particulate" : "Mild coarse dust",
      no2,
      no2Note: aqi > 150 ? "Peak corridor exhaust" : "Normal arterial flow",
      co: Math.round(no2 * 18),
      o3: isSevere ? 28 : 42,
      so2: isSevere ? 24 : 11,
      tempC: isSevere ? 18.0 : 24.5,
      humidity: isSevere ? 72 : 58,
      windKmh: isSevere ? 4.2 : 11.4,
      windDir: 270,
      boundaryM: isSevere ? 160 : 880,
      alertTitle: isSevere ? "Severe Smog & Traffic Notice" : "Clean Dispersion Advisory",
      alertTag: isSevere ? "Thermal Inversion Lock" : "Active Airflow Window",
      alertMsg: isSevere
        ? `Trapped morning soot and corridor exhaust across ${city.shortName}. Keep roadside windows sealed and wear N95 masks on arterial commutes.`
        : `Favorable surface winds are dispersing urban traffic emissions across ${city.shortName}. Afternoon cross-ventilation is safe.`,
      briefDepressed: isSevere ? "66%" : "10%",
      briefText: isSevere
        ? `Calm surface winds are holding ${city.shortName} road and construction particulates near ground level. Ventilation efficiency is depressed by <strong>66%</strong>.`
        : `Steady horizontal breezes are keeping ${city.shortName} particulate accumulation well dispersed across residential neighborhoods.`,
      infiltrationRisk: isSevere ? "Indoor Infiltration Risk: High" : "Indoor Infiltration Risk: Low",
      infiltrationDesc: isSevere ? "Keep arterial-facing windows shut during rush hours." : "Cross-ventilate rooms for 25 minutes during afternoon mixing.",
      nextShiftTitle: isSevere ? "Next Airflow Shift: ~1:15 PM" : "Extended Clean Window Today",
      nextShiftDesc: isSevere ? "Afternoon solar heating opens a 3-hour dispersion window." : "Clear airflow continues across residential corridors.",
      confidence: "Confidence: 93% · Dispersion Model",
      cleanWindowRange: isSevere ? "1:00 PM – 4:00 PM" : "10:00 AM – 5:00 PM",
      cleanWindowAqi: `~${Math.max(30, Math.round(aqi * 0.62))}`,
      cleanWindowSummary: isSevere ? "Afternoon thermal lift" : "Steady clean airflow",
      bestHourIdx: 14,
      bestHourDesc: "Best daytime pocket for outdoor walks & errands",
      cleanIndices: isSevere ? [13, 14, 15] : [10, 11, 12, 13, 14, 15, 16],
      hourly: baseHourly.map(function (h) {
        return Object.assign({}, h, {
          aqi: Math.max(25, Math.round(h.aqi * scale))
        });
      })
    };
  }

  Object.keys(CITIES).forEach(function (id) {
    if (!CITIES[id].severe) CITIES[id].severe = buildTemplateScenario(CITIES[id], true);
    if (!CITIES[id].baseline) CITIES[id].baseline = buildTemplateScenario(CITIES[id], false);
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
      defaultDone: true,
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
      defaultDone: true,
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
      pm25: "-41%", pm25Sub: "Avg. -72 µg/m³ lower indoors vs. outside", co2Num: "3.4",
      equiv: "Keeping 1 petrol car off city roads for 18 km",
      chartTitle: "Outdoor Smog vs. Estimated Household Exposure (Today Hourly)",
      xLabels: ["6A", "9A", "12P", "3P", "6P", "9P", "11P"],
      outdoorPts: [395, 368, 235, 195, 285, 360, 382],
      indoorPts: [148, 128, 92, 82, 118, 126, 122],
      annotations: [{ idx: 1, label: "Metro Switch" }, { idx: 3, label: "Clean Window" }, { idx: 5, label: "Door Seal" }],
      ledgerLimit: 2
    },
    week: {
      pm25: "-38%", pm25Sub: "Avg. -64 µg/m³ lower indoors vs. outside", co2Num: "14.6",
      equiv: "Keeping 1 petrol car off city roads for 62 km",
      chartTitle: "Outdoor Smog vs. Estimated Household Exposure (7 Days)",
      xLabels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      outdoorPts: [232, 285, 258, 298, 245, 272, 288],
      indoorPts: [92, 102, 74, 84, 65, 76, 60],
      annotations: [{ idx: 1, label: "Metro Switch" }, { idx: 3, label: "HEPA + Wet Mop" }, { idx: 5, label: "Induction Swap" }],
      ledgerLimit: 6
    },
    month: {
      pm25: "-35%", pm25Sub: "Avg. -58 µg/m³ lower indoors vs. outside", co2Num: "58.2",
      equiv: "Keeping 1 petrol car off city roads for 248 km",
      chartTitle: "Outdoor Smog vs. Estimated Household Exposure (30-Day Trend)",
      xLabels: ["Wk 1", "Wk 2", "Wk 3", "Wk 4", "Wk 5", "Wk 6", "Now"],
      outdoorPts: [195, 242, 278, 310, 290, 325, 288],
      indoorPts: [88, 96, 98, 94, 84, 88, 68],
      annotations: [{ idx: 1, label: "Transit Habit" }, { idx: 3, label: "Room Seals" }, { idx: 5, label: "Clean Cooking" }],
      ledgerLimit: 10
    }
  };

  const BASE_LEDGER = [
    { date: "Today, 08:30", action: "Metro commute instead of solo drive", category: "Swap", impact: "-3.4 kg CO₂e", range: "today" },
    { date: "Yesterday", action: "HEPA Max + Wet-mop living room", category: "IAQ", impact: "-22% indoor PM2.5", range: "week" },
    { date: "Thu, Nov 14", action: "Induction cooking + exhaust hood on", category: "Swap", impact: "-42% kitchen NO₂", range: "week" },
    { date: "Wed, Nov 13", action: "Sealed balcony & window gaps", category: "Routine", impact: "-18 µg/m³ infiltration", range: "week" }
  ];

  const COMMUNITY_PLEDGES = [
    {
      id: "pledge-school", title: "No-Idling School Pickup Zone", badge: "Mobility",
      badgeClass: "bg-surface-container text-on-surface-variant", category: "Mobility",
      joinedCount: 142, unit: "local families joined", location: "Vasant Kunj & DPS Sector",
      description: "Parents pledge to cut car ignition while waiting in the 2:00 PM school pickup queue, keeping cold-soot exhaust away from children's direct inhalation range.",
      impactIcon: "trending_down", impactText: "Estimated -18% PM2.5 at school gates", target: "Target: 200 Families", defaultJoined: true
    },
    {
      id: "pledge-carpool", title: "South Sector Carpool Week", badge: "Low Emission",
      badgeClass: "bg-tertiary-fixed text-on-tertiary-fixed", category: "Mobility",
      joinedCount: 89, unit: "commuters joined", location: "Greater Kailash & Saket",
      description: "Linking office commutes across South Delhi corridors to eliminate single-occupancy personal vehicles during dense morning peak inversion hours.",
      impactIcon: "directions_car", impactText: "34 vehicles removed daily", target: "Target: 150 Commuters", defaultJoined: false
    },
    {
      id: "pledge-rwa", title: "Zero Leaf-Burning RWA Watch", badge: "Community Alert",
      badgeClass: "bg-error-container text-on-error-container", category: "Civic",
      joinedCount: 215, unit: "residents joined", location: "Anand Vihar & Patparganj",
      description: "Equipping neighborhood night guards with warm blankets, thermal jackets, and dedicated organic compost bins to replace hazardous street-side biomass waste fires.",
      impactIcon: "compost", impactText: "12 composting hubs established", target: "Target: 300 Residents", defaultJoined: false
    },
    {
      id: "pledge-induction", title: "Clean-Fuel Community Kitchen Shift", badge: "Clean Energy",
      badgeClass: "bg-secondary-container text-on-secondary-container", category: "Clean Energy",
      joinedCount: 118, unit: "households joined", location: "Mayur Vihar & Indirapuram",
      description: "Switching high-boil evening cooking and night guard warming stations from open biomass or unvented gas to electric kettles and induction coils.",
      impactIcon: "bolt", impactText: "-31% block-level evening NO₂", target: "Target: 250 Households", defaultJoined: false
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
    INITIAL_CHAT_PROMPTS
  };
})(window);
