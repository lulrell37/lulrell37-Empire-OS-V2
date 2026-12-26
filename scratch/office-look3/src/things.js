// What a sim owns, in one place (owner's Sims list: "inventory": see it, use it, put it in the house, give it, sell it). Three lists that were already in the
// save are shown together: what is on him (bag.js), what he bought or was given (person.things [{n,k,p,q,at}]), and each car's trunk. Rules only, no three.js
// and no page (test-things.mjs). Prices are Empire City dollars.
import {ITEMS,nameOf} from './bag.js';import {shopItem,nameOf as pieceName,priceOf} from './homeShop.js';
export const RESALE=.5,ICON={style:'👔',gem:'💍',tech:'💻',sport:'🏀',toy:'🧸',book:'📖',home:'🏺',gift:'🎁',handgun:'🔫',long:'🔫',melee:'🏏',throw:'💨',bag:'🎒',gear:'🦺',item:'🩹',goods:'📦'};
const ONE={'Camel overcoat':'🧥','Navy field jacket':'🧥','Selvedge jeans':'👖','Merino knit':'🧶','Court Classic sneakers':'👟','High-top Empires':'👟','Suede runners':'👟','Steel dive watch':'⌚','Ruby pendant':'📿','Phone, 256 GB':'📱','Headphones':'🎧','Tablet':'📱','Football':'🏈','Tennis racket':'🎾','Dumbbell pair, 40 lb':'🏋️','Tin robot':'🤖','Letter blocks':'🔤','Board game: Empire!':'🎲','Maison Burrus cologne':'🧴','Leather holdall':'👜','Evening dress':'👗','Brass table lamp':'💡','Pair of cushions':'🛋','Rope-front cap':'🧢','Cabretta glove':'🧤'};
// what stands in a room when he puts it there (homeShop.js pieces). A piece taken out of a room keeps its own key
const PIECE={'Brass table lamp':'alamp','Glazed vase':'cvase','Pair of cushions':'pillows','Voltage laptop':'laptop'};
export const pieceOf=t=>t.key||PIECE[t.n]||null;
// each thing's own picture (goodsSheet.js, tools/city/goods_pics.py): by what it is called, or by what it is
const SHOT={'Camel overcoat':'overcoat','Navy field jacket':'jacket','Selvedge jeans':'jeans','Merino knit':'knit','Court Classic sneakers':'sneakers','High-top Empires':'hightops','Suede runners':'runners','Steel dive watch':'watch','Ruby pendant':'pendant','Emerald ring':'emerald','Gold signet ring':'signet','Phone, 256 GB':'phone','Headphones':'headphones','Tablet':'tablet','Voltage laptop':'laptop','Basketball':'basketball','Football':'football','Tennis racket':'racket','Dumbbell pair, 40 lb':'dumbbells','Tin robot':'robot','Letter blocks':'blocks','Teddy bear':'teddy','Board game: Empire!':'game','Maison Burrus cologne':'cologne','Leather holdall':'holdall','Dress shirt':'shirt','Evening dress':'dress','Brass table lamp':'lamp','Glazed vase':'vase','Pair of cushions':'cushions','Rope-front cap':'cap','Cabretta glove':'glove','Club polo shirt':'polo','Dozen balls, club crest':'balls','Leather stand bag':'standbag','Forged irons, set of seven':'irons','Persimmon driver':'driver','Crowns, a history':'crowns','The Long Road':'longroad','Night City, a thriller':'nightcity',
  a_vest:'vest',a_med:'medkit',a_mask:'mask',b_duffel:'duffel',b_pack:'backpack',o_cash:'cash',o_jewels:'jewels',s_cigarette:'cigarettes',s_cigar:'cigars',p_weed:'weed',p_cocaine:'powder',p_meth:'shards',p_pills:'pills',p_lsd:'tabs',p_mushrooms:'mushrooms',t_smoke:'smoke',t_flash:'flash'};
export const shotOf=(name,id)=>SHOT[id]||SHOT[name]||id||null;
export const PAGES={'Crowns, a history':412,'The Long Road':296,'Night City, a thriller':348};
export const iconOf=t=>ONE[t.n]||(t.key&&(shopItem(t.key)||{}).icon)||ICON[t.k]||'📦';
export const listOf=p=>p?(Array.isArray(p.things)?p.things:(p.things=[])):[];
const same=(a,b)=>a.n===b.n&&(a.key||'')===(b.key||'')&&(a.dye||'')===(b.dye||'')&&!a.page&&!b.page;
export function add(p,t,now=0){const L=listOf(p),had=L.find(q=>same(q,t));if(had)had.q=(had.q||1)+1;else L.push({...t,q:1,at:now});return true;}
// one of them out of his things (the whole stack stays when there are more); the piece as it was, or null
export function takeOne(p,i){const L=listOf(p),t=L[i];if(!t)return null;const o={...t,q:1};if((t.q||1)>1)t.q--;else L.splice(i,1);return o;}
export const worth=t=>Math.max(1,Math.round((t.p||0)*RESALE));
export const useOf=t=>PAGES[t.n]?(t.page>=PAGES[t.n]?'Read it again':t.page?`Read on (page ${t.page} of ${PAGES[t.n]})`:'Read it'):t.n==='Maison Burrus cologne'?'Put some on':null;
// a sitting with a book: how far he gets, a little cleverer for it, more when he finishes. The page is kept on that copy
export function read(p,i,pages=40){const L=listOf(p),t=L[i],N=t&&PAGES[t.n];if(!N)return null;let b=t;if((t.q||1)>1){t.q--;b={...t,q:1};L.push(b);}if(b.page>=N)b.page=0;b.page=Math.min(N,(b.page||0)+pages);const done=b.page>=N;return {page:b.page,of:N,done,logic:done?.35:.08};}
// ---- a present: how they take it. rel {friend,romance}, seed = who they are (their taste never changes), again = how many they have had from him today
const TASTE=['style','gem','tech','sport','toy','book','home','gift'];
export function giftFor(t,rel,seed,{kid=false,again=0}={}){const kind=TASTE.includes(t.k)?t.k:'home',h=(n)=>{let x=(seed*2654435761+n*40503)>>>0;x^=x>>>15;x=Math.imul(x,2246822519)>>>0;return ((x^(x>>>13))>>>0)/4294967296;},love=kid?'toy':TASTE[Math.floor(h(1)*TASTE.length)],cool=kid?'gem':TASTE[Math.floor(h(2)*TASTE.length)],
    money=Math.min(5,Math.log10(1+(t.p||0))*1.7),near=(rel.friend||0)>=20||(rel.romance||0)>=15;
  let f=3+money*.8,say;if(kind===love){f*=2;say='Loved it';}else if(kind===cool){f*=.35;say='Took it, politely';}else say='Liked it';
  if(kind==='gem'&&!near){f=-3;say='That is too much from somebody they hardly know';}   // a ring from a stranger lands badly
  else f/=1+again*1.5;
  return {friend:Math.round(f),romance:f>0&&(rel.romance||0)>=15&&['gem','style','gift'].includes(kind)?Math.round(f*.5):0,say,love:kind===love,no:f<0};}
// furniture taken out of a room, as one of his things
export const fromPiece=p=>({n:pieceName(p.key),k:'home',p:priceOf(p.key),key:p.key,...(p.dye?{dye:p.dye}:{}),...(p.fit?{fit:p.fit}:{})});
// what is on him and in a trunk, by name
export const onHim=b=>[...['h1','h2','l1','l2','m'].filter(k=>b.on[k]).map(k=>({e:b.on[k],at:k})),...b.items.map((e,i)=>({e,at:i}))].map(o=>({...o,name:nameOf(o.e),icon:ICON[(ITEMS[o.e.id]||{}).type]||'📦'}));
