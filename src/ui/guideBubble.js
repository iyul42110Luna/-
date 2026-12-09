/** Speech bubble near the bottom of the screen for first-run tips. */
export function createGuideBubble(root) {
  const el = document.createElement('div');
  el.className = 'guide-bubble';
  root.appendChild(el);
  return {
    show(text) {
      if (el.textContent !== text) el.textContent = text;
      el.classList.add('show');
    },
    hide() { el.classList.remove('show'); },
  };
}
