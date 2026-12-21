// The grocery list (owner, 2026-12-21: "When you grocery shop the items go to your fridge"): from the fridge's 🛒 Order groceries ›
// 📝 Pick items…, a list of everything the store sells with − / + for each, grouped like the aisles, and Order. What he orders is
// delivered to the kitchen counter in a bag he carries to the fridge (cooking.js groceriesJob). Text only, never HTML from data.
import {ITEMS, ITEM_KEYS} from './kitchen.js';

const CSS = `#groc{position:fixed;inset:0;z-index:72;display:none;align-items:center;justify-content:center;background:rgba(4,6,10,.55)}
#groc .gp{width:min(420px,92vw);max-height:82vh;overflow:auto;background:linear-gradient(180deg,#1c2230,#10141d);border:1px solid rgba(255,255,255,.12);
  border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.6);color:#f2f5f9;font:600 14px/1.3 system-ui,-apple-system,sans-serif;padding:16px 16px 12px}
#groc h3{margin:0 0 4px;font-size:18px}#groc .sub{opacity:.65;font-size:12px;margin-bottom:10px}
#groc .aisle{margin:12px 0 4px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#f2c94c}
#groc .row{display:flex;align-items:center;gap:10px;padding:7px 4px;border-bottom:1px solid rgba(255,255,255,.06)}
#groc .ic{font-size:22px;width:28px;text-align:center}#groc .nm{flex:1}#groc .nm small{display:block;opacity:.6;font-size:11px;font-weight:500}
#groc button{background:#2a3244;border:1px solid rgba(255,255,255,.14);color:#fff;border-radius:10px;min-width:34px;height:34px;font:800 16px system-ui;cursor:pointer}
#groc .n{min-width:22px;text-align:center;font-variant-numeric:tabular-nums}
#groc .bar{display:flex;gap:10px;margin-top:14px}#groc .bar button{flex:1;height:42px;font-size:14px}
#groc .bar .go{background:#f2c94c;color:#14161c;border-color:#f2c94c}`;

export class GroceryList {
  constructor(mount = typeof document !== 'undefined' ? document.body : null) {
    if (!mount) return; this.q = {};
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.el = document.createElement('div'); this.el.id = 'groc'; mount.appendChild(this.el);
    this.el.addEventListener('pointerdown', (e) => { if (e.target === this.el) this.close(null); });
  }
  open(cb) { if (!this.el) return cb(null); this.cb = cb; this.q = {}; this.draw(); this.el.style.display = 'flex'; }
  close(order) { if (!this.el) return; this.el.style.display = 'none'; const cb = this.cb; this.cb = null; if (cb) cb(order); }
  draw() {
    const e = this.el; e.textContent = ''; const p = document.createElement('div'); p.className = 'gp'; e.appendChild(p);
    const h = document.createElement('h3'); h.textContent = '🛒 Groceries'; p.appendChild(h);
    const sub = document.createElement('div'); sub.className = 'sub'; sub.textContent = 'Delivered to the kitchen counter. He puts them in the fridge.'; p.appendChild(sub);
    let aisle = null;
    for (const k of ITEM_KEYS) { const it = ITEMS[k];
      if (it.group !== aisle) { aisle = it.group; const a = document.createElement('div'); a.className = 'aisle'; a.textContent = aisle; p.appendChild(a); }
      const r = document.createElement('div'); r.className = 'row';
      const ic = document.createElement('div'); ic.className = 'ic'; ic.textContent = it.icon;
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = it.name; const sm = document.createElement('small'); sm.textContent = it.pack > 1 ? `${it.pack} ${it.units || it.unit + 's'} each` : 'each'; nm.appendChild(sm);
      const minus = document.createElement('button'); minus.textContent = '−'; const n = document.createElement('div'); n.className = 'n'; n.textContent = String(this.q[k] || 0);
      const plus = document.createElement('button'); plus.textContent = '+';
      minus.onclick = () => { this.q[k] = Math.max(0, (this.q[k] || 0) - 1); n.textContent = String(this.q[k]); };
      plus.onclick = () => { this.q[k] = Math.min(20, (this.q[k] || 0) + 1); n.textContent = String(this.q[k]); };
      r.append(ic, nm, minus, n, plus); p.appendChild(r); }
    const bar = document.createElement('div'); bar.className = 'bar';
    const cancel = document.createElement('button'); cancel.textContent = 'Cancel'; cancel.onclick = () => this.close(null);
    const go = document.createElement('button'); go.className = 'go'; go.textContent = 'Order'; go.onclick = () => { const o = {}; for (const [k, v] of Object.entries(this.q)) if (v > 0) o[k] = v; this.close(Object.keys(o).length ? o : null); };
    bar.append(cancel, go); p.appendChild(bar);
  }
}
