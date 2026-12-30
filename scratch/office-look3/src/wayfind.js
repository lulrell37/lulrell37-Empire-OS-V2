// The way there (owner, 2026-12-23: "Teleportation should not be a thing. If i click on a place on the map it should set a waypoint and tell me how to
// get there via the mini map like gta 6"). Pure sums, no three.js (test-wayfind.mjs). Two parts: which edges of which areas to cross (legs), and the
// streets inside the area he is in (field / trace), worked out on a grid of what is really asphalt, pavement and wall there.
//   grid = {x0, z0, c, w, h, road: Uint8Array (1 = asphalt), walk: Uint8Array (1 = a person can stand there)}
const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];

// open ground is only for the last steps between a road and a door (owner, 2026-12-30: "make the waypoints use actual roads"): at 4.2 a long way round by road lost to a cut across the grass
const OFFROAD = 40;
// how much each cell costs to cross: the middle of the road least, its edge more, off the road far more, a wall never
export function costs(g) { if (g.cost) return g.cost; const k = new Float32Array(g.w * g.h); for (let j = 0; j < g.h; j++) costRow(g, k, j); return g.cost = k; }
export function costRow(g, k, j) { const W = g.w;
  for (let i = 0; i < W; i++) { const q = j * W + i; if (g.road[q]) { let e = 0; for (let r = 1; r <= 2; r++) for (const [a, b] of D8) { const x = i + a * r, z = j + b * r; if (x < 0 || z < 0 || x >= W || z >= g.h || !g.road[z * W + x]) e += 1 / r; } k[q] = 1 + e * .14; } else k[q] = g.walk[q] ? OFFROAD : Infinity; } }
export const cellAt = (g, x, z) => { const i = Math.floor((x - g.x0) / g.c), j = Math.floor((z - g.z0) / g.c); return i < 0 || j < 0 || i >= g.w || j >= g.h ? -1 : j * g.w + i; };
// the nearest cell he can be on, asphalt first when it is close
export function snap(g, x, z, R = 30) { const k = costs(g), i0 = Math.max(0, Math.min(g.w - 1, Math.floor((x - g.x0) / g.c))), j0 = Math.max(0, Math.min(g.h - 1, Math.floor((z - g.z0) / g.c))); let best = -1, bd = 1e9;
  for (let r = 0; r <= R && (best < 0 || r * r < bd * 1.01); r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const i = i0 + a, j = j0 + b; if (i < 0 || j < 0 || i >= g.w || j >= g.h) continue; const q = j * g.w + i; if (k[q] === Infinity) continue; const d = a * a + b * b + (g.road[q] ? 0 : 6); if (d < bd) { bd = d; best = q; } }
  return best; }

// how far every cell is from one place, by the streets: worked out once per destination, then the way from anywhere is only a walk downhill
export function field(g, x, z) { const k = costs(g), n = g.w * g.h, W = g.w, f = new Float32Array(n).fill(Infinity), s = snap(g, x, z); if (s < 0) return null;
  let hk = new Float32Array(4096), hv = new Int32Array(4096), m = 0;
  const push = (d, v) => { if (m === hk.length) { const a = new Float32Array(m * 2), b = new Int32Array(m * 2); a.set(hk); b.set(hv); hk = a; hv = b; } let i = m++; while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= d) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = d; hv[i] = v; };
  f[s] = 0; push(0, s);
  while (m) { const d = hk[0], v = hv[0]; m--; if (m) { const D = hk[m], V = hv[m]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= m) break; if (c + 1 < m && hk[c + 1] < hk[c]) c++; if (hk[c] >= D) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = D; hv[i] = V; }
    if (d > f[v]) continue; const i = v % W, j = (v / W) | 0;
    for (const [a, b, l] of D8) { const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= W || z >= g.h) continue; const q = z * W + x; if (k[q] === Infinity || (a && b && (k[j * W + x] === Infinity || k[z * W + i] === Infinity))) continue; const e = d + l * (k[q] + k[v]) / 2; if (e < f[q] - 1e-4) { f[q] = e; push(e, q); } } }
  return { f, x, z, s }; }

// the same, a little at a time, for a map too big to work out between two frames: call go(ms) until it answers true
export function slowField(g, x, z) { const s = snap(g, x, z); if (s < 0) return null; const k = costs(g), n = g.w * g.h, W = g.w, f = new Float32Array(n).fill(Infinity), F = { f, x, z, s, ready: false }, B = [[s]], step = 2; let b = 0, m = 0; f[s] = 0;
  // buckets by distance: a square is looked at again when a shorter way to it turns up
  F.go = ms => { const end = performance.now() + ms; let c = 0; while (b < B.length) { const L = B[b]; if (!L || m >= L.length) { B[b] = null; b++; m = 0; continue; } const v = L[m++], d = f[v]; if (d < b * step) continue; const i = v % W, j = (v / W) | 0;
      for (const [a, e, l] of D8) { const X = i + a, Z = j + e; if (X < 0 || Z < 0 || X >= W || Z >= g.h) continue; const q = Z * W + X; if (k[q] === Infinity || (a && e && (k[j * W + X] === Infinity || k[Z * W + i] === Infinity))) continue; const t = d + l * (k[q] + k[v]) / 2; if (t < f[q] - 1e-4) { f[q] = t; const h = Math.floor(t / step); (B[h] || (B[h] = [])).push(q); } }
      if (++c % 500 === 0 && performance.now() > end) return false; } F.ready = true; return true; };
  return F; }

// the way from here to that place: [[x, z], …], straightened and rounded, ending on the exact spot
export function trace(g, F, x, z) { if (!F) return null; let q = snap(g, x, z); if (q < 0 || F.f[q] === Infinity) return null; const W = g.w, pt = v => [g.x0 + (v % W + .5) * g.c, g.z0 + (((v / W) | 0) + .5) * g.c], raw = [[x, z]]; let guard = 0;
  while (q !== F.s && guard++ < 20000) { raw.push(pt(q)); const i = q % W, j = (q / W) | 0; let best = q, bd = F.f[q]; for (const [a, b] of D8) { const X = i + a, Z = j + b; if (X < 0 || Z < 0 || X >= W || Z >= g.h) continue; const v = Z * W + X; if (a && b && (F.f[j * W + X] === Infinity || F.f[Z * W + i] === Infinity)) continue; if (F.f[v] < bd) { bd = F.f[v]; best = v; } } if (best === q) break; q = best; }
  raw.push([F.x, F.z]); return round(thin(raw, g.c * .9)); }
// fewer points: only the ones that bend the line
export function thin(p, tol) { if (p.length < 3) return p.slice(); const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]];
  while (st.length) { const [a, b] = st.pop(), A = p[a], B = p[b], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz) || 1; let m = 0, mi = 0; for (let i = a + 1; i < b; i++) { const d = Math.abs((p[i][0] - A[0]) * dz - (p[i][1] - A[1]) * dx) / L; if (d > m) { m = d; mi = i; } } if (m > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
  return p.filter((_, i) => keep[i]); }
function round(p) { if (p.length < 3) return p; const o = [p[0]]; for (let i = 1; i < p.length - 1; i++) { const a = p[i - 1], b = p[i], c = p[i + 1], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(5, la / 2, lc / 2); o.push([b[0] + (a[0] - b[0]) / la * r, b[1] + (a[1] - b[1]) / la * r], [b[0], b[1]], [b[0] + (c[0] - b[0]) / lc * r, b[1] + (c[1] - b[1]) / lc * r]); } o.push(p[p.length - 1]); return o; }
export const lengthOf = p => { let l = 0; for (let i = 1; p && i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };

// the next turn on that line: {in: metres until it, turn: 'left' | 'right' | 'slight left' | … | null (straight on to the end)}
export function nextTurn(p) { if (!p || p.length < 2) return null; const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const T = L[L.length - 1];
  const at = s => { s = Math.max(0, Math.min(T, s)); let i = 1; while (i < L.length - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / ((L[i] - L[i - 1]) || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; };
  // the way it runs over 14 m before a point against 14 m after it: small wobbles and lane shifts don't count
  let best = null; for (let s = 6; s < T - 8; s += 3) { const a = at(s - 14), b = at(s), c = at(s + 14), x1 = b[0] - a[0], z1 = b[1] - a[1], x2 = c[0] - b[0], z2 = c[1] - b[1]; if (Math.hypot(x1, z1) < 4 || Math.hypot(x2, z2) < 4) continue; const ang = Math.atan2(x1 * z2 - z1 * x2, x1 * x2 + z1 * z2), m = Math.abs(ang);
    if (m > .5) { if (!best || m > Math.abs(best.ang)) best = { s, ang }; } else if (best && s > best.s + 9) break; }
  if (!best) return { in: T, turn: null }; const side = best.ang > 0 ? 'right' : 'left', m = Math.abs(best.ang); return { in: best.s, turn: m > 2.5 ? 'around' : m < .85 ? 'slight ' + side : side }; }

// which edges to cross: [{exit, to}] from one spot in area `from` to a spot in area `to`. entry(area) = where he comes in when an edge has no way back
export function legs(exits, from, at, to, goal, entry) { if (from === to) return []; const back = e => { const b = exits.find(o => o.area === e.to && o.to === e.area); return b ? b.go : entry(e.to); };
  const D = exits.map(() => Infinity), P = exits.map(() => -1), done = exits.map(() => false), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); exits.forEach((e, i) => { if (e.area === from) D[i] = d(at, e.go); });
  for (;;) { let u = -1; for (let i = 0; i < D.length; i++) if (!done[i] && D[i] < Infinity && (u < 0 || D[i] < D[u])) u = i; if (u < 0) return null; done[u] = true; const e = exits[u];
    if (e.to === to) { let best = u, bv = D[u] + d(back(e), goal); exits.forEach((o, i) => { if (o.to === to && D[i] < Infinity && D[i] + d(back(o), goal) < bv) { best = i; bv = D[i] + d(back(o), goal); } }); const out = []; for (let i = best; i >= 0; i = P[i]) out.unshift({ exit: exits[i], to: exits[i].to, land: back(exits[i]) }); return out; }
    const land = back(e), cost = D[u] + 80; exits.forEach((o, i) => { if (!done[i] && o.area === e.to && o.to !== e.area && cost + d(land, o.go) < D[i]) { D[i] = cost + d(land, o.go); P[i] = u; } }); } }

// how far, the way he reads it in a car
export function far(m) { const ft = m * 3.281; if (ft < 1000) return Math.max(10, Math.round(ft / (ft < 200 ? 10 : 50)) * (ft < 200 ? 10 : 50)) + ' ft'; return (m / 1609.34).toFixed(1) + ' mi'; }

// the way over the big map between places (owner, 2026-12-23: "tell me how to get there"): along the plan's roads, not a straight line
// across the river. Roads are cut into short pieces; where two come close they join. -> [[x,z],...] from `a` to `b`
const nets=new WeakMap();
function roadNet(roads,step=24,join=46){if(nets.has(roads))return nets.get(roads);const N=[],E=[],grid=new Map(),link=(i,j,k=1)=>{const d=Math.hypot(N[i][0]-N[j][0],N[i][1]-N[j][1])*k;E[i].push([j,d]);E[j].push([i,d]);};
  roads.forEach((r,ri)=>{const P=r.loop?[...r.pts,r.pts[0]]:r.pts;let last=-1;P.forEach((p,i)=>{const q=P[i-1]||p,L=Math.hypot(p[0]-q[0],p[1]-q[1]),n=i?Math.max(1,Math.ceil(L/step)):1;for(let k=i?1:0;k<=(i?n:0);k++){const x=q[0]+(p[0]-q[0])*k/n,z=q[1]+(p[1]-q[1])*k/n;N.push([x,z,ri]);E.push([]);const id=N.length-1;if(last>=0)link(last,id,3/Math.max(1.5,r.w||2));last=id;}});});
  const key=(x,z)=>Math.floor(x/join)+','+Math.floor(z/join);N.forEach((p,i)=>{const k=key(p[0],p[1]);(grid.get(k)||grid.set(k,[]).get(k)).push(i);});
  N.forEach((p,i)=>{const gx=Math.floor(p[0]/join),gz=Math.floor(p[1]/join);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const j of grid.get((gx+a)+','+(gz+b))||[])if(j>i&&N[j][2]!==p[2]&&Math.hypot(N[j][0]-p[0],N[j][1]-p[1])<join)link(i,j,1.2);});
  const net={N,E};nets.set(roads,net);return net;}
export function overRoads(roads,a,b){const {N,E}=roadNet(roads),n=N.length,D=new Float64Array(n+2).fill(Infinity),P=new Int32Array(n+2).fill(-1),done=new Uint8Array(n+2);
  // off the roads he crosses a built-up area: slower, so the roads win where there are any
  const OFF=2.2,d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);for(let i=0;i<n;i++)D[i]=d(a,N[i])*OFF;let best=d(a,b)*OFF,end=-1;
  for(;;){let u=-1;for(let i=0;i<n;i++)if(!done[i]&&D[i]<best&&(u<0||D[i]<D[u]))u=i;if(u<0)break;done[u]=1;const t=D[u]+d(N[u],b)*OFF;if(t<best){best=t;end=u;}for(const [j,w] of E[u])if(D[u]+w<D[j]){D[j]=D[u]+w;P[j]=u;}}
  const out=[b];for(let i=end;i>=0;i=P[i])out.unshift([N[i][0],N[i][1]]);out.unshift(a);return out;}
