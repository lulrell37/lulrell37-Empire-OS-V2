// A.R.A.'s own desk: an executive L-shaped walnut desk with drawer pedestals, two monitors that face
// HER, a credenza behind the chair, a rug and trim in her colour (persona.color from personas.js, never a
// hard-coded hex). Pure three.js, no Expo imports, so the Chrome look-dev harness and the Node tests load it.
// Local frame: the group sits at the desk record's x/z and is turned by its facing; +Z is toward the
// desk (the visitor side), she sits at -Z looking +Z, so screens face -Z.
import*as THREE from 'three';

const WALNUT=0x4a3324,WALNUT_DARK=0x34241a,STEEL=0x15181c,TOP_Y=0.76;
function std(color,o={}){return new THREE.MeshStandardMaterial({color:new THREE.Color(color),roughness:0.5,metalness:0.08,...o});}
function glow(color,i=1.5){return new THREE.MeshStandardMaterial({color:new THREE.Color(color),emissive:new THREE.Color(color),emissiveIntensity:i,roughness:0.4,toneMapped:false});}
function box(w,h,d,x,y,z,mat,name){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);if(name)m.name=name;return m;}

export const EXEC_TOP_Y=TOP_Y;
export function buildExecutiveDesk(d,color){
  const g=new THREE.Group();
  g.name='execDesk';g.userData.dressed='execDesk';
  g.position.set(d.x,0,d.z);g.rotation.y=d.facing;
  const wood=std(WALNUT,{roughness:0.42}),dark=std(WALNUT_DARK,{roughness:0.5});
  // L: main top + a return on the right, both on pedestals/panels
  g.add(box(2.5,0.07,1.05,0,TOP_Y-0.035,0.75,wood,'execTop'));
  g.add(box(0.8,0.07,1.575,1.65,TOP_Y-0.035,0.49,wood,'execReturn'));
  g.add(box(0.55,0.69,0.9,-0.95,0.345,0.75,dark,'execPedestal'));
  g.add(box(0.55,0.69,0.9,0.95,0.345,0.75,dark,'execPedestal'));
  g.add(box(0.05,0.69,1.45,2.0,0.345,0.49,dark,'execPanel'));
  g.add(box(0.05,0.69,1.45,1.3,0.345,0.49,dark,'execPanel'));
  g.add(box(1.3,0.5,0.03,0,0.5,1.2,dark,'execModesty'));
  // trim and nameplate in her colour
  g.add(box(2.5,0.02,0.02,0,TOP_Y-0.07,1.285,glow(color,1.6),'execTrim'));
  g.add(box(0.8,0.02,0.02,1.65,TOP_Y-0.07,1.285,glow(color,1.6),'execTrim'));
  g.add(box(0.42,0.08,0.05,0,TOP_Y+0.04,1.14,std(color,{roughness:0.35}),'execNameplate'));
  const mug=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.035,0.08,12),std(color));mug.position.set(-0.85,TOP_Y+0.04,0.95);mug.name='execMug';g.add(mug);
  // two monitors on the main top, screens toward her (-Z)
  for(const sx of[-0.45,0.45]){
    g.add(box(0.62,0.38,0.03,sx,TOP_Y+0.3,0.82,std(STEEL),'execMonitor'));
    g.add(box(0.06,0.2,0.05,sx,TOP_Y+0.1,0.82,std(STEEL),'execMonitorStand'));
    const scr=new THREE.Mesh(new THREE.PlaneGeometry(0.56,0.32),glow(color,1.2));
    scr.position.set(sx,TOP_Y+0.3,0.82-0.017);scr.rotation.y=Math.PI;scr.name='execScreen';g.add(scr);
  }
  // credenza behind her chair
  g.add(box(2.4,0.75,0.5,0,0.375,-1.35,wood,'execCredenza'));
  g.add(box(2.4,0.02,0.02,0,0.78,-1.09,glow(color,1.4),'execCredenzaTrim'));
  // rug under the whole set in a dark tint of her colour
  const rugC=new THREE.Color(color).multiplyScalar(0.28);
  const rug=new THREE.Mesh(new THREE.PlaneGeometry(4.0,3.2),std(rugC,{roughness:0.95,metalness:0}));
  rug.rotation.x=-Math.PI/2;rug.position.set(0.5,0.012,0.0);rug.name='execRug';g.add(rug);
  g.userData.accent=color;
  g.userData.topY=TOP_Y;
  return g;
}
