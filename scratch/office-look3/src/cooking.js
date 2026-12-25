// Cooking, groceries, meals, leftovers and dishes as real jobs (owner, 2026-12-21; kitchen.js keeps the books, kitchenScene.js shows
// the things). Every meal is real steps in the doer queue (doing.js), so it lines up behind what he's doing and a tap on its icon
// cancels it (whatever he had out is put back or set down):
//   order groceries → a delivery bag on the counter → he carries it to the fridge, opens it, puts it away (the stock goes up);
//   cook → to the fridge for the food (in his hands) → set it on the counter by the stove, board and knife out → prep by dish
//   (chop / crack eggs; a salad needs no stove) → pan onto the burner, food in, cook (stir, steam rising) for the dish's time →
//   plate it (one plate for himself; the family dish for 2-8, set on the counter for the household) → he takes a plate to a
//   dining chair, sits and eats; what's left of a big meal he covers and carries to the fridge ("Put leftovers away", on the
//   dish's own menu or by itself after the meal) → the dirty plate stays on the table until someone clears it to the sink.
import * as K from './kitchen.js';
import {startGesture, clock} from './gestures.js';

export function makeCooking(c) {
  const {life, P, kscene, status, later} = c;
  const me = () => c.player();
  // one kitchen, however many people use it (homeLife.js gives each their own cook with their own hands): the chairs taken, the dish out, the dirty plates
  const { out, takenSeats } = c.shared || { out: { dish: null, dirty: [] }, takenSeats: new Set() };
  const homeId = () => (P.mode === 'home' ? P.home : P.mode + ':' + (c.area() || '')) || 'here';
  const kit = () => K.kitchenOf(life.s, homeId());
  const save = () => { try { life.save(); } catch (e) {} };
  const gest = (k, secs) => { startGesture(P, k, clock.t, secs); };
  // ---- where things are in this kitchen
  function spots(stove) {
    const fl = c.floorY(stove), b = stove.box, top = b ? Math.max(b[1], b[4]) : .92, ctop = top > .7 && top < 1.12 ? top : .92;
    let fx = stove.go[0] - stove.x, fz = stove.go[1] - stove.z; const fd = Math.hypot(fx, fz) || 1; fx /= fd; fz /= fd;   // out from the stove to where you stand
    const sink = c.near(stove, 'sink', 6);
    let sx = fz, sz = -fx;   // along the counter
    if (sink) { const d = (sink.x - stove.x) * sx + (sink.z - stove.z) * sz; if (d < 0) { sx = -sx; sz = -sz; } }
    const prep = { x: stove.x + sx * .82, z: stove.z + sz * .82, y: fl + ctop, stand: [stove.go[0] + sx * .82, stove.go[1] + sz * .82] };
    const plate = { x: stove.x + sx * 1.32, z: stove.z + sz * 1.32, y: fl + ctop, stand: [stove.go[0] + sx * 1.32, stove.go[1] + sz * 1.32] };
    const burner = { x: stove.x + fx * .08 - sx * .12, z: stove.z + fz * .08 - sz * .12, y: fl + ctop + .005, stand: stove.go };
    // the real top under each spot (a stove's outline includes its raised back edge; counters differ), felt for with a ray
    for (const q of [prep, plate, burner]) { const y = c.surface && c.surface(q.x, q.z, fl); if (y != null && y > fl + .6 && y < fl + 1.15) q.y = y + (q === burner ? .004 : .002); }
    const yaw = Math.atan2(-fx, -fz);   // a thing set down faces the cook
    return { fl, fi: stove.fl ?? stove.floor ?? null, prep, plate, burner, yaw, sink, fx, fz, sx, sz };
  }
  // a dining chair with a table in front of it, nearest the kitchen (estateProps.PLACED), or null (then he eats standing at the counter)
  function seat(from, taken = takenSeats) {
    let best = null, bd = 1e9;
    for (const r of c.placed()) { if (!/chair/i.test(r.key) || !r.o || taken.has(r)) continue; if (Math.abs(r.y - P.y) > .4) continue;
      const fwd = [Math.sin(r.yaw), Math.cos(r.yaw)], tab = c.placed().find((t) => /table/i.test(t.key) && t.o && Math.abs(t.y - r.y) < .3 && Math.hypot(t.x - r.x, t.z - r.z) < 1.6 && ((t.x - r.x) * fwd[0] + (t.z - r.z) * fwd[1]) > .2);
      if (!tab) continue; const d = Math.hypot(r.x - from.x, r.z - from.z); if (d < bd && d < 25) { bd = d; best = { r, tab, fwd }; } }
    if (!best) return null; const { r, tab, fwd } = best, top = c.topOf(tab.o) ?? (r.y + .76);
    return { rec: r, x: r.x + fwd[0] * .06, z: r.z + fwd[1] * .06, yaw: r.yaw, front: [r.x - fwd[0] * .55, r.z - fwd[1] * .55],
      plate: { x: r.x + fwd[0] * .5, z: r.z + fwd[1] * .5, y: top }, table: tab };
  }
  // things left about: the family dish on the counter (servings left), dirty plates

  // ---- steps
  function* walkTo(p, floor) { yield { walk: p, floor }; }
  function* openFridge(fridge) { yield { face: [fridge.x, fridge.z] }; c.reach(fridge, 1.2); yield { act: 'use', secs: 1.2 }; }
  function* setDown(at, yaw) { yield { face: [at.x, at.z] }; c.playAct(me(), 'offer', .9); yield { wait: .55 }; const h = kscene.setDown(me(), at.x, at.y, at.z, yaw); c.stopAct(me()); return h; }

  // order groceries: a delivery bag appears on the counter, he puts it away
  function groceriesJob(fridge, order) {
    return { key: 'groceries', label: 'Put the groceries away', icon: '🛍', run: function* (J) {
      const stove = c.near(fridge, 'stove', 8) || fridge, S = spots(stove);
      const bag = kscene.put('kw_grocery_bag', S.plate.x, S.plate.y, S.plate.z, S.yaw); let held = false;
      try {
        yield { say: '🛍 The groceries are here.' };
        yield* walkTo(S.plate.stand, stove.fl ?? stove.floor); yield { face: [S.plate.x, S.plate.z] };
        c.playAct(me(), 'use', 1); yield { wait: .7 }; kscene.carry(me(), bag, 'both'); held = true;
        yield* walkTo(fridge.go, fridge.fl ?? fridge.floor); yield* openFridge(fridge);
        const added = K.putAway(kit(), order); kscene.drop(me()); held = false; save();
        c.playAct(me(), 'use', 1.6); yield { wait: 1.6 };
        const n = Object.values(added).reduce((a, b) => a + b, 0);
        yield { say: '🧊 Groceries put away (' + Object.keys(added).map((k) => K.ITEMS[k].icon).join(' ') + '). ' + n + ' items in the fridge.' };
      } finally { if (held) kscene.drop(me()); else kscene.remove(bag); }
    } };
  }

  // cook a recipe for n servings (1 = for himself)
  function cookJob(stove, recipe, n) {
    const R = K.RECIPES[recipe];
    return { key: 'cook', label: (n > 1 ? R.name + ' for ' + n : R.name), icon: R.icon, run: function* (J) {
      const k = kit(); if (!K.canCook(k, recipe, n)) { yield { say: `Can't make ${R.name.toLowerCase()}: ${K.shortLine(k, recipe, n)}.` }; return; }
      const fridge = c.near(stove, 'fridge', 12), S = spots(stove), fl = stove.fl ?? stove.floor, things = []; let used = null, done = false;
      const keep = (h) => { things.push(h); return h; };
      try {
        // 1. the food out of the fridge (the first ingredient in his hands, the rest come out with it)
        if (fridge) { yield* walkTo(fridge.go, fridge.fl ?? fridge.floor); yield* openFridge(fridge); }
        used = K.takeFor(k, recipe, n); if (!used) { yield { say: 'Something got used up. Check the fridge.' }; return; } save();
        const first = Object.keys(R.need)[0], firstM = K.ITEMS[first].model;
        kscene.carry(me(), firstM, K.ITEMS[first].group === 'Produce' && first !== 'lettuce' && first !== 'bananas' ? 'r' : 'both');
        yield { say: `${life.who.name}: making ${R.name.toLowerCase()}${n > 1 ? ' for ' + n : ''}.` };
        // 2. to the counter: the food down, the board and knife out, the rest of the food beside it
        yield* walkTo(S.prep.stand, fl);
        const a = yield* setDown({ x: S.prep.x + S.sx * .28, y: S.prep.y, z: S.prep.z + S.sz * .28 }, S.yaw); keep(a);
        Object.keys(R.need).slice(1).forEach((it, i) => keep(kscene.put(K.ITEMS[it].model, S.prep.x + S.sx * (.28 + .12 * (i + 1)) - S.fx * .12, S.prep.y, S.prep.z + S.sz * (.28 + .12 * (i + 1)) - S.fz * .12, S.yaw)));
        const board = keep(kscene.put('kw_board', S.prep.x, S.prep.y, S.prep.z, S.yaw + Math.PI / 2));
        let knife = null;
        // 3. prep by dish
        yield { face: [S.prep.x, S.prep.z] };
        if (R.prep === 'chop') {
          knife = kscene.carry(me(), 'kw_knife', 'r'); const secs = Math.min(9, 3.5 + n * .7);
          gest('chop', secs); yield { wait: secs * .5 }; keep(kscene.put('kw_board_chopped', S.prep.x, S.prep.y + .024, S.prep.z, S.yaw)); yield { wait: secs * .5 };
          kscene.drop(me()); knife = null; keep(kscene.put('kw_knife', S.prep.x - S.sx * .12, S.prep.y + .024, S.prep.z - S.fx * .06, S.yaw + Math.PI / 2));
          for (const h of things.slice(0, -2)) if (h !== board) kscene.remove(h);   // the whole veg are now chopped on the board
        } else if (R.prep === 'crack') { gest('crack', 3); yield { wait: 3 }; kscene.remove(a); }
        else if (R.prep === 'mix') {   // batter: the bowl out, crack an egg in, whisk
          const bowl = keep(kscene.put('kw_bowl', S.prep.x, S.prep.y + .024, S.prep.z, S.yaw)); gest('crack', 2); yield { wait: 2 };
          const spoon = kscene.carry(me(), 'kw_spoon', 'r'); const secs = Math.min(8, 3 + n * .6); gest('stir', secs); yield { wait: secs }; kscene.drop(me()); kscene.remove(spoon);
          kscene.remove(a); void bowl;
        } else if (R.prep === 'season') { gest('season', 2.6); yield { wait: 2.6 }; }
        // 4. the stove: pan on the burner, food in, cook with steam; the salad skips it
        let pan = null, inPan = null, steam = null;
        if (!R.cold) {
          yield* walkTo(S.burner.stand, fl); yield { face: [S.burner.x, S.burner.z] };
          const tool = n >= 4 && R.tool === 'kw_saucepan' ? 'kw_stockpot' : R.tool, deep = tool !== 'kw_skillet';
          pan = keep(kscene.put(tool, S.burner.x, S.burner.y, S.burner.z, S.yaw)); c.playAct(me(), 'use', 1.2); yield { wait: 1.1 };
          // the food from the board into the pan
          yield* walkTo(S.prep.stand, fl); yield { face: [S.prep.x, S.prep.z] }; c.playAct(me(), 'use', .9); yield { wait: .8 };
          const chopped = things.find((h) => h.key === 'kw_board_chopped' || h.key === 'kw_bowl') || (R.prep === 'season' ? a : null); if (chopped) kscene.carry(me(), chopped, 'both');
          yield* walkTo(S.burner.stand, fl); yield { face: [S.burner.x, S.burner.z] }; gest('plate', 1.6); yield { wait: 1.2 }; if (chopped) { kscene.drop(me()); if (chopped.key === 'kw_bowl' || chopped === a) kscene.remove(chopped); }
          inPan = keep(kscene.put(R.pan, S.burner.x, S.burner.y + (deep ? .012 : .008), S.burner.z, S.yaw));
          steam = kscene.steam(S.burner.x, S.burner.y + (tool === 'kw_stockpot' ? .25 : deep ? .14 : .06), S.burner.z, deep ? .11 : .13);
          const spoon = kscene.carry(me(), deep ? 'kw_spoon' : 'kw_spatula', 'r');
          const mins = K.cookMins(recipe, n), secs = Math.max(6, Math.min(22, mins / 2.2)); let t = 0;
          while (t < secs) { const s = Math.min(5, secs - t); gest(t > secs * .6 && t < secs * .6 + 5 ? 'season' : 'stir', s); yield { wait: s }; t += s; }
          c.advance(mins); kscene.drop(me()); steam.stop(); steam = null;
        }
        // 5. plate it: a plate per serving for himself, else the family dish on the counter
        const plateM = R.plate;
        if (n === 1 || !R.dish) {
          yield* walkTo(S.plate.stand, fl); yield { face: [S.plate.x, S.plate.z] };
          if (pan) { // the pan comes over, its food goes on the plate
            kscene.remove(inPan); kscene.carry(me(), pan, 'both'); yield { wait: .6 };
            const pl = keep(kscene.put('kw_plate', S.plate.x, S.plate.y, S.plate.z, S.yaw)); gest('plate', 2.2); yield { wait: 2.2 }; kscene.remove(pl);
            kscene.setDown(me(), S.burner.x, S.burner.y, S.burner.z, S.yaw);
          } else { gest('plate', 2); yield { wait: 2 }; }
          const meal = keep(kscene.put(plateM, S.plate.x, S.plate.y, S.plate.z, S.yaw)); yield { wait: .3 };
          for (const h of things) if (h !== meal && h.key !== 'kw_skillet' && h.key !== 'kw_stockpot' && h.key !== 'kw_saucepan') kscene.remove(h);
          done = true;
          // 6. eat: the plate to a dining chair, sit, eat; the dirty plate stays on the table
          yield* eatPlate(meal, R, plateM, S);
          for (let i = 1; i < n; i++) K.addLeftover(kit(), recipe, 0);   // (n === 1 here, kept for clarity)
        } else {
          if (pan) { yield* walkTo(S.burner.stand, fl); yield { face: [S.burner.x, S.burner.z] }; kscene.remove(inPan); kscene.carry(me(), pan, 'both'); yield { wait: .5 }; }
          else { const ch = things.find((h) => h.key === 'kw_board_chopped'); if (ch) kscene.carry(me(), ch, 'both'); }
          yield* walkTo(S.plate.stand, fl); yield { face: [S.plate.x, S.plate.z] };
          const dish = kscene.put(R.dish, S.plate.x, S.plate.y, S.plate.z, S.yaw); gest('plate', 2.6); yield { wait: 2.6 };
          if (pan) kscene.setDown(me(), S.burner.x, S.burner.y, S.burner.z, S.yaw); else kscene.drop(me());
          for (const h of things) if (h.key !== 'kw_skillet' && h.key !== 'kw_stockpot' && h.key !== 'kw_saucepan') kscene.remove(h);
          if (out.dish) out.dish.h.remove();
          out.dish = { h: dish, recipe, servings: n, stove, made: Date.now(), home: homeId(), x: S.plate.x, y: S.plate.y, z: S.plate.z, go: S.plate.stand, fl };
          done = true;
          yield { say: `🍽 ${R.name} for ${n} is on the counter. Everyone can grab a plate.` };
          c.callToMeal && c.callToMeal(out.dish);
          // he serves himself first
          yield* servePlate(out.dish);
        }
      } finally {
        if (!done) { // stopped part way: food he took out goes back, the mess is cleared
          if (used) { for (const [it, u] of Object.entries(used)) k.stock[it] = K.have(k, it) + u; save(); }
          kscene.drop(me()); for (const h of things) kscene.remove(h);
        }
        P.gesture = null;
      }
    } };
  }
  // he takes a plate from the family dish and eats it (one serving off the dish)
  function* servePlate(D, J) {
    if (!D || D.servings <= 0) return;
    const R = K.RECIPES[D.recipe], turn = {}; let meal = null;
    yield { until: () => !out.serving || D.servings <= 0, max: 120 }; if (D.servings <= 0 || out.serving) return;   // one at the dish at a time
    out.serving = turn;
    try {
      yield* walkTo(D.go, D.fl); yield { face: [D.x, D.z] };
      const pl = kscene.put('kw_plate', D.x + .32 * Math.cos(0), D.y, D.z, 0); try { gest('plate', 2); yield { wait: 2 }; } finally { kscene.remove(pl); }
      if (D.servings <= 0) return;
      D.servings -= 1; if (J) J.served = true; meal = kscene.put(R.plate, D.x + .32, D.y, D.z, 0); yield { wait: .2 };
      if (D.servings <= 0) { D.h.remove(); if (out.dish === D) out.dish = null; }
      kscene.carry(me(), meal, 'both');
    } finally { if (out.serving === turn) out.serving = null; }
    yield* eatPlate(meal, R, R.plate, null, D);
  }
  const serveJob = () => ({ key: 'serve', label: 'Grab a plate', icon: '🍽', run: function* (J) { yield* servePlate(out.dish, J); } });
  const canServe = () => !!(out.dish && out.dish.home === homeId() && out.dish.servings > 0);
  const leftover = () => { const l = K.freshLeftovers(kit(), Date.now())[0]; return l && l.id; };
  function* eatPlate(meal, R, plateM, S, D) {
    const st = seat({ x: meal.x, z: meal.z, fl: meal.fl, floor: meal.floor, y: meal.y }, takenSeats); let sat = false;
    if (kscene.holding(me()) !== meal) kscene.carry(me(), meal, 'both'); yield { wait: .4 };
    try {
      if (st) {
        takenSeats.add(st.rec);
        yield* walkTo(st.front); kscene.setDown(me(), st.plate.x, st.plate.y, st.plate.z, st.yaw + Math.PI);
        yield { sit: { x: st.x, z: st.z, yaw: st.yaw, front: st.front } }; sat = true;
      } else if (S) { kscene.setDown(me(), S.plate.x, S.plate.y, S.plate.z, S.yaw); yield { face: [S.plate.x, S.plate.z] }; }
      else if (D) { const n = c.standNear(D.go[0] + (Math.random() - .5) * 3, D.go[1] + (Math.random() - .5) * 3); if (n) yield* walkTo(n); }   // no chair left: on their feet, the plate in their hands
      else { const at = { x: P.x + Math.sin(P.yaw) * .45, z: P.z + Math.cos(P.yaw) * .45 }; kscene.setDown(me(), at.x, c.floorY(meal) + .92, at.z, P.yaw); }
      yield { say: `${life.who.name}: eating ${R.name.toLowerCase()}.` };
      const bites = 6; for (let i = 0; i < bites; i++) { c.playAct(me(), sat ? 'eat' : 'eat', 1.4); life.fill({ hunger: R.hunger / bites, fun: (R.fun || 0) / bites }, null); yield { wait: 1.4 }; }
      life.addMoodlet && life.addMoodlet('fed'); save(); c.advance(20);
    } finally {
      takenSeats.delete(st && st.rec);
      if (sat) yield { stand: true };
      if (!st && D && !S && kscene.holding(me()) === meal) kscene.setDown(me(), D.x - .34 + (Math.random() - .5) * .12, D.y, D.z, P.yaw);
      // the plate is left where he ate: a dirty plate to clear
      kscene.remove(meal); const at = meal; const dirty = kscene.put('kw_plate', at.x, at.y, at.z, at.yaw); out.dirty.push({ h: dirty, home: homeId(), x: at.x, y: at.y, z: at.z, fl: S ? S.fi : D ? D.fl ?? null : null });
      kit().dirty = out.dirty.filter((d) => d.home === homeId()).length; save();
    }
  }
  // what's left on the family dish goes in a container, into the fridge (he carries it there)
  function leftoversJob(D) {
    return { key: 'leftovers', label: 'Put leftovers away', icon: '🥡', run: function* () {
      if (!D || D.servings <= 0) return; const fridge = c.near(D.stove, 'fridge', 12);
      yield* walkTo(D.go, D.fl); yield { face: [D.x, D.z] }; gest('plate', 2); yield { wait: 2 };
      D.h.remove(); if (out.dish === D) out.dish = null;
      const box = kscene.carry(me(), 'kw_container_full', 'both'); let ok = false;
      try {
        if (fridge) { yield* walkTo(fridge.go, fridge.fl ?? fridge.floor); yield* openFridge(fridge); }
        K.addLeftover(kit(), D.recipe, D.servings); ok = true; save();
        kscene.drop(me()); c.playAct(me(), 'use', 1); yield { wait: 1 };
        yield { say: `🥡 ${D.servings} serving${D.servings === 1 ? '' : 's'} of ${K.RECIPES[D.recipe].name.toLowerCase()} in the fridge.` };
      } finally { if (!ok) { kscene.drop(me()); K.addLeftover(kit(), D.recipe, D.servings); save(); } }
    } };
  }
  // a serving of leftovers from the fridge: out in its container, onto a plate, eaten
  function eatLeftoverJob(fridge, id) {
    return { key: 'eatleft', label: 'Leftovers', icon: '🥡', run: function* () {
      const l = kit().leftovers.find((x) => x.id === id); if (!l) return; const R = K.RECIPES[l.recipe];
      if (K.spoiled(l)) { yield { say: 'That one has gone off. Throw out spoiled food from the fridge.' }; return; }
      yield* walkTo(fridge.go, fridge.fl ?? fridge.floor); yield* openFridge(fridge);
      K.eatLeftover(kit(), id); save();
      const stove = c.near(fridge, 'stove', 8) || fridge, S = spots(stove);
      kscene.carry(me(), 'kw_container_full', 'both');
      yield* walkTo(S.plate.stand, stove.fl ?? stove.floor); yield { face: [S.plate.x, S.plate.z] };
      kscene.drop(me()); gest('plate', 2); yield { wait: 2 };
      const meal = kscene.put(R.plate, S.plate.x, S.plate.y, S.plate.z, S.yaw); yield* eatPlate(meal, R, R.plate, S);
    } };
  }
  function binJob(fridge) {
    return { key: 'bin', label: 'Throw out spoiled food', icon: '🗑', run: function* () {
      yield* walkTo(fridge.go, fridge.fl ?? fridge.floor); yield* openFridge(fridge);
      const n = K.binSpoiled(kit()); save(); yield { say: n ? `🗑 Threw out ${n} spoiled leftover${n === 1 ? '' : 's'}.` : 'Nothing has gone off.' };
    } };
  }
  // clear dirty plates: each to the sink, washed
  function cleanJob() {
    return { key: 'clean', label: 'Clean up the dishes', icon: '🧽', run: function* () {
      for (let guard = 0; guard < 12; guard++) {
        const mine = out.dirty.filter((d) => d.home === homeId()); if (!mine.length) break;
        mine.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); const d = mine[0];
        const back = [d.x - Math.sin(P.yaw) * .5, d.z - Math.cos(P.yaw) * .5];
        yield* walkTo(c.standNear(d.x, d.z) || back); yield { face: [d.x, d.z] }; c.playAct(me(), 'use', .8); yield { wait: .6 };
        out.dirty = out.dirty.filter((x) => x !== d); kscene.carry(me(), d.h, 'both');
        const sink = c.nearPoint(d, 'sink', 25);
        if (sink) { yield* walkTo(sink.go, sink.fl ?? sink.floor); yield { face: [sink.x, sink.z] }; kscene.drop(me()); gest('wash', 3.2); yield { wait: 3.2 }; }
        else kscene.drop(me());
        kit().dirty = out.dirty.filter((x) => x.home === homeId()).length; save();
      }
      yield { say: '🧽 The dishes are done.' }; life.fill({ hygiene: -2 }, null);
    } };
  }
  // one plate gone (Dion's butler took it, butler.js)
  function clear(p) { const d = out.dirty.find((q) => q.home === homeId() && q.x === p.x && q.z === p.z); if (!d) return; out.dirty = out.dirty.filter((q) => q !== d); kscene.remove(d.h); kit().dirty = out.dirty.filter((q) => q.home === homeId()).length; save(); }
  // the family dish's own menu (tap it on the counter)
  function dishItem() { const D = out.dish; if (!D || D.home !== homeId()) return null;
    return { k: 'dish', x: D.x, z: D.z, r: 1.1, go: D.go, name: K.RECIPES[D.recipe].name, fl: D.fl, floor: D.fl, box: [D.x - .25, D.y - c.floorY(D), D.z - .2, D.x + .25, D.y - c.floorY(D) + .14, D.z + .2] }; }
  function dirtyItems() { return out.dirty.filter((d) => d.home === homeId()).map((d) => ({ k: 'dirty', x: d.x, z: d.z, r: .9, go: c.standNear(d.x, d.z) || [d.x, d.z + .6], name: 'Dirty plate', fl: d.fl, box: [d.x - .15, d.y - c.floorY(d), d.z - .15, d.x + .15, d.y - c.floorY(d) + .05, d.z + .15] })); }
  function dishMenu(it) { const D = out.dish; if (!D) return null; const R = K.RECIPES[D.recipe];
    return { title: `${R.name} · ${D.servings} left`, items: [{ key: 'serve', label: '🍽 Grab a plate' }, { key: 'away', label: '🥡 Put leftovers away' }, { key: 'call', label: '📣 Call everyone to eat' }],
      pick: (op) => { if (op.key === 'serve') c.doer.push(serveJob());
        if (op.key === 'away') c.doer.push(leftoversJob(D)); if (op.key === 'call') c.callToMeal && c.callToMeal(D, true); } }; }

  // ---- the fridge's and stove's pie menus
  function fridgeItems(fridge) {
    const k = kit(), now = Date.now(), fresh = K.freshLeftovers(k, now), bad = K.spoiledLeftovers(k, now), lines = K.stockLines(k);
    const items = [{ key: 'snack', label: '🥪 Grab a snack' }, { key: 'fdrink', label: '🥤 Get a drink' }];
    if (fresh.length) items.push({ key: 'left', label: '🥡 Have leftovers', items: fresh.map((l) => ({ key: 'left:' + l.id, label: `${K.RECIPES[l.recipe].icon} ${K.RECIPES[l.recipe].name}`, hint: `${l.servings} left · ${K.ageText(l, now)}` })) });
    items.push({ key: 'groc', label: '🛒 Order groceries', items: groceryItems() });
    items.push({ key: 'inside', label: '🧊 What\'s inside', hint: lines.length ? lines.length + ' kinds' : 'empty' });
    if (bad.length) items.push({ key: 'bin', label: '🗑 Throw out spoiled food', hint: bad.length + ' gone off' });
    items.push({ key: 'getcake', label: '🎂 Get out a birthday cake' });
    return items;
  }
  function stoveItems(stove) {
    const k = kit(), now = K.mealAt(c.hour ? c.hour() : 12);
    const order = [...K.MEALS].sort((a, b) => (b.id === now) - (a.id === now));
    const solo = (r) => { const R = K.RECIPES[r], ok = K.canCook(k, r, 1); return { key: 'cook:' + r + ':1', label: R.icon + ' ' + R.name, hint: ok ? (R.mins ? R.mins + ' min' : 'no cooking') : K.shortLine(k, r, 1), dim: !ok }; };
    const big = (r) => { const R = K.RECIPES[r], most = K.maxServings(k, r);
      return { key: 'meal:' + r, label: R.icon + ' ' + R.name, hint: most >= 2 ? 'up to ' + most + ' servings' : 'not enough food',
        items: K.SERVINGS.map((n) => { const ok = K.canCook(k, r, n); return { key: 'cook:' + r + ':' + n, label: n + ' servings', hint: ok ? K.cookMins(r, n) + ' min' : K.shortLine(k, r, n), dim: !ok }; }) }; };
    const section = (M, list, fn) => ({ key: 'm:' + M.id, label: M.icon + ' ' + M.name, hint: M.id === now ? 'now' : '', items: list.map(fn) });
    return [{ key: 'self', label: '🍳 Make something for yourself', items: order.map((M) => section(M, K.recipesFor(M.id), solo)) },
      { key: 'meal', label: '🍽 Cook a meal', items: order.map((M) => section(M, K.recipesFor(M.id).filter((r) => K.RECIPES[r].dish), big)) },
      { key: 'bakecake', label: '🎂 Bake a birthday cake' }];
  }
  // a grocery list: a basket per kind, or the whole week's shop
  function groceryItems() {
    const bundle = (label, hint, order) => ({ key: 'g:' + JSON.stringify(order), label, hint });
    return [bundle('🧺 A week\'s groceries', 'enough for every recipe', { tomato: 8, onion: 3, pepper: 4, carrot: 4, potato: 8, beans: 2, lettuce: 2, bananas: 1, steak: 2, chicken: 2, eggs: 1, bacon: 1, beef: 1, salmon: 1, milk: 1, cheese: 1, bread: 1, buns: 1, tortillas: 1, pasta: 2, rice: 1, pancake: 1, oats: 1 }),
      bundle('🌅 Breakfast', 'eggs, bacon, bread, milk, pancake mix, oats, bananas', { eggs: 1, bacon: 1, bread: 1, milk: 1, pancake: 1, oats: 1, bananas: 1 }),
      bundle('☀️ Lunch', 'bread, cheese, lettuce, tomatoes, tortillas, chicken, bacon', { bread: 1, cheese: 1, lettuce: 1, tomato: 4, tortillas: 1, chicken: 1, bacon: 1, potato: 2 }),
      bundle('🌙 Dinner', 'steak, salmon, beef, buns, pasta, rice, veg', { steak: 2, salmon: 1, beef: 1, buns: 1, cheese: 1, pasta: 1, rice: 1, potato: 4, beans: 2, tomato: 3, onion: 2, pepper: 2, carrot: 2, chicken: 1 }),
      { key: 'gpick', label: '📝 Pick items…' }];
  }
  // the pick from either menu; false = not ours (the caller runs the old use)
  function pick(it, key) {
    if (key.startsWith('cook:')) { const [, r, n] = key.split(':'); const k = kit(); if (!K.canCook(k, r, +n)) { status(`Can't make that: ${K.shortLine(k, r, +n)}. Order groceries from the fridge.`, 3600); return true; }
      c.doer.push(cookJob(it, r, +n)); return true; }
    if (key.startsWith('g:')) { c.doer.push(groceriesJob(it, JSON.parse(key.slice(2)))); status('🛒 Ordered. The delivery comes to the kitchen counter.', 2600); return true; }
    if (key === 'gpick') { c.pickGroceries && c.pickGroceries((order) => order && c.doer.push(groceriesJob(it, order))); return true; }
    if (key.startsWith('left:')) { c.doer.push(eatLeftoverJob(it, key.slice(5))); return true; }
    if (key === 'bin') { c.doer.push(binJob(it)); return true; }
    if (key === 'inside') { const L = K.stockLines(kit()), F = K.freshLeftovers(kit()); status((L.length ? '🧊 ' + L.join(' · ') : '🧊 The fridge is empty. Order groceries.') + (F.length ? ' · 🥡 ' + F.map((l) => l.servings + '× ' + K.RECIPES[l.recipe].name).join(', ') : ''), 7000); return true; }
    return false;
  }
  return { serveJob, canServe, leftover, eatLeftoverJob, fridgeItems, stoveItems, pick, dishItem, dirtyItems, dishMenu, cleanJob, clear, leftoversJob, cookJob, groceriesJob, servePlate, out, kit, spots, seat };
}
