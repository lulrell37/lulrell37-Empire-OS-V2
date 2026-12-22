// The world plan, drawn (owner, 2026-12-22: "ok cool these look good" — the plan he approved is the game's world map now).
// The same drawing he approved in the "World plan" pictures, made to draw at any pan and zoom: `drawBase` paints the land, water,
// mountains, forests, areas, roads and rail (slow: the map keeps it in a picture and only repaints it when he stops moving), and
// `drawMarks` paints what must stay sharp on top: names, pins and road labels. Everything random is seeded and laid out in world
// metres, so the picture never shimmers as he pans. X(x), Z(z) turn world metres into screen pixels; s is pixels per metre.

export function curveOn(c, X, Z) {
  // a smooth curve through points (Catmull-Rom), open or closed
  return (pts, closed) => { const p = pts.map(q => [X(q[0]), Z(q[1])]), n = p.length; c.beginPath(); c.moveTo(p[0][0], p[0][1]);
    const g = i => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))], last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) { const a = g(i - 1), b0 = g(i), b1 = g(i + 1), d = g(i + 2);
      c.bezierCurveTo(b0[0] + (b1[0] - a[0]) / 6, b0[1] + (b1[1] - a[1]) / 6, b1[0] - (d[0] - b0[0]) / 6, b1[1] - (d[1] - b0[1]) / 6, b1[0], b1[1]); }
    if (closed) c.closePath(); };
}
const bbox = sh => { const xs = sh.map(p => p[0]), zs = sh.map(p => p[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; };
const roadPx = (r, s) => Math.max(r.w * 2.2, r.w * 4.5 * s);     // wide enough to read far out, true to size up close

export function drawBase(c, P, X, Z, s, W, H) {
  const [x0, z0, x1, z1] = P.EXTENT, curve = curveOn(c, X, Z);
  let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const on = (x, z, m = 200) => X(x) > -m && X(x) < W + m && Z(z) > -m && Z(z) < H + m;
  // land, mottled
  c.fillStyle = '#41513a'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 4200; i++) { const wx = x0 - 3000 + R() * (x1 - x0 + 6000), wz = z0 - 1500 + R() * (z1 - z0 + 1500), dark = R() < .5, a = .05 + R() * .08, r = (18 + R() * 110) * s;
    if (!on(wx, wz, r)) continue; c.fillStyle = `rgba(${dark ? '20,30,15' : '90,110,70'},${a})`; c.beginPath(); c.arc(X(wx), Z(wz), Math.max(1, r), 0, 7); c.fill(); }
  for (let i = 0; i < 140; i++) { const fx = x0 + R() * (x1 - x0), fz = z0 + R() * (z1 - z0), rot = R() * .6 - .3, cr = 120 + R() * 60 | 0, cg = 120 + R() * 40 | 0, cb = 60 + R() * 20 | 0, w = 80 + R() * 160, h = 60 + R() * 120;
    if (fz > 1300 || !on(fx, fz, 200 * s + 50)) continue; c.save(); c.translate(X(fx), Z(fz)); c.rotate(rot); c.fillStyle = `rgba(${cr},${cg},${cb},.16)`; c.fillRect(0, 0, w * s, h * s); c.restore(); }
  // the ocean south of the coast
  const co = P.WATER.coast; c.fillStyle = '#1d4a6e';
  c.beginPath(); { const p = co.map(q => [X(q[0]), Z(q[1])]); const L = Math.min(-10, p[0][0]), Rt = Math.max(W + 10, p[p.length - 1][0]), B = Math.max(H + 10, ...p.map(q => q[1]) );
    c.moveTo(L, p[0][1]); for (const q of p) c.lineTo(q[0], q[1]); c.lineTo(Rt, p[p.length - 1][1]); c.lineTo(Rt, B); c.lineTo(L, B); c.closePath(); c.fill(); }
  c.strokeStyle = '#e8d9a8'; c.lineWidth = Math.max(2, 10 * s); curve(co, false); c.stroke();
  // mountain ranges: shaded, snow-capped peaks along each line
  for (const rg of P.RIDGES) { const L = rg.line; for (let k = 0; k < L.length - 1; k++) { const [ax, az] = L[k], [bx, bz] = L[k + 1], nP = Math.ceil(Math.hypot(bx - ax, bz - az) / 70);
    for (let j = 0; j < nP; j++) { const t = j / nP, px = ax + (bx - ax) * t + (R() - .5) * rg.w, pz = az + (bz - az) * t + (R() - .5) * rg.w * .8, hm = (60 + R() * 110) * 2.2;
      if (!on(px, pz, hm * s * 2)) continue; const h = hm * s, w = h * 1.1, x = X(px), y = Z(pz);
      c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x, y - h); c.lineTo(x + w / 2, y); c.closePath(); c.fillStyle = '#6b6a63'; c.fill();
      c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w / 2, y); c.lineTo(x + w * .08, y); c.closePath(); c.fillStyle = '#4a4943'; c.fill();
      c.beginPath(); c.moveTo(x - w * .14, y - h * .72); c.lineTo(x, y - h); c.lineTo(x + w * .14, y - h * .72); c.closePath(); c.fillStyle = '#e9eef2'; c.fill(); } } }
  // the bay and the lake
  c.fillStyle = '#22557c'; curve(P.WATER.bay, true); c.fill(); curve(P.WATER.lake, true); c.fill();
  c.strokeStyle = '#c9bd8f'; c.lineWidth = Math.max(1.5, 6 * s); curve(P.WATER.lake, true); c.stroke();
  // the river, widening downstream (its true width once he zooms in)
  const rv = P.WATER.river, rw = P.WATER.riverW; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#22557c';
  for (let i = 0; i < rv.length - 1; i++) { const a = rv[i], b = rv[i + 1], pa = rv[Math.max(0, i - 1)], pb = rv[Math.min(rv.length - 1, i + 2)];
    c.lineWidth = Math.max(3, rw[i] * s * 2.4); c.beginPath(); c.moveTo(X(a[0]), Z(a[1]));
    c.bezierCurveTo(X(a[0] + (b[0] - pa[0]) / 6), Z(a[1] + (b[1] - pa[1]) / 6), X(b[0] - (pb[0] - a[0]) / 6), Z(b[1] - (pb[1] - a[1]) / 6), X(b[0]), Z(b[1])); c.stroke(); }
  // forests
  const tree = (fx, fz, n, rad) => { for (let i = 0; i < n; i++) { const a = R() * 7, r = Math.sqrt(R()) * rad, dark = R() < .5, tr = 9 + R() * 8, wx = fx + Math.cos(a) * r, wz = fz + Math.sin(a) * r;
    if (!on(wx, wz, 40)) continue; c.fillStyle = dark ? '#2a4a24' : '#355c2c'; c.beginPath(); c.arc(X(wx), Z(wz), Math.max(1.4, tr * s), 0, 7); c.fill(); } };
  for (const f of P.FORESTS || []) tree(...f);
  // the areas, each with its own street pattern inside
  for (const a of P.AREAS) { const [ax0, az0, ax1, az1] = bbox(a.shape), planned = a.state === 'planned';
    if (X(ax1) < -50 || X(ax0) > W + 50 || Z(az1) < -50 || Z(az0) > H + 50) { for (let k = 0; k < 160; k++) R(); continue; }
    c.save(); curve(a.shape, true); c.fillStyle = a.color + (planned ? '26' : '40'); c.fill(); c.clip();
    c.strokeStyle = planned ? 'rgba(230,235,245,.28)' : 'rgba(220,225,235,.6)'; c.lineWidth = Math.max(1, (planned ? 5 : 7) * s);
    if (a.streets === 'grid') { const st = a.id === 'city' ? 45 : 60, ang = a.id === 'eastside' ? .25 : a.id === 'gotham' ? -.35 : a.id === 'industrial' ? .4 : 0;
      c.save(); c.translate(X((ax0 + ax1) / 2), Z((az0 + az1) / 2)); c.rotate(ang); const hw = (ax1 - ax0) * s, hh = (az1 - az0) * s;
      for (let v = -hw; v < hw; v += st * s) { c.beginPath(); c.moveTo(v, -hh); c.lineTo(v + (R() - .5) * 6 * s, hh); c.stroke(); }
      for (let v = -hh; v < hh; v += st * s * 1.3) { c.beginPath(); c.moveTo(-hw, v); c.lineTo(hw, v + (R() - .5) * 8 * s); c.stroke(); } c.restore(); }
    else if (a.streets === 'curvy' || a.streets === 'winding') { const n = a.streets === 'winding' ? 9 : 12;
      for (let i = 0; i < n; i++) { const pts = []; let px = ax0 + R() * (ax1 - ax0), pz = az0 + R() * (az1 - az0), h = R() * 7;
        for (let k = 0; k < 6; k++) { pts.push([px, pz]); h += (R() - .5) * 1.4; const st = a.streets === 'winding' ? 90 : 60; px += Math.cos(h) * st; pz += Math.sin(h) * st; }
        curve(pts, false); c.stroke(); } }
    else if (a.streets === 'runways') { for (const [dx, dz, ang] of [[0, -25, -.12], [20, 45, -.12]]) { c.save(); c.translate(X((ax0 + ax1) / 2 + dx), Z((az0 + az1) / 2 + dz)); c.rotate(ang);
      c.strokeStyle = '#30333a'; c.lineWidth = Math.max(3, 45 * s); c.beginPath(); c.moveTo(-300 * s, 0); c.lineTo(300 * s, 0); c.stroke();
      c.strokeStyle = '#e8e8e8'; c.lineWidth = 1; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(-290 * s, 0); c.lineTo(290 * s, 0); c.stroke(); c.setLineDash([]); c.restore(); } }
    if (a.id === 'savage') tree(2650, 2380, 320, 420);
    if (a.id === 'city' || a.id === 'gotham' || a.id === 'midtown') for (let i = 0; i < (a.id === 'midtown' ? 30 : 70); i++) { const bx = ax0 + R() * (ax1 - ax0), bz = az0 + R() * (az1 - az0), w = (14 + R() * 22) * s;
      c.fillStyle = a.id === 'gotham' ? 'rgba(40,44,56,.7)' : 'rgba(240,235,220,.35)'; c.fillRect(X(bx), Z(bz), w, w); }
    c.restore(); c.save(); curve(a.shape, true); c.lineWidth = 2; c.strokeStyle = a.color; if (planned) c.setLineDash([7, 5]); c.stroke(); c.restore(); }
  // the rail, then the roads over it (narrowest first so the highways sit on top)
  for (const r of P.RAIL || []) { c.save(); c.strokeStyle = '#202226'; c.lineWidth = 4; curve(r.pts, false); c.stroke(); c.strokeStyle = '#c9ccd2'; c.lineWidth = 1.4; c.setLineDash([5, 4]); curve(r.pts, false); c.stroke(); c.restore();
    for (const st of r.stops) { c.beginPath(); c.arc(X(st[0]), Z(st[1]), 4.5, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#d33'; c.stroke(); } }
  for (const r of [...P.ROADS].sort((a, b) => a.w - b.w)) { c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; const w = roadPx(r, s);
    if (r.tunnel) { c.setLineDash([7, 5]); c.strokeStyle = 'rgba(227,199,121,.85)'; c.lineWidth = w * .8; curve(r.pts, false); c.stroke(); c.restore(); continue; }
    c.strokeStyle = '#141619'; c.lineWidth = w + 2; curve(r.pts, !!r.loop); c.stroke();
    c.strokeStyle = r.bridge ? '#d9d2c0' : r.w >= 3 ? '#f0c95a' : r.w >= 2 ? '#e3c779' : '#d6c79c'; c.lineWidth = w; curve(r.pts, !!r.loop); c.stroke(); c.restore(); }
  for (const r of P.SEA_ROUTES) { c.save(); c.setLineDash(r.air ? [2, 6] : [9, 7]); c.strokeStyle = r.air ? 'rgba(255,255,255,.55)' : '#bfe6ff'; c.lineWidth = 2; curve(r.pts, false); c.stroke(); c.restore(); }
  for (const j of P.JUNCTIONS || []) { c.beginPath(); c.arc(X(j[0]), Z(j[1]), 7, 0, 7); c.lineWidth = 3; c.strokeStyle = '#f0c95a'; c.stroke(); c.lineWidth = 1; c.strokeStyle = '#141619'; c.stroke(); }
}

// names, pins and road labels, never on top of each other. pins: [{name,icon,x,z,state,go}] (go = a travel id, or none = coming).
// Returns the pins' screen spots for tapping.
export function drawMarks(c, P, X, Z, s, W, H, pins) {
  const taken = [], free = b => !taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]), hits = [];
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const pin = pins.map(p => ({ p, x: X(p.x), y: Z(p.z) })).filter(q => q.x > -30 && q.y > -30 && q.x < W + 30 && q.y < H + 30);
  for (const q of pin) taken.push([q.x - 9, q.y - 19, q.x + 9, q.y + 2]);
  // area names above each area (below it if that spot is taken), with what state it is in
  for (const a of P.AREAS) { const [ax0, az0, ax1, az1] = bbox(a.shape), cx = X((ax0 + ax1) / 2); if (cx < -200 || cx > W + 200) continue;
    let y = Z(az0) - 12; c.font = '800 13px system-ui'; const name = a.name.toUpperCase(), tw = c.measureText(name).width;
    let b = [cx - tw / 2 - 3, y - 9, cx + tw / 2 + 3, y + 22]; if (!free(b)) { y = Z(az1) + 12; b = [cx - tw / 2 - 3, y - 9, cx + tw / 2 + 3, y + 22]; }
    if (!free(b) || y < -20 || y > H + 20) continue;
    c.lineWidth = 4; c.strokeStyle = '#0a0c10'; c.strokeText(name, cx, y); c.fillStyle = a.color; c.fillText(name, cx, y);
    const tag = a.state === 'planned' ? 'COMING' : a.state === 'moved' ? 'MOVING HERE' : ''; if (tag) { c.font = '700 9px system-ui'; c.lineWidth = 3; c.strokeText(tag, cx, y + 13);
      c.fillStyle = a.state === 'moved' ? '#ff9f43' : '#c6ccd8'; c.fillText(tag, cx, y + 13); }
    taken.push(b); }
  for (const { p, x, y } of pin) { const col = p.state === 'planned' ? '#c6ccd8' : p.state === 'moved' ? '#ff9f43' : '#f2c94c';
    c.beginPath(); c.arc(x, y - 9, 9.5, 0, 7); c.fillStyle = '#0c1018'; c.fill(); c.lineWidth = 2; c.strokeStyle = col; if (p.state === 'planned') c.setLineDash([3, 2]); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(x - 4, y - 1); c.lineTo(x + 4, y - 1); c.lineTo(x, y + 4); c.fillStyle = col; c.fill();
    c.font = '11px system-ui'; c.fillStyle = '#fff'; c.fillText(p.icon || '•', x, y - 9);
    hits.push({ p, x, y: y - 8 });
    c.font = '700 10.5px system-ui'; const tw = c.measureText(p.name).width;
    for (const [lx, ly] of [[x, y + 10], [x, y - 27], [x + tw / 2 + 14, y - 9], [x - tw / 2 - 14, y - 9]]) { const b = [lx - tw / 2 - 2, ly - 7, lx + tw / 2 + 2, ly + 7];
      if (b[0] < 0 || b[2] > W || !free(b)) continue; c.lineWidth = 3; c.strokeStyle = '#0a0c10'; c.strokeText(p.name, lx, ly); c.fillStyle = p.state === 'planned' ? '#c9cfda' : '#eef2f8'; c.fillText(p.name, lx, ly); taken.push(b); break; } }
  // road names: the big ones along the road, the rest small, wherever there's room
  const roomy = s >= .34;   // road names only once there's room for them
  for (const r of P.ROADS.filter(r => roomy && r.label)) { const i = Math.floor(r.pts.length / 2) - 1, a = r.pts[i], b = r.pts[i + 1], x = X((a[0] + b[0]) / 2), y = Z((a[1] + b[1]) / 2);
    if (x < 0 || y < 0 || x > W || y > H) continue; let ang = Math.atan2(Z(b[1]) - Z(a[1]), X(b[0]) - X(a[0])); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
    c.save(); c.translate(x, y); c.rotate(ang); c.font = '800 11px system-ui'; c.lineWidth = 4; c.strokeStyle = '#0a0c10'; const tx = (/airport/i.test(r.name) ? '✈ ' : '') + r.name.toUpperCase();
    c.strokeText(tx, 0, -11); c.fillStyle = '#ffe08a'; c.fillText(tx, 0, -11); c.restore(); }
  c.font = 'italic 700 10px system-ui';
  for (const r of P.ROADS.filter(r => roomy && !r.label)) { const m = r.pts[Math.floor(r.pts.length / 2)], x = X(m[0]), y = Z(m[1]) - 10, tw = c.measureText(r.name).width, b = [x - tw / 2, y - 7, x + tw / 2, y + 7];
    if (x < 0 || y < 0 || x > W || y > H || !free(b)) continue; c.lineWidth = 3; c.strokeStyle = '#0a0c10'; c.strokeText(r.name, x, y); c.fillStyle = '#f5dfa0'; c.fillText(r.name, x, y); taken.push(b); }
  c.font = 'italic 700 12px system-ui'; c.fillStyle = '#9cc9ea';
  for (const [t, x, z] of [['Empire Bay', 1250, 800], ['Lake Serene', -640, 590], ['ATLANTIC', 500, 2300]]) c.fillText(t, X(x), Z(z));
  c.save(); c.translate(X(-1180), Z(-330)); c.rotate(.3); c.fillText('Empire River', 0, 0); c.restore();
  c.font = 'italic 800 11px system-ui'; c.fillStyle = 'rgba(235,235,225,.85)'; c.fillText('NORTHERN RANGE', X(300), Z(-2060)); c.fillText('THE HIGHLANDS', X(-2050), Z(-1100));
  c.textBaseline = 'alphabetic'; return hits;
}
