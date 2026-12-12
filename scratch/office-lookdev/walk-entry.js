import*as THREE from 'three';
import{buildCity}from '../../src/screens/EmpireCityScreen.js';
import{makeHoloUniforms}from '../../src/screens/command/holoMaterial.js';
import{CityGame}from '../../src/screens/cityGame.js';
import{placeById}from '../../src/game/places.js';
(async()=>{try{
 const canvas=document.getElementById('c');const r=new THREE.WebGLRenderer({canvas,antialias:true});r.setSize(1280,720,false);
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x0a0c12);const cam=new THREE.PerspectiveCamera(46,1280/720,0.1,340);
 scene.add(new THREE.AmbientLight(0xffffff,0.92));scene.add(new THREE.HemisphereLight(0xF3E3BE,0x1a1206,0.62));
 const kl=new THREE.DirectionalLight(0xfff2d8,1.5);kl.position.set(9,14,7);scene.add(kl);
 const city=buildCity(makeHoloUniforms());scene.add(city.pivot);
 const game=new CityGame(city.pivot,()=>{});window.__game=game;
 // look at a place from outside, or follow the player
 window.__view=(x,z,rad,height,ang,under)=>{const y0=under?-60:0;cam.position.set(x+Math.sin(ang)*rad,y0+height,z+Math.cos(ang)*rad);cam.lookAt(x,y0+1.5,z);};
 window.__step=(sec)=>{for(let i=0;i<Math.round(sec/0.05);i++)game.update(0.05);};
 window.__render=()=>{r.render(scene,cam);return r.info.render.calls;};
 window.__place=(id)=>placeById(id).at;
 window.__done=true;
}catch(e){window.__err=String(e&&e.stack||e);window.__done=true;}})();
