// A chat opens on its newest message and stays there (owner, 2026-12-19: "when a chat screen comes up it needs to auto scroll to the
// bottom"): the list follows while pictures, voice bubbles and new lines change its height or the keyboard shrinks it, until HE scrolls
// up. Back at the bottom, it follows again. Only his own finger / wheel ever turns following off.
//   const s=stick(scroller, content); s.end(force) after redrawing; s.stop()
export function stick(scr, content) {
  let on = true, his = 0;
  const near = () => scr.scrollHeight - scr.scrollTop - scr.clientHeight < 60, go = () => { if (on) scr.scrollTop = scr.scrollHeight; };
  const mine = () => { his = performance.now(); }, moved = () => { if (near()) on = true; else if (performance.now() - his < 1500) on = false; };
  const EV = ['wheel', 'touchmove', 'pointerdown', 'pointermove'];
  for (const e of EV) scr.addEventListener(e, mine, { passive: true }); scr.addEventListener('scroll', moved, { passive: true });
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(go);
  if (ro) { ro.observe(scr); if (content) ro.observe(content); }
  go();
  return { end(force) { if (force) on = true; go(); }, get on() { return on; }, stop() { if (ro) ro.disconnect(); for (const e of EV) scr.removeEventListener(e, mine); scr.removeEventListener('scroll', moved); } };
}
