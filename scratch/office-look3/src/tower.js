// The Empire tower (owner 2026-12-12): the office's own curtain wall carried all the way down the building, so the office
// reads as the top floor of one glass tower. Same black frame (colour, metalness), same mullion spacing (each side split into
// round(len / 3.5) bays, as office.js's curtain() does) and the same floor height as the office glass (WALL + 0.6 = 3.8 m),
// so every line lines up with the office's. The glass down here is solid (a reflective tinted pane that mirrors the sky),
// so you can't see in; only the office floor at the top is see-through.
import * as THREE from 'three';
import {cutaway} from './textures.js';
import {towerGlass} from './windows.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const FLOOR_H = 3.8;   // office.js: WALL (3.2) + 0.6
export const BAY = 3.5;       // office.js curtain(): n = round(len / 3.5)

// T: {x0,x1,z0,z1,h}. Returns the meshes it added.
export function towerFacade(scene, T, mobile) {
  const frameMat = cutaway(new THREE.MeshStandardMaterial({color: 0x14181f, roughness: .4, metalness: .8}), {lot: true});             // office.js frameMat
  const glassMat = towerGlass();   // coated glass with the offices behind it (windows.js)
  const frames = [], glass = [];
  const sides = [
    [[T.x0, T.z1], [T.x1, T.z1]], [[T.x1, T.z0], [T.x0, T.z0]],
    [[T.x1, T.z1], [T.x1, T.z0]], [[T.x0, T.z0], [T.x0, T.z1]],
  ];
  const H = T.h;
  for (const [[ax, az], [cx, cz]] of sides) {
    const len = Math.hypot(cx - ax, cz - az), ang = Math.atan2(cz - az, cx - ax), mx = (ax + cx) / 2, mz = (az + cz) / 2;
    const part = [];
    const pbx = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); part.push(g); };
    // glass pane, full height, on the wall line
    const gp = new THREE.PlaneGeometry(len, H); gp.translate(0, H / 2, 0);
    // vertical mullions at the office's bay spacing
    const n = Math.max(1, Math.round(len / BAY));
    for (let i = 0; i <= n; i++) pbx(.12, H, .14, -len / 2 + i * len / n, H / 2, 0);
    {const p = gp.attributes.position, u = gp.attributes.uv;   // (bay, floor down from the office)
      for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + len / 2) / len * n, (p.getY(i) - H) / FLOOR_H + 64);}
    // cap fins that stand out from the glass at every other mullion, a thin one between, and the transom over the dark band
    for (let i = 0; i <= n; i += 2) pbx(.07, H - 7.6, .34, -len / 2 + i * len / n, (H + 7.6) / 2, .17);
    for (let i = 0; i < n; i++) pbx(.045, H, .07, -len / 2 + (i + .5) * len / n, H / 2, .02);
    for (let y = H; y > 4; y -= FLOOR_H) pbx(len, .06, .09, 0, y - FLOOR_H * .83, .02);
    // a frame band at every floor line, counted down from the office floor so they meet the office's sill
    for (let y = H; y > 0.5; y -= FLOOR_H) pbx(len, .18, .3, 0, y - .09, 0);
    pbx(len, .18, .3, 0, .09, 0);
    // place this side: local x along the side, local +z facing out
    const m = new THREE.Matrix4().makeRotationY(-ang);
    const out = new THREE.Vector3(mx - (T.x0 + T.x1) / 2, 0, mz - (T.z0 + T.z1) / 2);   // from the tower's centre out to this side
    const t = new THREE.Matrix4().makeTranslation(mx, 0, mz).multiply(m);
    // PlaneGeometry faces +z; turn it to face outward
    const face = new THREE.Vector3(0, 0, 1).applyMatrix4(m);
    if (face.dot(out) < 0) { gp.rotateY(Math.PI); for (const g of part) g.rotateY(Math.PI); }
    gp.applyMatrix4(t); glass.push(gp);
    for (const g of part) { g.applyMatrix4(t); frames.push(g); }
  }
  const fm = new THREE.Mesh(mergeGeometries(frames), frameMat); fm.castShadow = false; fm.receiveShadow = true; fm.name = 'towerFrames';
  const gm = new THREE.Mesh(mergeGeometries(glass), glassMat); gm.receiveShadow = true; gm.name = 'towerGlass';
  gm.castShadow = true; glassMat.shadowSide = THREE.DoubleSide;   // a solid tower shades the street (before, only the office's furniture up top did)
  scene.add(fm, gm);
  return [fm, gm];
}
