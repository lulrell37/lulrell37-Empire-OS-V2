// node office-shots.mjs [out dir] [shot,...]  -> renders the office FROM THIS SCENE (same code path as the clips): overview, each private office, the café.
// Serves scratch/office-look3/ over http so the model files load (assets/ comes from fetch-assets.mjs).
import {launch} from './lib.mjs';import http from 'http';import fs from 'fs';import path from 'path';
const OUT=process.argv[2]||'out/office',only=(process.argv[3]||'').split(',').filter(Boolean);fs.mkdirSync(OUT,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.gltf':'model/gltf+json','.glb':'model/gltf-binary','.bin':'application/octet-stream','.obj':'text/plain','.mtl':'text/plain'};
const root=path.resolve('.');const srv=http.createServer((req,res)=>{const p=path.join(root,decodeURIComponent(req.url.split('?')[0]));if(!p.startsWith(root)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.statusCode=404;return res.end();}res.setHeader('content-type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res);}).listen(8771);
const W=+process.env.W||1280,H=+process.env.H||720;
const b=await launch({w:W,h:H,port:9551});const E=b.ev;
const ok=await b.open('http://127.0.0.1:8771/dist/empire-look3.html?capture=1&t=14&still=1&q=high&assets=/assets/');
if(!ok){console.log('PAGE FAILED',b.errors.slice(0,3));process.exit(1);}
console.log('errors',b.errors.length,await E('window.__furnishErr||""'));
const info=JSON.parse(await E('JSON.stringify({used:window.__game.office.models.used.length,failed:window.__game.office.models.failed})'));console.log('models placed',info.used,'failed',info.failed);
await E(`(()=>{const g=window.__game;g.pause(true);g.setMode('office');g.P.x=300;g.P.z=-300;g.P.path=null;g.P.mode='office';for(const id of g.ORDER){const a=g.AI[id],s=g.office.seats[id];a.x=s.x;a.z=s.z;a.state='work';a.sit=true;a.path=null;a.wait=999;a.actT=999;}for(let i=0;i<8;i++)g.step(.1);return 1;})()`);
const shot=async(name,x,z,{dist=12,pitch=.8,yaw=0,y=1}={})=>{if(only.length&&!only.includes(name))return;await E(`(()=>{const g=window.__game,c=g.cam;c.tx=${x};c.tz=${z};c.ty=70.3+${y};c.sx=c.tx;c.sy=c.ty;c.sz=c.tz;c.dist=${dist};c.pitch=${pitch};c.yaw=${yaw};g.render(.1,true);return 1;})()`);await E('new Promise(r=>setTimeout(r,300))');await E('window.__game.render(.1,true);1');await b.shot(`${OUT}/${name}.png`);console.log('shot',name);};
await shot('overview',25,-26,{dist:30,pitch:1.05});
const rooms=JSON.parse(await E('JSON.stringify(window.__game.office.rooms.map(r=>({id:r.id,cx:r.cx,cz:r.cz})))'));
for(const r of rooms){if(r.id==='lobby'){await shot('lobby',r.cx+1,-32,{dist:11,pitch:.7});continue;}await shot(r.id,r.cx,r.cz+.4,{dist:r.id==='ara'?12.5:8.6,pitch:.92,yaw:.0});}
await shot('cafe',9.5,-26,{dist:10,pitch:.7,yaw:-.5});
await shot('lounge',41,-27,{dist:10,pitch:.7,yaw:.5});
fs.writeFileSync(OUT+'/models-used.json',await E('JSON.stringify(window.__game.office.models,null,1)'));
console.log('page errors',b.errors.slice(0,5));b.close();srv.close();process.exit(0);
