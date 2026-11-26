// Elimination 98 — Core 16-bit Constants, 66 Bond Top-Left Hoop Geometry & Physics

export const SCREEN_W = 320;
export const SCREEN_H = 240;
export const FPS = 60;

export const HUD_H = 20;

export const MODES = {
  REGULAR: 'REGULAR',
  TEAM: 'TEAM',
};

export const REGULAR_COUNTS = [4, 6, 8, 10];
export const TEAM_PAIR_COUNTS = [3, 4, 5];

export const DIFFICULTIES = ['EASY', 'NORMAL', 'HARD'];
export const MANAGER_MODES = ['AUTO', 'USER', 'OFF'];
export const UNIFORM_MODES = ['default', 'dress'];

export const PALETTE = {
  // UI & Cartridge Theme (SMCS Maroon & Gold + 16-bit Navy)
  navyDeep: '#0c1020',
  navyPanel: '#141a30',
  navyBorder: '#3a4670',
  maroon: '#7d1a2c',
  maroonBright: '#a4263d',
  gold: '#ffd84d',
  goldDim: '#b89138',
  cream: '#f4f7fc',
  safeGreen: '#5ef28c',
  dangerRed: '#ff5268',
  cyan: '#6ee2ff',

  // 66 Bond Yard & Black-Brick Architecture
  brickDark: '#1c1e26',
  brickMid: '#262934',
  brickLight: '#323746',
  mortar: '#14161d',
  stoneTrim: '#5c6270',
  stoneLight: '#7a8192',
  windowGlass: '#0e1624',
  windowGlow: '#1f334a',
  grilleBar: '#4c5363',

  // Blacktop Asphalt
  asphalt: '#484f5c',
  asphaltDark: '#3d434f',
  asphaltLight: '#555d6b',
  sideline: '#353a45',
  sidelineSafe: '#2d3b38',
  chalk: '#dfe6f0',
  chalkFade: 'rgba(223, 230, 240, 0.42)',
  paintKey: 'rgba(125, 26, 44, 0.28)',
  shadow: 'rgba(10, 12, 20, 0.42)',

  // Hoop & Basketball
  bballOrange: '#e86820',
  bballHighlight: '#ff9642',
  bballShade: '#a84212',
  bballSeam: '#1b1614',
  rimOrange: '#ff4f1f',
  rimDark: '#a62608',
  boardWhite: '#e6ecf5',
  boardShade: '#b7c2d4',
  boardOutline: '#1c2230',

  // Legacy aliases kept for shared sprites.js helpers
  tennisYellow: '#d9ff2e',
  tennisShade: '#98ba12',
  tennisSeam: '#f6ffe0',
};

// Legacy GOAL alias (used only by unused drawRecessGoal helper in sprites.js)
export const GOAL = {
  topLineY: 42,
  bottomLineY: 204,
  leftX: 132,
  rightX: 188,
  width: 56,
  depth: 12,
};

// Zoomed-in 66 Bond Top-Left Basketball Half-Court (Hoop on Left Wall facing Right)
export const COURT = {
  wallTopY: 20,
  wallBottomY: 52,
  leftWallX: 32,

  left: 36,
  right: 266,
  top: 56,
  bottom: 200,
  centerY: 128,

  // Painted key extending rightward from left wall
  keyLeft: 36,
  keyRight: 118,
  keyTop: 98,
  keyBottom: 158,
  ftX: 118,
  ftY: 128,
  ftRadius: 26,

  // Perimeter arc radius from rim center
  threeRadius: 116,

  // Sideline spectator / SAFE / Manager zones
  safeXMin: 278,
  safeXMax: 306,
  safeYMin: 68,
  safeYMax: 194,

  outXMin: 48,
  outXMax: 258,
  outY: 224,

  managerY: 208,
  managerXMin: 68,
  managerXMax: 236,
};

// Left-wall mounted hoop facing right
export const HOOP = {
  wallX: 28,
  boardX: 38,
  boardY: 128,
  boardHalfW: 16,
  boardZBottom: 28,
  boardZTop: 52,
  x: 48,
  y: 128,
  z: 34,
  rimRadius: 7.5,
  layupDist: 44,
};

export const PHYSICS = {
  gravity: 0.25,
  ballRadius: 4,
  playerRadius: 7.5,
  courtFriction: 0.982,
  bounceRestitution: 0.68,
  dribbleSpeed: 0.24,
  passSpeed: 4.9,
  shotSweetMin: 0.56,
  shotSweetMax: 0.88,
  shotChargeFrames: 38,
  stealReach: 19,
  blockReach: 20,
  reboundReach: 22,
  pickupReach: 15,
  screenReach: 16,
  stunFrames: 68,
  pumpFakeStunFrames: 26,
  jabBoostSpeed: 2.9,
  jabDuration: 12,
};

// Distinct colors for Team Elimination pairs (and floor rings in Regular)
export const TEAM_PAIR_COLORS = [
  { id: 'pair_0', name: 'MAROON', ring: '#ff7090', accent: '#ffd84d', jacket: null, trim: null },
  { id: 'pair_1', name: 'ROYAL',  ring: '#48c6ff', accent: '#7ae8ff', jacket: '#1f78d1', trim: '#124b8a' },
  { id: 'pair_2', name: 'FOREST', ring: '#5ef28c', accent: '#a8ffbf', jacket: '#22a05b', trim: '#146638' },
  { id: 'pair_3', name: 'GOLD',   ring: '#ffd84d', accent: '#fff2a6', jacket: '#e0961b', trim: '#9c620a' },
  { id: 'pair_4', name: 'PURPLE', ring: '#c084fc', accent: '#e9d5ff', jacket: '#7b4bd6', trim: '#4f2c96' },
];

export const REGULAR_RING_COLORS = [
  '#ff7090', // User (classic maroon/pink star ring)
  '#48c6ff',
  '#5ef28c',
  '#ffd84d',
  '#c084fc',
  '#ff8a4c',
  '#38e8d4',
  '#f472b6',
  '#a3e635',
  '#93c5fd',
];
