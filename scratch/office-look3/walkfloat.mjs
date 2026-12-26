// lowest point of each foot over a stride, frame by frame: A.R.A. and a plain woman and man from the base, in the walk and the run
process.env.TEXMAX='128';const {launch,pageUrl}=await import('./lib.mjs');const b=await launch({w:320,h:200,port:9599});
try{await b.open(pageUrl()+'?q=low&t=14&capture=1&stream=1&people=0');
console.log(await b.ev(`(async()=>{const g=window.__game,T=g.THREE;g.pause(true);const f=g.office.figs.ara,A=f.userData.rigged,out={};
const SB=A.constructor,mk=async(sex)=>{const s=JSON.parse(JSON.stringify(A.spec));s.id='sim-test-'+sex;delete s.look.person;s.look.sex=sex;s.look.shape={};s.look.hair={id:'none'};s.look.clothes={};s.who&&(delete s.who.stance);const q=new SB(s,A.anims,{casual:true});q.lodOnly=true;await q.init();return q;};
const L={ara:A};for(const s of ['f','m'])try{L[s]=await mk(s);}catch(e){out[s]=e.message;}
for(const k in L){const B=L[k],m=Object.values(B.models)[0],h=m.human;out[k]={hip:h.hip,arm:h.arm.position.y,ref:B._refHip};const set=p=>B.setPose?B.setPose(p,.05):f.userData.setPose(p,.05);
 for(const [n,p] of [['stand',{moving:false}],['walk',{moving:true,speed:2.4}],['run',{moving:true,speed:5.5}]]){for(let i=0;i<60;i++)set(p);const o=[],v=new T.Vector3(),ms=h.own.filter(x=>k==='ara'?/outfit/.test(x.name):x.name==='body');for(let i=0;i<24;i++){set(p);h.root.updateMatrixWorld(true);const base=B.group.getWorldPosition(new T.Vector3()).y;let lo=9;for(const x of ms){x.skeleton.update();const c=x.geometry.attributes.position.count;for(let j=0;j<c;j+=4){x.getVertexPosition(j,v);x.localToWorld(v);lo=Math.min(lo,v.y-base);}}o.push([+(lo*100).toFixed(1),+(h.B.pelvis.getWorldPosition(v).y-base).toFixed(3)]);}
  out[k][n]={low:Math.min(...o.map(q=>q[0])),lows:o.map(q=>q[0]).join(' '),hipMax:Math.max(...o.map(q=>q[1]))};}}
return JSON.stringify(out)})()`));}catch(e){console.log('ERR',e.message.slice(0,500));}finally{b.close();}process.exit(0);
