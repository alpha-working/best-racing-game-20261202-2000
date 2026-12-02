// Serpent Circuit GP - race tuning: every number that shapes how a car feels lives here.
export const VIEW = { width: 1280, height: 720 };
export const RACE = { laps: 3, rivals: 5, countdownSeconds: 3.2, roadHalfWidth: 34 };

// Three cars that play differently: grip, top speed and punch trade against each other.
export const CAR_MODELS = [
  { id: "peregrine", name: "PEREGRINE", body: "#ffd23f", trim: "#20242e", shape: "wedge",
    topSpeed: 252, accel: 150, grip: 9.5, turnRate: 3.1, blurb: "Balanced grip" },
  { id: "meteor", name: "METEOR", body: "#ff5d5d", trim: "#2b1020", shape: "gt",
    topSpeed: 286, accel: 128, grip: 7.2, turnRate: 2.6, blurb: "Fast, loose rear" },
  { id: "badger", name: "BADGER", body: "#4dd0a6", trim: "#0e2a22", shape: "buggy",
    topSpeed: 232, accel: 182, grip: 11.5, turnRate: 3.5, blurb: "Punchy, planted" },
];

export const RIVAL_PAINTS = [
  { name: "VIOLET", body: "#9b6bff", trim: "#1d1430", shape: "gt" },
  { name: "COBALT", body: "#4da3ff", trim: "#0d2038", shape: "wedge" },
  { name: "EMBER", body: "#ff9f43", trim: "#33190a", shape: "buggy" },
  { name: "ROSE", body: "#ff6bb5", trim: "#330f24", shape: "wedge" },
  { name: "SLATE", body: "#aebfd4", trim: "#232c38", shape: "gt" },
];

// Two circuits with different characters: a flowing serpent and a tight harbour loop.
export const TRACK_DEFS = [
  { id: "serpent", name: "SERPENT GP", points: [
    [250, 560], [170, 420], [230, 280], [390, 210], [560, 270], [650, 390],
    [780, 430], [920, 360], [1010, 230], [1120, 210], [1150, 360], [1040, 500],
    [880, 560], [700, 520], [520, 580], [370, 610],
  ] },
  { id: "harbour", name: "HARBOUR LOOP", points: [
    [220, 540], [160, 340], [300, 220], [520, 240], [640, 340], [560, 470],
    [720, 540], [940, 520], [1100, 420], [1080, 240], [900, 170], [700, 200],
    [470, 160], [280, 260], [200, 420],
  ] },
];
