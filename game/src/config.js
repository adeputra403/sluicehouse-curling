window.SLUICE = window.SLUICE || {};

(function() {
  'use strict';

  // Clamp a value between min and max
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  // Linear interpolation between a and b by factor t
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // Euclidean distance between two points
  function distance(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // Format distance in centimeters to a rounded string
  function formatCm(cm) {
    return Math.round(cm) + " cm";
  }

  // Seeded PRNG (mulberry32)
  function createRng(seed) {
    let s = seed | 0;
    return function() {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Geometry, physics, and layout constants
  const constants = Object.freeze({
    CANVAS_WIDTH: 1280,
    CANVAS_HEIGHT: 800,
    ENDS_PER_MATCH: 8,
    STONES_PER_TEAM: 8,
    GATE_NAMES: ["NORTH", "MID", "SOUTH"],
    TEAM_NAMES: ["RED", "YELLOW"],
    RELEASE_SPEEDS: {
      GUARD: 3.42,
      DRAW: 3.65,
      FREEZE: 3.85,
      TAKEOUT: 4.80
    },
    RELEASE_X: 1.0,
    HOG_X: 17.0,
    BUTTON_X: 23.0,
    BACK_X: 25.2,
    SHEET_HALF_WIDTH: 2.375,
    HOUSE_OUTER_RADIUS: 1.83,
    HOUSE_MIDDLE_RADIUS: 1.22,
    HOUSE_INNER_RADIUS: 0.61,
    BUTTON_RADIUS: 0.15,
    STONE_RADIUS: 0.145,
    GATE_BANDS: [
      { id: 0, name: "NORTH", minY: -2.375, maxY: -0.8 },
      { id: 1, name: "MID", minY: -0.8, maxY: 0.8 },
      { id: 2, name: "SOUTH", minY: 0.8, maxY: 2.375 }
    ],
    CURRENT_ZONE_MIN_X: 13.0,
    CURRENT_ZONE_MAX_X: 25.5,
    FRICTION_DECEL: 0.30,
    SWEEP_FRICTION_MULTIPLIER: 0.88,
    CURRENT_ACCEL: 0.04,
    SWEEP_CURRENT_MULTIPLIER: 0.60,
    CURL_FACTOR: 0.02,
    RESTITUTION: 0.95,
    FIXED_DT: 1 / 60,
    LAYOUT: {
      TOP_BAR: { xMin: 0, xMax: 1280, yMin: 0, yMax: 96 },
      SHEET_AREA: { xMin: 0, xMax: 940, yMin: 96, yMax: 744, centerX: 470, centerY: 420 },
      PANEL: { xMin: 940, xMax: 1280, yMin: 96, yMax: 744 },
      FOOTER: { xMin: 0, xMax: 1280, yMin: 744, yMax: 800 }
    }
  });

  // 12 Canal Rinks with distinct palettes and canal-flavored names
  const RINKS = [
    {
      id: "rink-0",
      name: "Lock 12 Basin",
      palette: { ice: "#e4f0f2", iceShade: "#cfe4e8", canal: "#1f3a40", bank: "#3d2f24", ringOuter: "#d32f2f", ringInner: "#1976d2", accent: "#ffc107", sky: "#87ceeb" }
    },
    {
      id: "rink-1",
      name: "Sunset Pound",
      palette: { ice: "#f5e6dc", iceShade: "#e6ccb2", canal: "#2d2a32", bank: "#4a3b32", ringOuter: "#c62828", ringInner: "#1565c0", accent: "#ff8f00", sky: "#e07a5f" }
    },
    {
      id: "rink-2",
      name: "Upper Mill Cut",
      palette: { ice: "#e0ece4", iceShade: "#c2d8cc", canal: "#223830", bank: "#2e2b29", ringOuter: "#b71c1c", ringInner: "#0d47a1", accent: "#00acc1", sky: "#a2d2ff" }
    },
    {
      id: "rink-3",
      name: "Coal Wharf Reach",
      palette: { ice: "#e8eaed", iceShade: "#d0d4dc", canal: "#262b33", bank: "#383230", ringOuter: "#d32f2f", ringInner: "#0288d1", accent: "#78909c", sky: "#b0bec5" }
    },
    {
      id: "rink-4",
      name: "Sluicekeeper's Bend",
      palette: { ice: "#def2f1", iceShade: "#b9e3e1", canal: "#173b38", bank: "#423226", ringOuter: "#c2185b", ringInner: "#0288d1", accent: "#26a69a", sky: "#8ecae6" }
    },
    {
      id: "rink-5",
      name: "Old Kiln Reach",
      palette: { ice: "#f0ebe1", iceShade: "#dfd5c3", canal: "#363028", bank: "#4a3525", ringOuter: "#d84315", ringInner: "#1565c0", accent: "#ffb703", sky: "#ffb703" }
    },
    {
      id: "rink-6",
      name: "Heron's Nest Basin",
      palette: { ice: "#e2efe1", iceShade: "#c5dfc3", canal: "#1f3328", bank: "#2c3828", ringOuter: "#c62828", ringInner: "#283593", accent: "#66bb6a", sky: "#c7f9cc" }
    },
    {
      id: "rink-7",
      name: "Towpath Narrow",
      palette: { ice: "#eae4ed", iceShade: "#d4c8db", canal: "#2c2433", bank: "#3d3229", ringOuter: "#ad1457", ringInner: "#303f9f", accent: "#ab47bc", sky: "#e2ece9" }
    },
    {
      id: "rink-8",
      name: "Frosty Dock Cut",
      palette: { ice: "#e3f2fd", iceShade: "#bbdefb", canal: "#153243", bank: "#2b2d42", ringOuter: "#b71c1c", ringInner: "#01579b", accent: "#4fc3f7", sky: "#caf0f8" }
    },
    {
      id: "rink-9",
      name: "Bricks & Weeds",
      palette: { ice: "#edebe4", iceShade: "#dbd7c9", canal: "#332f26", bank: "#5c3a21", ringOuter: "#c62828", ringInner: "#00695c", accent: "#d4a373", sky: "#fefae0" }
    },
    {
      id: "rink-10",
      name: "Midnight Lock",
      palette: { ice: "#d8e2dc", iceShade: "#b8c9c0", canal: "#1b262c", bank: "#161b22", ringOuter: "#e63946", ringInner: "#457b9d", accent: "#1d3557", sky: "#1f4068" }
    },
    {
      id: "rink-11",
      name: "Grand Canal Junction",
      palette: { ice: "#e1f5fe", iceShade: "#b3e5fc", canal: "#01579b", bank: "#3e2723", ringOuter: "#d32f2f", ringInner: "#0288d1", accent: "#ffeb3b", sky: "#81d4fa" }
    }
  ];

  // 18 Rival Skips with progressive skill and canal-flavored titles
  const SKIPS = [
    { id: "skip-0", name: "Barnaby Finch", title: "Apprentice Lock-Keeper", skill: 0.35, rinkIndex: 0 },
    { id: "skip-1", name: "Mable Clout", title: "Towpath Tether", skill: 0.40, rinkIndex: 1 },
    { id: "skip-2", name: "Silas Miller", title: "Upper Grindstone", skill: 0.44, rinkIndex: 2 },
    { id: "skip-3", name: "Caleb Brine", title: "Coal Barge Mate", skill: 0.48, rinkIndex: 3 },
    { id: "skip-4", name: "Gideon Sluice", title: "Gate Tender 3rd Class", skill: 0.52, rinkIndex: 4 },
    { id: "skip-5", name: "Martha Kiln", title: "Brickworks Stoker", skill: 0.56, rinkIndex: 5 },
    { id: "skip-6", name: "Ezekiel Reed", title: "Marsh Warden", skill: 0.60, rinkIndex: 6 },
    { id: "skip-7", name: "Prudence Vane", title: "Towpath Inspector", skill: 0.63, rinkIndex: 7 },
    { id: "skip-8", name: "Josiah Dock", title: "Basin Master", skill: 0.67, rinkIndex: 8 },
    { id: "skip-9", name: "Hester Clay", title: "Mudlark Veteran", skill: 0.70, rinkIndex: 9 },
    { id: "skip-10", name: "Tobias Night", title: "Midnight Watchman", skill: 0.73, rinkIndex: 10 },
    { id: "skip-11", name: "Ignatius Weir", title: "Head Sluicekeeper", skill: 0.76, rinkIndex: 11 },
    { id: "skip-12", name: "Bartholomew Pike", title: "Pound Superintendent", skill: 0.79, rinkIndex: 0 },
    { id: "skip-13", name: "Cornelia Frost", title: "Canal Commodore", skill: 0.82, rinkIndex: 2 },
    { id: "skip-14", name: "Amos Dredger", title: "Channel Scourer", skill: 0.85, rinkIndex: 4 },
    { id: "skip-15", name: "Beatrice Silt", title: "Deep Water Pilot", skill: 0.88, rinkIndex: 6 },
    { id: "skip-16", name: "Thaddeus Lock", title: "Grand Master of Gates", skill: 0.92, rinkIndex: 8 },
    { id: "skip-17", name: "Rowena Sluice", title: "Legend of the Frozen Canal", skill: 0.97, rinkIndex: 11 }
  ];

  window.SLUICE.config = {
    constants: constants,
    RINKS: RINKS,
    SKIPS: SKIPS,
    createRng: createRng,
    clamp: clamp,
    lerp: lerp,
    distance: distance,
    formatCm: formatCm
  };
})();
