// The camera on J.A.R.V.I.S.'s live call (owner, 2026-12-31: "look at my camera also so I can show you things, and we can talk back and
// forth"): a small window showing what he is showing J.A.R.V.I.S., with a button for the other camera and one to close it. It is only
// mounted while he has the camera on, so the camera is off at the start of every call and lets go the moment the call ends. Pictures
// go to his server to be looked at and are deleted from the phone at once (services/liveEyes.js, server/liveEyes.js).
import React,{useEffect,useRef,useState}from 'react';
import{View,Text,StyleSheet,TouchableOpacity,AppState,useWindowDimensions}from 'react-native';
import{CameraView}from 'expo-camera';
import*as FileSystem from 'expo-file-system';
import{useKeepAwake}from 'expo-keep-awake';
import{createEyes,pickSize}from '../../services/liveEyes';
import{liveSee}from '../../services/sharedDesk';
import{setLiveEyes,showLive}from '../../services/realtimeVoice';

// Which camera (owner, 2027-01-01: "does it use the front camera or only the rear camera?"): both. It always opens on the REAR one, the
// one that looks at what he is showing; the button on the window goes to the FRONT one (his face) and back. J.A.R.V.I.S. is told which.
export const REAR='back',FRONT='front',OPENS_ON=REAR;
export const cameraName=f=>f===FRONT?'front':'rear';

const READY_MS=5000,SHOT_MS=5000;
const wait=ms=>new Promise(r=>setTimeout(r,ms));

// Pictures one at a time, each thrown away once read; a picture the phone never delivers is given up on (the next one is asked for).
export function createShooter({cam,ready,active=()=>AppState.currentState==='active',remove=uri=>FileSystem.deleteAsync(uri,{idempotent:true})}){
  let chain=Promise.resolve();
  const one=async()=>{
    if(!active())return null; // he is in another app: the camera is asleep
    for(const t0=Date.now();!ready();await wait(60))if(Date.now()-t0>READY_MS)throw new Error("the camera hasn't opened");
    const c=cam();if(!c)return null;
    let t;
    const shot=c.takePictureAsync({quality:0.5,base64:true}).then(p=>{if(p&&p.uri)Promise.resolve(remove(p.uri)).catch(()=>{});return p;});
    shot.catch(()=>{});
    const p=await Promise.race([shot,new Promise((_,no)=>{t=setTimeout(()=>no(new Error("the camera didn't give a picture")),SHOT_MS);})]).finally(()=>clearTimeout(t));
    return(p&&p.base64)||null;
  };
  return()=>{const p=chain.then(one);chain=p.catch(()=>{});return p;};
}

export default function LiveCamera({color='#FF7A00',bottom=0,onClose}){
  useKeepAwake('jarvis-live-camera'); // both hands on what he is showing: the screen stays on
  const{width:W,height:H}=useWindowDimensions();
  const[facing,setFacing]=useState(OPENS_ON);
  const[size,setSize]=useState('1280x960');
  const[st,setSt]=useState({s:'starting',why:''});
  const cam=useRef(null),ready=useRef(false),eyes=useRef(null),sized=useRef('');
  useEffect(()=>{
    const call='c'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
    const e=createEyes({shoot:createShooter({cam:()=>cam.current,ready:()=>ready.current}),
      see:b=>liveSee({...b,call}),show:showLive,onState:(s,why)=>setSt({s,why})});
    eyes.current=e;setLiveEyes(e);e.start(cameraName(OPENS_ON));
    return()=>{e.stop();setLiveEyes(null);ready.current=false;};
  },[]);
  async function onReady(){
    ready.current=true;
    if(sized.current===facing)return;
    sized.current=facing; // once per camera: the nearest size this phone really has
    try{const s=pickSize(await cam.current?.getAvailablePictureSizesAsync?.());if(s&&s!==size)setSize(s);}catch{}
  }
  const other=facing===REAR?FRONT:REAR;
  const flip=()=>{ready.current=false;setFacing(other);eyes.current?.flipped(cameraName(other));};
  const w=Math.min(W,H)<500&&W>H?90:120,blind=st.s==='blind';
  return(
    <View style={[c.box,{width:w,height:Math.round(w*4/3),bottom:bottom+10,borderColor:blind?'#E05555':color}]}>
      <CameraView ref={cam} style={StyleSheet.absoluteFill} facing={facing} pictureSize={size} mode="picture" mute animateShutter={false}
        onCameraReady={onReady} onMountError={()=>{ready.current=false;setSt({s:'blind',why:"the camera didn't open"});}}/>
      <TouchableOpacity style={[c.btn,{top:4,right:4}]} onPress={onClose} hitSlop={HIT} accessibilityLabel="Turn the camera off"><Text style={c.btnT}>✕</Text></TouchableOpacity>
      <TouchableOpacity style={[c.btn,c.flip,{top:4,left:4}]} onPress={flip} hitSlop={HIT} accessibilityLabel={`Switch to the ${cameraName(other)} camera`}><Text style={c.flipT}>⟲ {cameraName(other).toUpperCase()}</Text></TouchableOpacity>
      <View style={c.foot}><Text style={[c.footT,{color:blind?'#FF8A8A':'#FFF'}]} numberOfLines={3}>{blind?`CAN'T SEE: ${st.why}`:st.s==='seeing'?`J.A.R.V.I.S. SEES THIS\n${cameraName(facing).toUpperCase()} CAMERA`:`OPENING THE ${cameraName(facing).toUpperCase()} CAMERA…`}</Text></View>
    </View>
  );
}
const HIT={top:8,bottom:8,left:8,right:8};
const c=StyleSheet.create({
  box:{position:'absolute',right:10,borderRadius:10,borderWidth:1.5,overflow:'hidden',backgroundColor:'#000',zIndex:20,elevation:8},
  btn:{position:'absolute',width:30,height:30,borderRadius:15,backgroundColor:'rgba(0,0,0,0.6)',alignItems:'center',justifyContent:'center'},
  flip:{width:undefined,paddingHorizontal:8},
  flipT:{fontFamily:'monospace',color:'#FFF',fontSize:10,fontWeight:'700'},
  btnT:{color:'#FFF',fontSize:15,fontWeight:'700'},
  foot:{position:'absolute',left:0,right:0,bottom:0,backgroundColor:'rgba(0,0,0,0.6)',paddingVertical:3,paddingHorizontal:4},
  footT:{fontFamily:'monospace',fontSize:7,letterSpacing:0.5,textAlign:'center'},
});
