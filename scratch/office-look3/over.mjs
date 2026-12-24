// node over.mjs [x0 z0 x1 z1 out] : the whole land from straight above, every area shown at once (to see what lies between the places)
import {launch,pageUrl} from './lib.mjs';import {writeFileSync} from 'fs';const [x0,z0,x1,z1]=process.argv.slice(2,6).map(Number),W=900,H=Math.round(900*(z1-z0)/(x1-x0));const b=await launch({w:W,h:Math.min(1100,H),port:9483});
if(!await b.open(pageUrl()+'?q=low&capture=1&t=12'))throw new Error(b.errors.join('|'));
console.log(await b.ev(`(async()=>{const g=window.__game,S=g.scene;g.pause(true);for(let i=0;i<20;i++){g.step(.1);await new Promise(r=>setTimeout(r,30));}
 S.traverse(o=>{if(o.userData&&o.userData.isAreaSub)o.visible=true;});S.fog.density=0;const C=g.camera.clone(),O=new (Object.getPrototypeOf(Object.getPrototypeOf(g.camera)).constructor)();
 const w=${x1-x0},h=${z1-z0};O.position.set(${(x0+x1)/2},900,${(z0+z1)/2});O.up.set(0,0,-1);O.lookAt(${(x0+x1)/2},0,${(z0+z1)/2});O.updateMatrixWorld(true);O.projectionMatrix.makeOrthographic(-w/2,w/2,h/2,-h/2,1,1600);O.projectionMatrixInverse.copy(O.projectionMatrix).invert();O.layers.enableAll();O.isOrthographicCamera=true;
 g.renderer.shadowMap.enabled=false;g.renderer.setRenderTarget(null);g.renderer.render(S,O);const u=g.renderer.domElement.toDataURL('image/jpeg',.85);window.__u=u;return u.length;})()`));
writeFileSync(process.argv[6]||'out/over.jpg',Buffer.from((await b.ev('window.__u')).split(',')[1],'base64'));b.close();process.exit(0);
