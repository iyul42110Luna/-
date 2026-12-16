// UI icons: toy-block 3D artwork generated with GPT image generation (see art/icons/BRIEF.md),
// downscaled to 128px PNGs. Vite inlines them into the single-file build. No emoji anywhere.
import gear from '../assets/icons/gear.png?inline';
import star from '../assets/icons/star.png?inline';
import bomb from '../assets/icons/bomb.png?inline';
import rudolph from '../assets/icons/rudolph.png?inline';
import machine from '../assets/icons/machine.png?inline';
import crack from '../assets/icons/crack.png?inline';
import laser from '../assets/icons/laser.png?inline';
import cane from '../assets/icons/cane.png?inline';
import ornament from '../assets/icons/ornament.png?inline';
import trophy from '../assets/icons/trophy.png?inline';
import pause from '../assets/icons/pause.png?inline';

const SRC = { gear, star, bomb, rudolph, machine, crack, laser, cane, ornament, trophy, pause };

/** @typedef {keyof typeof SRC} IconKey */
export const ICON_KEYS = /** @type {IconKey[]} */ (Object.keys(SRC));

const bitmaps = new Map();

// Decode the embedded bytes directly so icons also work in restricted HTML previews.
function bitmapFor(src) {
  if (!bitmaps.has(src)) {
    const bytes = Uint8Array.from(atob(src.split(',')[1]), c => c.charCodeAt(0));
    bitmaps.set(src, createImageBitmap(new Blob([bytes], { type: 'image/png' })));
  }
  return bitmaps.get(src);
}

function canDecode(src) {
  return typeof createImageBitmap === 'function' && src.startsWith('data:image/png;base64,');
}

/** @param {IconKey} key @param {number} sizePx */
export function drawIcon(key, sizePx = 24) {
  const src = SRC[key];
  if (!src) throw new Error(`unknown icon: ${key}`);
  const decorate = el => {
    el.width = el.height = sizePx;
    el.setAttribute('aria-hidden', 'true');
    el.className = 'icon';
    return el;
  };
  const image = () => {
    const img = decorate(document.createElement('img'));
    img.alt = '';
    img.draggable = false;
    img.src = src;
    return img;
  };
  if (!canDecode(src)) return image();
  const canvas = decorate(document.createElement('canvas'));
  const ctx = canvas.getContext('2d');
  if (!ctx) return image();
  canvas.style.width = canvas.style.height = sizePx + 'px';
  bitmapFor(src).then(bitmap => {
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    ctx.drawImage(bitmap, 0, 0);
  }).catch(() => canvas.replaceWith(image()));
  return canvas;
}

export function warmIcons() {
  for (const src of Object.values(SRC)) {
    if (canDecode(src)) bitmapFor(src).catch(() => {});
  }
}
