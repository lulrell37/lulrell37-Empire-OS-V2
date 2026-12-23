// Chess, all of it: castling, en passant, promotion, check, mate, stalemate, bare kings, the fifty-move rule and threefold repetition. Doom looks ahead
// (alpha-beta) in slices, so the picture never stops while he thinks. No drawing here (doomPlay.js); checked by test-chess.mjs.
// A board is 64 letters, a8 first: PNBRQK white, pnbrqk black, '.' empty. Square = row*8+file.
const START='rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';
const white=c=>c>='A'&&c<='Z',N=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]],B=[[-1,-1],[-1,1],[1,-1],[1,1]],R=[[-1,0],[1,0],[0,-1],[0,1]],K=[...B,...R];
const RAYS={b:B,r:R,q:K};
export const start=()=>({b:START.split(''),w:true,c:'KQkq',ep:-1,half:0});
export const name=s=>'abcdefgh'[s&7]+(8-(s>>3));
export const side=c=>c==='.'?null:white(c)?'w':'b';
export function attacked(b,s,byWhite){const r=s>>3,f=s&7,is=(q,k)=>q===(byWhite?k.toUpperCase():k),at=(y,x)=>y<0||y>7||x<0||x>7?'':b[y*8+x],d=byWhite?1:-1;
  if(is(at(r+d,f-1),'p')||is(at(r+d,f+1),'p'))return true;for(const [y,x] of N)if(is(at(r+y,f+x),'n'))return true;for(const [y,x] of K)if(is(at(r+y,f+x),'k'))return true;
  for(const [y,x] of K){const diag=y&&x;for(let i=1;i<8;i++){const q=at(r+y*i,f+x*i);if(!q)break;if(q==='.')continue;if(is(q,'q')||is(q,diag?'b':'r'))return true;break;}}return false;}
export const inCheck=(g,w=g.w)=>{const k=g.b.indexOf(w?'K':'k');return k>=0&&attacked(g.b,k,!w);};
// m: {f,t,p (promote to),e (en passant),k (castles)}
function pseudo(g,capsOnly){const L=[],b=g.b,w=g.w;for(let s=0;s<64;s++){const c=b[s];if(c==='.'||white(c)!==w)continue;const r=s>>3,f=s&7,k=c.toLowerCase();
    const add=(y,x)=>{if(y<0||y>7||x<0||x>7)return false;const t=y*8+x,q=b[t];if(q!=='.'){if(white(q)!==w)L.push({f:s,t});return false;}if(!capsOnly)L.push({f:s,t});return true;};
    if(k==='p'){const d=w?-1:1,last=w?0:7,go=(t,o)=>{if(t>>3===last)for(const p of ['q','r','b','n'])L.push({f:s,t,p,...o});else L.push({f:s,t,...o});};const y=r+d;
      if(b[y*8+f]==='.'&&(!capsOnly||y===last)){go(y*8+f);if(r===(w?6:1)&&b[(y+d)*8+f]==='.'&&!capsOnly)L.push({f:s,t:(y+d)*8+f});}
      for(const x of [f-1,f+1])if(x>=0&&x<8){const t=y*8+x,q=b[t];if(q!=='.'&&white(q)!==w)go(t);else if(t===g.ep)L.push({f:s,t,e:true});}}
    else if(k==='n')for(const [y,x] of N)add(r+y,f+x);else if(k==='k'){for(const [y,x] of K)add(r+y,f+x);
      if(!capsOnly){const h=w?56:0;if(s===h+4&&!attacked(b,s,!w)){if(g.c.includes(w?'K':'k')&&b[h+5]==='.'&&b[h+6]==='.'&&b[h+7]===(w?'R':'r')&&!attacked(b,h+5,!w))L.push({f:s,t:h+6,k:true});if(g.c.includes(w?'Q':'q')&&b[h+3]==='.'&&b[h+2]==='.'&&b[h+1]==='.'&&b[h]===(w?'R':'r')&&!attacked(b,h+3,!w))L.push({f:s,t:h+2,k:true});}}}
    else for(const [y,x] of RAYS[k])for(let i=1;add(r+y*i,f+x*i);i++);}return L;}
export function play(g,m){const b=g.b.slice(),c=b[m.f],pawn=c==='P'||c==='p',took=b[m.t]!=='.'||m.e;b[m.t]=m.p?(g.w?m.p.toUpperCase():m.p):c;b[m.f]='.';if(m.e)b[m.t+(g.w?8:-8)]='.';
  if(m.k){const h=m.t&56;if((m.t&7)===6){b[h+5]=b[h+7];b[h+7]='.';}else{b[h+3]=b[h];b[h]='.';}}
  let q=g.c;const drop=x=>{q=q.replace(x,'');};if(c==='K'){drop('K');drop('Q');}if(c==='k'){drop('k');drop('q');}for(const s of [m.f,m.t]){if(s===63)drop('K');if(s===56)drop('Q');if(s===7)drop('k');if(s===0)drop('q');}
  return {b,w:!g.w,c:q,ep:pawn&&Math.abs(m.t-m.f)===16?(m.t+m.f)/2:-1,half:pawn||took?0:g.half+1};}
export function moves(g,capsOnly=false){return pseudo(g,capsOnly).filter(m=>!inCheck(play(g,m),g.w));}
export const key=g=>g.b.join('')+g.w+g.c+(g.ep>=0?g.ep&7:'');
const bare=b=>{const p=b.filter(c=>c!=='.'&&c!=='K'&&c!=='k');return !p.length||p.length===1&&/[bn]/i.test(p[0]);};
// null while it goes on, else {why, win: 'w' | 'b' | null}
export function over(g,seen={}){if(!moves(g).length)return inCheck(g)?{why:'mate',win:g.w?'b':'w'}:{why:'stalemate',win:null};if(bare(g.b))return {why:'bare kings',win:null};if(g.half>=100)return {why:'fifty moves',win:null};if((seen[key(g)]||0)>=3)return {why:'repetition',win:null};return null;}
// ---- what a position is worth to the side to move, in hundredths of a pawn
const V={p:100,n:320,b:330,r:500,q:900,k:0};
function pst(k,r,f,late){const c=3.5-Math.abs(f-3.5),m=3.5-Math.abs(r-3.5);   // r counted from its own back row (0) upward
  if(k==='p')return r*r*(late?3.2:1.3)+(c>2.4&&r>1&&r<5?14:0)-(c>2.4&&r===1?12:0);if(k==='n')return (c+m)*8-30-(r===0?10:0);if(k==='b')return (c+m)*4-6-(r===0?10:0);if(k==='r')return (r===6?18:0)+(c>2?5:0);if(k==='q')return (c+m)*(late?4:1.2)-(r>1&&!late?6:0);
  return late?(c+m)*9-30:(r===0?((f===6||f===2||f===1)?28:f===4?0:4):-26*r);}
export function value(g){let v=0,mat=0;for(const c of g.b)if(c!=='.'&&!/[pk]/i.test(c))mat+=V[c.toLowerCase()];const late=mat<2700;for(let s=0;s<64;s++){const c=g.b[s];if(c==='.')continue;const w=white(c),k=c.toLowerCase(),x=V[k]+pst(k,w?7-(s>>3):s>>3,s&7,late);v+=w===g.w?x:-x;}return v;}
const guess=(g,m)=>{const v=g.b[m.t];return (v!=='.'?10*V[v.toLowerCase()]-V[g.b[m.f].toLowerCase()]+1000:0)+(m.p?V[m.p]:0);};
function* quiet(g,a,z,d,C){C.n++;if(!(C.n&511))yield;const s=value(g);if(s>=z||d<=0)return Math.max(s,a>s?s:s);if(s>a)a=s;let best=s;for(const m of pseudo(g,true).sort((p,q)=>guess(g,q)-guess(g,p))){const n=play(g,m);if(inCheck(n,g.w))continue;const v=-(yield* quiet(n,-z,-a,d-1,C));if(v>best)best=v;if(v>a)a=v;if(a>=z)break;}return best;}
function* look(g,d,a,z,ply,C){if(d<=0)return yield* quiet(g,a,z,5,C);C.n++;if(!(C.n&511))yield;let best=-1e9,any=false;for(const m of pseudo(g).sort((p,q)=>guess(g,q)-guess(g,p))){const n=play(g,m);if(inCheck(n,g.w))continue;any=true;const v=-(yield* look(n,d-1,-z,-a,ply+1,C));if(v>best)best=v;if(v>a)a=v;if(a>=z)break;}
  if(!any)return inCheck(g)?-90000+ply:0;if(g.half>=100)return 0;return best;}
// his thinking, a slice at a time: const t=think(g,{depth}); then t.next(ms) until it returns a move. slip = how far below his best he may play (an easier game)
export function think(g,{depth=3,slip=0,rnd=Math.random,seen={}}={}){const C={n:0};let done=null;
  const it=(function*(){let L=moves(g).map(m=>({m,v:guess(g,m)}));if(!L.length)return null;for(let d=1;d<=depth;d++){L.sort((p,q)=>q.v-p.v);let a=-1e9;for(const o of L){const n=play(g,o.m),t=-(yield* look(n,d-1,-1e9,-(a-slip-25),1,C));o.v=t-(seen[key(n)]?40*seen[key(n)]:0);if(o.v>a)a=o.v;yield;}}
    L.sort((p,q)=>q.v-p.v);const top=L.filter(o=>o.v>=L[0].v-slip-6);return top[Math.floor(rnd()*top.length)].m;})();
  return {get nodes(){return C.n;},next(ms=6){if(done)return done.move;const t=performance.now();do{const r=it.next();if(r.done){done={move:r.value};return r.value;}}while(performance.now()-t<ms);return undefined;}};}
// the move in words: "knight takes f6", "castles", "pawn to d4"
const WORD={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
export function words(g,m){const k=g.b[m.f].toLowerCase(),n=play(g,m);let s=m.k?((m.t&7)===6?'castles':'castles long'):`${WORD[k]} ${g.b[m.t]!=='.'||m.e?'takes':'to'} ${name(m.t)}`;if(m.p)s+=`, a ${WORD[m.p]}`;if(inCheck(n))s+=moves(n).length?', check':', mate';return s;}
