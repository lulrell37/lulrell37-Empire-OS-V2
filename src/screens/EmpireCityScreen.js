// THE EMPIRE — the app's home / hub: the city Mr. Burrus approved in look test 2 (2026-12-11), built from real CC0 model
// kits (Kenney City Kit Commercial / Roads / Suburban / Car Kit, see assets/models/LICENSE.md), lit by a sun and sky, with
// his tower on the avenue, cars driving the roads and suburbs beyond. Nothing here is a hand-coded box or block: the old
// holographic city and its generators are gone. The city itself is src/screens/kitCity.js.
//
//   1 finger  drag ....... move through the city (pan across the ground)
//   2 fingers drag ....... orbit / rotate the city
//   pinch ................ zoom (out far enough to see the whole city); zoom right into a landmark to open its screen
//   mouse wheel .......... zoom (Samsung DeX / any attached mouse)
//   tap a landmark ....... fly in and open it
import React,{useRef,useState,useCallback,useMemo,useEffect}from 'react';
import{View,Text,StyleSheet,TouchableOpacity,Dimensions,ActivityIndicator,Platform,ScrollView}from 'react-native';
import{SafeAreaView}from 'react-native-safe-area-context';
import{useFocusEffect}from '@react-navigation/native';
import{GLView}from 'expo-gl';
import{Renderer}from 'expo-three';
import*as THREE from 'three';
import*as WebBrowser from 'expo-web-browser';
import{Gesture,GestureDetector}from 'react-native-gesture-handler';
import{getHudState}from '../services/database';
import useEmpireStore from '../store/useEmpireStore';
import Boundary from './hud/Boundary';
import NudgeBar from './command/NudgeBar';
import{colors,FONTS}from '../theme';
import{disposeObject}from './command/holoMaterial';
import{buildKitCity,addKitLights,driveCars,driftClouds,mulberry32}from './kitCity';
import{loadKitScenes}from './kitCityLoader';
import{PLACES}from '../game/places';
import{timeOfDay}from './command/officeProps';
import{CityGame}from './cityGame';
import{loadOfficeProps}from './command/officePropsLoader';
import CityPlayHud from './CityPlayHud';
import{loadPlaying,savePlaying}from '../game/gameStore';


// Landmark id (mesh.userData.heroTarget) -> nav route (or external url) + display.
// `label` is the serif overlay caption, `sub` the system name under it.
// `at` is [x,z] (a block centre on the road grid, kitCity.js stands a Kenney tower there); `ly` the label anchor height.
const HEROES=[
  {name:'HUD',       route:'HUD',       label:'EMPIRE STATE',     sub:'THE HUD',          tint:0xE8C98A, at:[13.5,13.5],ly:8.5,  shape:'rotunda'},
  // THE OFFICE — where the personas actually are now: a 3D desk floor
  // (src/screens/command/OfficeScene.js), reached like any other landmark.
  // Reinstates the empty slot the old 'Council' towers left when personas
  // moved to the (now-retired) orb galaxy.
  {name:'Office',    route:'Command',   label:'THE OFFICE',      sub:'THE OFFICE',       tint:0x6C8EBF, at:[0,26.5], ly:12,    shape:'office'},
  {name:'Content',   route:'Content',   label:'THE STUDIO',      sub:'CONTENT QUEUE',    tint:0xEC4899, at:[-13.5,13.5],ly:10.5},
  {name:'Laboratory',route:'Laboratory',label:'THE DIAGRAM',      sub:'THE LABORATORY',   tint:0x9AD3E0, at:[-13.5,-13.5],ly:10.5},
  {name:'Settings',  route:'Settings',  label:'THE WORKSHOP',     sub:'SETTINGS',         tint:0x9AA0A6, at:[13.5,-13.5],ly:8.5,  shape:'ziggurat'},
  {name:'Leads',     route:'Leads',     label:'THE LEDGER',      sub:'S.C.O.U.T.',       tint:0x2E86FF, at:[-4.5,-22.5],ly:9,    shape:'ledger'},
  {name:'Analytics', route:'Analytics', label:'THE ALMANAC',     sub:'P.U.L.S.E.',       tint:0x8FB7C9, at:[-22.5,4.5],ly:9,    shape:'ledger'},
  {name:'Web',       url:'https://tarellbempire.com', label:'TARELL B. EMPIRE', sub:'TARELLBEMPIRE.COM', tint:0xF3E3BE, at:[22.5,4.5],ly:11, external:true},
];

const ROAM_BOUND=24;     // how far the camera target can travel

// Build the whole city: the look-test-2 kit city (src/screens/kitCity.js), real Kenney models, lit like a place.
// `scenes` are the loaded GLBs (kitCityLoader.js); `night` follows the clock.
function buildCity(scenes,night){
  const landmarks=HEROES.filter(h=>h.name!=='Office').map(h=>({name:h.name,at:h.at,ly:h.ly,tint:h.tint}));
  const city=buildKitCity(scenes,{landmarks,night,towerLy:HEROES.find(h=>h.name==='Office').ly,keepClear:KEEP_CLEAR});
  return city;
}
// where the estates, chapel, studio and his box stand (cityGame places), so no suburb house grows on them
const RIVER=[-72,-60,-48,-36,-24,-12,0,12,24,36,48,60,72].map(x=>[x,46,9]);
const KEEP_CLEAR=[...PLACES.map(p=>[p.at[0],p.at[1],16]),...RIVER,[-6,-40,16]];

function EmpireCity({navigation}){
  const[status,setStatus]=useState('loading');
  const[errMsg,setErrMsg]=useState('');
  const[labels,setLabels]=useState([]);
  const[centered,setCentered]=useState(null); // hero name nearest screen centre
  const[playing,setPlaying]=useState(false);
  const[gstate,setGstate]=useState(null);
  const[who,setWho]=useState('burrus');
  const setHudState=useEmpireStore(s=>s.setHudState);

  const engine=useRef({
    rotY:0.7,rotX:0.56,startRX:0,startRY:0,
    dolly:0,startDolly:0,baseR:21,minR:2.8,maxR:88,wantEnter:false,
    panX:0,panZ:0,startPanX:0,startPanZ:0,
    active:true,idle:0,entering:null,navigated:false,
    vw:Dimensions.get('window').width,vh:Dimensions.get('window').height,
  }).current;

  // --- mouse-wheel zoom (DeX / attached mouse) ---
  const containerRef=useRef(null);
  const wheelScrollRef=useRef(null);
  const wheelY=useRef(0);
  const WHEEL_MID=1200;

  const applyWheelZoom=useCallback((delta)=>{
    if(!delta)return;
    const lo=engine.minR-engine.baseR,hi=engine.maxR-engine.baseR;
    engine.dolly=Math.max(lo,Math.min(hi,engine.dolly+delta*0.02));
    engine.idle=0;
  },[engine]);
  const recenterWheel=useCallback(()=>{
    wheelY.current=WHEEL_MID;
    requestAnimationFrame(()=>wheelScrollRef.current&&wheelScrollRef.current.scrollTo({y:WHEEL_MID,animated:false}));
  },[]);
  const onWheelScroll=useCallback((e)=>{
    const y=e.nativeEvent.contentOffset.y;
    const dy=y-wheelY.current;
    if(!dy)return;
    wheelY.current=y;
    applyWheelZoom(dy);
    recenterWheel();
  },[applyWheelZoom,recenterWheel]);

  useEffect(()=>{
    if(Platform.OS!=='web')return;
    const node=containerRef.current;
    if(!node||!node.addEventListener)return;
    const onWheel=(ev)=>{if(ev.preventDefault)ev.preventDefault();applyWheelZoom(ev.deltaY);};
    node.addEventListener('wheel',onWheel,{passive:false});
    return()=>node.removeEventListener('wheel',onWheel);
  },[applyWheelZoom]);

  useEffect(()=>{getHudState().then(h=>{if(h)setHudState(h);}).catch(()=>{});},[]); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(useCallback(()=>{
    engine.active=true;engine.entering=null;engine.navigated=false;
    engine.dolly=0;engine.wantEnter=false;
    return()=>{engine.active=false;};
  },[engine]));

  useEffect(()=>()=>{
    engine.dead=true;
    if(engine.raf)cancelAnimationFrame(engine.raf);
    try{if(engine.pivot)disposeObject(engine.pivot);}catch{}
    try{engine.renderer?.dispose?.();}catch{}
  },[engine]);

  const enterHero=useCallback((hero)=>{
    if(!hero)return;
    if(hero.external){WebBrowser.openBrowserAsync(hero.url).catch(()=>{});return;}
    if(engine.entering)return;
    engine.entering={route:hero.route,params:hero.params,name:hero.name,t:0};
  },[engine]);

  const raycastAt=useCallback((x,y)=>{
    const{camera,raycaster,pivot,vw,vh}=engine;
    if(!camera||!raycaster||!pivot)return null;
    raycaster.setFromCamera(new THREE.Vector2((x/vw)*2-1,-(y/vh)*2+1),camera);
    for(const hit of raycaster.intersectObject(pivot,true)){
      let o=hit.object;
      while(o){if(o.userData?.heroTarget)return o.userData.heroTarget;o=o.parent;}
    }
    return null;
  },[engine]);

  const gesture=useMemo(()=>{
    const orbit=Gesture.Pan().runOnJS(true).minPointers(2)
      .onStart(()=>{engine.startRX=engine.rotX;engine.startRY=engine.rotY;engine.idle=0;})
      .onUpdate(e=>{
        engine.rotY=engine.startRY-e.translationX*0.006;
        engine.rotX=Math.max(0.12,Math.min(1.4,engine.startRX-e.translationY*0.005));
        engine.idle=0;
      });
    const move=Gesture.Pan().runOnJS(true).maxPointers(1)
      .onStart(()=>{engine.startPanX=engine.panX;engine.startPanZ=engine.panZ;engine.idle=0;})
      .onUpdate(e=>{
        const sc=0.020*(engine.baseR+engine.dolly)/21;
        const fx=Math.sin(engine.rotY),fz=Math.cos(engine.rotY);
        const rx=Math.cos(engine.rotY),rz=-Math.sin(engine.rotY);
        let nx=engine.startPanX-(rx*e.translationX+fx*e.translationY)*sc;
        let nz=engine.startPanZ-(rz*e.translationX+fz*e.translationY)*sc;
        const d=Math.hypot(nx,nz);
        if(d>ROAM_BOUND){nx=nx/d*ROAM_BOUND;nz=nz/d*ROAM_BOUND;}
        engine.panX=nx;engine.panZ=nz;engine.idle=0;
      });
    const pinch=Gesture.Pinch().runOnJS(true)
      .onStart(()=>{engine.startDolly=engine.dolly;engine.idle=0;})
      .onUpdate(e=>{
        engine.dolly=Math.max(engine.minR-engine.baseR,Math.min(engine.maxR-engine.baseR,engine.startDolly-(e.scale-1)*21));
        engine.idle=0;
      })
      .onEnd(e=>{
        const r=engine.baseR+engine.dolly;
        if(e.scale>1&&r<=engine.minR+0.5)engine.wantEnter=true;
      });
    const tap=Gesture.Tap().runOnJS(true).maxDistance(18)
      .onEnd((e,ok)=>{if(ok){if(engine.playing){engine.tapGround&&engine.tapGround(e.x,e.y);return;}const t=raycastAt(e.x,e.y);if(t){const h=HEROES.find(x=>x.name===t);if(h)enterHero(h);}}});
    return Gesture.Simultaneous(pinch,orbit,Gesture.Exclusive(tap,move));
  },[engine,raycastAt,enterHero]);

  useEffect(()=>{loadPlaying().then(setWho).catch(()=>{});},[]);
  const startPlay=useCallback(()=>{engine.playing=true;setPlaying(true);engine.dolly=-8;},[engine]);
  const stopPlay=useCallback(()=>{engine.playing=false;setPlaying(false);setGstate(null);engine.dolly=0;},[engine]);
  const switchWho=useCallback(()=>{const n=who==='dion'?'burrus':'dion';setWho(n);savePlaying(n).catch(()=>{});engine.game&&engine.game.setPlaying(n);},[who,engine]);
  const goHome=useCallback(()=>{const g=engine.game;if(g)g.walkToDoor(g.who==='dion'?'dionMansion':'box');},[engine]);
  // the elevator: walk to the tower door, then ride up into the office (Command screen)
  const rideUp=useCallback(()=>{if(engine.entering)return;engine.entering={route:'Command',params:undefined,name:'Office',t:0};},[engine]);
  const goUnder=useCallback(id=>{engine.game&&engine.game.goUnder(id);},[engine]);
  const goUp=useCallback(()=>{engine.game&&engine.game.goUp();},[engine]);
  const chatPersona=useCallback(p=>navigation.navigate('Command',{persona:p}),[navigation]);
  // a tap on the ground while playing walks him there (along the roads)
  const tapGround=useCallback((x,y)=>{
    const g=engine.game;if(!g||!engine.playing||!engine.camera)return;
    const{camera,raycaster,vw,vh}=engine;raycaster.setFromCamera(new THREE.Vector2((x/vw)*2-1,-(y/vh)*2+1),camera);
    const ray=raycaster.ray;if(Math.abs(ray.direction.y)<1e-4)return;
    const y0=g.mode==='city'?0:-60,k=(y0-ray.origin.y)/ray.direction.y;if(k<0)return;
    const px=ray.origin.x+ray.direction.x*k,pz=ray.origin.z+ray.direction.z*k;
    g.walkTo(Math.max(-90,Math.min(90,px)),Math.max(-90,Math.min(110,pz)));
  },[engine]);
  engine.tapGround=tapGround;

  async function onContextCreate(gl){
    try{
      const glW=gl.drawingBufferWidth,glH=gl.drawingBufferHeight;
      const renderer=new Renderer({gl});renderer.debug.checkShaderErrors=false; // expo-gl returns undefined info logs; three .trim()s them and crashed the scene
      renderer.setSize(glW,glH);
      renderer.setClearColor(0x000000,1);

      const scene=new THREE.Scene();
      const camera=new THREE.PerspectiveCamera(46,glW/glH,0.1,420);
      const night=timeOfDay(new Date().getHours()+new Date().getMinutes()/60).night>0.5;
      addKitLights(scene,night);
      // the city's real models (a few hundred KB in all); the renderer draws as soon as they are in
      const scenes=await loadKitScenes();
      if(engine.dead)return;
      const city=buildCity(scenes,night);
      scene.add(city.pivot);
      Object.assign(engine,{renderer,scene,camera,raycaster:new THREE.Raycaster(),last:Date.now(),night,...city});
      setStatus('ready');
      // the places and the people (real rigged humans) come in behind the city; a failure keeps the city
      loadOfficeProps().catch(()=>null).then(props=>CityGame.create(city.pivot,st=>setGstate(st),scenes,props,night))
        .then(game=>{if(engine.dead){game.dispose();return;}engine.game=game;})
        .catch(e=>console.warn('CITY: play layer failed, the city still works',e?.message||e));

      const tmp=new THREE.Vector3();
            let lblAcc=0;

      const animate=()=>{
        engine.raf=requestAnimationFrame(animate);
        const now=Date.now();
        const dt=Math.min(0.05,(now-engine.last)/1000);
        engine.last=now;
        if(engine.active===false)return;

        const T=engine.t=(engine.t||0)+dt;
        engine.idle+=dt;
        const rNow=engine.baseR+engine.dolly;
        if(engine.idle>3&&!engine.entering&&rNow>engine.baseR-2)engine.rotY+=dt*0.02;

        for(let i=0;i<engine.beams.length;i++){
          const b=engine.beams[i];
          if(b)b.material.opacity=0.07+0.05*(0.5+0.5*Math.sin(T*1.3+i));
        }
        driveCars(engine,dt);        // real cars on the roads
        driftClouds(engine.clouds,dt);

        // camera orbit around (panX,0,panZ)
        let r=engine.baseR+engine.dolly;
        let tx=engine.panX,tz=engine.panZ;
        const yOff=(engine.playing&&engine.game&&engine.game.mode!=='city')?-60:0;
        if(engine.game){try{engine.game.update(dt);}catch{}if(engine.playing){tx=engine.game.me.x;tz=engine.game.me.z;engine.panX=tx;engine.panZ=tz;
          if(engine.game.mode!=='city'){tx=engine.game.me.x;tz=engine.game.me.z;}}}
        if(engine.entering){
          const e=engine.entering;e.t=Math.min(1,e.t+dt/0.5);
          const hero=HEROES.find(h=>h.name===e.name);
          r=THREE.MathUtils.lerp(r,3.2,e.t);
          tx=THREE.MathUtils.lerp(tx,hero.at[0],e.t);
          tz=THREE.MathUtils.lerp(tz,hero.at[1],e.t);
          if(e.t>=1&&!engine.navigated){engine.navigated=true;navigation.navigate(e.route,e.params);return;}
        }
        engine.camera.position.set(
          tx+Math.sin(engine.rotY)*Math.cos(engine.rotX)*r,
          yOff+Math.max(1.5,Math.sin(engine.rotX)*r*0.92+1.5),
          tz+Math.cos(engine.rotY)*Math.cos(engine.rotX)*r,
        );
        engine.camera.lookAt(tx,yOff+1.4,tz);

        engine.renderer.render(engine.scene,engine.camera);
        gl.endFrameEXP();

        // pinch-in-to-enter the nearest lined-up landmark
        if(engine.wantEnter&&!engine.entering){
          engine.wantEnter=false;
          let best=null,bestD=1e9;
          for(const a of engine.anchors){
            tmp.copy(a.pos).applyMatrix4(engine.pivot.matrixWorld).project(engine.camera);
            if(tmp.z>1)continue;
            const sx=(tmp.x*0.5+0.5)*engine.vw,sy=(-tmp.y*0.5+0.5)*engine.vh;
            const d=Math.hypot(sx-engine.vw/2,sy-engine.vh/2);
            if(d<bestD){bestD=d;best=a;}
          }
          if(best&&bestD<Math.min(engine.vw,engine.vh)*0.4)enterHero(HEROES.find(h=>h.name===best.name));
        }

        // project anchors -> overlay labels (~8fps)
        lblAcc+=dt;
        if(lblAcc>0.12){
          lblAcc=0;
          const out=[];let near=null,nearD=1e9;
          for(const a of engine.anchors){
            tmp.copy(a.pos).applyMatrix4(engine.pivot.matrixWorld).project(engine.camera);
            const meta=HEROES.find(h=>h.name===a.name);
            const sx=(tmp.x*0.5+0.5)*engine.vw,sy=(-tmp.y*0.5+0.5)*engine.vh;
            const vis=tmp.z<1&&tmp.x>-1.15&&tmp.x<1.15&&tmp.y>-1.2&&tmp.y<1.2;
            if(vis){const d=Math.hypot(sx-engine.vw/2,sy-engine.vh/2);if(d<nearD){nearD=d;near=a.name;}}
            out.push({
              name:a.name,label:meta.label,sub:meta.sub,external:!!meta.external,
              tint:'#'+meta.tint.toString(16).padStart(6,'0'),
              x:sx,y:sy,visible:vis,
            });
          }
          setLabels(out);
          setCentered(near&&nearD<Math.min(engine.vw,engine.vh)*0.22?near:null);
        }
      };
      animate();
    }catch(err){
      setErrMsg(String(err?.message||err).slice(0,180));
      setStatus('error');
    }
  }

  if(status==='error'){
    return(
      <SafeAreaView style={s.fallback} edges={['top','bottom']}>
        <Text style={s.fallbackTitle}>THE EMPIRE</Text>
        <Text style={s.fallbackMsg}>City view unavailable{errMsg?` · ${errMsg}`:''}</Text>
        {HEROES.map(h=>(
          <TouchableOpacity key={h.name} style={s.fallbackBtn} onPress={()=>h.external?WebBrowser.openBrowserAsync(h.url).catch(()=>{}):navigation.navigate(h.route,h.params)}>
            <Text style={[s.fallbackBtnT,{color:'#'+h.tint.toString(16).padStart(6,'0')}]}>{h.label}</Text>
            <Text style={s.fallbackBtnS}>{h.sub}</Text>
          </TouchableOpacity>
        ))}
      </SafeAreaView>
    );
  }

  return(
    <View ref={containerRef} style={s.container} onLayout={e=>{const{width,height}=e.nativeEvent.layout;engine.vw=width;engine.vh=height;}}>
      {Platform.OS==='android'&&(
        <ScrollView ref={wheelScrollRef} style={StyleSheet.absoluteFill}
          contentContainerStyle={{height:WHEEL_MID*2+Dimensions.get('window').height}}
          showsVerticalScrollIndicator={false} scrollEventThrottle={1}
          contentOffset={{x:0,y:WHEEL_MID}} onScroll={onWheelScroll}
          onContentSizeChange={()=>recenterWheel()}/>
      )}
      <GestureDetector gesture={gesture}>
        <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate}/>
      </GestureDetector>

      {/* landmark labels — screen-space projected */}
      {labels.filter(l=>l.visible).map(l=>{
        const h=HEROES.find(x=>x.name===l.name);
        const isCentered=centered===l.name;
        return(
          <TouchableOpacity
            key={l.name}
            activeOpacity={0.8}
            onPress={()=>enterHero(h)}
            hitSlop={{top:18,bottom:18,left:18,right:18}}
            style={[s.marker,{left:l.x-104,top:l.y-32,borderColor:l.tint+(isCentered?'':'55')}]}
          >
            <View style={[s.markerBr,s.brTL,{borderColor:l.tint}]}/>
            <View style={[s.markerBr,s.brBR,{borderColor:l.tint}]}/>
            <Text style={[s.markerLabel,{color:l.tint}]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{l.label}</Text>
            <Text style={s.markerSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              {l.sub}{'   '}{l.external?'↗':(isCentered?'▸ ENTER':'⤢')}
            </Text>
          </TouchableOpacity>
        );
      })}

      {/* centre reticle when a landmark is lined up */}
      {centered&&(
        <View style={s.reticle} pointerEvents="none">
          <View style={[s.retLine,s.retTop]}/><View style={[s.retLine,s.retBottom]}/>
          <View style={[s.retLine,s.retLeft]}/><View style={[s.retLine,s.retRight]}/>
        </View>
      )}

      {/* play mode (Mr. Burrus walks the city) */}
      {status==='ready'&&!playing&&(
        <TouchableOpacity style={s.playBtn} onPress={startPlay}><Text style={s.playT}>▶ PLAY</Text></TouchableOpacity>
      )}
      {playing&&(
        <CityPlayHud state={gstate} who={who} onSwitch={switchWho} onWalkHome={goHome} onElevator={rideUp}
          onUnder={goUnder} onUp={goUp} onChatPersona={chatPersona} onStop={stopPlay}/>
      )}

      {/* title */}
      <SafeAreaView style={s.telemetry} edges={['top']} pointerEvents="none">
        <Text style={s.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>THE EMPIRE</Text>
      </SafeAreaView>

      {/* who's working right now (a reply still running in the chat, builds,
          clips…), the same chips as the chat's banner; empty = nothing shown */}
      <SafeAreaView style={s.activity} edges={['top']} pointerEvents="box-none">
        <NudgeBar active activityOnly/>
      </SafeAreaView>

      {/* nav hint */}
      <SafeAreaView style={s.hint} edges={['bottom']} pointerEvents="none">
        <Text style={s.hintText}>DRAG TO MOVE · TWO FINGERS TO ROTATE · PINCH TO ENTER A DISTRICT · ZOOM ALL THE WAY OUT FOR THE GALAXY</Text>
      </SafeAreaView>

      {status==='loading'&&(
        <View style={s.loading} pointerEvents="none">
          <ActivityIndicator color={colors.gold}/>
          <Text style={s.loadingT}>RAISING THE CITY…</Text>
        </View>
      )}
    </View>
  );
}

export default function EmpireCityScreen(props){
  return(
    <Boundary label="The Empire city">
      <EmpireCity {...props}/>
    </Boundary>
  );
}

const s=StyleSheet.create({
  container:{flex:1,backgroundColor:'#000'},

  marker:{position:'absolute',width:208,alignItems:'center',backgroundColor:'rgba(4,4,7,0.6)',borderWidth:1,borderRadius:3,paddingVertical:6,paddingHorizontal:8,overflow:'hidden'},
  markerBr:{position:'absolute',width:9,height:9},
  brTL:{top:-1,left:-1,borderTopWidth:1.5,borderLeftWidth:1.5},
  brBR:{bottom:-1,right:-1,borderBottomWidth:1.5,borderRightWidth:1.5},
  markerLabel:{fontFamily:FONTS.displaySemi,fontSize:16,letterSpacing:1.5},
  markerSub:{fontFamily:FONTS.mono,fontSize:7,color:'#8A7E63',letterSpacing:1.5,marginTop:2},

  playBtn:{position:'absolute',right:12,bottom:46,backgroundColor:'rgba(4,4,7,0.8)',borderWidth:1,borderColor:colors.gold,borderRadius:4,paddingHorizontal:14,paddingVertical:9},
  playT:{fontFamily:FONTS.displaySemi,fontSize:14,color:colors.gold,letterSpacing:2},
  reticle:{position:'absolute',left:'50%',top:'50%',width:64,height:64,marginLeft:-32,marginTop:-32},
  retLine:{position:'absolute',backgroundColor:colors.gold,opacity:0.7},
  retTop:{top:0,left:31,width:2,height:14},
  retBottom:{bottom:0,left:31,width:2,height:14},
  retLeft:{left:0,top:31,width:14,height:2},
  retRight:{right:0,top:31,width:14,height:2},

  telemetry:{position:'absolute',top:0,left:0,right:0,alignItems:'center',paddingTop:8,paddingHorizontal:20},
  title:{fontFamily:FONTS.displaySemi,fontSize:26,color:colors.gold,letterSpacing:5,textAlign:'center'},
  activity:{position:'absolute',top:0,left:0,right:0,paddingTop:46},

  hint:{position:'absolute',bottom:0,left:0,right:0,alignItems:'center',paddingBottom:12},
  hintText:{fontFamily:FONTS.mono,fontSize:7,color:'#4A4436',letterSpacing:2},

  loading:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',gap:10},
  loadingT:{fontFamily:FONTS.mono,fontSize:9,color:'#6C6353',letterSpacing:3},

  fallback:{flex:1,backgroundColor:'#000',alignItems:'center',paddingTop:60,gap:10},
  fallbackTitle:{fontFamily:FONTS.displaySemi,fontSize:26,color:colors.gold,letterSpacing:6,marginBottom:4},
  fallbackMsg:{fontFamily:FONTS.mono,fontSize:9,color:'#6C6353',letterSpacing:1,marginBottom:20,textAlign:'center',paddingHorizontal:24},
  fallbackBtn:{width:'80%',borderWidth:1,borderColor:'#1F1B14',borderRadius:8,paddingVertical:16,alignItems:'center',backgroundColor:'#080706'},
  fallbackBtnT:{fontFamily:FONTS.displaySemi,fontSize:16,letterSpacing:2},
  fallbackBtnS:{fontFamily:FONTS.mono,fontSize:7,color:'#4A4436',letterSpacing:2,marginTop:3},
});
export{buildCity,mulberry32,HEROES};
