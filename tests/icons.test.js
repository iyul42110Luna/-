// @vitest-environment happy-dom
import { describe, test, expect } from 'vitest';
import { drawIcon, ICON_KEYS } from '../src/ui/icons.js';
import { WEAPONS } from '../src/weapons/catalog.js';

describe('image icons', () => {
  test('all eleven icons exist', () => {
    expect([...ICON_KEYS].sort()).toEqual(
      ['bomb', 'cane', 'crack', 'gear', 'laser', 'machine', 'ornament', 'pause', 'rudolph', 'star', 'trophy'],
    );
    for (const w of WEAPONS) expect(ICON_KEYS).toContain(w.icon);
  });

  test('drawIcon returns a sized, decorative <img> of the generated artwork', () => {
    const el = drawIcon('star', 26);
    expect(el.tagName).toBe('IMG');
    expect(el.getAttribute('src')).toMatch(/star.*\.png|^data:image\/png/);
    expect(el.width).toBe(26);
    expect(el.height).toBe(26);
    expect(el.getAttribute('alt')).toBe('');
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.draggable).toBe(false);
    expect(el.classList.contains('icon')).toBe(true);
  });

  test('each call gives a separate element', () => {
    expect(drawIcon('gear', 18)).not.toBe(drawIcon('gear', 18));
  });

  test('an unknown key fails loudly instead of rendering nothing', () => {
    expect(() => drawIcon('nope')).toThrow(/unknown icon/);
  });
});
