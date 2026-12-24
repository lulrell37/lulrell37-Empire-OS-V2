// node land-profile.mjs : the height every 2 m along the Canyon Bridge and its landing lane, as the car meets it
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:320,h:180,port:9485});if(!await b.open(pageUrl()+'?q=low&capture=1&t=12'))throw new Error(b.errors.join('|'));
const code=()=>{const g=window.__game,H=g.HERE,n=g.nav||g.world.nav,w=g.WAYS.find(w=>w.air),L=[[-986,-1130],[-987,-1140],...w.pts.map(p=>[p.x,p.z]),...g.LANES[g.LANES.length-1].map(p=>[p[0],p[2]])],o=[];H.y=99;H.y=g.groundY(...L[0]);let last=null;
  for(let i=1;i<L.length;i++){const [a,b]=L[i-1],[c,d]=L[i],m=Math.max(1,Math.round(Math.hypot(c-a,d-b)));for(let k=0;k<m;k++){const x=a+(c-a)*k/m,z=b+(d-b)*k/m,y=g.groundY(x,z);H.y=y;const f=n.free(x,z);if(last==null||Math.abs(y-last)>.35||!f||o.length%1===0&&k===0&&i%6===0)o.push([+x.toFixed(0),+z.toFixed(1),+y.toFixed(2),f?'':'SHUT'].join(' '));last=y;}}
  return w.pts[0].h.toFixed(2)+' '+w.pts.map(p=>p.open?1:0).join('')+'\n'+o.join('\n');};
console.log(await b.ev('('+code+')()'));b.close();process.exit(0);
