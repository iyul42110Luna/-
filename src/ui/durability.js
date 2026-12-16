import { Vector3 } from 'three';

/** Only damaged structures get labels. The open core shows its full bar immediately. */
export function createDurabilityHud(hud, game) {
  const layer = document.createElement('div');
  layer.className = 'durability-layer';
  hud.prepend(layer);
  const position = new Vector3();
  const labels = new Map();
  function add(machine) {
    const bar = document.createElement('div');
    bar.className = 'durability';
    const fill = document.createElement('i');
    const value = document.createElement('span');
    bar.append(fill, value);
    layer.appendChild(bar);
    const entry = { bar, fill, value, hp: -1 };
    labels.set(machine, entry);
    return entry;
  }
  return function update(playing) {
    layer.hidden = !playing;
    if (!playing) return;
    const { state, camera } = game;
    for (const [machine, entry] of labels) {
      if (!machine.alive || state.machines.get(machine.def.id) !== machine) {
        entry.bar.remove();
        labels.delete(machine);
      }
    }
    for (const machine of state.machines.values()) {
      const { def, alive, hp, maxHp } = machine;
      if (!alive || (hp === maxHp && !(def.isCore && state.coreOpen))) continue;
      const entry = labels.get(machine) ?? add(machine);
      const { bar, fill, value } = entry;
      position.set(def.x, def.ny * 0.5 + 0.32, def.z).project(camera);
      bar.hidden = Math.abs(position.x) > 1 || Math.abs(position.y) > 1 || Math.abs(position.z) > 1;
      if (bar.hidden) continue;
      bar.style.transform = 'translate(' + Math.round((1 + position.x) * innerWidth / 2) + 'px,' +
        Math.round((1 - position.y) * innerHeight / 2) + 'px) translate(-50%,-100%)';
      if (entry.hp === hp) continue;
      entry.hp = hp;
      value.textContent = hp + '/' + maxHp;
      fill.style.setProperty('--left', (100 * hp / maxHp) + '%');
      fill.style.setProperty('--step', (100 / maxHp) + '%');
      fill.style.setProperty('--tint', hp === 1 ? '#ff756c' : '#ffcf56');
      bar.animate?.([{ filter: 'brightness(2.6)' }, { filter: 'brightness(1)' }], 260);
    }
  };
}
