// Tidechart level table: three depths, each larger, foggier and better guarded.
// Par is derived from the shortest key-to-gate route when a level is generated,
// so parSeconds here is only the floor a level never drops below.
export const LEVELS = [
  {
    id: 'shallows',
    name: 'Depth I · The Sunlit Shallows',
    short: 'Sunlit Shallows',
    cols: 21, rows: 15,
    keys: 2, jellies: 2,
    sight: 3.9,
    parFloor: 55,
    palette: {
      water: '#14657d', waterDeep: '#0d4a5e', sand: '#e9cf96', sandEdge: '#d9b978',
      reef: '#1d7a6b', reefTop: '#2ea88a', reefDark: '#12584c',
      fog: 'rgba(4, 30, 40, 0.96)', seenFog: 'rgba(5, 38, 50, 0.62)',
    },
  },
  {
    id: 'kelp',
    name: 'Depth II · The Kelp Galleries',
    short: 'Kelp Galleries',
    cols: 25, rows: 17,
    keys: 3, jellies: 3,
    sight: 3.6,
    parFloor: 80,
    palette: {
      water: '#0f5568', waterDeep: '#093d4c', sand: '#e3c88d', sandEdge: '#cdae6e',
      reef: '#17685c', reefTop: '#27967c', reefDark: '#0e4a40',
      fog: 'rgba(3, 24, 33, 0.97)', seenFog: 'rgba(4, 32, 43, 0.66)',
    },
  },
  {
    id: 'bell',
    name: 'Depth III · The Drowned Bell',
    short: 'Drowned Bell',
    cols: 29, rows: 19,
    keys: 3, jellies: 4,
    sight: 3.2,
    parFloor: 110,
    palette: {
      water: '#0b4356', waterDeep: '#062f3e', sand: '#dcc084', sandEdge: '#c29f5c',
      reef: '#12584e', reefTop: '#1f8268', reefDark: '#0a3d35',
      fog: 'rgba(2, 18, 26, 0.98)', seenFog: 'rgba(3, 26, 36, 0.7)',
    },
  },
];

export const STING_PENALTY_SECONDS = 5;
export const HINT_PENALTY_SECONDS = 3;
export const MOVE_MS = 118;          // one cell of swimming
export const JELLY_STEP_MS = 640;    // jellyfish drift cadence
export const SAVE_KEY = 'tidechart-best-v1';
