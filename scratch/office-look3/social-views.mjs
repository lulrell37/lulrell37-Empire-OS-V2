// node social-views.mjs [persona] [keys…] : stills of social actions acted out on both bodies (side view, office floor), for checking
// the gestures by eye. ?q=low, 800x450, one page. Writes out/social-<persona>-<key>.png
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
const who=process.argv[2]||'selene',KEYS=process.argv.slice(3).length?process.argv.slice(3):['hug','kiss','highfive','wave','flirt','slowdance','propose','fight','joke','dance','fistbump','argue'];
fs.mkdirSync('out',{recursive:true});const b=await launch({w:800,h:450,port:9489});
await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=11&capture=1');
await b.ev(`(()=>{const g=window.__game;g.pause(true);g.setMode('office');document.querySelectorAll('.hud').forEach(e=>e.style.display='none');return 1})()`);
for(const k of KEYS){
  await b.ev(`(async()=>{const g=window.__game,a=g.AI['${who}'];const o={x:(${process.env.SX||0}||g.office.elev.x-3),z:(${process.env.SZ||0}||g.office.elev.z)};a.state='idle';a.wait=99;a.sit=false;a.path=null;a.x=o.x;a.z=o.z;a.yaw=0;a.gesture=null;
    g.P.x=a.x;g.P.z=a.z+1.6;g.P.path=null;g.P.gesture=null;g.P.act=null;g.closeDialogue();g.talkToPersona('${who}');for(let i=0;i<60&&!g.dlg;i++)g.step(.1);
    const rel=g.life.rel('${who}');Object.assign(rel,{friend:'${k}'==='fight'?-40:90,romance:95,partner:true,engaged:false,lastArgue:true,recent:[]});const R=Math.random;Math.random=()=>0;
    g.socialAct({id:'${who}',name:'x',real:true,persona:'${who}',ent:a,kind:'persona'},'${k}');Math.random=R;for(let i=0;i<14;i++)g.step(.1);
    const f=g.office.figs['${who}'];if(f.userData.rigged)f.userData.rigged.lod(1);for(let i=0;i<4;i++)g.step(.05);
    await new Promise(r=>setTimeout(r,${process.env.WAIT||300}));g.step(.02);
    const mx=(a.x+g.P.x)/2,mz=(a.z+g.P.z)/2,dx=g.P.x-a.x,dz=g.P.z-a.z,L=Math.hypot(dx,dz)||1,nx=-dz/L,nz=dx/L,y=g.P.y;
    g.scene.traverse(o=>{if(o.isSprite)o.visible=false;});document.getElementById('dlg').style.display='none';g.render(.016,true);const side=${process.env.SIDE||1};g.camera.position.set(mx+nx*2.8*side,y+1.35,mz+nz*2.8*side);g.camera.lookAt(mx,y+.95,mz);g.camera.fov=50;g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);return 1})()`);
  await b.shot(`out/social-${who}-${k}.png`);console.log(k,b.errors.length?b.errors[0].slice(0,200):'ok');}
b.close();process.exit(0);
