// A computer runs the city with everything in it (owner, 2026-12-30: "can we put everything back into the game since … it runs smooth on a PC?"). What was cut on 2026-12-28 for lag
// (the 30 m reach, the 300 m places, the 22 m circle, no grass blades, half the traffic, the lighter signals and yards, the plain hills and sea from afar) stays cut only on a phone or a tablet.
// ?all=1 = everything, ?all=0 = the lighter city, on any device. ?q=low (the app's light mode) is always the lighter one unless ?all=1 is asked for.
const Q=typeof location!=='undefined'?new URLSearchParams(location.search):new URLSearchParams();
export function isComputer(n=typeof navigator!=='undefined'?navigator:null){if(!n)return false;const u=n.userAgent||'';return !/Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|CrOS.*Mobile/i.test(u)&&!(/Macintosh/.test(u)&&n.maxTouchPoints>1);}   // an iPad says it is a Mac
export const FULL=Q.has('all')?Q.get('all')!=='0':Q.get('q')!=='low'&&isComputer();
