import { describe, test, expect } from 'vitest';
import {
  createInitialProgress, deriveStats, upgradeCost, isUnlocked, canUnlock, unlockWeapon,
} from '../src/state/progress.js';
import { loadProgress, saveProgress } from '../src/state/save.js';
import { WEAPONS, weaponById } from '../src/weapons/catalog.js';
import { SAVE_KEY } from '../src/config.js';
import { createWorldState, setUnlocked, destroyMachine, machinesOnSegment } from '../src/world/zoneState.js';
import { beamEnds } from '../src/weapons/laser.js';
import { caneSides, canePath } from '../src/weapons/cane.js';
import { shardTargets } from '../src/weapons/ornament.js';

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

describe('unlock and stats', () => {
  test('catalog lists four weapons on keys 1-4 with star prices', () => {
    expect(WEAPONS.map((w) => [w.id, w.key, w.starCost])).toEqual([
      ['bomb', 'Digit1', 0], ['laser', 'Digit2', 5], ['cane', 'Digit3', 10], ['ornament', 'Digit4', 15],
    ]);
    expect(weaponById('cane').name).toBe('지팡이 사탕 부메랑');
  });

  test('new progress has weapons 2-4 locked, bomb always usable', () => {
    const p = createInitialProgress();
    expect(p.unlocked).toEqual({ laser: false, cane: false, ornament: false });
    expect(isUnlocked(p, 'bomb')).toBe(true);
    expect(isUnlocked(p, 'laser')).toBe(false);
  });

  test('unlockWeapon spends stars, refuses when short or already unlocked', () => {
    const p = { ...createInitialProgress(), stars: 5 };
    expect(canUnlock(p, 'laser')).toBe(true);
    const q = unlockWeapon(p, 'laser');
    expect(q.unlocked.laser).toBe(true);
    expect(q.stars).toBe(0);
    const short = { ...p, stars: 4 };
    expect(canUnlock(short, 'laser')).toBe(false);
    expect(unlockWeapon(short, 'laser')).toBe(short);
    expect(unlockWeapon(q, 'laser')).toBe(q);
    expect(unlockWeapon(p, 'bomb')).toBe(p);
  });

  test('weapon stats at level 0 and after upgrades', () => {
    const p = createInitialProgress();
    const s = deriveStats(p);
    expect([s.laserLength, s.laserCooldown, s.laserCount, s.caneDist, s.caneCount, s.ornShards]).toEqual([12, 1.2, 1, 8, 1, 6]);
    const s2 = deriveStats({ ...p, upgrades: { ...p.upgrades, laserRange: 2, ornShards: 3 } });
    expect(s2.laserLength).toBe(16);
    expect(s2.laserHalfWidth).toBeCloseTo(0.59);
    expect(s2.ornShards).toBe(12);
    expect(upgradeCost('laserCount', 0)).toBe(300);
  });
});

describe('save', () => {
  test('old save without unlocked loads all locked', () => {
    const st = memStorage();
    const old = { ...createInitialProgress(), stars: 9 };
    delete old.unlocked;
    st.setItem(SAVE_KEY, JSON.stringify(old));
    const p = loadProgress(st);
    expect(p.stars).toBe(9);
    expect(p.unlocked).toEqual({ laser: false, cane: false, ornament: false });
  });

  test('saved unlocked flags round-trip', () => {
    const st = memStorage();
    const base = createInitialProgress();
    saveProgress({ ...base, unlocked: { ...base.unlocked, cane: true } }, st);
    expect(loadProgress(st).unlocked.cane).toBe(true);
  });

  test('non-boolean unlocked values are ignored', () => {
    const st = memStorage();
    st.setItem(SAVE_KEY, JSON.stringify({ ...createInitialProgress(), unlocked: { laser: 'yes', cane: 1 } }));
    expect(loadProgress(st).unlocked).toEqual({ laser: false, cane: false, ornament: false });
  });
});

describe('geometry', () => {
  // two zones: zone 0 has three 3x3x3 machines on z=0 at x=0,5,10 and the core at (0,6); zone 1 (x>=20) one machine
  const obj = (id, x, z, zone) => ({ id, kind: 'machine', x, z, nx: 3, ny: 3, nz: 3, accent: 0, zone });
  const mini = {
    bounds: { minX: -20, maxX: 40, minZ: -20, maxZ: 20 },
    spawn: { x: -10, z: 0 },
    zones: [
      { index: 0, key: 'a', name: 'A', bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }, entry: { x: -10, z: 0 },
        objects: [obj('t0', 0, 0, 0), obj('t1', 5, 0, 0), obj('t2', 10, 0, 0)] },
      { index: 1, key: 'b', name: 'B', bounds: { minX: 20, maxX: 40, minZ: -20, maxZ: 20 }, entry: { x: 21, z: 0 },
        objects: [obj('u0', 25, 0, 1)] },
    ],
    core: { id: 'core', kind: 'machine', x: 0, z: 6, nx: 4, ny: 4, nz: 4, accent: 0, zone: 0, isCore: true },
    walls: [], gates: [], decor: [],
  };
  const createZoneState = (f) => createWorldState(f);

  test('segment skips machines in a locked zone', () => {
    const st = createWorldState(mini);
    expect(machinesOnSegment(st, { x: 8, z: 0 }, { x: 30, z: 0 }, 0.3).sort()).toEqual(['t2']);
    setUnlocked(st, 2);
    expect(machinesOnSegment(st, { x: 8, z: 0 }, { x: 30, z: 0 }, 0.3).sort()).toEqual(['t2', 'u0']);
  });

  test('segment hits machines it passes through, stops at its end', () => {
    const st = createZoneState(mini);
    expect(machinesOnSegment(st, { x: -5, z: 0 }, { x: 7, z: 0 }, 0.3).sort()).toEqual(['t0', 't1']);
    expect(machinesOnSegment(st, { x: -5, z: 3 }, { x: 15, z: 3 }, 0.3)).toEqual([]);
  });

  test('segment grazing within halfWidth counts as a hit', () => {
    const st = createZoneState(mini); // t0 footprint z in [-0.75, 0.75]
    expect(machinesOnSegment(st, { x: -5, z: 1.0 }, { x: 5, z: 1.0 }, 0.3)).toContain('t0');
    expect(machinesOnSegment(st, { x: -5, z: 1.2 }, { x: 5, z: 1.2 }, 0.3)).not.toContain('t0');
  });

  test('dead machines are not hit again', () => {
    const st = createZoneState(mini);
    destroyMachine(st, 't0');
    expect(machinesOnSegment(st, { x: -5, z: 0 }, { x: 7, z: 0 }, 0.3)).toEqual(['t1']);
  });

  test('closed core is skipped by segments, open core is hit', () => {
    const st = createZoneState(mini);
    expect(machinesOnSegment(st, { x: -5, z: 6 }, { x: 5, z: 6 }, 0.3)).toEqual([]);
    st.coreOpen = true;
    expect(machinesOnSegment(st, { x: -5, z: 6 }, { x: 5, z: 6 }, 0.3)).toEqual(['core']);
  });

  test('beamEnds points along the aim and fans out', () => {
    const [one] = beamEnds({ x: 0, z: 0 }, { x: 3, z: 4 }, 10, 1, 12);
    expect(one.b.x).toBeCloseTo(6);
    expect(one.b.z).toBeCloseTo(8);
    const three = beamEnds({ x: 0, z: 0 }, { x: 3, z: 4 }, 10, 3, 12);
    const ang = (e) => (Math.atan2(e.b.z, e.b.x) * 180) / Math.PI;
    expect(ang(three[1]) - ang(three[0])).toBeCloseTo(12);
    expect(ang(three[2]) - ang(three[0])).toBeCloseTo(-12);
    const two = beamEnds({ x: 0, z: 0 }, { x: 1, z: 0 }, 10, 2, 12);
    expect(ang(two[0])).toBeCloseTo(6);
    expect(ang(two[1])).toBeCloseTo(-6);
    expect(beamEnds({ x: 1, z: 1 }, { x: 1, z: 1 }, 5, 1, 12)[0].b).toEqual({ x: 6, z: 1 });
  });

  test('canePath leaves and returns to the origin, curving to its side', () => {
    const o = { x: 0, z: 0 };
    const d = { x: 1, z: 0 };
    expect(canePath(o, d, 8, 1, 0)).toEqual({ x: 0, z: 0 });
    const end = canePath(o, d, 8, 1, 1);
    expect(end.x).toBeCloseTo(0);
    expect(end.z).toBeCloseTo(0);
    const mid = canePath(o, d, 8, 1, 0.5);
    expect(mid.x).toBeCloseTo(8);
    expect(mid.z).toBeCloseTo(3.2);
    expect(canePath(o, d, 8, -1, 0.5).z).toBeCloseTo(-3.2);
    expect(caneSides(1)).toEqual([1]);
    expect(caneSides(2)).toEqual([1, -1]);
    expect(caneSides(3)).toEqual([1, -1, 0]);
  });

  test('shardTargets spreads evenly around the center', () => {
    const s = shardTargets({ x: 1, z: 1 }, 4, 2);
    expect(s).toHaveLength(4);
    expect(s[0].x).toBeCloseTo(3);
    expect(s[0].z).toBeCloseTo(1);
    expect(s[1].x).toBeCloseTo(1);
    expect(s[1].z).toBeCloseTo(3);
  });
});
