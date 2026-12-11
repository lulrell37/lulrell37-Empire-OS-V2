// The small chat bubble that pops up BESIDE a persona (Mr. Burrus, 2026-12-11 11:55 AM): the persona stays where they are on
// screen, the world stays visible behind, and the bubble holds the full conversation (scrollable, typeable) with a button to
// that persona's activity. Same for every persona. Pure placement maths so it can be tested without a screen.
export const BUBBLE={w:290,h:330,gap:14,margin:8};
// anchor = the persona's projected screen position {x,y} (head height); screen = {w,h}; returns the bubble's rect + which side
export const MIN_W=170;
export function placeBubble(anchor,screen,size=BUBBLE){
  const h=Math.min(size.h,screen.h-2*size.margin);
  const ax=Number.isFinite(anchor&&anchor.x)?anchor.x:screen.w/2,ay=Number.isFinite(anchor&&anchor.y)?anchor.y:screen.h/2;
  // beside the persona: the roomier side, as wide as that side allows (never narrower than MIN_W)
  const right=screen.w-ax-size.gap-size.margin,left=ax-size.gap-size.margin;
  const side=right>=left?'right':'left';
  const w=Math.min(size.w,Math.max(MIN_W,side==='right'?right:left),screen.w-2*size.margin);
  let x=side==='right'?ax+size.gap:ax-size.gap-w;
  x=Math.max(size.margin,Math.min(screen.w-w-size.margin,x));
  let y=ay-h*0.35;
  y=Math.max(size.margin,Math.min(screen.h-h-size.margin,y));
  return{x,y,w,h,side,tail:{y:Math.max(14,Math.min(h-14,ay-y))}};
}
export function bubbleMessages(list,limit=200){
  const arr=(Array.isArray(list)?list:[]).filter(m=>m&&(m.role==='user'||m.role==='assistant')&&typeof m.content==='string'&&m.content.trim());
  return arr.slice(-limit).map(m=>({id:m.id,role:m.role,text:m.content.trim()}));
}
