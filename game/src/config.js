// Tunables for Gravitas Sandbox: world size, physics constants, materials,
// tools and challenges. One place holds every number the other modules use,
// so balancing the game means editing this file, not hunting through code.
export const WORLD = {
  width: 1280,
  height: 600,
  groundY: 540,
  wall: 40,
};

export const PHYSICS = {
  gravity: 900,
  maxGravity: 2000,
  substeps: 2,
  iterations: 4,
  maxBodies: 160,
  sleepEpsilon: 0.4,
};

export const MATERIALS = {
  wood: { density: 1.0, restitution: 0.15, friction: 0.6, colors: ['#b07a3f', '#c08a4a', '#96682f'] },
  metal: { density: 2.6, restitution: 0.25, friction: 0.35, colors: ['#8d9aa8', '#a7b4c2', '#74828f'] },
  rubber: { density: 0.8, restitution: 0.85, friction: 0.9, colors: ['#d94f4f', '#e06565', '#c23a3a'] },
  stone: { density: 2.2, restitution: 0.05, friction: 0.8, colors: ['#7d7d7d', '#8f8f8f', '#6a6a6a'] },
  glass: { density: 1.2, restitution: 0.4, friction: 0.2, colors: ['#9fd8e8', '#b5e3ef', '#86c6d8'] },
  gold: { density: 3.0, restitution: 0.3, friction: 0.4, colors: ['#e8b93c', '#f2c94c', '#d1a024'] },
};

export const TOOLS = [
  { id: 'grab', key: '1', name: 'Grab', hint: 'Drag bodies, fling them' },
  { id: 'ball', key: '2', name: 'Ball', hint: 'Click to drop a ball' },
  { id: 'box', key: '3', name: 'Crate', hint: 'Click to drop a crate' },
  { id: 'plank', key: '4', name: 'Plank', hint: 'Drag to lay a plank' },
  { id: 'wheel', key: '5', name: 'Wheel', hint: 'Click to drop a wheel' },
  { id: 'rope', key: '6', name: 'Rope', hint: 'Drag from a body to hang a rope' },
  { id: 'spring', key: '7', name: 'Spring', hint: 'Click two bodies to link them' },
  { id: 'pin', key: '8', name: 'Pin', hint: 'Click a body to pin it in place' },
  { id: 'bomb', key: '9', name: 'Bomb', hint: 'Click to detonate' },
  { id: 'erase', key: '0', name: 'Erase', hint: 'Click a body to remove it' },
];

export const CHALLENGES = {
  free: {
    id: 'free',
    name: 'Free Play',
    goal: 'Build anything. No rules, just physics.',
  },
  star: {
    id: 'star',
    name: 'Reach the Star',
    goal: 'Build a structure that touches the golden star and holds it for 2 seconds.',
    star: { x: 640, y: 150, r: 34 },
    holdSeconds: 2,
  },
  bridge: {
    id: 'bridge',
    name: 'Bridge the Gap',
    goal: 'Span the gap with planks, then roll a ball across to the green pad.',
    gap: { x0: 520, x1: 760 },
    pad: { x: 800, y: 540, w: 120, h: 14 },
  },
  tower: {
    id: 'tower',
    name: 'Tower High',
    goal: 'Stack the tallest tower you can. It must stand still for 3 seconds to count.',
    holdSeconds: 3,
  },
};

export const COLORS = {
  skyTop: '#7ec8f7',
  skyBottom: '#e8f6ff',
  ground: '#6f9e4f',
  groundTop: '#8fbf6a',
  dirt: '#8a6a44',
  uiPanel: 'rgba(20, 32, 48, 0.82)',
  accent: '#ffb703',
};
