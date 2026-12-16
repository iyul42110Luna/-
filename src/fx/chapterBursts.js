// Each chapter draws from the same debris and particle pools. The recipes change
// the materials, trajectory, and scale while the destroyed object's cells still set the count.
export const CHAPTER_BURSTS = {
  packing: {
    pieces: [
      { shape: 'ribbon', color: 0xd3263c }, { shape: 'sheet', color: 0xffedcc, scale: 0.85 },
      { shape: 'ribbon', color: 0xf5bf43 }, { shape: 'ribbon', color: 0x258362 }, { shape: 'shard' },
    ],
    motion: { spread: 0.65, lift: 0.95, gravity: 10, bounce: 0.12, spin: 1.5 },
    flash: 0xffd994,
    particles: { colors: [0xff393d, 0xffce56, 0x30b680, 0xfff5df], count: 100, size: [0.62, 2.4], rise: 1.3, spread: 0.75, gravity: 3, drag: 1.6, life: 2.6 },
  },
  toys: {
    pieces: [
      { shape: 'wood', color: 0xbd8244 }, { shape: 'wood', color: 0xf0cb89 },
      { shape: 'shard', color: 0xeb4154, scale: 0.7 }, { shape: 'wood', color: 0x945828 },
      { shape: 'shard', scale: 0.65 },
    ],
    motion: { spread: 1.05, lift: 0.7, gravity: 23, bounce: 0.48, spin: 1.25 },
    flash: 0xffb476,
    particles: { colors: [0xff4361, 0x33a2ff, 0xffdb2c, 0x40d16f], count: 58, size: [1.25, 0.75], rise: 0.6, spread: 1.3, gravity: 11, drag: 1.0, life: 1.25 },
  },
  hangar: {
    pieces: [
      { shape: 'bolt', color: 0x8e9aa1, scale: 1.28 }, { shape: 'sheet', color: 0xb1bac0 },
      { shape: 'bolt', color: 0xb98b29 }, { shape: 'sheet' }, { shape: 'shard', color: 0x55555b },
    ],
    motion: { spread: 0.8, lift: 0.45, gravity: 32, bounce: 0.36, spin: 0.65 },
    flash: 0xffa642,
    particles: { colors: [0xfff6c2, 0xffb52a, 0xff6e15], count: 56, size: [0.3, 2.5], rise: 0.2, spread: 1.85, gravity: 10, drag: 0.8, life: 0.64, streak: true },
  },
  freezer: {
    pieces: [
      { shape: 'ice', color: 0xb9edf9 }, { shape: 'ice', color: 0x68bde6, scale: 0.8 },
      { shape: 'ice', color: 0xdffaff }, { shape: 'shard', scale: 0.75 }, { shape: 'sheet', color: 0xc4e4ef },
    ],
    motion: { spread: 1.2, lift: 0.73, gravity: 15, bounce: 0.25, spin: 1.1, floorDrag: 0.89 },
    flash: 0xa0e5ff,
    particles: { colors: [0xcdffff, 0x66d5fa, 0xffffff], count: 58, size: [0.52, 0.8], rise: 0.6, spread: 1.2, gravity: 3.5, drag: 1.8, life: 1.3 },
    haze: { colors: [0xa7deef, 0xdbf6ff, 0xf2ffff], count: 22, size: [1.35, 1.15], rise: 0.2, spread: 1.1, gravity: 0.2, drag: 4, life: 1.05 },
  },
  dispatch: {
    pieces: [
      { shape: 'plank', color: 0x9f6a40 }, { shape: 'plank', color: 0xd8ac72 },
      { shape: 'wood', color: 0x885b36 }, { shape: 'plank', color: 0xc38d56 }, { shape: 'sheet' },
    ],
    motion: { spread: 1.25, lift: 0.33, gravity: 27, bounce: 0.16, spin: 0.9 },
    flash: 0xffdab2,
    particles: { colors: [0xcb9160, 0xe8bc85, 0x995a34], count: 38, size: [0.7, 0.8], rise: 0.13, spread: 1.3, gravity: 9, drag: 2, life: 0.9 },
    haze: { colors: [0xb68c63, 0xe6c19a, 0xf6d7ac], count: 18, size: [1.55, 0.72], rise: 0.1, spread: 1.3, gravity: 0.05, drag: 4, life: 1.2 },
  },
  control: {
    pieces: [
      { shape: 'sheet', color: 0x344358 }, { shape: 'shard', glow: true, color: 0x65a4ff, scale: 0.55 },
      { shape: 'bolt', color: 0x586273 }, { shape: 'sheet' },
      { shape: 'shard', glow: true, color: 0xb473ff, scale: 0.48 },
    ],
    motion: { spread: 0.83, lift: 1.18, gravity: 24, bounce: 0.3, spin: 1.35 },
    flash: 0x9b84ff,
    particles: { colors: [0xffffff, 0x85e8ff, 0x7387ff, 0xd082ff], count: 56, size: [0.22, 3.35], rise: 1.6, spread: 1.3, gravity: 4, drag: 1.3, life: 0.78, streak: true },
  },
};
