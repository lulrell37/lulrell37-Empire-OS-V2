// THE OFFICE — replaces the old orb galaxy (OrbZoom.js) as what CommandScreen
// shows at view==='viz'. Two levels, same contract OrbZoom had:
//   'office' — the current floor's desks, everyone at their own doing
//              whatever they're doing (idle / busy / walking to talk).
//   'desk'   — walked up face-to-face with one persona; the chat composer
//              takes over from here (CommandScreen owns that, untouched).
// No memory-spiral level — dropped for now.
//
// Built on GLView + expo-three + three.js, the same stack as the city
// (EmpireCityScreen.js) and PersonaOrb.js — NOT OrbZoom's bespoke Animated/
// PanResponder math, which only existed because reanimated worklets crashed a
// much earlier 3D attempt at this screen. That risk doesn't apply here: this
// is plain GLView + three, already proven stable elsewhere in this app.
//
// The room geometry itself (officeRoom.js) is a separate, dependency-free
// module — it's also loaded directly by a dev-only Node preview script that
// rasters it to a PNG, so layout/framing/detail get checked against an actual
// render before shipping, not just eyeballed in code.
import React,{useRef,useState,useMemo,useCallback,useEffect,forwardRef,useImperativeHandle}from 'react';
import{View,Text,StyleSheet,TouchableOpacity}from 'react-native';
import{GLView}from 'expo-gl';
import{Renderer}from 'expo-three';
import*as THREE from 'three';
import{Gesture,GestureDetector}from 'react-native-gesture-handler';
import{getPersona,PERSONA_LIST}from '../../personas/personas';
import{desksForFloor,deskFor,floorForPersona,ROOM,ZONES}from './officeLayout';
import{buildRoom}from './officeRoom';
import{buildKitSkyline,driveCars}from '../kitCity';
import{loadKitScenes}from '../kitCityLoader';
import{createWanderer,tick as wanderTick,arrive as wanderArrive,hold as wanderHold,drop as wanderDrop}from '../../game/wander';
import{boardRows}from '../../game/officeBoard';
import{fetchWorkers}from '../../services/sentinel';
import{dressRoom,timeOfDay}from './officeProps';
import{loadOfficeProps}from './officePropsLoader';
import{preloadOfficeModel,preloadBodyModel,createOfficeCharacter,loadFaceTexture,yawToRotation,worldForward}from './officeCharacter';
import{disposeObject}from './holoMaterial';
import{pinchDolly,clampDolly,MIN_CAM_HEIGHT,lodTier,lodStride,activityById}from './officeRules';
import bodyTypes from '../../../assets/persona-faces/body-types.json';
import bodyModels from '../../../assets/persona-faces/body-models.json';

// Tapping a persona no longer flies the camera to them: they stay where they are on screen and a chat bubble opens beside
// them (owner, 2026-12-11). Flip to true to bring the face-to-face camera back.
const FACE_TO_FACE=false;
const DESK_CAM_OFFSET=new THREE.Vector3(0,1.55,2.1); // in front of a seated/standing character, roughly head height
// officeWorker.glb's rig measures 1.83 world units tall at scale 1 (verified
// directly, not assumed) — this brings every character to a consistent ~1.7
// human height regardless of their desk's size. A.R.A.'s desk is bigger
// (desk.scale in officeLayout.js), not her literally — a bigger desk, not a
// giant sitting at it.
const CHAR_SCALE=1.7/1.8287;
const OVERVIEW_VFOV=64; // a wide lens — this + fitOverview() is what makes "the whole floor, no swiping" possible

// Camera height + pull-back so the entire floor fits in frame on a portrait
// phone with no panning required — scaled off the room's own half-width
// (ROOM.halfW+1.5, a small margin) rather than a flat constant, so it stays
// right if the desk layout ever gets wider. The multipliers themselves
// (1.36 / 1.04) aren't derived from FOV trig — a pure top-down "fit the
// width" formula technically also satisfies "everyone's on screen" but wastes
// most of the frame on empty space above the room (checked, looked bad); these
// were calibrated against the dev-only preview raster to actually fill the
// screen at a natural-looking angle. Re-check with that script before
// changing OVERVIEW_VFOV or these numbers.
function fitOverview(){
  const base=ROOM.halfW+1.5;
  return{height:base*1.36,zBack:base*1.04};
}

// unreadPersonas/onLaunchGroup are accepted for parity with OrbZoom's old
// contract (an unread-reply dot per desk, multi-select group launch) but
// aren't wired into the visuals yet — a follow-up, not required for the
// office itself to work.
function OfficeSceneInner({personaId,color,active,vizRef,personaPics,unreadPersonas,busyPersonas,relayBusy,onPickPersona,onActivity,onLaunchGroup,onAnchor,onLeave,level='office',onLevelChange},ref){
  const[status,setStatus]=useState('loading');
  const[floor,setFloor]=useState(()=>floorForPersona(personaId));
  const[labels,setLabels]=useState([]); // office level: {id,name,color,x,y} per desk on screen right now
  const[boardRect,setBoardRect]=useState(null);
  const[boardData,setBoardData]=useState(boardRows([]));
  const[elevMenu,setElevMenu]=useState(false);
  const[ride,setRide]=useState(null);     // 'Going up…' while the elevator moves
  const onAnchorRef=useRef(onAnchor);
  useEffect(()=>{onAnchorRef.current=onAnchor;},[onAnchor]);
  const engine=useRef({
    floor,level,personaId,
    camDolly:0,startDolly:0, // pinch only — the base framing already fits everyone, no pan needed
    active:true,last:Date.now(),
    characters:{},          // id -> character (from officeCharacter.js), all 25, both floors
    roomsByFloor:{},        // floor -> {group,desks,deskWorld}
    relayTarget:null,       // persona id the current asker is mid-walk-to, or null
  }).current;
  const levelRef=useRef(level);
  const personaIdRef=useRef(personaId);
  const busyRef=useRef(busyPersonas);
  const onActivityRef=useRef(onActivity);
  useEffect(()=>{onActivityRef.current=onActivity;},[onActivity]);
  useEffect(()=>{levelRef.current=level;},[level]);
  useEffect(()=>{personaIdRef.current=personaId;},[personaId]);
  useEffect(()=>{busyRef.current=busyPersonas;},[busyPersonas]);
  useEffect(()=>{engine.floor=floor;},[floor,engine]);
  useEffect(()=>{engine.active=!!active;},[active,engine]);

  useImperativeHandle(ref,()=>({
    back(){
      if(levelRef.current==='desk'){onLevelChange?.('office');return true;}
      return false;
    },
  }),[onLevelChange]);

  const raycastAt=useCallback((x,y)=>{
    const{camera,raycaster,roomsByFloor,floor:f,vw,vh}=engine;
    if(!camera||!raycaster)return null;
    const room=roomsByFloor[f];
    if(!room)return null;
    raycaster.setFromCamera(new THREE.Vector2((x/vw)*2-1,-(y/vh)*2+1),camera);
    for(const hit of raycaster.intersectObject(room.group,true)){
      let o=hit.object;
      while(o){if(o.userData?.personaTarget)return o.userData.personaTarget;o=o.parent;}
    }
    return null;
  },[engine]);
  const raycastKey=useCallback((x,y,key)=>{
    const{camera,raycaster,roomsByFloor,floor:f,vw,vh}=engine;
    const room=roomsByFloor&&roomsByFloor[f];
    if(!camera||!raycaster||!room)return null;
    raycaster.setFromCamera(new THREE.Vector2((x/vw)*2-1,-(y/vh)*2+1),camera);
    for(const hit of raycaster.intersectObject(room.group,true)){
      let o=hit.object;
      while(o){if(o.userData&&o.userData[key]!=null)return o.userData[key];o=o.parent;}
    }
    return null;
  },[engine]);
  // where a screen point lands on the floor (y=0), clamped inside the glass
  const floorPoint=useCallback((x,y)=>{
    const{camera,raycaster,vw,vh}=engine;
    if(!camera||!raycaster)return null;
    raycaster.setFromCamera(new THREE.Vector2((x/vw)*2-1,-(y/vh)*2+1),camera);
    const p=new THREE.Vector3();
    if(!raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),p))return null;
    p.x=Math.max(-ROOM.halfW+0.8,Math.min(ROOM.halfW-0.8,p.x));p.z=Math.max(ROOM.backZ+1.2,Math.min(ROOM.frontZ-0.8,p.z));
    return p;
  },[engine]);
  const raycastActivity=useCallback((x,y)=>{
    const{camera,raycaster,roomsByFloor,floor:f,vw,vh}=engine;
    const room=roomsByFloor&&roomsByFloor[f];
    if(!camera||!raycaster||!room)return null;
    raycaster.setFromCamera(new THREE.Vector2((x/vw)*2-1,-(y/vh)*2+1),camera);
    for(const hit of raycaster.intersectObject(room.group,true)){
      let o=hit.object;
      while(o){if(o.userData?.activityTarget)return o.userData.activityTarget;o=o.parent;}
    }
    return null;
  },[engine]);

  // Office level has no pan — the whole floor already fits on screen by
  // design (fitOverview). Pinch still zooms in a bit for anyone who wants a
  // closer look; it's optional, not required to see everyone.
  const gesture=useMemo(()=>{
    const pinch=Gesture.Pinch().runOnJS(true)
      .onStart(()=>{engine.startDolly=engine.camDolly;})
      .onUpdate(e=>{
        if(levelRef.current!=='office')return;
        if(engine.activityFocus)return;
        engine.camDolly=pinchDolly(engine.startDolly,e.scale);
      });
    const tap=Gesture.Tap().runOnJS(true).maxDistance(14)
      .onEnd((e,ok)=>{
        if(!ok)return;
        if(levelRef.current==='desk'){ // the bubble is up: a tap on another persona switches to them, anywhere else leaves the bubble be
          const other=raycastAt(e.x,e.y);
          if(other&&other!==personaIdRef.current)onPickPersona?.(other);
          return;
        }
        const id=raycastAt(e.x,e.y);
        if(id){onPickPersona?.(id);return;}
        if(raycastKey(e.x,e.y,'elevatorTarget')!=null){setElevMenu(true);return;}
        const actId=raycastActivity(e.x,e.y);
        const act=actId&&activityById(actId);
        const spot=act&&engine.roomsByFloor[engine.floor]?.activitySpots?.find(sp=>sp.id===actId);
        if(spot){
          // pan the camera into the object, then open the matching function
          engine.activityFocus={spot,t:0,act};
        }
      });
    // press and hold a persona, then drag: they stand up, follow your finger and stay where you drop them for a moment
    const drag=Gesture.Pan().runOnJS(true).activateAfterLongPress(320)
      .onStart(e=>{
        if(levelRef.current!=='office')return;
        const id=raycastAt(e.x,e.y);
        const ch=id&&engine.characters[id];
        if(!ch)return;
        engine.drag={id};
        const w=engine.wander&&engine.wander[id];
        if(w)wanderHold(w);
        ch.halt?.();ch.setMood('standIdle');
      })
      .onUpdate(e=>{
        const d=engine.drag;if(!d)return;
        const ch=engine.characters[d.id];const pt=floorPoint(e.x,e.y);
        if(ch&&pt){ch.group.position.set(pt.x,0,pt.z);d.x=pt.x;d.z=pt.z;}
      })
      .onEnd(()=>{
        const d=engine.drag;engine.drag=null;if(!d)return;
        const w=engine.wander&&engine.wander[d.id];
        if(w&&d.x!=null)wanderDrop(w,d.x,d.z,6);else if(w){w.held=false;w.state='there';w.t=2;w.plan={stop:{kind:'dropped'},dwell:2,wait:20};}
      });
    return Gesture.Simultaneous(pinch,Gesture.Exclusive(drag,tap));
  },[engine,raycastAt,raycastActivity,raycastKey,floorPoint,onPickPersona]);

  // --- relay walk-over orchestration ------------------------------------
  // At most one relay target at a time in practice (CommandScreen awaits its
  // relay tags one at a time). The asker is whichever persona is currently
  // active in direct chat (personaId) — the main case this is for. If asker
  // and target aren't on the same floor there's no sensible "walk there", so
  // it's skipped (the target still shows busy at their own desk either way).
  useEffect(()=>{
    const targetId=relayBusy&&relayBusy.size?[...relayBusy][0]:null;
    if(targetId===engine.relayTarget)return;
    const prevTarget=engine.relayTarget;
    engine.relayTarget=targetId;
    const asker=engine.characters[personaId];
    const askerDesk=deskFor(personaId);
    if(!asker||!askerDesk)return;
    if(targetId){
      const targetDesk=deskFor(targetId);
      if(!targetDesk||targetDesk.floor!==askerDesk.floor)return; // different floor — skip the walk, just leave them seated
      const spot=new THREE.Vector3(targetDesk.x,0,targetDesk.z+1.3);
      asker.standUp(()=>asker.walkTo(spot,()=>asker.setMood('talk')));
    }else if(prevTarget){
      const home=new THREE.Vector3(askerDesk.x,0,askerDesk.z);
      asker.walkTo(home,()=>{asker.group.rotation.y=yawToRotation(askerDesk.facing,asker.forwardOffset);asker.sitDown();});
    }
  },[relayBusy,personaId,engine]);

  // --- desk-level (face-to-face) stand up / sit back down -----------------
  const prevLevelRef=useRef(level);
  useEffect(()=>{
    const was=prevLevelRef.current;
    prevLevelRef.current=level;
    if(was===level)return;
    const ch=engine.characters[personaId];
    if(!ch)return;
    if(level==='desk'&&engine.relayTarget!==personaId)ch.standUp?.();
    if(was==='desk'&&level==='office'&&!engine.relayTarget)ch.sitDown?.();
  },[level,personaId,engine]);

  useEffect(()=>{if(level!=='office'){setLabels([]);engine.activityFocus=null;}},[level,engine]);

  // the progress board on the wall reads the same job list the top strip used to show
  useEffect(()=>{
    if(!active)return;
    let dead=false;
    const pull=async()=>{try{const items=await fetchWorkers();if(!dead)setBoardData(boardRows(items));}catch{}};
    pull();const iv=setInterval(pull,12000);
    return()=>{dead=true;clearInterval(iv);};
  },[active]);

  // the elevator: pick a floor, or go down to the street (back to the city). It shows a short ride first.
  const rideTo=useCallback((dest)=>{
    setElevMenu(false);
    const label=dest==='street'?'Going down to the street…':`Going to floor ${dest}…`;
    setRide(label);
    setTimeout(()=>{
      setRide(null);
      if(dest==='street')onLeave?.();
      else{engine.camDolly=0;engine.activityFocus=null;setFloor(dest);}
    },dest==='street'?1500:1100);
  },[engine,onLeave]);

  const switchFloor=useCallback((f)=>{
    if(f===engine.floor)return;
    setFloor(f);
    engine.camDolly=0;
    engine.activityFocus=null;
  },[engine]);

  async function onContextCreate(gl){
    try{
      const glW=gl.drawingBufferWidth,glH=gl.drawingBufferHeight;
      const renderer=new Renderer({gl});renderer.debug.checkShaderErrors=false; // expo-gl returns undefined info logs; three .trim()s them and crashed the scene
      renderer.setSize(glW,glH);
      renderer.setClearColor(0x0d1114,1); // a hint of the world outside the windows, not a void

      const scene=new THREE.Scene();
      const camera=new THREE.PerspectiveCamera(OVERVIEW_VFOV,glW/glH,0.1,300);
      // A bright, daylit-office look — the ceiling panels and window glow
      // (both emissive) carry the "lit room" read; these just fill it in so
      // nothing goes fully black in the corners.
      const ambL=new THREE.AmbientLight(0xffffff,0.9);scene.add(ambL);
      scene.add(new THREE.HemisphereLight(0xBFE3F0,0x3b4652,0.65));
      const key=new THREE.DirectionalLight(0xfff6e6,1.15);key.position.set(4,9,6);scene.add(key);
      // time of day follows the real clock (officeProps.timeOfDay)
      {const t=timeOfDay(new Date().getHours()+new Date().getMinutes()/60);ambL.intensity=t.ambient;key.color.copy(t.keyColor);key.intensity=t.keyIntensity;scene.background=t.sky;}
      const fill=new THREE.DirectionalLight(0xBFE3F0,0.4);fill.position.set(-6,5,-8);scene.add(fill);

      Object.assign(engine,{renderer,scene,camera,raycaster:new THREE.Raycaster(),vw:glW,vh:glH,last:Date.now()});

      const tmpV=new THREE.Vector3();
      let lblAcc=0;
      const midZ=(ROOM.frontZ+ROOM.backZ)/2;

      await preloadOfficeModel();
      // Only load an alt body's ~15MB glb if some persona actually uses it.
      // One at a time (each is a ~20MB base64 string in flight — two at once
      // doubles the peak), and a failure only costs that body: its personas
      // fall back to the mannequin instead of the whole office failing to open.
      const neededBodyModels=[...new Set(Object.values(bodyModels))].filter(m=>m&&m!=='mannequin');
      const loadedBodyModels=new Set(['mannequin']);
      for(const m of neededBodyModels){
        try{await preloadBodyModel(m);loadedBodyModels.add(m);}
        catch(e){console.warn(`OFFICE: body model "${m}" failed to load, using mannequin`,e?.message||e);}
      }
      let officeProps={};
      try{officeProps=await loadOfficeProps();}catch(e){console.warn('OFFICE: props failed',e?.message||e);}
      const rooms={};
      [1,2].forEach(f=>{
        const room=buildRoom(f);
        try{dressRoom(room,officeProps);}catch(e){console.warn('OFFICE: dressing failed',e?.message||e);}
        room.group.visible=(f===engine.floor);
        scene.add(room.group);
        rooms[f]=room;
      });
      engine.roomsByFloor=rooms;
      // the city outside the windows: the same real-model kit city the home screen shows, seen from the tower
      try{
        const kit=await loadKitScenes();
        const night=timeOfDay(new Date().getHours()+new Date().getMinutes()/60).night>0.5;
        const sky=buildKitSkyline(kit,{night,cz:midZ,halfW:ROOM.halfW,halfD:(ROOM.frontZ-ROOM.backZ)/2});
        scene.add(sky.group);engine.skyline=sky;
      }catch(e){console.warn('OFFICE: city outside the windows failed',e?.message||e);}

      // One character per persona, both floors, created up front — cheap
      // (SkeletonUtils.clone shares buffers) and keeps floor-switching instant.
      PERSONA_LIST.forEach(p=>{
        const desk=deskFor(p.id);
        if(!desk)return;
        const ch=createOfficeCharacter({persona:p,bodyType:bodyTypes[p.id]||'average',bodyModel:loadedBodyModels.has(bodyModels[p.id])?bodyModels[p.id]:'mannequin'});
        ch.group.scale.setScalar(CHAR_SCALE);
        ch.group.position.set(desk.x,0,desk.z);
        ch.group.rotation.y=yawToRotation(desk.facing,ch.forwardOffset);
        rooms[desk.floor].group.add(ch.group);
        engine.characters[p.id]=ch;
        const pic=personaPics&&personaPics[p.id];
        if(pic)loadFaceTexture(p.id,pic).then(tex=>tex&&ch.setFaceTexture(tex));
      });
      // every persona goes on breaks by themselves (game/wander.js); the plan lives here, the walking in officeCharacter
      engine.wander={};
      PERSONA_LIST.forEach(p=>{
        const desk=deskFor(p.id);if(!desk)return;
        engine.wander[p.id]=createWanderer(p.id,desksForFloor(desk.floor).map(d=>d.id));
      });
      setStatus('ready');

      const animate=()=>{
        engine.raf=requestAnimationFrame(animate);
        const now=Date.now();
        const dt=Math.min(0.05,(now-engine.last)/1000);
        engine.last=now;
        if(!engine.active)return;
        engine.frame=(engine.frame||0)+1;

        // Only the on-screen floor's characters actually animate — the other
        // floor sits frozen until you switch to it.
        const room=engine.roomsByFloor[engine.floor];
        if(room){
          for(const id of Object.keys(engine.characters)){
            const desk=deskFor(id);
            if(!desk||desk.floor!==engine.floor)continue;
            const ch=engine.characters[id];
            const isFocus=levelRef.current==='desk'&&id===personaIdRef.current;
            // The current asker, once arrived at the target's desk, is holding
            // a deliberate 'talk' mood set by the relay effect above — the
            // generic busy/idle sync below must not stomp that.
            const isAskerMidRelay=(id===personaIdRef.current&&engine.relayTarget);
            if(isFocus){
              ch.setMood(vizRef&&vizRef.speaking?'talk':'standIdle');
            }else if(!isAskerMidRelay&&!ch.isTransitioning()){
              const w=engine.wander&&engine.wander[id];
              if(!w||w.state==='seated')ch.setMood(busyRef.current&&busyRef.current.has(id)?'busy':'idle');
              else if(!(engine.drag&&engine.drag.id===id))ch.setMood('standIdle');
            }
            // breaks: stand up, walk to the bar / lounge / whiteboard / a window / someone's door, stay a while, walk back, sit
            const wd=engine.wander&&engine.wander[id];
            if(wd&&!isFocus&&!isAskerMidRelay&&!(engine.drag&&engine.drag.id===id)&&!engine.relayTarget){
              const order=wanderTick(wd,dt,busyRef.current&&busyRef.current.has(id));
              if(order&&order.order==='walk'){
                const wp=new THREE.Vector3(desk.x+Math.sin(desk.facing)*1.9,0,desk.z+Math.cos(desk.facing)*1.9);
                const tgt=new THREE.Vector3(order.x,0,order.z);
                ch.standUp(()=>ch.walkTo(wp,()=>ch.walkTo(tgt,()=>{
                  const a=wanderArrive(wd,'stop');
                  if(a){
                    const st=a.stop;let yaw=0;
                    if(st.kind==='whiteboard')yaw=Math.PI;
                    else if(st.kind==='handoff'){const td=deskFor(st.to);if(td)yaw=Math.atan2(td.x-st.x,td.z-st.z);}
                    ch.group.rotation.y=yawToRotation(yaw,ch.forwardOffset);ch.setMood('standIdle');
                  }
                })));
              }else if(order&&order.order==='home'){
                const wp=new THREE.Vector3(desk.x+Math.sin(desk.facing)*1.9,0,desk.z+Math.cos(desk.facing)*1.9);
                const home=new THREE.Vector3(desk.x,0,desk.z);
                ch.walkTo(wp,()=>ch.walkTo(home,()=>{
                  ch.group.rotation.y=yawToRotation(desk.facing,ch.forwardOffset);
                  ch.sitDown(()=>wanderArrive(wd,'home'));
                }));
              }
            }
            // level of detail: far characters update less often (lighter shell)
            const tier=lodTier(camera.position.distanceTo(ch.group.position));
            const stride=lodStride(tier);
            engine.frame=(engine.frame||0);
            ch._lodAcc=(ch._lodAcc||0)+dt;
            if(stride===1||(engine.frame%stride)===0){ch.update(ch._lodAcc);ch._lodAcc=0;}
          }
        }

        // --- camera ---
        if(FACE_TO_FACE&&levelRef.current==='desk'){
          const ch=engine.characters[personaIdRef.current];
          if(ch){
            const p=ch.group.position;
            const look=new THREE.Vector3(p.x,DESK_CAM_OFFSET.y,p.z);
            // Camera stands in front of whichever way the character is
            // actually facing right now (worldForward decodes rotation.y the
            // same way the model's own rest pose was measured — see
            // officeCharacter.js) and looks back at them — true face-to-face
            // regardless of which desk or which way they turned to get there.
            const facing=worldForward(ch.group.rotation.y,ch.forwardOffset);
            const camPos=look.clone().addScaledVector(facing,DESK_CAM_OFFSET.z);
            camera.position.lerp(camPos,0.12);
            engine._lookTarget=engine._lookTarget||look.clone();
            engine._lookTarget.lerp(look,0.12);
            camera.lookAt(engine._lookTarget);
          }
        }else{
          const{height,zBack}=fitOverview();
          const dolly=clampDolly(engine.camDolly);
          let camPos=new THREE.Vector3(0,Math.max(MIN_CAM_HEIGHT,height+dolly),midZ+zBack+dolly*0.5);
          let target=new THREE.Vector3(0,0.8,midZ-1.5);
          const af=engine.activityFocus;
          if(af){
            // glide to the wall object; open its function once close
            const sp=af.spot;
            target=new THREE.Vector3(sp.x,sp.y,sp.z);
            camPos=new THREE.Vector3(sp.x-sp.side*2.2,sp.y,sp.z);
            af.t+=dt;
            if(af.t>0.9&&!af.fired){af.fired=true;onActivityRef.current?.(af.act);}
            if(af.t>1.4){engine.activityFocus=null;}
          }
          camera.position.lerp(camPos,0.15);
          engine._lookTarget=engine._lookTarget||target.clone();
          engine._lookTarget.lerp(target,0.15);
          camera.lookAt(engine._lookTarget);
        }

        if(engine.skyline){try{driveCars(engine.skyline.city,dt);}catch{}}
        renderer.render(scene,camera);
        gl.endFrameEXP();

        // Name labels over every desk on the current floor, office level only
        // — screen-space projected RN <Text> on top of the GLView, same trick
        // EmpireCityScreen.js uses for its landmark labels. Throttled to ~8fps;
        // it's just text position, no need to run it every frame.
        lblAcc+=dt;
        if(lblAcc>0.12&&room){
          lblAcc=0;
          const out=[];
          if(levelRef.current==='desk'){ // the chat bubble sits beside whoever he tapped: tell the screen where their head is
            const fc=engine.characters[personaIdRef.current];
            if(fc){tmpV.set(fc.group.position.x,1.9,fc.group.position.z).project(camera);onAnchorRef.current?.({x:(tmpV.x*0.5+0.5)*engine.vw,y:(-tmpV.y*0.5+0.5)*engine.vh,w:engine.vw,h:engine.vh});}
          }
          // the progress board on the right wall: where it is on screen right now, so the card can sit on it
          {const B=ZONES.board;let minX=1e9,minY=1e9,maxX=-1e9,maxY=-1e9,vis=false;
            for(const[dz,dy]of[[-1,-1],[1,-1],[-1,1],[1,1]]){tmpV.set(B.x,B.y+dy*B.h/2,B.z+dz*B.w/2).project(camera);if(tmpV.z>-1&&tmpV.z<1)vis=true;const bx=(tmpV.x*0.5+0.5)*engine.vw,by=(-tmpV.y*0.5+0.5)*engine.vh;minX=Math.min(minX,bx);maxX=Math.max(maxX,bx);minY=Math.min(minY,by);maxY=Math.max(maxY,by);}
            const rect=vis&&engine.floor===1&&levelRef.current==='office'?{x:minX,y:minY,w:maxX-minX,h:maxY-minY}:null;
            const prev=engine._boardRect;if((!rect&&prev)||(rect&&(!prev||Math.abs(prev.x-rect.x)>3||Math.abs(prev.y-rect.y)>3||Math.abs(prev.w-rect.w)>3)))setBoardRect(rect);engine._boardRect=rect;}
          if(levelRef.current==='office'){
          for(const d of room.desks){
            const ch=engine.characters[d.id];
            if(!ch)continue;
            tmpV.set(ch.group.position.x,2.05*d.scale,ch.group.position.z).project(camera);
            if(tmpV.z>1||tmpV.z<-1)continue;
            const sx=(tmpV.x*0.5+0.5)*engine.vw,sy=(-tmpV.y*0.5+0.5)*engine.vh;
            if(sx<-40||sx>engine.vw+40||sy<-20||sy>engine.vh+20)continue;
            const persona=getPersona(d.id);
            out.push({id:d.id,name:persona.name,color:persona.color,x:sx,y:sy});
          }
          setLabels(out);
          }
        }
      };
      animate();
    }catch(err){
      if(__DEV__)console.warn('OfficeScene GL error:',err?.message||err);
      setStatus('error');
    }
  }

  useEffect(()=>()=>{
    if(engine.raf)cancelAnimationFrame(engine.raf);
    Object.values(engine.characters||{}).forEach(ch=>ch.dispose?.());
    Object.values(engine.roomsByFloor||{}).forEach(r=>{try{disposeObject(r.group);}catch{}});
    try{engine.renderer?.dispose?.();}catch{}
  },[]);// eslint-disable-line react-hooks/exhaustive-deps

  // Keep each floor group's visibility in sync whenever the selected floor
  // changes (switchFloor / initial mount).
  useEffect(()=>{
    Object.entries(engine.roomsByFloor||{}).forEach(([f,r])=>{r.group.visible=(Number(f)===floor);});
  },[floor,engine]);

  // The floor buttons live OUTSIDE the GestureDetector: inside it, the
  // scene's Tap gesture activates first and cancels the TouchableOpacity's
  // JS responder, so FLOOR 2 never received its press.
  return(
    <View style={s.wrap}
      onLayout={e=>{const{width,height}=e.nativeEvent.layout;engine.vw=width;engine.vh=height;}}>
      <GestureDetector gesture={gesture}>
        <View style={s.wrap}>
          <GLView style={{flex:1}} onContextCreate={onContextCreate}/>

          {level==='office'&&(
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              {labels.map(l=>(
                <View key={l.id} style={[s.label,{left:l.x-55,top:l.y}]}>
                  <Text style={[s.labelT,{color:l.color}]} numberOfLines={1}>{l.name.replace(/\./g,'')}</Text>
                </View>
              ))}
            </View>
          )}

          {level==='office'&&boardRect&&(
            <View pointerEvents="none" style={[s.board,{left:Math.max(4,boardRect.x+boardRect.w/2-92),top:Math.max(4,boardRect.y+boardRect.h/2-Math.min(80,22+boardData.rows.length*15))}]}>
              <Text style={s.boardT}>{boardData.title} · {boardData.summary}</Text>
              {boardData.empty?<Text style={s.boardRow}>nothing running</Text>:boardData.rows.map((r,i)=>(
                <View key={i} style={s.boardLine}>
                  <Text style={s.boardRow} numberOfLines={1}>{r.who} · {r.title}</Text>
                  <View style={s.boardBar}><View style={[s.boardFill,{width:`${r.percent==null?8:r.percent}%`,backgroundColor:r.state==='failed'?'#E05555':r.state==='done'?'#4CAF50':'#2E86FF'}]}/></View>
                </View>
              ))}
              {boardData.more>0&&<Text style={s.boardRow}>+{boardData.more} more</Text>}
            </View>
          )}

          {level==='desk'&&(
            <View style={s.rail} pointerEvents="none">
              <Text style={[s.railT,{color}]}>{getPersona(personaId).name}</Text>
            </View>
          )}
        </View>
      </GestureDetector>

      {ride&&(
        <View style={s.ride} pointerEvents="none"><Text style={s.rideT}>{ride}</Text></View>
      )}
      {elevMenu&&level==='office'&&(
        <View style={s.elev}>
          <Text style={s.elevT}>ELEVATOR</Text>
          {[1,2].map(f=>(
            <TouchableOpacity key={f} style={[s.elevBtn,floor===f&&{borderColor:color}]} onPress={()=>rideTo(f)}>
              <Text style={s.elevBtnT}>{floor===f?`FLOOR ${f} · HERE`:`GO UP/DOWN TO FLOOR ${f}`}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={s.elevBtn} onPress={()=>rideTo('street')}><Text style={s.elevBtnT}>⬇ LEAVE · GO TO THE STREET</Text></TouchableOpacity>
          <TouchableOpacity onPress={()=>setElevMenu(false)}><Text style={s.elevClose}>CLOSE</Text></TouchableOpacity>
        </View>
      )}
      {level==='office'&&(
        <View style={s.floorCtl} pointerEvents="box-none">
          {[1,2].map(f=>(
            <TouchableOpacity key={f} style={[s.floorBtn,floor===f&&{borderColor:color,backgroundColor:color+'22'}]} onPress={()=>switchFloor(f)}>
              <Text style={[s.floorT,floor===f&&{color}]}>FLOOR {f}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

export default forwardRef(OfficeSceneInner);

const s=StyleSheet.create({
  wrap:{flex:1},
  label:{position:'absolute',width:110,alignItems:'center'},
  labelT:{fontFamily:'monospace',fontSize:10,fontWeight:'700',letterSpacing:1,textShadowColor:'#000',textShadowRadius:4,textShadowOffset:{width:0,height:1}},
  rail:{position:'absolute',top:12,left:0,right:0,alignItems:'center'},
  railT:{fontFamily:'monospace',fontSize:11,fontWeight:'700',letterSpacing:3,textShadowColor:'#000',textShadowRadius:4,textShadowOffset:{width:0,height:1}},
  board:{position:'absolute',width:184,paddingVertical:6,paddingHorizontal:8,borderRadius:6,backgroundColor:'rgba(10,14,22,0.82)',borderWidth:1,borderColor:'rgba(46,134,255,0.6)'},
  boardT:{color:'#9fc4ff',fontSize:8,fontFamily:'monospace',fontWeight:'700',letterSpacing:1.4,marginBottom:3},
  boardLine:{marginBottom:3},
  boardRow:{color:'#dfe6f2',fontSize:8,fontFamily:'monospace'},
  boardBar:{height:3,borderRadius:2,backgroundColor:'rgba(255,255,255,0.12)',marginTop:2,overflow:'hidden'},
  boardFill:{height:3,borderRadius:2},
  ride:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(0,0,0,0.55)'},
  rideT:{color:'#ffd24a',fontFamily:'monospace',fontSize:13,fontWeight:'700',letterSpacing:2},
  elev:{position:'absolute',left:24,right:24,bottom:90,padding:12,borderRadius:10,backgroundColor:'rgba(12,14,20,0.94)',borderWidth:1,borderColor:'#ffd24a',gap:8},
  elevT:{color:'#ffd24a',fontFamily:'monospace',fontSize:11,fontWeight:'700',letterSpacing:3,textAlign:'center'},
  elevBtn:{paddingVertical:9,borderRadius:6,borderWidth:1,borderColor:'#333',alignItems:'center'},
  elevBtnT:{color:'#ddd',fontFamily:'monospace',fontSize:10,fontWeight:'700',letterSpacing:1.2},
  elevClose:{color:'#777',fontFamily:'monospace',fontSize:9,textAlign:'center',letterSpacing:2,paddingTop:4},
  floorCtl:{position:'absolute',right:12,bottom:16,gap:8},
  floorBtn:{paddingVertical:8,paddingHorizontal:12,borderRadius:6,borderWidth:1,borderColor:'#222',backgroundColor:'rgba(0,0,0,0.5)',alignItems:'center'},
  floorT:{color:'#999',fontSize:9,fontFamily:'monospace',fontWeight:'700',letterSpacing:1.5},
});
