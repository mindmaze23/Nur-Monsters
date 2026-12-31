/* On a phone the site plays full screen, held sideways.
   Browsers allow full screen only after a touch, and every page change ends it, so the first tap on each page brings it
   back. An installed copy (manifest.webmanifest) is full screen from the start. An iPhone has no full screen for pages:
   there the site only asks to be turned, and a tap on the request lets the child go on upright. */
(() => {
  const phone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) <= 600;
  if (!phone) return;
  const root = document.documentElement;
  const installed = () => matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches;
  const canFill = !!(document.fullscreenEnabled && root.requestFullscreen);

  async function fill() {
    try {
      if (!installed() && canFill && !document.fullscreenElement) await root.requestFullscreen({ navigationUI: "hide" });
      await screen.orientation.lock("landscape");
    } catch { /* not allowed here: the page still works as it is */ }
  }

  /* ---------------- "turn the phone" ---------------- */
  const ask = document.createElement("button");
  ask.className = "turn-phone";
  ask.setAttribute("aria-label", "מסובבים את הטלפון לרוחב");
  ask.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><g class="tp-phone"><rect x="40" y="20" width="40" height="80" rx="8" fill="#fff6e3" stroke="#6b4a2e" stroke-width="5"/><rect x="47" y="31" width="26" height="54" rx="2" fill="#7ad7c6"/><circle cx="60" cy="92" r="3" fill="#6b4a2e"/></g></svg><b>מסובבים את הטלפון</b>`;
  const upright = matchMedia("(orientation: portrait)");
  let dismissed = false;
  const check = () => { ask.hidden = dismissed || !upright.matches; };
  // Whatever the browser answers (or never does), a tap leads on: still upright a moment later, the request goes away.
  ask.addEventListener("click", () => {
    fill();
    setTimeout(() => { if (upright.matches) { dismissed = true; check(); } }, 1200);
  });
  upright.addEventListener("change", check);
  document.body.append(ask);
  check();

  // A link is left alone: the page is about to change, and the next one fills the screen on its own first tap.
  addEventListener("pointerup", e => {
    if (document.fullscreenElement || installed() || !canFill) return;
    if (e.target.closest?.("a[href], .turn-phone")) return;
    fill();
  }, true);
})();
