import { expect, test } from 'vitest';
import { FACTORY } from '../src/world/factory.js';
import { createWorldState, checkpoint, destroyMachine } from '../src/world/zoneState.js';
import { createInitialProgress } from '../src/state/progress.js';
import { loadProgress, saveProgress } from '../src/state/save.js';

test('a save distinguishes partial damage, destroyed equipment and untouched equipment', () => {
  const state = createWorldState(FACTORY);
  const [damaged, destroyed, untouched] = state.machines.values();
  for (const machine of state.machines.values()) expect(machine.hp).toBeGreaterThan(1);
  damaged.hp--;
  destroyMachine(state, destroyed.def.id);
  const storage = new Map();
  const adapter = { setItem: storage.set.bind(storage), getItem: storage.get.bind(storage) };
  saveProgress({ ...createInitialProgress(), ...checkpoint(state) }, adapter);
  const p = loadProgress(adapter);
  expect(p.remainingHp).toEqual({ [damaged.def.id]: damaged.hp });
  const restored = createWorldState(FACTORY, p.zoneReached, p.destroyedIds, p.remainingHp);
  expect(restored.machines.get(damaged.def.id)).toMatchObject({ alive: true, hp: damaged.hp });
  expect(restored.machines.get(destroyed.def.id)).toMatchObject({ alive: false, hp: 0 });
  expect(restored.machines.get(untouched.def.id).hp).toBe(untouched.maxHp);
});

test('core damage can only be resumed once its cover is gone', () => {
  const id = FACTORY.core.id;
  const last = FACTORY.zones.length;
  const cleared = FACTORY.zones.at(-1).objects.map(d => d.id);
  const closed = createWorldState(FACTORY, last, [], { [id]: 2 });
  expect(closed.machines.get(id).hp).toBe(8);
  const open = createWorldState(FACTORY, last, cleared, { [id]: 2 });
  expect(open.coreOpen).toBe(true);
  expect(checkpoint(open).remainingHp).toEqual({ [id]: 2 });
});
