// node test-seasons.mjs : seasons and holidays follow the real calendar (owner 2026-12-17)
import {calendarOn,holidaysOf,seasonOf} from './src/seasons.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const at=(s)=>calendarOn(new Date(s+'T17:00:00Z'));
ok(at('2026-12-17').season==='winter','Dec 17 is winter');ok(at('2026-07-10').season==='summer','July is summer');ok(seasonOf(10)==='autumn'&&seasonOf(4)==='spring','Oct autumn, Apr spring');
ok(at('2026-12-25').today.some(h=>h.id==='christmas'),'Christmas on Dec 25');
ok(at('2026-12-17').decor.includes('xmas'),'Christmas decor is up on Dec 17');ok(!at('2026-11-20').decor.includes('xmas'),'not yet on Nov 20');
ok(at('2026-11-27').decor.includes('xmas'),'up the day after Thanksgiving 2026 (Nov 27)');
const th=holidaysOf(2026).find(h=>h.id==='thanksgiving');ok(th.m===11&&th.d===26,'Thanksgiving 2026 = Nov 26 (4th Thursday)');
const e=holidaysOf(2026).find(h=>h.id==='easter');ok(e.m===4&&e.d===5,'Easter 2026 = Apr 5');const e2=holidaysOf(2027).find(h=>h.id==='easter');ok(e2.m===3&&e2.d===28,'Easter 2027 = Mar 28');
ok(holidaysOf(2026).find(h=>h.id==='mlk').d===19,'MLK Day 2026 = Jan 19');ok(holidaysOf(2026).find(h=>h.id==='memorial').d===25,'Memorial Day 2026 = May 25');
ok(holidaysOf(2026).find(h=>h.id==='mothers').d===10,"Mother's Day 2026 = May 10");ok(holidaysOf(2026).find(h=>h.id==='labor').d===7,'Labor Day 2026 = Sep 7');
ok(at('2026-12-28').today.some(h=>h.id==='kwanzaa'),'Kwanzaa runs Dec 26 - Jan 1 (28th)');ok(at('2027-01-01').today.some(h=>h.id==='kwanzaa')&&at('2027-01-01').today.some(h=>h.id==='newyear'),"Jan 1: Kwanzaa's last day + New Year");
ok(at('2026-10-20').decor.includes('halloween'),'Halloween decor two weeks early');
const up=at('2026-12-17').upcoming;ok(up[0].id==='christmaseve'&&up[0].inDays===7,`next up: Christmas Eve in 7 days (${up[0].id} ${up[0].inDays})`);
ok(calendarOn(new Date('2026-12-18T03:30:00Z')).date.d===17,'Eastern time: 10:30 PM Dec 17 ET is still the 17th');
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
