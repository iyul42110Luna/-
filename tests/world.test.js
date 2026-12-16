import { describe, test, expect } from 'vitest';
import { FACTORY } from '../src/world/factory.js';
import {
  machineBlocks, footprint, createWorldState, destroyMachine, zoneRatio, zoneIndexAt, updateUnlocks,
  machinesInRadius, obstacles, resolveMove, setUnlocked, isHittable, guardSlowsAt, GUARD_RADIUS, updateGuards,
} from '../src/world/zoneState.js';

// Two 10-wide zones split by a divider at x=10 with a gate hole at z [-1, 1].
const mini = {
  bounds: { minX: 0, maxX: 20, minZ: -5, maxZ: 5 },
  spawn: { x: 1, z: 0 },
  zones: [
    { index: 0, key: 'a', name: 'A', bounds: { minX: 0, maxX: 10, minZ: -5, maxZ: 5 }, entry: { x: 1, z: 0 },
      objects: [
        { id: 'a1', kind: 'machine', x: 5, z: 3, nx: 2, ny: 2, nz: 2, accent: 0, zone: 0 },
        { id: 'a2', kind: 'machine', x: 5, z: -3, nx: 2, ny: 2, nz: 2, accent: 0, zone: 0 },
        { id: 'a3', kind: 'machine', x: 8, z: 3, nx: 2, ny: 2, nz: 2, accent: 0, zone: 0 },
      ] },
    { index: 1, key: 'b', name: 'B', bounds: { minX: 10, maxX: 20, minZ: -5, maxZ: 5 }, entry: { x: 11, z: 0 },
      objects: [{ id: 'b1', kind: 'machine', x: 15, z: 3, nx: 2, ny: 2, nz: 2, accent: 0, zone: 1 }] },
  ],
  core: { id: 'core', kind: 'machine', x: 15, z: -3, nx: 2, ny: 2, nz: 2, accent: 0, zone: 1, isCore: true },
  walls: [
    { minX: 9.7, maxX: 10.3, minZ: -5, maxZ: -1 },
    { minX: 9.7, maxX: 10.3, minZ: 1, maxZ: 5 },
  ],
  gates: [{ minX: 9.7, maxX: 10.3, minZ: -1, maxZ: 1 }],
  decor: [{ minX: 1, maxX: 4, minZ: -5, maxZ: -4.5 }],
};

describe('machineBlocks', () => {
  test('places kind cells on the 0.5 grid centred on the object', () => {
    const b = machineBlocks({ id: 't', kind: 'machine', x: 0, z: 0, nx: 2, ny: 1, nz: 1, accent: 0 });
    expect(b.map((v) => v.x)).toEqual([-0.25, 0.25]);
    expect(b[0].y).toBe(0.25);
  });
  test('defaults to the machine kind', () => {
    expect(machineBlocks({ id: 't', x: 0, z: 0, nx: 4, ny: 5, nz: 3, accent: 0 })).toHaveLength(60);
  });
});

describe('zone locks', () => {
  test('locked-zone objects cannot be hit or destroyed', () => {
    const s = createWorldState(mini);
    expect(machinesInRadius(s, 15, 3, 0.5)).toEqual([]);
    expect(destroyMachine(s, 'b1')).toBe(false);
  });

  test('loading a partial checkpoint restores destruction only in the opened zones', () => {
    const s = createWorldState(mini, 1, ['a1', 'a1', 'b1', 'core', 'removed']);
    expect(s.machines.get('a1').alive).toBe(false);
    expect(s.machines.get('a2').alive).toBe(true);
    expect(s.machines.get('b1').alive).toBe(true);
    expect(zoneRatio(s, 0)).toBeCloseTo(1 / 3);
    expect(zoneRatio(s, 1)).toBe(0);
  });

  test('loading a cleared final zone keeps the cover open for the core fight', () => {
    const s = createWorldState(mini, 2, ['b1']);
    expect(zoneRatio(s, 0)).toBe(1);
    expect(zoneRatio(s, 1)).toBe(1);
    expect(s.coreOpen).toBe(true);
    expect(destroyMachine(s, 'core')).toBe(true);
  });

  test('100% of the open zone opens the next gate exactly once', () => {
    const s = createWorldState(mini);
    destroyMachine(s, 'a1');
    expect(updateUnlocks(s)).toEqual([]);
    destroyMachine(s, 'a2');
    expect(updateUnlocks(s)).toEqual([]);
    destroyMachine(s, 'a3');
    expect(zoneRatio(s, 0)).toBe(1);
    expect(updateUnlocks(s)).toEqual([{ type: 'gate', zone: 0 }]);
    expect(updateUnlocks(s)).toEqual([]);
    expect(s.unlocked).toBe(2);
    expect(machinesInRadius(s, 15, 3, 0.5)).toEqual(['b1']);
  });

  test('100% of the last zone opens the core', () => {
    const s = createWorldState(mini, 2);
    expect(destroyMachine(s, 'core')).toBe(false);
    destroyMachine(s, 'b1');
    expect(updateUnlocks(s)).toEqual([{ type: 'core' }]);
    expect(updateUnlocks(s)).toEqual([]);
    expect(destroyMachine(s, 'core')).toBe(true);
  });

  test('isHittable: alive, in an open zone, and not a closed core', () => {
    const s = createWorldState(mini);
    const m = (id) => s.machines.get(id);
    expect(isHittable(s, m('a1'))).toBe(true);
    expect(isHittable(s, m('b1'))).toBe(false);
    expect(isHittable(s, m('core'))).toBe(false);
    destroyMachine(s, 'a1');
    expect(isHittable(s, m('a1'))).toBe(false);
  });

  test('setUnlocked clamps', () => {
    const s = createWorldState(mini);
    expect(setUnlocked(s, 99)).toBe(2);
    expect(setUnlocked(s, 0)).toBe(1);
    expect(setUnlocked(s, 2.7)).toBe(2);
  });

  test('zoneIndexAt', () => {
    const s = createWorldState(mini);
    expect(zoneIndexAt(s, 3)).toBe(0);
    expect(zoneIndexAt(s, 12)).toBe(1);
    expect(zoneIndexAt(s, -50)).toBe(0);
    expect(zoneIndexAt(s, 99)).toBe(1);
  });
});

describe('movement', () => {
  test('a closed gate blocks; an open gate lets you through the hole only', () => {
    const s = createWorldState(mini);
    expect(resolveMove(s, { x: 9, z: 0 }, { x: 11, z: 0 }).x).toBeLessThan(9.7);
    setUnlocked(s, 2);
    expect(resolveMove(s, { x: 9, z: 0 }, { x: 11, z: 0 })).toEqual({ x: 11, z: 0 });
    expect(resolveMove(s, { x: 9, z: 3.5 }, { x: 11, z: 3.5 }).x).toBeLessThan(9.7);
  });

  test('belts are solid', () => {
    const s = createWorldState(mini);
    expect(resolveMove(s, { x: 2, z: -3 }, { x: 2, z: -4.6 }).z).toBeGreaterThan(-4.5);
  });

  test('clamps to factory bounds and slides along objects', () => {
    const s = createWorldState(mini);
    expect(resolveMove(s, { x: 1, z: 0 }, { x: -5, z: 0 })).toEqual({ x: 0.6, z: 0 });
    const slid = resolveMove(s, { x: 3.5, z: 1.2 }, { x: 4.5, z: 2.0 });
    expect(slid.x).toBeCloseTo(4.5); // free axis keeps moving
    expect(slid.z).toBeGreaterThan(1.2); // slid up the side...
    expect(slid.z).toBeLessThanOrEqual(1.9); // ...but stopped at a1's edge (z 2.5 - radius 0.6)
  });

  test('can walk where a destroyed object stood', () => {
    const s = createWorldState(mini);
    destroyMachine(s, 'a1');
    expect(resolveMove(s, { x: 3, z: 3 }, { x: 5, z: 3 })).toEqual({ x: 5, z: 3 });
  });

  test('obstacles list objects, walls, closed gates and belts', () => {
    const s = createWorldState(mini);
    expect(obstacles(s)).toHaveLength(4 + 1 + 2 + 1 + 1); // a1-3, b1, core, 2 walls, gate, belt
    setUnlocked(s, 2);
    expect(obstacles(s)).toHaveLength(4 + 1 + 2 + 1);
  });
});

describe('real FACTORY', () => {
  test('starts with only the packing line open; totals exclude the core', () => {
    const s = createWorldState(FACTORY);
    expect(s.unlocked).toBe(1);
    expect(s.zoneTotals).toHaveLength(6);
    expect(s.zoneTotals.every((n) => n > 0)).toBe(true);
    const z4 = FACTORY.zones[3].objects;
    expect(machinesInRadius(s, z4[0].x, z4[0].z, 0.1)).toEqual([]);
  });

  test('walking from spawn into the closed packing-line gate is blocked', () => {
    const s = createWorldState(FACTORY);
    expect(resolveMove(s, { x: 18.5, z: 1.5 }, { x: 21.5, z: 1.5 }).x).toBeLessThan(19.7);
  });

  test('continuing from a stage checkpoint keeps earlier zones demolished', () => {
    const s = createWorldState(FACTORY, 4);
    expect(s.zoneDestroyed.slice(0, 3)).toEqual(s.zoneTotals.slice(0, 3));
    expect(s.zoneDestroyed[3]).toBe(0);
    expect(s.machines.get(FACTORY.zones[0].objects[0].id).alive).toBe(false);
  });

  test('a guard slows Rudolph only in range and counts toward the gate', () => {
    const zone = FACTORY.zones[3];
    const guard = zone.objects.find(({ kind }) => kind === 'guard');
    expect(guardSlowsAt(createWorldState(FACTORY), guard.x, guard.z)).toBe(false);

    const s = createWorldState(FACTORY, 4);
    for (const { id } of zone.objects) if (id !== guard.id) destroyMachine(s, id);
    expect(guardSlowsAt(s, guard.x, guard.z)).toBe(true);
    expect(guardSlowsAt(s, guard.x, guard.z + GUARD_RADIUS + 0.1)).toBe(false);
    expect(updateUnlocks(s)).toEqual([]);
    destroyMachine(s, guard.id);
    expect(guardSlowsAt(s, guard.x, guard.z)).toBe(false);
    expect(updateUnlocks(s)).toEqual([{ type: 'gate', zone: 3 }]);
  });

  test('a guard patrols, chases around a gift pile, and can be hit at its new position', () => {
    const s = createWorldState(FACTORY, 4);
    const { home, machine: { def } } = s.guards[0];
    const advance = (player, frames) => {
      for (let i = 0; i < frames; i++) updateGuards(s, player, 1 / 60);
    };
    advance(FACTORY.zones[3].entry, 60);
    expect(def.x).toBe(home.x);
    expect(def.z).toBeGreaterThan(home.z + 1);

    const player = { x: 107.5, z: -5.7 };
    const pile = footprint(s.machines.get('freezer-2').def);
    for (let i = 0; i < 420; i++) {
      advance(player, 1);
      const guard = footprint(def);
      const separated = guard.maxX <= pile.minX || guard.minX >= pile.maxX ||
        guard.maxZ <= pile.minZ || guard.minZ >= pile.maxZ;
      expect(separated, `guard overlaps the gift pile on frame ${i}`).toBe(true);
    }
    expect(Math.hypot(def.x - player.x, def.z - player.z)).toBeLessThan(GUARD_RADIUS);
    expect(guardSlowsAt(s, player.x, player.z)).toBe(true);
    expect(machinesInRadius(s, def.x, def.z, 0)).toContain(def.id);
    expect(machinesInRadius(s, home.x, home.z, 0)).not.toContain(def.id);

    const at = { x: def.x, z: def.z };
    destroyMachine(s, def.id);
    advance(player, 60);
    expect(def).toMatchObject(at);
  });
});
