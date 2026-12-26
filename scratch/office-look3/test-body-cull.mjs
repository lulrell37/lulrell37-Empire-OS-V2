// People out of the picture aren't drawn: the picture has to be exactly the same as with everybody drawn, shadows included.
process.env.TEXMAX=process.env.TEXMAX||'64';const {launch,pageUrl}=await import('./lib.mjs');const b=await launch({w:320,h:180,port:9611});let bad=0;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+' '+x);if(!c)bad++;};
try{await b.open(pageUrl()+'?q=low&t=11&still=1&capture=1');
for(const where of (process.env.AT||'tower,city').split(',')){const r=await b.ev(`(async()=>{const g=window.__game,wait=ms=>new Promise(r=>setTimeout(r,ms));g.pause(false);g.act(${JSON.stringify(where)});for(let i=0;i<40;i++){g.step(.1);await wait(40);}g.pause(true);
const R=g.renderer,sk=[];g.scene.traverse(o=>{if(o.isSkinnedMesh&&o.userData.ball)sk.push(o);});const S=R.shadowMap.enabled;
const c=document.createElement('canvas');c.width=320;c.height=180;const x=c.getContext('2d',{willReadFrequently:true});
let n=0;const old=R.renderBufferDirect;R.renderBufferDirect=function(a,s,geo,m,o){if(o.isSkinnedMesh)n++;return old.apply(this,arguments);};
const shot=()=>{n=0;g.render(0,true);x.drawImage(R.domElement,0,0,320,180);return x.getImageData(0,0,320,180).data.slice();};
const out=[];for(let k=0;k<4;k++){g.cam.yaw=k*Math.PI/2;g.snapCam();for(const o of sk)o.frustumCulled=false;shot();const A=shot(),a=n,A2=shot();for(const o of sk)o.frustumCulled=true;const B=shot(),m=n;let d=0,d0=0;for(let i=0;i<A.length;i++){d=Math.max(d,Math.abs(A[i]-B[i]));d0=Math.max(d0,Math.abs(A[i]-A2[i]));}out.push([a,m,d,d0]);}
R.renderBufferDirect=old;return {bodies:sk.length,S,out};})()`,{timeout:150000});
  ok(where+': same picture, fewer drawn',r.bodies>0&&r.out.every(([a,m,d,d0])=>d<=Math.max(2,d0))&&r.out.some(([a,m])=>m<a),JSON.stringify(r));}
ok('no errors on the page',!b.errors||!b.errors.length,JSON.stringify(b.errors||[]).slice(0,300));
}catch(e){ok('ran',false,e.message.slice(0,500));}finally{b.close();}process.exit(bad?1:0);
