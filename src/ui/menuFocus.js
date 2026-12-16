/** Keep keyboard navigation inside the visible game menu. */
export function prepareMenu(panel, headingId) {
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', headingId);
  panel.tabIndex = -1;
  panel.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const controls = [...panel.querySelectorAll('button:enabled, input:enabled')]
      .filter((el) => el.getClientRects().length > 0);
    const active = document.activeElement;
    const first = controls[0] ?? panel;
    const last = controls.at(-1) ?? panel;
    if (event.shiftKey ? active === first || active === panel : active === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });
}
