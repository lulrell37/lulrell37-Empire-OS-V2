// GTA-style money for his playable character (Mr. Burrus, 2026-12-11): two balances, CASH (pocket) and BANK. Both match
// real life and are NEVER earned or spent automatically; he edits them by hand in the game or tells J.A.R.V.I.S. the new
// numbers. NO shop, buying or purchasable items (he said not to build it), so this module has no spend / buy function.
export const blank=()=>({cash:0,bank:0,updated:0});
const num=v=>{const n=typeof v==='string'?Number(v.replace(/[$,\s]/g,'')):Number(v);return Number.isFinite(n)?Math.round(n*100)/100:null;};
// only the fields given change; a bad number is refused (null), never zeroed
export function set(state,{cash,bank},now=Date.now()){
  const s={...blank(),...(state||{})};
  const c=cash===undefined?null:num(cash),b=bank===undefined?null:num(bank);
  if(cash!==undefined&&c===null)return null;
  if(bank!==undefined&&b===null)return null;
  if(c!==null)s.cash=c;if(b!==null)s.bank=b;s.updated=now;return s;
}
export const total=s=>Math.round(((s&&s.cash)||0)*100+((s&&s.bank)||0)*100)/100;
export const fmt=n=>{const v=Number(n)||0;return(v<0?'-':'')+'$'+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2});};
// "[SET_MONEY: cash=250; bank=12,400]" -> {cash,bank}
export function parseTag(text){
  const m=/\[SET_MONEY:\s*([^\]]*)\]/i.exec(String(text||''));if(!m)return null;
  const out={};for(const part of m[1].split(/[;,](?=\s*(?:cash|bank)\b)/i)){const kv=/^\s*(cash|bank)\s*[=:]\s*(.+?)\s*$/i.exec(part);if(kv)out[kv[1].toLowerCase()]=kv[2];}
  return Object.keys(out).length?out:null;
}
export const parse=json=>{try{const o=JSON.parse(json||'{}');return{...blank(),cash:num(o.cash)||0,bank:num(o.bank)||0,updated:o.updated||0};}catch{return blank();}};
export const serialize=s=>JSON.stringify(s||blank());
