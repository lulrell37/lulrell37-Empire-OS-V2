import React,{useState,useEffect,useRef,useCallback,useMemo}from 'react';
import{View,Text,StyleSheet,TextInput,TouchableOpacity,FlatList,KeyboardAvoidingView,Platform,ActivityIndicator,ScrollView,Modal,Image,Alert,Keyboard,BackHandler,AppState}from 'react-native';
import{SafeAreaView}from 'react-native-safe-area-context';
import{Audio}from 'expo-av';
import*as Speech from 'expo-speech';
import{phoneVoiceOpts,phoneText,warmPhoneVoice}from '../services/phoneVoice';
import*as ImagePicker from 'expo-image-picker';
import*as DocumentPicker from 'expo-document-picker';
import*as VideoThumbnails from 'expo-video-thumbnails';
import{Camera}from 'expo-camera';
import*as FileSystem from 'expo-file-system';
import{PERSONA_LIST,getPersona,resolveSpecialist,relayAllowed,relayNeedsJudgment,promisedHandoffs,handoffNames}from '../personas/personas';
import{callPersona,textToSpeech,transcribeAudio,queryMemory,webSearch,getLastTtsFailReason,araSpokenScript}from '../services/aiService';
import{startAraLive,stopAraLive,liveReady,isAraLiveActive}from '../services/realtimeVoice';
import{reportError}from '../../ErrorBanner';
import{drStart,drGetActive,drTick,drDismiss,drDeliverPending,DR_POLL_MS}from '../services/deepResearch';
import{autoTraderBusy}from '../services/autoTrader';
import{autoScoutBusy}from '../services/autoScout';
import{autoAtlasBusy}from '../services/autoAtlas';
import{handleCommands,stripCommands}from '../services/commandHandler';
import{cuedFor,ARA_VOICE}from '../services/voiceCues';
import{reportIssue,clearIssueKey,notify}from '../services/report';
import{logCrash}from '../services/crashLog';
import{googleReadInjections,googleWriteCommands}from '../services/googleCommands';
import{courseInjections}from '../services/stephanieCourse';
import{sharedInjections,followNotes,followFinal,teamIntent,araDoing}from '../services/sharedDesk';
import{startClipScan,startTranscribe,runBrowse}from '../services/clipScan';
import{scanTags}from '../services/noteCommands';
import{allMatches}from '../matchAllFix';
import{cancelJarvisTurn}from '../services/jarvisEngine';
import{playOpts,speechRate,applyRate,onVoiceSpeedChange,voiceRate,setVoiceSpeed,VOICE_SPEED_MIN,VOICE_SPEED_MAX}from '../services/voiceSpeed';
import SpeedSlider from '../components/SpeedSlider';
import{driveUploadFile,googleConnected}from '../services/googleClient';
import{getMessages,saveMessage,getAllPersonaPics,savePersonaMemory,getSetting,setSetting,getExpenseSummary,addBuildJob,updateBuildJob,getBuildJob,getBuildJobByIssue,getBuildJobs,deleteBuildJob,buildJobRepo,DEFAULT_BUILD_REPO,getCustomPrompt,getAllLeads,addClipJob,addWatchJob,getActiveWatchJobs,getActiveClipJobs,getActiveBuildJobs,getClipJobs,getWatchJobs,getGeneratingContentItems,getUnreadPersonas,getUnreadMessages,markPersonaRead,getContentItems,getContentTally,getContentPages,updateContentItem,getHudState,getOpenTrades}from '../services/database';
import{compileBatch,publishContent,contentStatusLine}from '../services/socialPublish';
import{pollContentJobs}from '../services/contentJobs';
import{speak as speakOneShot}from '../services/voice';
import{fileBuildRequest,replyToBuild,mergeBuild,cancelBuild,createProjectRepo,fileClipJob,fileWatchJob,setRepoSecret,WATCH_REPO}from '../services/buildAgent';
import{pollBuildJobs}from '../services/buildJobs';
import{pollClipJobs}from '../services/clipJobs';
import{pollWatchJobs}from '../services/watchJobs';
import{refreshNewsBrief}from '../services/newsWire';
import{jobProgress}from '../services/jobEta';
import{tlChartModel,tlSnapshot,tlFormatSnapshot,tlPlaceOrder,tlClosePosition,tlModifyPosition,tlPositions,MAX_QTY,MAX_OPEN_POSITIONS}from '../services/tradeLocker';
import{recordTradeOpen,reconcileOpenTrades,traderJournalBlock,setStrategy,setTradeReview,TRADER_ID}from '../services/tradeJournal';
import{loadBackend,loadKeys,loadGitHubToken}from '../services/keyStore';
import useEmpireStore from '../store/useEmpireStore';
import{useIsFocused,useFocusEffect,CommonActions}from '@react-navigation/native';
import OfficeScene from './command/OfficeScene';
import Canvas from './command/Canvas';
import ActivityPane from './command/ActivityPane';
import LiveCamera from './command/LiveCamera';
import ScreenControl,{openHands}from './command/ScreenControl';
import{convokeCouncil}from '../services/council';
import{fetchCouncilLive,COUNCIL_PHASE_LABEL}from '../services/councilLive';
import{runInboundScan,importInboundForm}from '../services/inbound';
import{pushLeadsToSheet}from '../services/leadsSheet';
import NudgeBar from './command/NudgeBar';
import{parseChartSpec}from '../services/chartSpec';
import{extractUrls,fetchLinkContext,linkContextToBlock}from '../services/mediaContext';
import{prepareImage}from '../services/imagePrep';
import{presentFor,OPEN_LEVEL}from '../services/chatPresence';
import{mic,endpointer}from '../services/mic';
import{playClip,keepAlive}from '../services/clipPlayer';

const TEAM_PHOTO=require('../../assets/teamphoto.png');
const HANDS_FREE_SILENCE_MS=2500;      // quiet for this long AFTER a normal utterance -> stop (room to breathe mid-thought)
const HANDS_FREE_SILENCE_SLOW_MS=3500; // longer grace when barely anything has been said yet (slow starter)
const HANDS_FREE_MAX_MS=90000;      // hard cap on one hands-free take
const HANDS_FREE_NOMETER_MS=8000;   // devices that don't report metering -> fixed take
const HANDS_FREE_NOVOICE_MS=7000;   // mic open this long with no voice at all -> give up, discard the take
const MANUAL_MAX_MS=120000;         // manual SPEAK take: 2-min safety backstop only (user taps STOP REC)
// Faster models for voice turns (lower latency to first audio). Gated behind the
// voice_fast_model setting; grok is omitted so ROGUE keeps its own grok model.
const VOICE_MODELS={claude:'claude-haiku-4-5',openai:'gpt-4o-mini'};
const PLAYBACK_WEDGE_MS=4000;       // playback position frozen this long -> treat as finished
const PLAYBACK_MAX_MS=20000;        // absolute ceiling on one spoken segment
// Synthetic speech-loudness envelope for the persona orb (no real FFT in Expo).
function synthAmp(){
  const t=Date.now()/1000;
  return Math.max(0.18,Math.min(1,0.32+0.34*(0.5+0.5*Math.sin(t*6.3))+0.22*Math.sin(t*15.1)+0.12*Math.sin(t*27.7)));
}
// A persona stalling ("give me a minute", "that's not it") isn't done yet —
// short remarks like these mean it's still working, not handing the floor
// back. Caught in hands-free voice turns so the mic doesn't reopen for Mr.
// Burrus to prompt it again; instead it keeps going on its own. Real answers
// run longer than this, so length alone rules most of them out.
const INTERIM_REPLY_PATTERNS=[/give me (a|one|just a) (minute|moment|sec(ond)?)/i,/\bhold on\b/i,/\bhang on\b/i,/\bbear with me\b/i,/\bjust a (sec(ond)?|moment)\b/i,/\bone (moment|sec(ond)?)\b/i,/\blet me (try|check|look|dig|pull) .{0,24}again\b/i,/\b(that'?s|this) (isn'?t|is not|not) (it|right|quite it)\b/i,/\bstill (working|looking|checking|digging|thinking) on (it|that|this)\b/i,/\bworking on it\b/i,/\blet me (get|pull|find) (that|this|it)( for you)?\b/i];
function isInterimReply(text){
  const t=(text||'').trim();
  if(!t||t.length>220)return false;
  return INTERIM_REPLY_PATTERNS.some(re=>re.test(t));
}
// Provision the watch repo's ANTHROPIC_API_KEY once per session, best-effort —
// mirrors how createProjectRepo wires client repos. If it's already set (or the
// token can't), the job still files; the agent just needs the key to exist.
// Short verb phrases for the banner / orb-aura when an auto-agent is mid-cycle.
const AGENT_LABEL={scout:'scanning for leads',atlas:'working the desk',talon:'watching the markets'};
let watchSecretTried=false;
async function ensureWatchSecret(){
  if(watchSecretTried)return;
  watchSecretTried=true;
  try{
    const k=await loadKeys().catch(()=>null);
    if(k?.claude)await setRepoSecret(WATCH_REPO,'ANTHROPIC_API_KEY',k.claude);
  }catch{/* likely already set, or no permission — surfaced by the job itself */}
}

// The last of their chat, for the call to pick up from.
function recentLines(list){
  const t=(list||[]).filter(m=>(m.role==='user'||m.role==='assistant')&&typeof m.content==='string'&&m.content.trim()&&!m.streaming).slice(-20)
    .map(m=>`${m.role==='user'?'Mr. Burrus':'You'}: ${stripCommands(m.content).slice(0,500)}`).join('\n');
  return t?`\n\n[YOUR LAST MESSAGES WITH HIM, oldest first. This call carries on from them:]\n${t}`:'';
}

const INTERIM_CONTINUE_MAX=4;         // consecutive stalls before giving the mic back to Mr. Burrus anyway
const INTERIM_CONTINUE_PROMPT='[Keep going — give the real answer now, out loud. Do not just say you need more time again.]';

// embed (GameScreen, owner 2026-12-13: "chat should be on the side in a window beside the persona if I click speak… all chat
// functionality and features should still work, speak, voice, pause, mute, auto"): this same screen in a side window over the
// game, {persona, open, onClose}. It opens straight on the text chat with that persona (history, mic, voice, pause, mute, hands-free
// auto, GO LIVE, attachments, activity tab: all of it); the 3D office view is left out (the game is the 3D); back / ✕ closes the
// window. It stays mounted while hidden, so a reply still coming lands in the chat.
export default function CommandScreen({navigation,route,embed}){
  const[activePersona,setActivePersona]=useState('jarvis');
  const[mode,setMode]=useState('direct');
  const[input,setInput]=useState('');
  const[pendingImages,setPendingImages]=useState([]); // staged {uri,mime} — attached but not sent until SEND
  const[messages,setMessages]=useState([]);
  const[groupMessages,setGroupMessages]=useState([]);
  const[loading,setLoading]=useState(false);
  const[voiceOn,setVoiceOn]=useState(false);
  const[voicePaused,setVoicePaused]=useState(false);
  const[voiceMuted,setVoiceMuted]=useState(false);
  const[continuous,setContinuous]=useState(false);
  const[recording,setRecording]=useState(false);
  const[handsFree,setHandsFree]=useState(false);
  const[araLiveOn,setAraLiveOn]=useState(false);
  const[araLiveState,setAraLiveState]=useState('stopped'); // 'connecting'|'listening'|'speaking'|'stopped'
  const liveForRef=useRef('ara'); // the persona on the live line
  const[liveCam,setLiveCam]=useState(false); // J.A.R.V.I.S.'s live call: the camera he shows him things with; off at the start of every call
  const[liveHands,setLiveHands]=useState(null); // his hands on the phone, for that call only; null where the phone hasn't got them
  const[composerH,setComposerH]=useState(0);
  const jarvisLive=araLiveOn&&liveForRef.current==='jarvis'&&activePersona==='jarvis'&&mode==='direct';
  const jarvisUp=jarvisLive&&araLiveState!=='connecting'&&araLiveState!=='stopped';
  useEffect(()=>{if(!jarvisLive&&liveCam)setLiveCam(false);},[jarvisLive,liveCam]);
  const araLiveMsgIdRef=useRef(null); // the assistant bubble currently being filled by A.R.A. LIVE's streamed transcript
  const araLiveUserMsgIdRef=useRef(null); // the user bubble currently being filled by A.R.A. LIVE's live transcript of you
  const[customPersonas,setCustomPersonas]=useState([]);
  const[showCustomPicker,setShowCustomPicker]=useState(false);
  const[selectedCustom,setSelectedCustom]=useState([]);
  const[personaPics,setPersonaPics]=useState({});
  const[showCamera,setShowCamera]=useState(false);
  const[cameraRef,setCameraRef]=useState(null);
  const[clipUp,setClipUp]=useState(null); // 0..1 while uploading a clip for R.O.G.U.E., else null
  const[view,setView]=useState(embed?'text':'viz'); // viz | text
  const[orbLevel,setOrbLevel]=useState('office'); // lifted so it survives the viz/text toggle — 'office' (all desks) | 'desk' (face-to-face)
  const officeRef=useRef(null);
  const[tradeBusy,setTradeBusy]=useState(false); // guards against two proposals landing at once
  const[deepResearch,setDeepResearch]=useState(null); // deep_research row + progressObj; null when idle. Persisted — see services/deepResearch.js
  // THE CANVAS — a persona has turned the viz panel into an interactive surface
  // ({kind:'chart'|'notes'|'tasks', ...}); null = the orb. `canvasChip` is the
  // non-intrusive "tap to view" prompt shown when it's surfaced from chat view.
  const[artifact,setArtifact]=useState(null);
  const[canvasChip,setCanvasChip]=useState(null);
  const canvasRef=useRef(null);
  const viewRef=useRef('viz');
  const[project,setProject]=useState(null); // THE FIRM: active client project A.R.A. is coordinating — {name,brief,target,repo,contributions[],startedAt}
  const projectRef=useRef(null);
  const activePersonaRef=useRef('jarvis');
  const modeRef=useRef('direct');
  const orbLevelRef=useRef('office');
  const isFocusedRef=useRef(true);
  // Personas with a reply sitting unread because Mr. Burrus left that orb
  // before it landed (zoomed out, switched orbs, or went back to the city).
  // Drives the badge dot on the sphere; cleared the moment he zooms back in.
  const[unreadPersonas,setUnreadPersonas]=useState(()=>new Set());
  // Personas mid-relay — one persona asked another and is waiting on its answer
  // right now. Feeds the pulsing gold "working" aura on the galaxy sphere.
  const[relayBusy,setRelayBusy]=useState(()=>new Set());
  // S.C.O.U.T. / A.T.L.A.S. / T.A.L.O.N. running an auto-cycle right now — polled
  // while the galaxy is open so their orb gets the same working aura.
  const[agentBusy,setAgentBusy]=useState(()=>new Set());
  // Background queue work in flight — video watches, clip edits, builds, FORGE
  // media generation. Polled while this screen is focused; feeds both the banner
  // chips and the galaxy "working" aura so Mr. Burrus never has to guess.
  const[bgJobs,setBgJobs]=useState([]);
  // Live status of a running Empire Council meeting (backend-driven) — feeds the
  // notification strip and the gold "speaking now" glow on the galaxy orbs.
  const[councilLive,setCouncilLive]=useState(null);
  const councilLiveRef=useRef(null);
  const councilWasActiveRef=useRef(false);
  const[googleAction,setGoogleAction]=useState(null); // pending Google action awaiting a confirm tap
  const[googleBusy,setGoogleBusy]=useState(false);
  const googleActionRef=useRef(null);
  const googleQueueRef=useRef([]);
  const vizRef=useRef({speaking:false,amplitude:0,color:'#E8C98A',personaId:'jarvis'}).current;
  const inputRef=useRef('');       // mirrors `input` so send() never misses a pending keystroke
  const textInputRef=useRef(null);
  const flatRef=useRef(null);
  const openedRef=useRef(0);
  const atBottomRef=useRef(true);   // is the chat scrolled to (near) the bottom?
  // Only HIS scrolling decides whether the chat follows new text. The list's own
  // animated scrollToEnd fires onScroll too, and mid-animation it looks "not at
  // the bottom" — that used to switch following off by itself. So: while his
  // finger is on it, his position counts (scroll up and it stops following);
  // anything else — a fling coasting, a programmatic scroll — can only turn
  // following back on, by reaching the bottom.
  const userScrollRef=useRef(false);
  const NEAR_BOTTOM=80;
  const nearBottom=(e)=>{const{contentOffset,contentSize,layoutMeasurement}=e.nativeEvent;return(contentSize.height-contentOffset.y-layoutMeasurement.height)<NEAR_BOTTOM;};
  const followToEnd=(animated=true)=>{if(atBottomRef.current)flatRef.current?.scrollToEnd({animated});};
  // Voice speed slider moved — re-rate whatever is playing right now.
  // The SPEED chip's slider and the one in Settings → AI are the same setting.
  const[speedOpen,setSpeedOpen]=useState(false);
  const[voiceSpeedUi,setVoiceSpeedUi]=useState(voiceRate());
  useEffect(()=>onVoiceSpeedChange((r)=>{setVoiceSpeedUi(r);applyRate(soundRef.current);}),[]);
  // Opening a chat (or switching persona / direct↔group) lands on the latest
  // message — twice, since long histories finish measuring after first paint.
  useEffect(()=>{
    if(view==='viz'||view==='activity')return;
    atBottomRef.current=true;
    const t1=setTimeout(()=>followToEnd(false),60);
    const t2=setTimeout(()=>followToEnd(false),400);
    const t3=setTimeout(()=>followToEnd(false),1200),t4=setTimeout(()=>followToEnd(false),2600);   // the thread comes from the server after the first paint
    openedRef.current=Date.now();
    return()=>{clearTimeout(t1);clearTimeout(t2);clearTimeout(t3);clearTimeout(t4);};
  },[view,activePersona,mode,embed?.open]);   // the game's chat window opened again: the newest message, not where he left it
  const abortRef=useRef(null);
  const contRef=useRef(false);
  const soundRef=useRef(null);
  const speakCancelRef=useRef(null); // stops the in-progress voice+text reveal
  // A dropped ElevenLabs call used to fail completely silently — the reply
  // just fell back to the phone's flat native voice with no indication why,
  // which read as a persona randomly "losing" its voice. Surface the reason
  // once per distinct cause instead of repeating it on every single reply.
  const voiceWarnRef=useRef(null);
  function warnVoiceFallback(){
    const reason=getLastTtsFailReason()||'ElevenLabs returned no audio (no error given)';
    if(voiceWarnRef.current===reason)return;
    voiceWarnRef.current=reason;
    reportError('Voice fell back to the device voice — '+reason);
    // Also in Settings → DIAGNOSTICS (timestamped) and the top strip, so it
    // can't be missed if the red overlay is hidden or tapped away.
    try{logCrash('voice','Voice fell back to the device voice — '+reason);}catch{}
    try{reportIssue('voice','Voice fell back to the phone voice',new Error(reason),{severity:'error',ttlMs:30*60000});}catch{}
  }
  // Phone-voice backup text: for A.R.A. cues/whispers stripped and names spoken (never Grok).
  const phoneSay=(id,t)=>phoneText(t);
  const phoneSpeakReady=(id)=>warmPhoneVoice();
  const voiceControlRef=useRef(null); // {pause(),resume()} for whatever is currently speaking — set by speakWithReveal, null when nothing is
  // --- streamed sentence-chunked TTS (ElevenLabs personas, voice on) ---
  const streamSpeakActiveRef=useRef(false);
  const ttsTextQueueRef=useRef([]);   // [{text,idx}] sentences waiting to be synthesized
  const ttsAudioQueueRef=useRef([]);  // [{uri,text,idx}] synthesized, waiting to play
  const ttsInputClosedRef=useRef(false); // LLM stream finished, no more sentences coming
  const ttsSynthBusyRef=useRef(false);
  const ttsSpokenRef=useRef('');      // text already voiced — drives the reveal
  const ttsCancelRef=useRef(false);
  const ttsGenRef=useRef(0);         // bumped each reply so a stale pump can't write into the next
  const ttsPlayedCountRef=useRef(0); // audio segments actually played this reply
  const voiceFastRef=useRef('1');
  const recordingRef=useRef(null);
  const endRef=useRef(null); // this take's end-of-speech judge (mic.js)
  const araWsRef=useRef(null);
  const araChunksRef=useRef([]);
  const handsFreeRef=useRef(false);
  const loadingRef=useRef(false);
  const passoffDoneRef=useRef(null); // releases a ▶ pass-off that was stopped
  const voicePausedRef=useRef(false);
  const silenceTimerRef=useRef(null);
  const emptyTakeRef=useRef(false); // hands-free take that never heard a voice — discard, don't transcribe
  const recBusyRef=useRef(false); // true while a recorder is preparing OR being torn down
  const recFailStreakRef=useRef(0); // consecutive "recorder wedged" failures — stop retrying after a few
  const recPollRef=useRef(null);  // interval polling the recorder's metering
  const recStartRef=useRef(0);
  const manualRef=useRef(false); // true while the current take was started by the SPEAK button
  const interimContinueRef=useRef(null); // {isGroup} set when the last voiced reply was a stall — consumed by the auto-listen effect to keep the persona going instead of reopening the mic
  const interimStreakRef=useRef(0);      // consecutive stalls this turn — capped by INTERIM_CONTINUE_MAX
  const lastSpokenRef=useRef('');        // the last thing a persona said out loud — used to reject the mic hearing itself
  const{flagFirmIssue,clearFirmIssue,setActivity}=useEmpireStore();
  const screenFocused=useIsFocused();
  const isFocused=screenFocused&&(!embed||!!embed.open);   // a hidden side window counts as not focused

  useEffect(()=>{contRef.current=continuous;},[continuous]);
  useEffect(()=>{handsFreeRef.current=handsFree;},[handsFree]);
  useEffect(()=>{if(!vizRef.speaking){vizRef.personaId=activePersona;vizRef.color=getPersona(activePersona).color;}},[activePersona]);// eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{loadingRef.current=loading;},[loading]);
  useEffect(()=>{voicePausedRef.current=voicePaused;},[voicePaused]);
  // VOICE ON is remembered (it went back to OFF every time this screen loaded); the game's talk window starts with it on
  useEffect(()=>{getSetting('voice_replies',embed?'1':'0').then(v=>setVoiceOn(v==='1')).catch(()=>{});},[]);// eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{getSetting('voice_fast_model','1').then(v=>{voiceFastRef.current=v;}).catch(()=>{});},[]);
  useEffect(()=>{projectRef.current=project;},[project]);
  useEffect(()=>{activePersonaRef.current=activePersona;},[activePersona]);
  useEffect(()=>{modeRef.current=mode;},[mode]);
  useEffect(()=>{orbLevelRef.current=orbLevel;},[orbLevel]);
  useEffect(()=>{isFocusedRef.current=isFocused;},[isFocused]);
  useEffect(()=>{viewRef.current=view;},[view]);
  // A surfaced canvas belongs to the persona that raised it — drop it when the
  // conversation moves to a different persona or into group mode.
  useEffect(()=>{setArtifact(null);setCanvasChip(null);},[activePersona,mode]);
  // Load which personas already have a reply waiting from a previous session
  // (the screen fully remounts on a return from the city, so this can't live
  // in component state alone).
  useEffect(()=>{getUnreadPersonas().then(list=>setUnreadPersonas(new Set(list))).catch(()=>{});},[]);
  // Poll the auto-agents' cycle flags while the galaxy is on screen so
  // S.C.O.U.T. / A.T.L.A.S. / T.A.L.O.N. light up their orb while working.
  useEffect(()=>{
    if(!isFocused||view!=='viz'||orbLevel!=='office'){setAgentBusy(prev=>prev.size?new Set():prev);return;}
    const tick=()=>{
      const next=new Set();
      try{if(autoScoutBusy())next.add('scout');}catch{}
      try{if(autoAtlasBusy())next.add('atlas');}catch{}
      try{if(autoTraderBusy())next.add('talon');}catch{}
      setAgentBusy(prev=>{
        if(prev.size===next.size&&[...next].every(id=>prev.has(id)))return prev;
        return next;
      });
    };
    tick();
    const iv=setInterval(tick,600);
    return()=>clearInterval(iv);
  },[isFocused,view,orbLevel]);
  // Background queue work (watch / clip / build / FORGE) -> the banner + orb aura.
  // Runs whenever this screen is focused regardless of view, so the chips are
  // there in chat too.
  useEffect(()=>{
    if(!isFocused&&!loading){setBgJobs(j=>j.length?[]:j);return;}
    let alive=true;
    const pull=async()=>{
      try{
        const[w,c,b,g,clipHist,watchHist]=await Promise.all([
          getActiveWatchJobs().catch(()=>[]),
          getActiveClipJobs().catch(()=>[]),
          getActiveBuildJobs().catch(()=>[]),
          getGeneratingContentItems().catch(()=>[]),
          getClipJobs(12).catch(()=>[]),
          getWatchJobs(12).catch(()=>[]),
        ]);
        if(!alive)return;
        const out=[];
        for(const j of w){
          const p=jobProgress('watch',j,watchHist,0.05);
          out.push({key:'watch:'+j.id,persona:j.persona||'rogue',label:j.status==='watching'?'watching a video':'video queued to watch',frac:p?.frac});
        }
        for(const j of c){
          const p=jobProgress('clip',j,clipHist,0.05);
          out.push({key:'clip:'+j.id,persona:'rogue',label:j.status==='editing'?'cutting a clip':'clip queued to edit',frac:p?.frac});
        }
        for(const j of b)out.push({key:'build:'+j.id,persona:j.project_name?'ara':'jarvis',label:`building #${j.issue_number}`});
        if(g.length)out.push({key:'forge',persona:'forge',label:g.length>1?`generating ${g.length} pieces`:'generating media'});
        setBgJobs(prev=>{
          if(prev.length===out.length&&out.every((x,i)=>x.key===prev[i]?.key&&x.label===prev[i]?.label&&x.frac===prev[i]?.frac))return prev;
          return out;
        });
      }catch{}
    };
    pull();
    const iv=setInterval(pull,5000);
    return()=>{alive=false;clearInterval(iv);};
  },[isFocused,loading]);
  // Poll the backend for a running council meeting while this screen is focused:
  // fast (5s) once one is live so the banner + speaking-orb glow track it turn
  // by turn, slow (every ~4th tick = 20s) the rest of the time.
  useEffect(()=>{councilLiveRef.current=councilLive;},[councilLive]);
  useEffect(()=>{
    if(!isFocused)return;
    let alive=true,slow=0;
    const pull=()=>fetchCouncilLive().then(s=>{if(alive)setCouncilLive(s);}).catch(()=>{});
    pull();
    const iv=setInterval(()=>{
      if(councilLiveRef.current&&councilLiveRef.current.active){pull();}
      else{slow=(slow+1)%4;if(slow===0)pull();}
    },5000);
    return()=>{alive=false;clearInterval(iv);};
  },[isFocused]);
  // Council meeting status -> the notification strip, and a chat line when it
  // finishes. The gold "speaking now" glow is wired through busyPersonas below.
  const councilBannerRef=useRef('');
  useEffect(()=>{
    const cl=councilLive;
    if(cl&&cl.active){
      const who=cl.speaking?getPersona(cl.speaking)?.name:null;
      const pct=typeof cl.progress==='number'?` · ${Math.round(cl.progress*100)}%`:'';
      const text=who
        ? `COUNCIL in session — ${who} speaking${pct}`
        : `COUNCIL · ${COUNCIL_PHASE_LABEL[cl.phase]||cl.phase||'meeting'}${pct}`;
      if(text!==councilBannerRef.current){
        councilBannerRef.current=text;
        flagIssue('council-live',text,
          cl.round?`Round ${cl.round} of ${cl.rounds}. The full transcript lands as a note when they finish.`
                  :'The council is meeting now — this runs a few minutes.','info');
      }
    }else if(councilBannerRef.current){
      councilBannerRef.current='';
      clearIssue('council-live');
    }
    const nowActive=!!(cl&&cl.active);
    if(councilWasActiveRef.current&&!nowActive){
      if(cl&&cl.phase==='done'){
        pushSystemMsg(`— COUNCIL · meeting complete${cl.headline?` — "${cl.headline}"`:''} — ask any persona for [READ_NOTE: Empire Council] for the full transcript —`);
      }else if(cl&&(cl.phase==='error'||cl.phase==='stale')){
        pushSystemMsg('— COUNCIL · the meeting ended early — check the backend logs —');
      }
    }
    councilWasActiveRef.current=nowActive;
  },[councilLive]);// eslint-disable-line react-hooks/exhaustive-deps
  // Zooming into a persona's orb for direct chat — if a reply was queued while
  // Mr. Burrus was away, it's already visible as text (loadHistory just pulled
  // it in); this delivers the catch-up voice line and clears the badge.
  useEffect(()=>{
    if(!presentFor({focused:isFocused,mode,view,level:orbLevel,active:activePersona,embedOpen:!!embed},activePersona))return;
    const persona=activePersona;
    getUnreadMessages(persona).then(async(rows)=>{
      if(!rows||!rows.length)return;
      await markPersonaRead(persona).catch(()=>{});
      setUnreadPersonas(prev=>{if(!prev.has(persona))return prev;const n=new Set(prev);n.delete(persona);return n;});
      if(!voiceOn||voiceMuted)return;
      const p=getPersona(persona);
      speakOneShot(rows.map(r=>r.content).join('  '),p.elevenlabsVoiceId,p.name).catch(()=>{});
    }).catch(()=>{});
  },[activePersona,mode,orbLevel,view,isFocused,embed?.open]);// eslint-disable-line react-hooks/exhaustive-deps
  // Landed here from a map landmark (e.g. the S.C.O.U.T. ledger) with a persona
  // to open straight into. Clear the param after so refocusing this screen
  // later doesn't keep bouncing back to it.
  useEffect(()=>{
    const pid=embed?(embed.open&&embed.persona):route?.params?.persona;
    if(pid&&PERSONA_LIST.some(p=>p.id===pid)){
      setActivePersona(pid);setMode('direct');setView('text');setOrbLevel(OPEN_LEVEL);
      if(!embed)navigation.setParams({persona:undefined});
    }
  },[route?.params?.persona,embed?.persona,embed?.open]);// eslint-disable-line react-hooks/exhaustive-deps
  // the side window closing (✕, back, or the game: he walked away) ends the mic, hands-free and any voice
  useEffect(()=>{if(embed&&!embed.open){setHandsFree(false);handsFreeRef.current=false;clearSilenceTimer();if(recordingRef.current){if(!manualRef.current)emptyTakeRef.current=true;stopRecording();}stopAudio();}},[embed?.open]);// eslint-disable-line react-hooks/exhaustive-deps
  // THE FIRM: hydrate the active client project (persisted in app_settings) so it
  // survives an app restart and A.R.A. picks up where she left off.
  useEffect(()=>{
    if(!isFocused)return;
    getSetting('active_project','').then(raw=>{
      try{setProject(raw?JSON.parse(raw):null);}catch{setProject(null);}
    }).catch(()=>{});
  },[isFocused]);
  // Pull any new website-form submissions into the pipeline when S.C.O.U.T. opens.
  useEffect(()=>{
    if(!isFocused||activePersona!=='scout')return;
    importInboundForm().then(n=>{if(n>0)pushSystemMsg(`— PIPELINE · ${n} new inbound lead${n===1?'':'s'} from the site —`);}).catch(()=>{});
  },[isFocused,activePersona]);// eslint-disable-line react-hooks/exhaustive-deps
  // THE FIRM health check — a project needs GitHub connected to build. Flag it in
  // the notification strip up front rather than at the moment of failure.
  useEffect(()=>{
    if(!isFocused||!project){clearIssue('gh-missing');return;}
    let cancelled=false;
    loadGitHubToken().then(tok=>{
      if(cancelled)return;
      if(!tok){
        flagIssue('gh-missing',"GitHub isn't connected — A.R.A. can't create repos or file builds","Open Settings › Dev, paste a classic GitHub token with the \"repo\" and \"workflow\" scopes, and tap CONNECT.",'error');
      }else{
        clearIssue('gh-missing');
        if(project.target==='new'&&!project.repo)flagIssue('repo-pending',`The "${project.name}" repo isn't ready yet`,"Creation is in progress or failed. If it doesn't clear in a minute, tell A.R.A. to retry the repo.",'warn');
        else clearIssue('repo-pending');
      }
    }).catch(()=>{});
    return()=>{cancelled=true;};
  },[isFocused,project?.name,project?.repo?.repo,project?.target]);// eslint-disable-line react-hooks/exhaustive-deps
  // Continuous-voice loop: the single source of truth for re-opening the mic.
  // Whenever hands-free is on and nothing is thinking, speaking or already
  // recording, listen again. Playback callbacks null soundRef and clear loading;
  // this effect notices the state settle and fires — which the old inline
  // maybeAutoListen() calls missed because they ran before loading flipped.
  useEffect(()=>{
    if(!handsFree||voicePaused)return;
    if(loading||recording||!isFocused)return;
    const t=setTimeout(()=>{
      if(!(handsFreeRef.current&&!loadingRef.current&&!recordingRef.current&&!recBusyRef.current&&!voicePausedRef.current&&!soundRef.current))return;
      // The persona just stalled ("give me a minute", "that's not it") instead
      // of handing back the floor — let it keep working instead of opening the
      // mic for Mr. Burrus to prompt it again.
      if(interimContinueRef.current){
        const pending=interimContinueRef.current;
        interimContinueRef.current=null;
        runRound(INTERIM_CONTINUE_PROMPT,pending.isGroup);
        return;
      }
      startRecording();
    },500);
    return()=>clearTimeout(t);
  },[handsFree,voicePaused,loading,recording,isFocused]);// eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{if(mode==='direct')loadHistory(activePersona);},[activePersona,mode]);
  useEffect(()=>{
    audioModeForRecording();
    loadPics();
    return()=>{
      // Full teardown — a half-lived timer / socket / sound is a common crash source.
      clearSilenceTimer();
      clearRecPoll();
      handsFreeRef.current=false;
      manualRef.current=false;
      try{abortRef.current?.abort();}catch{}
      try{speakCancelRef.current?.();}catch{}
      if(recordingRef.current){mic.stop(recordingRef.current).catch(()=>{});recordingRef.current=null;}
      clearSound();
      if(araWsRef.current){try{araWsRef.current.close();}catch{}araWsRef.current=null;}
      stopAraLive();
      try{Speech.stop();}catch{}
    };
  },[]);
  // A.R.A. LIVE only makes sense while you're actually looking at her direct
  // chat — leaving her orb, switching persona/mode, or leaving the screen ends
  // the call rather than leaving it running silently in the background.
  useEffect(()=>{
    if(araLiveOn&&!(activePersona===liveForRef.current&&mode==='direct'&&isFocused)){
      setAraLiveOn(false);setAraLiveState('stopped');
      araLiveMsgIdRef.current=null;araLiveUserMsgIdRef.current=null;
      stopAraLive();
    }
  },[araLiveOn,activePersona,mode,isFocused]);
  // Navigating away from Command: stop listening / speaking immediately. The
  // continuous-voice effect gates on isFocused, so it resumes on return.
  useEffect(()=>{
    if(isFocused)return;
    clearSilenceTimer();
    interimContinueRef.current=null;interimStreakRef.current=0;
    if(recordingRef.current)stopRecording();
    stopAudio();
  },[isFocused]);// eslint-disable-line react-hooks/exhaustive-deps

  async function loadPics(){try{const pics=await getAllPersonaPics();setPersonaPics(pics);}catch{}}

  // The shared thread first (server/routes/chat.js: the same conversation Telegram
  // has, app and Telegram turns together); the phone's own copy only when no server
  // answers. One source at a time, so nothing shows twice.
  async function loadHistory(persona){
    const h=await getMessages(persona,40);
    const local=h.reverse().map(m=>({id:m.id.toString(),role:m.role,content:m.content,persona:m.persona}));
    setMessages(local);
    try{
      const{fetchThread}=await import('../services/sharedChat');
      const t=await fetchThread(persona,40);
      if(!t||!t.length||activePersonaRef.current!==persona)return;
      setMessages(prev=>{
        // A message he sent while this loaded isn't on the server yet: keep it.
        const pending=prev.slice(local.length);
        return [...t.map(m=>({id:'s'+m.id,role:m.role,content:m.content,persona})),...pending];
      });
    }catch{}
  }
  // What this persona remembers going into a turn: the server's thread (2.5 s at most), plus anything here it doesn't have yet.
  async function freshThread(pid,text,here){
    try{
      const{fetchThread}=await import('../services/sharedChat');
      const t=await Promise.race([fetchThread(pid,40),new Promise(r=>setTimeout(()=>r(null),2500))]);
      if(!t||!t.length)return here;
      if(t[t.length-1].role==='user'&&t[t.length-1].content===text)t.pop();   // the message being answered is added after
      const known=new Set(t.map(m=>m.role+'|'+m.content));
      const extra=here.slice(-4).filter(m=>!String(m.id).startsWith('s')&&(m.role==='user'||m.role==='assistant')&&typeof m.content==='string'&&m.content&&m.content!==text&&!known.has(m.role+'|'+m.content));
      return[...t,...extra];
    }catch{return here;}
  }
  // Live thread (owner, 2026-11-27: "I see the Telegram coming in but nothing on the app
  // for a while"): while a direct chat is open, the shared thread is checked every 15 s
  // and when the app comes back to the front. Skipped while a reply is in flight; only
  // redrawn when the server has something new; his messages not on the server yet stay.
  async function refreshThread(){
    if(modeRef.current!=='direct'||loadingRef.current)return;
    const pid=activePersonaRef.current;
    try{
      const{fetchThread}=await import('../services/sharedChat');
      const t=await fetchThread(pid,40);
      if(!t||!t.length||activePersonaRef.current!==pid||loadingRef.current||modeRef.current!=='direct')return;
      const server=t.map(m=>({id:'s'+m.id,role:m.role,content:m.content,persona:pid}));
      setMessages(prev=>{
        const lastS=[...prev].reverse().find(m=>String(m.id).startsWith('s'));
        if(lastS&&lastS.id===server[server.length-1].id&&prev[prev.length-1]?.id===lastS.id)return prev; // nothing new
        const known=new Set(server.map(m=>m.role+'|'+m.content));
        const pending=prev.slice(-4).filter(m=>!String(m.id).startsWith('s')&&typeof m.content==='string'&&!known.has(m.role+'|'+m.content));
        return [...server,...pending];
      });
    }catch{}
  }
  useEffect(()=>{
    if(!isFocused||mode!=='direct')return;
    refreshThread();   // at once: he may have just been talking to them on Telegram or on a call
    const t=setInterval(refreshThread,15000);
    const sub=AppState.addEventListener('change',st=>{if(st==='active')refreshThread();});
    return()=>{clearInterval(t);sub.remove();};
  },[isFocused,mode,activePersona]);// eslint-disable-line react-hooks/exhaustive-deps

  // Is Mr. Burrus actually looking at this persona face-to-face right now? If
  // not — he backed out to the office overview, switched to a different desk,
  // or left for the city — the reply about to be saved should queue unread
  // instead of being spoken live.
  function isPresentFor(pid){
    return presentFor({focused:isFocusedRef.current,mode:modeRef.current,view:viewRef.current,level:orbLevelRef.current,active:activePersonaRef.current,embedOpen:!!embed},pid);
  }

  function clearSilenceTimer(){
    if(silenceTimerRef.current){clearTimeout(silenceTimerRef.current);silenceTimerRef.current=null;}
  }
  function clearRecPoll(){
    if(recPollRef.current){clearInterval(recPollRef.current);recPollRef.current=null;}
  }
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  async function waitUntil(cond,timeout=3000){
    const t0=Date.now();
    while(!cond()&&Date.now()-t0<timeout)await sleep(50);
    return cond();
  }
  async function audioModeForPlayback(){
    try{await Audio.setAudioModeAsync({playsInSilentModeIOS:true,allowsRecordingIOS:false});}catch{}
  }
  async function audioModeForRecording(){
    try{await Audio.setAudioModeAsync({playsInSilentModeIOS:true,allowsRecordingIOS:true});}catch{}
  }
  // The single teardown path for a playback Sound. Nulls soundRef FIRST so the
  // continuous-voice effect / maybeAutoListen can't stay wedged behind a dead
  // sound, then best-effort detaches + stops + unloads.
  async function clearSound(){
    const snd=soundRef.current;
    soundRef.current=null;
    if(!snd)return;
    try{snd.setOnPlaybackStatusUpdate(null);}catch{}
    try{await snd.stopAsync();}catch{}
    try{await snd.unloadAsync();}catch{}
  }

  // Called ~4x/second from a poll of the recorder's status. Decides when the
  // hands-free take is done.
  function onRecordingStatus(status){
    if(!status||!status.isRecording)return;
    if(!recordingRef.current)return;
    const elapsed=Date.now()-recStartRef.current;
    const m=(typeof status.metering==='number')?status.metering:null;

    // Hard cap — never let a take run away.
    if(elapsed>(manualRef.current?MANUAL_MAX_MS:HANDS_FREE_MAX_MS)){stopRecording();return;}

    // Manual SPEAK take: no auto-stop at all — the user ends it with STOP REC.
    // Everything below (no-meter fixed take, voice-detect discard, silence timer)
    // is hands-free only.
    if(manualRef.current)return;

    // He's done talking (or never said anything): judged against how loud the room itself is (services/mic.js).
    const end=endRef.current&&endRef.current.feed(m,elapsed);
    if(end==='empty')emptyTakeRef.current=true; // never ship silence to Whisper: it makes up words
    if(end)stopRecording();
  }

  // Options for callPersona on a voice turn: a faster model + tighter length so
  // the persona starts talking sooner. Off when voice is off or the setting is
  // disabled; per-persona `voiceModel` (personas.js) can override or opt out.
  function voiceModelOpts(p){
    if(!(voiceOn&&!voiceMuted)||voiceFastRef.current!=='1')return{};
    const model=p.voiceModel||VOICE_MODELS[p.api];
    return model?{model,maxTokens:800}:{maxTokens:900};
  }

  function maybeAutoListen(){
    if(!handsFreeRef.current)return;
    if(loadingRef.current)return;
    if(voicePausedRef.current)return;
    if(recordingRef.current)return;
    startRecording();
  }

  async function buildAndPlayGrokAudio(chunks){
    if(!chunks.length)return null;
    const totalLength=chunks.reduce((sum,c)=>sum+c.length,0);
    const pcm=new Uint8Array(totalLength);
    let offset=0;
    for(const chunk of chunks){pcm.set(chunk,offset);offset+=chunk.length;}
    const header=new Uint8Array(44);
    const v=new DataView(header.buffer);
    const ws=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
    ws(0,'RIFF');v.setUint32(4,36+pcm.byteLength,true);ws(8,'WAVE');
    ws(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);
    v.setUint16(22,1,true);v.setUint32(24,24000,true);
    v.setUint32(28,48000,true);v.setUint16(32,2,true);
    v.setUint16(34,16,true);ws(36,'data');v.setUint32(40,pcm.byteLength,true);
    const wav=new Uint8Array(44+pcm.byteLength);
    wav.set(header);wav.set(pcm,44);
    let binary='';
    for(let i=0;i<wav.length;i+=8192)binary+=String.fromCharCode.apply(null,wav.subarray(i,i+8192));
    const base64=btoa(binary);
    const uri=FileSystem.cacheDirectory+'ara_'+Date.now()+'.wav';
    await FileSystem.writeAsStringAsync(uri,base64,{encoding:FileSystem.EncodingType.Base64});
    return playClip(uri,{opts:{progressUpdateIntervalMillis:80}});
  }

  // Build the conversation anchor for Ara's voice turn — the recent dialogue and
  // the last thing Mr. Burrus said — so Grok voices *this* reply and doesn't wander.
  function araVoiceCtx(replyText){
    const list=mode==='direct'?messages:groupMessages;
    const turns=(Array.isArray(list)?list:[])
      .filter(m=>(m.role==='user'||m.role==='assistant')&&m.content&&m.content!==replyText)
      .slice(-6).map(m=>({role:m.role,content:String(m.content)}));
    const userText=[...turns].reverse().find(m=>m.role==='user')?.content||'';
    return{turns,userText};
  }

  // A.R.A.'s voice: ElevenLabs only (owner, 2026-11-27: "remove Ara's Grok voice from
  // everything"). The name stays for its callers.
  async function araGrokVoice(text,ctx){
    return araElevenVoice(text,ctx);
  }

  // The old voice, kept whole: Grok's realtime "ara" voice delivers the reply
  // itself. Used when Settings › Voice › A.R.A.'s voice is set to Grok.
  async function araGrokRealtimeVoice(text,ctx){
    const{grokLiveToken}=await import('../services/sharedDesk');
    const grokToken=await grokLiveToken(); // his subscription, never a saved key
    araChunksRef.current=[];
    // Voice character only — your Settings prompt for Ara if you've set one,
    // otherwise her built-in personality. NOT the full agent prompt: seeding the
    // socket with the HUD/memory/tool/nudge context made Grok treat the finished
    // reply as a fresh user prompt and answer it anew, drifting off topic. Grok's
    // only job here is to *voice* the reply Ara's text turn already wrote — her
    // wording, her delivery, same substance — anchored to what Mr. Burrus asked.
    let base=getPersona('ara').system;
    try{base=(await getCustomPrompt('ara'))||base;}catch{}
    const araInstructions=`${ARA_VOICE}\n\n${base}\n\n[VOICE MODE: you're talking with Mr. Burrus out loud, not reading. You'll get what he just said and NOTES on what you want to get across — notes, not a script. Never recite them. Talk to him the way you naturally would: your own words and rhythm, looser and shorter than the notes, the way people actually speak (half-thoughts, "mm", "okay so", trailing off, coming back to it). Keep every real specific: numbers, names, times, decisions. Add no new topics or information. If the notes are a list, just talk him through it; never say "first, second" or read headings.]`;
    const userText=(ctx?.userText||'').trim();
    const turns=(ctx?.turns||[]).filter(t=>t&&t.content&&t.content!==text&&t.content!==userText).slice(-6);
    const convoBits=turns.map(t=>`${t.role==='assistant'?'A.R.A.':'Mr. Burrus'}: ${String(t.content).slice(0,1500)}`).join('\n');
    const voicePrompt=
      (convoBits?`Recent conversation:\n${convoBits}\n\n`:'')
      +(userText?`Mr. Burrus just said: "${userText}"\n\n`:'')
      +`What you want to get across (notes, not a script — say it your way):\n${cuedFor(text)}`;
    return new Promise((resolve,reject)=>{
      const ws=new WebSocket(
        'wss://api.x.ai/v1/realtime?model=grok-voice-latest',
        ['realtime','openai-insecure-api-key.'+grokToken,'openai-beta.realtime-v1']
      );
      araWsRef.current=ws;
      let sessionReady=false;
      let transcript='';
      let audioMs=0;              // running duration of audio received (16-bit mono 24kHz)
      const timeline=[];          // [{atMs, chars}] — text position vs. spoken time
      ws.onopen=()=>{
        ws.send(JSON.stringify({
          type:'session.update',
          session:{
            voice:'ara',
            instructions:araInstructions,
            turn_detection:null,
            audio:{
              input:{format:{type:'audio/pcm',rate:24000}},
              output:{format:{type:'audio/pcm',rate:24000}},
            }
          }
        }));
      };
      ws.onmessage=async(e)=>{
        let event;try{event=JSON.parse(e.data);}catch{return;}
        if(event.type==='session.created'||event.type==='session.updated'){
          if(!sessionReady){
            sessionReady=true;
            ws.send(JSON.stringify({type:'conversation.item.create',item:{type:'message',role:'user',content:[{type:'input_text',text:voicePrompt}]}}));
            ws.send(JSON.stringify({type:'response.create'}));
          }
        }
        if(event.type==='response.output_audio.delta'){
          try{
            const binary=atob(event.delta);
            const bytes=new Uint8Array(binary.length);
            for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
            araChunksRef.current.push(bytes);
            audioMs+=(bytes.length/2)/24000*1000;
          }catch{}
        }
        if(event.type==='response.output_audio_transcript.delta'){
          transcript+=event.delta;
          timeline.push({atMs:audioMs,chars:transcript.length});
        }
        if(event.type==='response.done'){
          try{
            const sound=await buildAndPlayGrokAudio(araChunksRef.current);
            araChunksRef.current=[];
            try{ws.close();}catch{}
            araWsRef.current=null;
            resolve({sound,transcript,timeline});
          }catch(err){reject(err);}
        }
        if(event.type==='error'){try{ws.close();}catch{}araWsRef.current=null;reject(new Error(event.message||'Ara voice error'));}
      };
      ws.onerror=()=>{araWsRef.current=null;reject(new Error('Ara voice: connection failed'));};
    });
  }

  // Her Grok brain writes what she'll actually say — flirty, emotion cues in
  // (araSpokenScript) — and ElevenLabs performs it in her voice. Bubble stays
  // the drafted reply. GO LIVE runs on Grok's realtime voice either way.
  async function araElevenVoice(text,ctx){
    const userText=(ctx?.userText||'').trim();
    const turns=(ctx?.turns||[]).filter(t=>t&&t.content&&t.content!==text&&t.content!==userText).slice(-6);
    const convo=turns.map(t=>`${t.role==='assistant'?'A.R.A.':'Mr. Burrus'}: ${String(t.content).slice(0,1500)}`).join('\n');
    const script=(await araSpokenScript(text,{userText,convo})).replace(/\[(?:breathy|breathily)\]\s*/gi,''); // not in her voice, though the shared EMOTION block offers it
    const uri=await textToSpeech(script,getPersona('ara').elevenlabsVoiceId,'A.R.A.',{maxChars:4000}); // room for a long message's detailed summary
    if(!uri)throw new Error(getLastTtsFailReason()||'Ara voice failed');
    const sound=await playClip(uri,{opts:{progressUpdateIntervalMillis:80}}); // checked to be really playing (clipPlayer.js)
    return{sound,transcript:script,timeline:null};
  }

  // ▶ on a pass-off in the activity tab (owner, 2026-11-27: "make it so I can listen to
  // it from the activity section"): A.R.A. catches him up on it in her own voice, like
  // her Telegram voice note (her script pass, then ElevenLabs; Grok when that's her
  // voice); any other persona reads its own in its voice. Tapping again stops it.
  // Resolves when it's done or stopped.
  async function playPassoff(text,pid){
    speakCancelRef.current?.();
    await clearSound();
    if(!text)return;
    try{
      await audioModeForPlayback();
      if(pid==='ara'){
        const{sound}=await araElevenVoice(text,{userText:'Catch me up on this one.'});
        if(!sound)throw new Error('the clip would not play');
        soundRef.current=sound;
        await new Promise(res=>{passoffDoneRef.current=res;sound.setOnPlaybackStatusUpdate(st=>{if(!st.isLoaded||st.didJustFinish)res();});});
        passoffDoneRef.current=null;
        if(soundRef.current===sound)await clearSound();
        return;
      }
      const{speakAs}=await import('../services/labVoice');
      await speakAs(pid,text);
    }catch(e){
      if(pid==='ara'){
        // ElevenLabs failed: her backup is the phone's female voice (2026-11-30), never Grok.
        try{
          warnVoiceFallback();
          await warmPhoneVoice();
          await new Promise(res=>{passoffDoneRef.current=res;Speech.speak(phoneText(text).slice(0,3000),{...phoneVoiceOpts('ara'),rate:speechRate(0.95),onDone:res,onStopped:res,onError:res});});
          passoffDoneRef.current=null;
          return;
        }catch{}
      }
      pushSystemMsg?.(`🔇 Couldn't play it: ${e.message}`);
    }
  }
  async function stopPassoff(){
    const done=passoffDoneRef.current;passoffDoneRef.current=null;
    await clearSound();
    done?.();
    try{const{stopSpeaking}=await import('../services/labVoice');await stopSpeaking();}catch{}
  }

  async function speakResponse(text,persona){
    if(!voiceOn||voiceMuted||!text){maybeAutoListen();return;}
    if(voicePaused)return;
    speakCancelRef.current?.();
    try{
      await clearSound();
      await waitUntil(()=>!recBusyRef.current,3000);
      await audioModeForPlayback();
      if(persona.id==='ara'){
        const result=await araGrokVoice(text,araVoiceCtx(text));
        soundRef.current=result?.sound||null;
        if(soundRef.current)soundRef.current.setOnPlaybackStatusUpdate(st=>{if(st.didJustFinish){clearSound();maybeAutoListen();}});
        else{
          warnVoiceFallback();
          await phoneSpeakReady('ara');
          Speech.speak(phoneSay('ara',text).substring(0,500),{...phoneVoiceOpts('ara'),rate:speechRate(0.95),onDone:()=>maybeAutoListen(),onStopped:()=>maybeAutoListen()});
        }
      }else if(persona.elevenlabsVoiceId){
        const uri=await textToSpeech(text,persona.elevenlabsVoiceId,persona.name);
        if(uri){
          const sound=await playClip(uri);
          if(!sound)throw new Error('the clip would not play');
          soundRef.current=sound;
          sound.setOnPlaybackStatusUpdate(st=>{if(st.didJustFinish){clearSound();maybeAutoListen();}});
        }else{
          warnVoiceFallback();
          Speech.speak(text.substring(0,500),{language:'en-US',rate:speechRate(0.95),onDone:()=>maybeAutoListen(),onStopped:()=>maybeAutoListen()});
        }
      }else{
        Speech.speak(text.substring(0,500),{language:'en-US',rate:speechRate(0.95),onDone:()=>maybeAutoListen(),onStopped:()=>maybeAutoListen()});
      }
    }catch(err){
      try{voiceWarnRef.current=null;}catch{}
      warnVoiceFallback();
      // A.R.A.: ElevenLabs first, the phone's female voice as backup (2026-11-30), never Grok.
      await phoneSpeakReady(persona.id);
      Speech.speak(phoneSay(persona.id,text).substring(0,500),{...phoneVoiceOpts(persona.id),rate:speechRate(0.95),onDone:()=>maybeAutoListen(),onStopped:()=>maybeAutoListen()});
    }
  }

  // Speaks `text` and reveals it in the chat bubble (id=msgId) in step with
  // playback. Resolves { revealed, completed } — how many characters were
  // actually voiced before it finished or was interrupted.
  async function speakWithReveal(text,persona,msgId,isGroup,voiceCtx){
    const setMsgs=isGroup?setGroupMessages:setMessages;
    const patch=(fn)=>setMsgs(prev=>prev.map(m=>m.id===msgId?fn(m):m));

    if(!voiceOn||voiceMuted||!text){
      // No voice — still light the orb up briefly so every reply registers visually.
      if(!text)vizRef.speaking=false;
      if(text){
        vizRef.speaking=true;
        const until=Date.now()+Math.min(4500,900+text.length*11);
        const pulse=setInterval(()=>{
          vizRef.amplitude=synthAmp();
          if(Date.now()>=until){clearInterval(pulse);vizRef.speaking=false;vizRef.amplitude=0;}
        },80);
      }
      patch(m=>({...m,content:text,revealed:text.length,streaming:false}));
      maybeAutoListen();
      return{revealed:text.length,completed:true,finalText:text};
    }
    // Hide the text and let playback reveal it, whatever state the caller left
    // the bubble in — the failure path below used to settle it first, so the
    // reply was spoken over one finished block of text.
    patch(m=>({...m,content:text,revealed:0,streaming:true}));
    await clearSound();

    return new Promise((resolve)=>{
      let settled=false,cancelled=false,timer=null,safety=null,lastRevealed=0,fullText=text;
      let lastPos=-1,lastPosAt=Date.now(),failCount=0,durKnown=false;
      const cleanup=()=>{if(timer){clearInterval(timer);timer=null;}if(safety){clearTimeout(safety);safety=null;}speakCancelRef.current=null;voiceControlRef.current=null;};
      const done=(completed)=>{
        if(settled)return;settled=true;cleanup();
        vizRef.speaking=false;
        clearSound();
        const revealed=completed?fullText.length:lastRevealed;
        const finalText=completed?fullText:(fullText.slice(0,revealed).trim()+(revealed<fullText.length?' …':''));
        patch(m=>({...m,content:finalText,revealed:finalText.length,streaming:false}));
        maybeAutoListen();
        resolve({revealed,completed,finalText});
      };
      speakCancelRef.current=()=>{cancelled=true;done(false);};

      const startTimer=(sound,timeline)=>{
        vizRef.speaking=true;
        lastPos=-1;lastPosAt=Date.now();failCount=0;
        const alive=keepAlive(sound); // something else took the speaker mid-reply: take it back and carry on
        // Pre-duration ceiling: only covers a Sound that never loads / never
        // starts. Replaced by dur+3s once the real length is known (uncapped —
        // a long reply must be allowed to finish). Mid-playback wedges are
        // caught by the position-stall watchdog below, whatever the length.
        safety=setTimeout(()=>done(true),25000);
        timer=setInterval(async()=>{
          if(cancelled)return;
          if(abortRef.current?.signal.aborted){done(false);return;}
          if(voicePausedRef.current){lastPosAt=Date.now();return;} // don't count a deliberate pause as a stall
          let st;
          try{st=await sound.getStatusAsync();failCount=0;}
          catch{if(++failCount>=10){done(true);}return;}
          if(!st?.isLoaded)return;
          if(st.isPlaying)vizRef.amplitude=synthAmp();
          if(await alive(st))lastPosAt=Date.now();
          const pos=st.positionMillis||0,dur=st.durationMillis||0;
          if(dur>0&&!durKnown){durKnown=true;if(safety)clearTimeout(safety);safety=setTimeout(()=>done(true),dur+3000);}
          // Position-stall watchdog: if playback claims to be running but the
          // clock hasn't moved for PLAYBACK_WEDGE_MS (past a short load grace),
          // treat it as finished. Position-based, so long healthy audio is fine.
          if(pos!==lastPos){lastPos=pos;lastPosAt=Date.now();}
          else if(!st.didJustFinish&&pos>0&&Date.now()-lastPosAt>PLAYBACK_WEDGE_MS){done(true);return;}
          // No duration reported yet: pace off ~14 characters a second so the
          // text still moves with the voice instead of landing all at the end.
          const byPos=dur?Math.ceil(fullText.length*Math.min(1,pos/dur)):Math.ceil(pos*14/1000);
          let target;
          if(timeline&&timeline.length){
            let c=0;for(const e of timeline){if(e.atMs<=pos)c=e.chars;else break;}
            target=c||byPos;
          }else{
            target=byPos;
          }
          if(target>lastRevealed){lastRevealed=Math.min(fullText.length,target);patch(m=>({...m,revealed:lastRevealed}));}
          if(st.didJustFinish)done(true);
        },80);
      };
      // expo-speech has no pause/resume on Android at all, and even on iOS a
      // plain Speech.stop() (what pauseAudio used to call unconditionally)
      // fires the utterance's onStopped callback — which was wired straight to
      // done(false), so "pause" actually ended the whole turn as if cancelled,
      // with nothing left to resume. nativePaused distinguishes that
      // intentional stop from a real cancel/finish so onStopped can ignore it;
      // resume() on Android re-speaks whatever text hadn't been revealed yet.
      let nativePaused=false;
      const nativeRevealTimer=()=>{
        vizRef.speaking=true;
        timer=setInterval(()=>{
          if(cancelled)return;
          vizRef.amplitude=synthAmp();
          lastRevealed=Math.min(fullText.length,lastRevealed+2);
          patch(m=>({...m,revealed:lastRevealed}));
          if(lastRevealed>=fullText.length){clearInterval(timer);timer=null;}
        },90);
      };
      const nativeFallback=()=>{
        warnVoiceFallback();
        // A.R.A.'s backup is the phone's female voice (2026-11-30), never Grok.
        try{Speech.speak(phoneSay(persona?.id,fullText).slice(0,700),{...phoneVoiceOpts(persona?.id),rate:speechRate(0.95),onDone:()=>done(true),onStopped:()=>{if(!nativePaused)done(false);}});}catch{done(false);return;}
        safety=setTimeout(()=>done(true),Math.min(60000,(fullText.length/11)*1000+4000));
        nativeRevealTimer();
        voiceControlRef.current={
          pause(){
            if(nativePaused)return;
            nativePaused=true;
            if(timer){clearInterval(timer);timer=null;}
            if(safety){clearTimeout(safety);safety=null;}
            if(Platform.OS==='ios')Speech.pause().catch(()=>{});
            else Speech.stop();
            vizRef.speaking=false;vizRef.amplitude=0;
          },
          resume(){
            if(!nativePaused)return;
            nativePaused=false;
            if(Platform.OS==='ios'){
              Speech.resume().catch(()=>{});
              safety=setTimeout(()=>done(true),Math.min(60000,((fullText.length-lastRevealed)/11)*1000+4000));
              nativeRevealTimer();
              return;
            }
            const remaining=fullText.slice(lastRevealed,lastRevealed+700);
            if(!remaining){done(true);return;}
            try{Speech.speak(phoneSay(persona?.id,remaining),{...phoneVoiceOpts(persona?.id),rate:speechRate(0.95),onDone:()=>done(true),onStopped:()=>{if(!nativePaused)done(false);}});}
            catch{done(false);return;}
            safety=setTimeout(()=>done(true),Math.min(60000,(remaining.length/11)*1000+4000));
            nativeRevealTimer();
          },
        };
      };

      (async()=>{
        try{
          // Make sure any just-finished recorder is fully gone and the iOS audio
          // session is in playback mode BEFORE the first Sound is created —
          // otherwise the first voiced reply silently fails to play.
          await waitUntil(()=>!recBusyRef.current,3000);
          await audioModeForPlayback();
          await sleep(60);
          let sound=null,timeline=null;
          if(persona.id==='ara'){
            const r=await araGrokVoice(fullText,voiceCtx||araVoiceCtx(fullText));
            sound=r?.sound||null;
            // Bubble stays the drafted reply; the spoken clip is Ara's own
            // paraphrase of it, so its char-timeline no longer lines up with the
            // bubble — let the reveal run off playback position instead.
            timeline=null;
          }else if(persona.elevenlabsVoiceId){
            const uri=await textToSpeech(fullText,persona.elevenlabsVoiceId,persona.name);
            if(uri){
              sound=await playClip(uri,{opts:{progressUpdateIntervalMillis:80},cancelled:()=>cancelled||settled});
            }
          }
          if(cancelled||settled){if(sound){try{await sound.stopAsync();await sound.unloadAsync();}catch{}}return;}
          if(!sound){nativeFallback();return;}
          soundRef.current=sound;
          voiceControlRef.current={
            pause(){try{sound.pauseAsync();}catch{}},
            resume(){try{sound.playAsync();}catch{}},
          };
          startTimer(sound,timeline);
        }catch(err){
          if(!settled)nativeFallback();
        }
      })();
    });
  }

  // ---- Streamed sentence-chunked TTS — NO LONGER ROUTED TO (see runRound) --
  // Chopped the reply into sentences and synthesized + played them back to
  // back: first audio landed after ~one sentence, but every sentence boundary
  // had an audible gap (teardown + reload of a fresh Audio.Sound, plus each
  // sentence being its own ElevenLabs generation). speakWithReveal — one call,
  // one clip — replaced it. Kept here in case the low-latency start is wanted
  // back with proper double-buffering.
  function resetStreamSpeak(){
    ttsGenRef.current+=1;
    ttsTextQueueRef.current=[];
    ttsAudioQueueRef.current=[];
    ttsInputClosedRef.current=false;
    ttsSynthBusyRef.current=false;
    ttsSpokenRef.current='';
    ttsCancelRef.current=false;
    ttsPlayedCountRef.current=0;
    streamSpeakActiveRef.current=true;
    return ttsGenRef.current;
  }
  // Complete sentences of `clean` starting after `consumedLen`. Fragments below
  // ~24 chars (and common abbreviations like "Mr.") are merged forward so we
  // never synthesize a stray "Mr." on its own. flush=true also takes the tail.
  function sliceSentences(clean,consumedLen,flush){
    const rest=clean.slice(consumedLen);
    const segs=[];
    const ABBR=/(?:^|\s)(mr|mrs|ms|dr|sr|jr|st|vs|etc|no|inc|co|fig|eg|ie|approx|a\.m|p\.m)\.$/i;
    let cut=0,pending='';
    const re=/[.!?…](?:["')\]]+)?(?:\s|$)|\n+/g;
    let m;
    while((m=re.exec(rest))){
      const end=m.index+m[0].length;
      pending+=rest.slice(cut,end);
      cut=end;
      const t=pending.trim();
      if(t.length>=24&&!ABBR.test(t)){segs.push(t);pending='';}
    }
    if(flush){
      pending+=rest.slice(cut);
      cut=rest.length;
      const t=pending.trim();
      if(t)segs.push(t);
      pending='';
    }
    // `consumed` only advances past text we actually emitted as segments.
    return{segments:segs,consumed:consumedLen+cut-pending.length};
  }
  async function ttsSynthPump(persona,gen){
    if(ttsSynthBusyRef.current)return;
    ttsSynthBusyRef.current=true;
    const live=()=>gen===ttsGenRef.current&&!ttsCancelRef.current;
    try{
      while(live()){
        if(ttsAudioQueueRef.current.length>=2){await sleep(120);continue;} // stay ~1 ahead
        const next=ttsTextQueueRef.current.shift();
        if(!next){
          if(ttsInputClosedRef.current)break;
          await sleep(80);continue;
        }
        const peek=ttsTextQueueRef.current[0]?.text||'';
        let uri=null;
        try{
          uri=await textToSpeech(next.text,persona.elevenlabsVoiceId,persona.name,{
            signal:abortRef.current?.signal,previousText:ttsSpokenRef.current,nextText:peek,
          });
        }catch{}
        if(!live())break;
        ttsAudioQueueRef.current.push({uri:uri||null,text:next.text});
      }
    }finally{if(gen===ttsGenRef.current)ttsSynthBusyRef.current=false;}
  }
  function ttsPlayPump(persona,patch,gen){
    return new Promise((resolve)=>{
      let stopped=false;
      const finish=()=>{if(stopped)return;stopped=true;if(gen===ttsGenRef.current)speakCancelRef.current=null;vizRef.speaking=false;vizRef.amplitude=0;maybeAutoListen();resolve();};
      speakCancelRef.current=()=>{ttsCancelRef.current=true;finish();};
      (async()=>{
       try{
        vizRef.speaking=true;
        await waitUntil(()=>!recBusyRef.current,3000);
        await audioModeForPlayback();
        while(gen===ttsGenRef.current&&!ttsCancelRef.current&&!abortRef.current?.signal.aborted){
          const item=ttsAudioQueueRef.current.shift();
          if(!item){
            if(ttsInputClosedRef.current&&!ttsSynthBusyRef.current&&!ttsTextQueueRef.current.length)break;
            await sleep(100);continue;
          }
          const base=ttsSpokenRef.current.length;
          const sep=ttsSpokenRef.current?' ':'';
          if(item.uri){
            try{
              const created=await Audio.Sound.createAsync({uri:item.uri},playOpts({shouldPlay:false,progressUpdateIntervalMillis:80}));
              soundRef.current=created.sound;
              await created.sound.playAsync();
              ttsPlayedCountRef.current+=1;
              const t0=Date.now();let lastPos=-1,lastAt=Date.now();
              while(gen===ttsGenRef.current&&!ttsCancelRef.current&&!abortRef.current?.signal.aborted){
                if(voicePausedRef.current){lastAt=Date.now();await sleep(120);continue;}
                let st;try{st=await created.sound.getStatusAsync();}catch{break;}
                if(!st?.isLoaded)break;
                if(st.isPlaying)vizRef.amplitude=synthAmp();
                const pos=st.positionMillis||0,dur=st.durationMillis||0;
                const frac=dur>0?Math.min(1,pos/dur):0;
                patch(m=>({...m,revealed:Math.min((m.content||'').length,base+Math.ceil(item.text.length*frac))}));
                if(st.didJustFinish)break;
                if(pos!==lastPos){lastPos=pos;lastAt=Date.now();}
                else if(pos>0&&Date.now()-lastAt>PLAYBACK_WEDGE_MS)break;
                if(Date.now()-t0>PLAYBACK_MAX_MS)break;
                await sleep(80);
              }
            }catch{}
            await clearSound();
          }
          ttsSpokenRef.current+=sep+item.text;
          patch(m=>({...m,revealed:Math.min((m.content||'').length,ttsSpokenRef.current.length)}));
        }
       }catch{}
       finally{finish();}
      })();
    });
  }
  // Speak `display` for an ElevenLabs persona via the chunked pipeline. Resolves
  // when playback has fully drained (or was cancelled / aborted).
  async function streamSpeak(display,persona,patch){
    const gen=resetStreamSpeak();
    patch(m=>({...m,content:display,revealed:0,streaming:true}));
    const{segments}=sliceSentences(display,0,true);
    for(const s of segments)ttsTextQueueRef.current.push({text:s});
    ttsInputClosedRef.current=true;
    if(!segments.length){if(gen===ttsGenRef.current)streamSpeakActiveRef.current=false;return;}
    ttsSynthPump(persona,gen).catch(()=>{});
    await ttsPlayPump(persona,patch,gen);
    if(gen!==ttsGenRef.current)return; // a newer reply has taken over
    // Every segment failed to synthesize (e.g. ElevenLabs down) — rather than
    // leave the reply silent, read it once with the native voice.
    if(ttsPlayedCountRef.current===0&&!ttsCancelRef.current&&!abortRef.current?.signal.aborted){
      warnVoiceFallback(); // this fallback used to be silent: say why
      try{await new Promise(res=>{Speech.speak(phoneSay(persona?.id,display).slice(0,700),{...phoneVoiceOpts(persona?.id),rate:speechRate(0.95),onDone:res,onStopped:res});setTimeout(res,Math.min(60000,display.length*70+4000));});}catch{}
    }
    streamSpeakActiveRef.current=false;
    ttsCancelRef.current=false;
  }

  function stopAudio(){
    speakCancelRef.current?.();
    ttsCancelRef.current=true;
    ttsTextQueueRef.current=[];ttsAudioQueueRef.current=[];
    clearSound(); // nulls soundRef synchronously, then unloads
    if(araWsRef.current){try{araWsRef.current.close();}catch{}araWsRef.current=null;}
    Speech.stop();
  }

  function pauseAudio(){
    voiceControlRef.current?.pause();
    setVoicePaused(true);
  }

  function resumeAudio(){
    voiceControlRef.current?.resume();
    setVoicePaused(false);
  }

  // A.R.A.'s realtime duplex mode — see src/services/realtimeVoice.js. Owns the
  // mic exclusively while on, so it can't run alongside the turn-based loop.
  // Any persona since 2026-12-19. orLoop: AUTO asked for it, so if the live line can't open the turn-based loop takes over.
  async function toggleAraLive(orLoop=false){
    orLoop=orLoop===true;const pid=activePersona,pname=getPersona(pid)?.name||pid;
    if(araLiveOn){
      setAraLiveOn(false);setAraLiveState('stopped');
      araLiveMsgIdRef.current=null;araLiveUserMsgIdRef.current=null;
      await stopAraLive();
      return;
    }
    if(handsFreeRef.current){setHandsFree(false);handsFreeRef.current=false;clearSilenceTimer();}
    if(recordingRef.current)stopRecording();
    await clearSound();
    liveForRef.current=pid;setAraLiveOn(true);setAraLiveState('connecting');
    let up=false; // the call really opened
    let liveUserText=''; // his last finished line, paired with her reply into memory
    let hands=null;
    try{
      if(pid==='jarvis')hands=await openHands({onHangup:()=>{setAraLiveOn(false);setAraLiveState('stopped');araLiveMsgIdRef.current=null;araLiveUserMsgIdRef.current=null;stopAraLive();}}).catch(()=>null);
      setLiveHands(hands);
      await startAraLive({persona:pid,...(pid==='jarvis'?{camera:true,hands,history:recentLines(messages)}:{}),
        onState:(st)=>{
          setAraLiveState(st);
          // His line dropped by itself (no signal, the far end closed it): say so and let go of the mic, instead of looking live.
          if(st==='stopped'&&up&&pid==='jarvis'){
            setAraLiveOn(false);araLiveMsgIdRef.current=null;araLiveUserMsgIdRef.current=null;stopAraLive();
            notify(pname+' LIVE: the line dropped. Tap GO LIVE to call again.',{severity:'error'});
          }
        },
        onUserText:(text,final)=>{
          if(!text?.trim())return;
          const content=text.trim();
          if(!araLiveUserMsgIdRef.current){
            const id=`aralive-u-${Date.now()}`;
            araLiveUserMsgIdRef.current=id;
            setMessages(prev=>[...prev,{id,role:'user',content,persona:'user'}]);
          }else{
            const id=araLiveUserMsgIdRef.current;
            setMessages(prev=>prev.map(m=>m.id===id?{...m,content}:m));
          }
          if(final){
            saveMessage(pid,'user',content,'direct').catch(()=>{});
            liveUserText=content;
            araLiveUserMsgIdRef.current=null;
            araLiveMsgIdRef.current=null; // her reply to this turn starts a fresh bubble
          }
        },
        onAraText:(text,final)=>{
          if(!text)return;
          if(!araLiveMsgIdRef.current){
            const id=`aralive-a-${Date.now()}`;
            araLiveMsgIdRef.current=id;
            setMessages(prev=>[...prev,{id,role:'assistant',content:text,persona:pid,streaming:!final}]);
          }else{
            const id=araLiveMsgIdRef.current;
            setMessages(prev=>prev.map(m=>m.id===id?{...m,content:text,streaming:!final}:m));
          }
          if(final){
            saveMessage(pid,'assistant',text,'direct').catch(()=>{});
            // Into persona_memory (and Mem0) like every text turn, so a live call isn't forgotten.
            savePersonaMemory(pid,`YOU: [live call] ${liveUserText}\n${pname}: ${text}`).catch(()=>{});
            liveUserText='';
            araLiveMsgIdRef.current=null;
          }
        },
        onError:(err)=>{
          notify(pname+' LIVE: '+err.message,{severity:'error'});
          if(pid==='jarvis'&&isAraLiveActive())return; // one hiccup: the call is still up, so the screen stays on it
          setAraLiveOn(false);setAraLiveState('stopped');
        },
      });
      up=true;
      if(hands?.isOn())hands.keep().catch(()=>{});
    }catch(e){
      hands?.end();
      setAraLiveOn(false);setAraLiveState('stopped');
      if(e.message==='cancelled')return;
      if(orLoop)startLoop();else notify(pname+' LIVE failed to start: '+e.message,{severity:'error'});
    }
  }

  // The camera on his live call with J.A.R.V.I.S.
  async function toggleLiveCam(){
    if(liveCam){setLiveCam(false);return;}
    try{
      const{status}=await Camera.requestCameraPermissionsAsync();
      if(status!=='granted'){notify('Camera access is off for Empire OS: phone Settings › Apps › Empire OS › Permissions.',{severity:'error'});return;}
      if(isAraLiveActive()&&liveForRef.current==='jarvis')setLiveCam(true); // he may have hung up while the phone was asking
    }catch(e){notify('The camera could not open: '+e.message,{severity:'error'});}
  }

  // AUTO = the live line (answers in about a second or two); the old record-then-answer loop only when it can't open.
  async function toggleHandsFree(){
    if(araLiveOn){toggleAraLive();return;}
    if(!handsFreeRef.current&&mode==='direct'&&await liveReady()){toggleAraLive(true);return;}
    startLoop();
  }
  function startLoop(){
    setHandsFree(v=>{
      const next=!v;
      handsFreeRef.current=next;
      if(next){
        setTimeout(()=>maybeAutoListen(),200);
      }else{
        clearSilenceTimer();
        if(recordingRef.current)stopRecording();
      }
      return next;
    });
  }

  async function startRecording(opts={}){
    if(recBusyRef.current||recordingRef.current)return; // one already live or tearing down
    // A manual tap (SPEAK button) is Mr. Burrus interjecting on purpose —
    // drop any pending "keep going" so it doesn't fire after he's done talking.
    if(opts.manual){interimContinueRef.current=null;interimStreakRef.current=0;}
    recBusyRef.current=true;
    let rec=null;
    try{
      const{status}=await Audio.requestPermissionsAsync();
      if(status!=='granted'){notify('Microphone access needed — grant it in Settings',{severity:'error'});recBusyRef.current=false;return;}
      emptyTakeRef.current=false;
      clearSilenceTimer();
      // the one shared mic (services/mic.js): always released, clears a stuck recorder by itself, and closes again if he left
      // this chat while it was opening
      rec=await mic.start({...Audio.RecordingOptionsPresets.HIGH_QUALITY,isMeteringEnabled:true},{
        wanted:()=>isFocusedRef.current&&(!!opts.manual||handsFreeRef.current),
        onLost:()=>{recordingRef.current=null;clearRecPoll();clearSilenceTimer();setRecording(false);}});
      if(!rec){recBusyRef.current=false;return;}
      recordingRef.current=rec;
      endRef.current=endpointer({silenceMs:HANDS_FREE_SILENCE_MS,slowMs:HANDS_FREE_SILENCE_SLOW_MS,noVoiceMs:HANDS_FREE_NOVOICE_MS,maxMs:HANDS_FREE_MAX_MS,noMeterMs:HANDS_FREE_NOMETER_MS});
      recStartRef.current=Date.now();
      manualRef.current=!!opts.manual;
      recFailStreakRef.current=0;
      setRecording(true);
      recBusyRef.current=false;
      // Poll the recorder ourselves — setOnRecordingStatusUpdate is unreliable
      // across devices, and this is what decides when to auto-stop.
      clearRecPoll();
      recPollRef.current=setInterval(async()=>{
        if(!recordingRef.current){clearRecPoll();return;}
        try{onRecordingStatus(await recordingRef.current.getStatusAsync());}catch{}
      },250);
    }catch(e){
      // mic.js already released it and tried three times
      recordingRef.current=null;
      recBusyRef.current=false;
      recFailStreakRef.current+=1;
      if(handsFreeRef.current&&recFailStreakRef.current<6)setTimeout(()=>maybeAutoListen(),1500*recFailStreakRef.current);
      else{recFailStreakRef.current=0;notify('The microphone would not open: '+e.message,{severity:'error'});}
    }
  }

  async function stopRecording(){
    clearSilenceTimer();
    clearRecPoll();
    setRecording(false);
    const rec=recordingRef.current;
    if(!rec)return;
    recordingRef.current=null;
    recBusyRef.current=true; // block the loop until this recorder is fully gone
    const wasEmpty=emptyTakeRef.current;
    const wasManual=manualRef.current;
    emptyTakeRef.current=false;
    manualRef.current=false;
    let uri=null;
    try{
      // Tail so the last word isn't clipped. Hands-free already recorded
      // HANDS_FREE_SILENCE_MS of trailing audio; a manual take has none.
      await sleep(wasManual?800:400);
      uri=await mic.stop(rec);
    }catch(e){/* recorder already gone */}
    await sleep(120); // let iOS settle the audio session category before playback
    recBusyRef.current=false;
    // Hands-free take that never heard a voice — drop it, don't transcribe silence.
    if(wasEmpty||!uri){maybeAutoListen();return;}
    setLoading(true);
    try{
      const transcript=await transcribeAudio(uri);
      const clean=(transcript||'').trim();
      if(clean&&!isLikelyHallucination(clean)&&!isEchoOfPersona(clean)){
        const isGroup=mode!=='direct';
        const userMsg={id:Date.now().toString(),role:'user',content:clean,persona:'user'};
        if(isGroup)setGroupMessages(prev=>[...prev,userMsg]);
        else{setMessages(prev=>[...prev,userMsg]);await saveMessage(activePersona,'user',clean,'direct');}
        await runRound(clean,isGroup,extractUrls(clean).map(u=>({type:'link',url:u})));
      }else{
        setLoading(false);
        maybeAutoListen();
      }
    }catch(e){notify('Voice error: '+e.message,{severity:'error'});setLoading(false);maybeAutoListen();}
  }

  // Whisper invents stock phrases from silence or noise ("thank you", "you",
  // "thanks for watching"). Drop those and near-empty transcripts in hands-free
  // mode so a persona doesn't answer something the user never said.
  function isLikelyHallucination(text){
    const s=text.trim().toLowerCase().replace(/[.!?,…"'()[\]]+/g,'').replace(/\s+/g,' ').trim();
    if(s.length<=1)return true;
    // Classic Whisper "silence" outputs — YouTube-caption boilerplate nobody
    // actually says to an assistant. Kept deliberately narrow so real short
    // answers ("yes", "no", "stop") still get through.
    const PHANTOMS=new Set(['you','thank you','thank you so much','thank you very much','thanks for watching','thank you for watching','thanks for watching everyone','please subscribe','like and subscribe','subscribe to my channel','music','[music]','uh','um','mhm','you know','subtitles by the amaraorg community']);
    if(PHANTOMS.has(s))return true;
    const words=s.split(' ');
    if(words.length>=3&&new Set(words).size===1)return true; // "you you you"
    return false;
  }

  // The mic hearing the persona's own reply through the speaker and shipping it
  // to Whisper as if Mr. Burrus said it — a recurring feedback bug. Reject a
  // transcript that is verbatim from, or mostly built out of, the last thing a
  // persona spoke.
  function isEchoOfPersona(text){
    const norm=x=>String(x||'').toLowerCase().replace(/[^a-z0-9\s]/g,'').replace(/\s+/g,' ').trim();
    const t=norm(text),said=norm(lastSpokenRef.current);
    if(!t||!said)return false;
    if(t.length>=12&&said.includes(t))return true;                 // a chunk lifted straight from the reply
    const tw=t.split(' ').filter(w=>w.length>2);
    if(tw.length<2)return false;
    const sw=new Set(said.split(' '));
    const overlap=tw.filter(w=>sw.has(w)).length/tw.length;
    return overlap>=0.75;                                          // almost every content word came from the reply
  }

  // Pick one or more photos and STAGE them — they don't send until you hit SEND,
  // so you can attach a batch and type a message to go with them first.
  async function pickImage(){
    try{
      const{status}=await ImagePicker.requestMediaLibraryPermissionsAsync();
      if(status!=='granted'){notify('Photo library access needed — grant it in Settings',{severity:'error'});return;}
      const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:ImagePicker.MediaTypeOptions.Images,allowsMultipleSelection:true,selectionLimit:0,quality:0.8});
      if(result.canceled||!result.assets?.length)return;
      const picked=result.assets.map(a=>({uri:a.uri,mime:a.mimeType||'image/jpeg'}));
      setPendingImages(prev=>[...prev,...picked].slice(0,20));
    }catch(e){notify('Error: '+e.message,{severity:'error'});}
  }

  async function pickDocument(){
    try{
      const result=await DocumentPicker.getDocumentAsync({type:'*/*',copyToCacheDirectory:true});
      if(!result.canceled&&result.assets[0]){
        const doc=result.assets[0];
        const msg=`[Document: ${doc.name}]\n${(inputRef.current||input).trim()||'Analyze this document.'}`;
        setInput('');inputRef.current='';try{textInputRef.current?.clear();}catch{}
        const userMsg={id:Date.now().toString(),role:'user',content:msg,persona:'user'};
        const isGroup=mode!=='direct';
        if(isGroup)setGroupMessages(prev=>[...prev,userMsg]);
        else{setMessages(prev=>[...prev,userMsg]);await saveMessage(activePersona,'user',msg,'direct');}
        await runRound(msg,isGroup);
      }
    }catch(e){notify('Error: '+e.message,{severity:'error'});}
  }

  // Pick a video and sample evenly-spaced frames — the personas "watch" it by
  // reasoning over the keyframes (plus whatever you type). Vision models take
  // stills, not clips, so this is the honest way to hand them a local video.
  async function pickVideo(){
    try{
      const{status}=await ImagePicker.requestMediaLibraryPermissionsAsync();
      if(status!=='granted'){notify('Photo library access needed — grant it in Settings',{severity:'error'});return;}
      const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:ImagePicker.MediaTypeOptions.Videos,quality:0.8});
      if(result.canceled||!result.assets?.[0])return;
      const asset=result.assets[0];
      let dur=Number(asset.duration)||0;
      if(dur>0&&dur<600)dur*=1000; // some pickers report seconds, not ms
      const N=6;
      const times=dur>1500
        ?Array.from({length:N},(_,i)=>Math.round((i+0.5)/N*dur))
        :[0,300,700,1200,2000,3000];
      const frames=[];
      for(const t of times){
        try{
          const{uri}=await VideoThumbnails.getThumbnailAsync(asset.uri,{time:t,quality:0.6});
          frames.push({type:'image',uri,mime:'image/jpeg'});
        }catch{/* past the end / unreadable — skip */}
      }
      if(!frames.length){notify('Could not read frames from that video',{severity:'error'});return;}
      const msg=`[Video attached — ${frames.length} frames sampled${dur?` over ${(dur/1000).toFixed(0)}s`:''}]\n${(inputRef.current||input).trim()||'What happens in this video?'}`;
      setInput('');inputRef.current='';try{textInputRef.current?.clear();}catch{}
      const userMsg={id:Date.now().toString(),role:'user',content:msg,persona:'user',image:frames[0].uri};
      const isGroup=mode!=='direct';
      if(isGroup)setGroupMessages(prev=>[...prev,userMsg]);
      else{setMessages(prev=>[...prev,userMsg]);await saveMessage(activePersona,'user',msg,'direct');}
      await runRound(msg,isGroup,frames);
    }catch(e){notify('Error: '+e.message,{severity:'error'});}
  }

  // R.O.G.U.E. clip flow: pick a phone video, upload it to Drive for a shareable
  // link, sample frames so she can see it, and hand her both so she can brief
  // the edit and emit [EDIT_CLIP: <link> | ...].
  async function pickClipForRogue(){
    try{
      if(!(await googleConnected().catch(()=>false))){
        notify('Connect Google in Settings first — R.O.G.U.E. uploads the clip to your Drive',{severity:'error'});
        return;
      }
      const{status}=await ImagePicker.requestMediaLibraryPermissionsAsync();
      if(status!=='granted'){notify('Photo library access needed — grant it in Settings',{severity:'error'});return;}
      const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:ImagePicker.MediaTypeOptions.Videos,quality:1});
      if(result.canceled||!result.assets?.[0])return;
      const asset=result.assets[0];
      let dur=Number(asset.duration)||0;
      if(dur>0&&dur<600)dur*=1000;
      const N=6;
      const times=dur>1500?Array.from({length:N},(_,i)=>Math.round((i+0.5)/N*dur)):[0,300,700,1200,2000,3000];
      const frames=[];
      for(const t of times){
        try{const{uri}=await VideoThumbnails.getThumbnailAsync(asset.uri,{time:t,quality:0.6});frames.push({type:'image',uri,mime:'image/jpeg'});}catch{}
      }
      setClipUp(0);
      let up;
      try{
        up=await driveUploadFile(
          {fileUri:asset.uri,name:asset.fileName||`clip-${Date.now()}.mp4`,mimeType:asset.mimeType||'video/mp4'},
          p=>setClipUp(Math.max(0,Math.min(0.99,p))),
        );
      }catch(e){setClipUp(null);notify('Upload failed: '+e.message,{severity:'error'});return;}
      setClipUp(null);
      const note=(inputRef.current||input).trim()||'Edit this into a short.';
      const msg=`[Raw clip uploaded for editing — ${frames.length} frames sampled${dur?` over ${(dur/1000).toFixed(0)}s`:''}\nClip URL (use this in EDIT_CLIP): ${up.downloadLink}\nDrive file: ${up.viewLink}]\n${note}`;
      setInput('');inputRef.current='';try{textInputRef.current?.clear();}catch{}
      const userMsg={id:Date.now().toString(),role:'user',content:msg,persona:'user',image:frames[0]?.uri};
      setMessages(prev=>[...prev,userMsg]);
      await saveMessage('rogue','user',msg,'direct');
      await runRound(msg,false,frames);
    }catch(e){setClipUp(null);notify('Error: '+e.message,{severity:'error'});}
  }

  async function openCamera(){
    const{status}=await Camera.requestCameraPermissionsAsync();
    if(status!=='granted'){notify('Camera access needed — grant it in Settings',{severity:'error'});return;}
    setShowCamera(true);
  }

  async function takePicture(){
    if(!cameraRef)return;
    try{
      const photo=await cameraRef.takePictureAsync({quality:0.8});
      setShowCamera(false);
      // Stage it alongside any library picks — send when you hit SEND.
      setPendingImages(prev=>[...prev,{uri:photo.uri,mime:'image/jpeg'}].slice(0,20));
    }catch(e){notify('Error: '+e.message,{severity:'error'});}
  }

  function getTargets(){
    return mode==='custom'?customPersonas:[activePersona];
  }

  const jarvisBuildFilter=useCallback((j)=>!j.project_name,[]);
  const firmBuildFilter=useCallback((j)=>!!projectRef.current&&j.project_name===projectRef.current.name,[project?.name]);// eslint-disable-line react-hooks/exhaustive-deps
  const pickPersonaFromOrb=useCallback((id)=>{setMode('direct');setActivePersona(id);setOrbLevel('desk');},[]);
  const launchGroupFromOrb=useCallback((ids)=>{setCustomPersonas(ids);setMode('custom');setView('text');},[]);

  // Back to the Empire city — the only way out of the Command screen now that
  // the bottom nav is gone. Tear down any live voice/recording first.
  function goToCity(){
    if(embed){embed.onClose&&embed.onClose();return;}
    setHandsFree(false);handsFreeRef.current=false;clearSilenceTimer();
    if(recordingRef.current)stopRecording();
    stopAudio();
    if(!loading){navigation.navigate('Map');return;}
    // A reply is still coming: put the map on top instead of popping this
    // screen, so the turn keeps running (and lands in the chat) while he's away.
    // The stack becomes [...others, Command, Map] with Command's route key kept,
    // so this screen stays mounted; the map's banner shows who's working.
    navigation.dispatch(state=>{
      const routes=state.routes.filter(r=>r.name!=='Map');
      return CommonActions.reset({...state,routes:[...routes,{name:'Map',key:'Map-'+Date.now()}],index:routes.length});
    });
  }

  // Header back button: on the visualization, step back one level (face-to-face
  // -> the office overview); the office overview is as far as this screen goes,
  // so back from there leaves for the city map — Command is reached FROM a
  // landmark now, it isn't home anymore.
  function handleBack(){
    if(embed){if(!embed.open)return false;embed.onClose&&embed.onClose();return true;}
    if(view==='viz'&&artifact){
      if(canvasRef.current&&canvasRef.current.back&&canvasRef.current.back())return true;
      setArtifact(null);return true;
    }
    if(view==='text'){
      setHandsFree(false);handsFreeRef.current=false;clearSilenceTimer();
      if(recordingRef.current)stopRecording();
      stopAudio();
      setView('viz');return true;
    }
    if(view==='activity'){setView('viz');return true;}
    if(view==='viz'&&officeRef.current&&officeRef.current.back())return true;
    if(view==='viz'){goToCity();return true;}
    return false;
  }
  // Android hardware back does the same thing.
  useFocusEffect(useCallback(()=>{
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>handleBack());
    return()=>sub.remove();
  },[view,artifact]));// eslint-disable-line react-hooks/exhaustive-deps

  // The game opened this window with something to say (a topic he tapped in the pie menu): it goes out as his own message once
  // the window is on that persona and free. Closing the window first drops it.
  const sendRef=useRef(null);sendRef.current=send;
  useEffect(()=>{
    const say=embed&&embed.open&&embed.say;if(!say||activePersona!==embed.persona)return;
    let left=120;const t=setInterval(()=>{if(loadingRef.current){if(--left<0)clearInterval(t);return;}clearInterval(t);inputRef.current=say.text;sendRef.current();},700);
    return()=>clearInterval(t);
  },[embed?.say?.at,embed?.open,embed?.persona,activePersona]);// eslint-disable-line react-hooks/exhaustive-deps

  async function send(){
    // The input is uncontrolled (no `value` prop) so Android never drops the last
    // keystroke to a state/native race. inputRef holds the live text; blur once to
    // flush any IME composition, then read it.
    try{textInputRef.current?.blur();}catch{}
    await new Promise(r=>setTimeout(r,40));
    const text=(inputRef.current||input).trim();
    const imgs=pendingImages;
    if((!text&&!imgs.length)||loading)return;
    inputRef.current='';setInput('');setPendingImages([]);
    try{textInputRef.current?.clear();}catch{}
    Keyboard.dismiss();abortRef.current?.abort();stopAudio();
    interimContinueRef.current=null;interimStreakRef.current=0; // a real message from Mr. Burrus supersedes any pending "keep going"
    atBottomRef.current=true;   // sending your own message always snaps the chat down
    const isGroup=mode!=='direct';
    const modelText=text||(imgs.length>1?'What do you see in these images?':'What do you see in this image?');
    const shown=text||`[${imgs.length} image${imgs.length>1?'s':''} attached]`;
    const userMsg={id:Date.now().toString(),role:'user',content:shown,persona:'user',images:imgs.map(i=>i.uri)};
    if(isGroup)setGroupMessages(prev=>[...prev,userMsg]);
    else{setMessages(prev=>[...prev,userMsg]);await saveMessage(activePersona,'user',shown,'direct');}
    await runRound(modelText,isGroup,[
      ...extractUrls(text).map(u=>({type:'link',url:u})),
      ...imgs.map(i=>({type:'image',uri:i.uri,mime:i.mime})),
    ]);
  }

  async function runRound(text,isGroup,attachments=[]){
    setLoading(true);abortRef.current=new AbortController();
    const myAbort=abortRef.current;
    const targets=isGroup?getTargets():[activePersona];
    const replies=[];
    // Attachments → image blocks the model sees + link context it can read.
    const atts=Array.isArray(attachments)?attachments:[];
    let images=atts.filter(a=>a&&a.type==='image').map(a=>({uri:a.uri,data:a.data,mime:a.mime}));
    const linkAtts=atts.filter(a=>a&&a.type==='link');
    let linkText='';
    if(linkAtts.length){
      pushSystemMsg(`— reading ${linkAtts.length} link${linkAtts.length>1?'s':''} —`);
      for(const a of linkAtts){
        if(myAbort.signal.aborted)break;
        try{
          const ctx=await fetchLinkContext(a.url,{signal:myAbort.signal});
          const{text:bt,image}=linkContextToBlock(ctx);
          linkText+=(linkText?'\n\n':'')+bt;
          if(image)images.push({uri:image.uri,mime:image.mime});
        }catch(e){linkText+=(linkText?'\n\n':'')+`[LINKED MEDIA — ${a.url} (couldn't be read: ${e.message})]`;}
      }
    }
    const modelText=text+(linkText?`\n\n${linkText}`:'');
    // Downscale + re-encode every image to JPEG before it reaches a vision model.
    // Raw library assets are often HEIC or over the 5 MB payload cap, which 400s
    // the request; without this the reply just never came and the failure only
    // ever flashed in the banner. If every image fails to prepare, say so in the
    // thread rather than sending a text-only turn that looks like it ignored the
    // picture.
    const hadImages=images.length>0;
    if(hadImages){
      const prepped=[];
      for(const im of images){
        try{prepped.push(await prepareImage(im));}
        catch(e){/* unreadable asset — dropped */}
      }
      images=prepped;
    }
    // Track the reply bubble in flight so the catch below can put the failure
    // *in the thread* — an empty frozen bubble (what a vision-turn 400 used to
    // leave behind) reads as the persona ignoring the message.
    // Every image dropped in prep (HEIC the manipulator can't read, a corrupt
    // asset) — fail loudly in the thread, not with a text-only turn that reads
    // as the persona ignoring the picture.
    const imagesLost=hadImages&&!images.length;
    let inFlight=null;
    try{
      for(const pid of targets){
        if(myAbort.signal.aborted)break;
        const p=getPersona(pid);
        // The newest of the shared thread, read now: what they remember includes the Telegram message or call from a minute ago.
        const past=isGroup?groupMessages.slice(-20):(await freshThread(pid,text,messages)).slice(-40);
        const hist=past.map(m=>({role:m.role==='user'||m.role==='assistant'?m.role:'user',content:m.content}));
        hist.push({role:'user',content:modelText});
        if(isGroup&&replies.length>0)hist.push({role:'user',content:`[PRIOR:\n${replies.map(r=>`${r.name}: ${r.text}`).join('\n\n')}\nAcknowledge and be brief.]`});
        const willVoice=voiceOn&&!voiceMuted;
        const msgId=`${Date.now()}-${pid}`;
        const setMsgs=isGroup?setGroupMessages:setMessages;
        const patch=(fn)=>setMsgs(prev=>prev.map(m=>m.id===msgId?fn(m):m));
        setMsgs(prev=>[...prev,{id:msgId,role:'assistant',content:'',persona:pid,revealed:0,streaming:true}]);
        inFlight={setMsgs,msgId,name:p.name,hadImages};
        if(imagesLost)throw new Error("that image is in a format I can't open — send a screenshot or a JPEG");
        vizRef.personaId=pid;vizRef.color=p.color;vizRef.speaking=true; // orb lights up the moment tokens start
        // When not voicing, type the reply into the bubble live as tokens arrive.
        // When voicing, hold the text hidden and let speakWithReveal sync it to speech.
        // With his server linked, a typed reply is shown once it has been checked (followFinal below), never word by word before that:
        // a line that turns out false must not flash by (owner, 2026-12-19: "I only want to see truth"). No server = live as before.
        const held=!isGroup&&!willVoice&&!!(await loadBackend().catch(()=>null));
        let raw='',lastPatch=0;
        const onDelta=willVoice?null:(t)=>{
          raw+=t;
          vizRef.amplitude=synthAmp();
          const now=Date.now();
          if(now-lastPatch<45)return; // throttle re-renders; the post-await patch flushes the tail
          lastPatch=now;
          const shown=held?'◇ writing…':(stripCommands(raw)||'').replace(/\[[A-Z_]+:?[^\]]*$/,'').trimEnd();
          patch(m=>({...m,content:shown,revealed:shown.length}));
        };
        // J.A.R.V.I.S. in his own chat runs on Claude Code; his bubble shows what it's doing until he answers.
        const engineOpts=(pid==='jarvis'&&!isGroup)?{engine:true,onEngine:()=>patch(m=>({...m,engine:true})),onStatus:(line)=>patch(m=>m.revealed&&m.content&&!m.content.startsWith('◇')?m:{...m,content:line,revealed:line.length})}:{};
        let response=await callPersona(pid,hist,myAbort.signal,onDelta,{...voiceModelOpts(p),images,saveUserText:text,...engineOpts});
        // Real work (a hand-off, the browser, research): A.R.A. does it in the background and stays free to talk (2026-12-19).
        let onIt='';
        if(pid==='ara'&&!isGroup&&!images?.length&&!myAbort.signal.aborted){const tg=scanTags(response||'').map(t=>t.name);if(tg.length)onIt=await araDoing(text,tg);if(onIt)response=onIt;}
        // Kept so a failure in any step after this still shows her answer (see the catch below).
        inFlight.raw=response;inFlight.rtype=Object.prototype.toString.call(response);inFlight.pid=pid;
        // Which step after the reply is running, so a crash entry names it.
        inFlight.step='tag lookups';
        // His follow-through rules, same check as Telegram (server/followThrough.js via
        // sharedDesk): "I'll check" gets done now, and nobody asks him for what the team
        // can get. One more call; its tags join this reply's so the lookups below run them.
        inFlight.step='follow-through';
        if(!isGroup&&!onIt&&!myAbort.signal.aborted){
          try{
            const fn=await followNotes(pid,stripCommands(response)||'',text,scanTags(response).map(t=>t.name));
            const note=[fn&&fn.ask,fn&&fn.check,fn&&fn.claim].filter(Boolean).join('\n\n');
            if(note){
              const fix=await callPersona(pid,[...hist,{role:'assistant',content:response},{role:'user',content:`${note}\n\nEmit the tags that get it now (they run before you answer him), then your reply.`}],myAbort.signal,null,{skipSave:true,maxTokens:1500});
              if(fix&&String(fix).trim()){
                const kept=scanTags(response).map(t=>`[${t.name}${t.arg?`: ${t.arg}`:''}]`).join('\n');
                response=kept?`${kept}\n${fix}`:fix;
              }
            }
          }catch(e){if(e?.name==='AbortError')throw e;}
        }
        inFlight.step='tag lookups';
        // Second-pass tools: the persona emits a lookup tag on pass 1, we gather
        // the data, then it re-answers with everything in hand. One pass only.
        const injections=[];
        let toolLabel='◇ working…';
        const mq=allMatches(response,/\[MEMORY_QUERY:\s*([^\]]+)\]/gi).map(x=>x[1].trim()).filter(Boolean);
        if(mq.length&&(await getSetting('memory_recall','1'))==='1'){
          toolLabel='◇ recalling…';
          for(const q of mq.slice(0,2)){
            try{injections.push(`MEMORY RECALL — Q: ${q}\nA: ${await queryMemory(pid,q,myAbort.signal)}`);}
            catch(e){injections.push(`MEMORY RECALL — Q: ${q}\nA: (failed: ${e.message})`);}
          }
        }
        const tradeScans=allMatches(response,/\[TRADE_SCAN(?::\s*([^\]]+))?\]/gi);
        if(tradeScans.length&&!myAbort.signal.aborted){
          toolLabel='◇ reading the market…';
          let syms=tradeScans.flatMap(m=>(m[1]||'').split(/[\s,]+/).map(x=>x.trim().toUpperCase()).filter(Boolean));
          syms=[...new Set(syms.length?syms:['XAUUSD'])].slice(0,4);
          for(const sym of syms){
            if(myAbort.signal.aborted)break;
            try{injections.push(`MARKET SNAPSHOT ${sym}:\n`+tlFormatSnapshot(await tlSnapshot(sym)));}
            catch(e){injections.push(`MARKET SNAPSHOT ${sym}: failed — `+e.message);}
          }
          try{await reconcileOpenTrades();injections.push(await traderJournalBlock());}
          catch(e){/* journal is best-effort — never block a scan */}
        }
        // [READ_HUD] — a fresh read of the HUD plus the money/trading/outreach
        // status, fed back so the persona answers with it. It used to be a
        // callback nobody listened to, so a reply that was only "[READ_HUD]"
        // stripped down to an empty bubble.
        if(/\[READ_HUD\]/i.test(response)&&!myAbort.signal.aborted){
          try{
            const h=await getHudState()||{};
            const{empireStatusBlock}=await import('../services/empireStatus');
            injections.push(`HUD — Empire Score ${h.empire_score||0}% · streak ${h.streak||0}d${await empireStatusBlock(pid)}`);
          }catch(e){injections.push('HUD: failed — '+e.message);}
        }
        if(/\[BUILD_STATUS\]/i.test(response)&&!myAbort.signal.aborted){
          try{
            const jobs=await getBuildJobs(20);
            injections.push(jobs.length
              ?'BUILD JOBS:\n'+jobs.map(j=>`  ${j.repo_name&&j.repo_name!==DEFAULT_BUILD_REPO.repo?`${j.repo_owner}/${j.repo_name} `:''}#${j.issue_number} [${j.state}]${j.project_name?` · ${j.project_name}`:''} ${j.title||j.spec?.slice(0,60)||''}${j.pr_number?` · PR #${j.pr_number}`:''}${j.state==='question'&&j.question?`\n     Claude Code asked: ${j.question.slice(0,300)}`:''}`).join('\n')
              :'BUILD JOBS: none filed yet.');
          }catch(e){injections.push('BUILD STATUS: failed — '+e.message);}
        }
        if(/\[LEAD_LIST(?::[^\]]*)?\]|\[LEADS\]/i.test(response)&&!myAbort.signal.aborted){
          try{
            const wantStage=(response.match(/\[LEAD_LIST:\s*([^\]]+)\]/i)||[])[1]?.trim().toLowerCase();
            let ls=await getAllLeads();
            if(wantStage)ls=ls.filter(l=>l.stage===wantStage);
            if(!ls.length){injections.push('PIPELINE: no leads yet.');}
            else{
              const tally={};ls.forEach(l=>{tally[l.stage]=(tally[l.stage]||0)+1;});
              const head=Object.entries(tally).map(([k,v])=>`${v} ${k}`).join(' · ');
              injections.push(`PIPELINE (${ls.length} lead${ls.length===1?'':'s'}, hottest first) — ${head}:\n`+ls.map(l=>{
                const top=(l.log||'').split('\n')[0];
                return `  #${l.id} ${l.name}${l.business?` · ${l.business}`:''} · ${String(l.stage||'new').toUpperCase()}${l.heat?` · heat ${l.heat}`:''}`
                  +`${l.next_touch?` · next ${l.next_touch}`:''}${l.next_action?` · ${l.next_action}`:''}`
                  +` · ${l.contact||'needs contact'}${l.signal?`\n     signal: ${l.signal}`:''}${top?`\n     last: ${top}`:''}`;
              }).join('\n'));
            }
          }catch(e){injections.push('PIPELINE: failed — '+e.message);}
        }
        // --- AI-influencer content pipeline (muse1/2/3, F.O.R.G.E., H.E.R.A.L.D.) ---
        if(/\[(CONTENT_LIST|BATCH_STATUS|PUBLISH_STATUS|BATCH_COMPILE|PUBLISH(_APPROVED)?)\b/i.test(response)&&!myAbort.signal.aborted){
          const isPage=/^muse[123]$/.test(pid);
          const fmtItem=it=>`  #${it.id.slice(0,8)} [${String(it.status||'').toUpperCase()}] ${it.page} · ${it.kind} · ${it.slot||'—'}`
            +`${it.caption?`\n     cap: ${String(it.caption).replace(/\s+/g,' ').slice(0,120)}`:''}`
            +`${it.posted_url?`\n     ${it.posted_url}`:''}${it.error?`\n     ERR: ${it.error}`:''}`;
          try{
            if(/\[CONTENT_LIST(?::\s*([^\]]+))?\]/i.test(response)){
              const st=(response.match(/\[CONTENT_LIST:\s*([^\]]+)\]/i)||[])[1]?.trim().toLowerCase();
              const items=await getContentItems({page:isPage?pid:undefined,status:st||undefined});
              injections.push(items.length
                ?`CONTENT (${items.length})${isPage?` for ${pid}`:''}:\n`+items.slice(0,40).map(fmtItem).join('\n')
                :`CONTENT: nothing${st?` at "${st}"`:isPage?` queued for ${pid} yet`:' in the pipeline yet'}.`);
            }
            if(/\[(BATCH_STATUS|PUBLISH_STATUS)\]/i.test(response)){
              injections.push('CONTENT PIPELINE — '+(await contentStatusLine()));
            }
            const bc=response.match(/\[BATCH_COMPILE(?::\s*([^\]]+))?\]/i);
            if(bc){
              toolLabel='◇ compiling the batch…';
              injections.push(await compileBatch(bc[1]?.trim()||null));
            }
            const pubOne=response.match(/\[PUBLISH:\s*([^\]]+)\]/i);
            const pubAll=response.match(/\[PUBLISH_APPROVED(?::\s*([^\]]+))?\]/i);
            if(pubOne||pubAll){
              toolLabel='◇ publishing…';
              injections.push(await publishContent(pubOne?{id:pubOne[1].trim()}:{page:pubAll[1]?.trim()||null}));
            }
          }catch(e){injections.push('CONTENT: failed — '+e.message);}
        }
        const scanInb=response.match(/\[SCAN_INBOUND(?::\s*([^\]]+))?\]/i);
        if(scanInb&&!myAbort.signal.aborted){
          toolLabel='◇ scanning inbound channels…';
          try{
            const digest=await runInboundScan(pid,scanInb[1]?.trim()||'',myAbort.signal);
            injections.push('INBOUND SCAN:\n'+(digest||'(nothing found)'));
          }catch(e){injections.push('INBOUND SCAN: failed — '+e.message);}
        }
        if(/\[EXPENSE_SUMMARY\]/i.test(response)){
          try{const es=await getExpenseSummary();injections.push(`EXPENSES ${es.month} — total ${es.total.toFixed(2)}:\n${es.byCategory.map(c=>`  ${c.category}: ${c.total.toFixed(2)} (${c.n})`).join('\n')||'  (none logged)'}`);}
          catch(e){injections.push('EXPENSE SUMMARY: failed — '+e.message);}
        }
        const sw=allMatches(response,/\[SEARCH_WEB:\s*([^\]]+)\]/gi).map(x=>x[1].trim()).filter(Boolean);
        // S.A.G.E. researches deep every time (owner, 2026-11-27): her lookup starts the deep research job.
        if(sw.length&&pid==='sage'&&!myAbort.signal.aborted&&!/\[DEEP_RESEARCH:/i.test(response)){
          startDeepResearch(sw[0],pid);
          injections.push(`DEEP RESEARCH STARTED — "${sw[0]}": you always research deep, so this runs as a full deep research job (several minutes). The brief lands in this chat and is saved as a Note. Tell him it's running; don't answer the research question from memory.`);
        }else if(sw.length&&!myAbort.signal.aborted){
          toolLabel='◇ searching…';
          for(const q of sw.slice(0,2)){
            try{injections.push(`WEB SEARCH — "${q}":\n${await webSearch(pid,q,myAbort.signal)}`);}
            catch(e){injections.push(`WEB SEARCH — "${q}": (failed: ${e.message})`);}
          }
        }
        try{
          const gReads=await googleReadInjections(response,pid);
          if(gReads.length){toolLabel='◇ checking Google…';injections.push(...gReads);}
        }catch(e){/* never let a Google read break the turn */}
        // Switches, T.A.L.O.N.'s stop, news and the drill run on the server (shared with Telegram).
        try{
          const sr=await sharedInjections(response,pid,text);
          if(sr.length){toolLabel='◇ checking with the server…';injections.push(...sr);}
        }catch(e){/* never let it break the turn */}
        // S.T.E.P.H.A.N.I.E.'s course tags run on the server's tracker (shared with Telegram).
        try{
          const cr=await courseInjections(response,pid,text);
          if(cr.length){toolLabel='◇ updating the course…';injections.push(...cr);}
        }catch(e){/* never let the course break the turn */}
        // [BROWSE: task] — J.A.R.V.I.S.'s and A.R.A.'s browser, on the server; the
        // result comes back into this turn like a read (same as on Telegram).
        if(['jarvis','ara','selene','pulse'].includes(pid)){
          for(const m of allMatches(response,/\[BROWSE:\s*([^\]]+)\]/gi)){
            const task=m[1].trim();if(!task)continue;
            toolLabel='◇ using the browser…';
            pushSystemMsg('— BROWSER · working — a screenshot of where it ends up goes to Telegram —');
            try{injections.push(await runBrowse({persona:pid,task,ownerText:text}));}
            catch(e){injections.push(`BROWSE failed: ${e.message}`);}
            break; // one per turn
          }
        }
        // [RELAY_TO: id | message] — actually ask that persona and wait for their
        // real answer before this persona answers Mr. Burrus. One-shot, no
        // history. Their own command tags DO run (notes, tasks, calendar, … —
        // anything that doesn't need this screen's UI callbacks), and the
        // receipts go back with the answer: before, a "make these notes in
        // Drive" handed to another persona ran nothing, and both personas
        // reported it done. Balanced-bracket scan so a relay carrying a note
        // with [ ] in it isn't cut short.
        inFlight.step='relays';
        // Said it's handing this to someone ("relaying the fix to Atlas now") with no
        // [RELAY_TO] behind it: ask once for the tag, so the hand-off really goes out.
        if(!scanTags(response).some(t=>t.name==='RELAY_TO')&&!myAbort.signal.aborted){
          const owed=promisedHandoffs(stripCommands(response)||'',handoffNames(),pid).filter(id=>!(id==='jarvis'&&/\[NEED_FEATURE:/i.test(response)));
          if(owed.length){
            try{
              const fix=await callPersona(pid,[...hist,{role:'assistant',content:response},{role:'user',content:`[Your reply says you're handing this to ${owed.map(id=>getPersona(id)?.name||id).join(', ')}, but you emitted no [RELAY_TO], so nothing reached them. Emit [RELAY_TO: id | the complete instruction, with every number and detail they need] for each one now, and nothing else.]`}],myAbort.signal,null,{skipSave:true,maxTokens:800});
              const tags=scanTags(fix||'').filter(t=>t.name==='RELAY_TO').map(t=>`[RELAY_TO: ${t.arg}]`);
              if(tags.length)response=`${response}\n${tags.join('\n')}`;
            }catch(e){if(e.name==='AbortError')throw e;}
          }
        }
        const relayTags=scanTags(response).filter(t=>t.name==='RELAY_TO'&&t.arg.includes('|'))
          .map(t=>{const i=t.arg.indexOf('|');return[null,t.arg.slice(0,i),t.arg.slice(i+1)];});
        if(relayTags.length&&!myAbort.signal.aborted){
          for(const rm of relayTags.slice(0,2)){
            const targetId=rm[1].trim().toLowerCase();
            const ask=rm[2].trim();
            const target=getPersona(targetId);
            if(!ask||!target||targetId===pid)continue;
            // Only when Mr. Burrus asked for them — otherwise she answers herself.
            // His team only when he made clear he wants it (owner, 2026-12-11): the code cases here, his meaning on the server.
            const wants=relayAllowed(text,targetId,pid,ask)?'yes':relayNeedsJudgment(text,targetId,pid)?await teamIntent(pid,targetId,text,String((hist.filter(m=>m.role==='assistant'&&typeof m.content==='string').slice(-1)[0]||{}).content||'')):'no';
            if(wants==='unsure'){injections.push(`RELAY_TO "${targetId}": not sent yet — it isn't clear whether he wants ${target.name} brought in or is only talking about them. Answer what you can yourself, then ask him that one question in your own words, naming ${target.name}. Don't say anything was sent.`);continue;}
            if(wants!=='yes'){injections.push(`RELAY_TO "${targetId}": not sent — Mr. Burrus didn't ask you to bring ${target.name} in. Answer it yourself from your own knowledge; don't mention the hand-off.`);continue;}
            toolLabel=`◇ asking ${target.name}…`;
            setRelayBusy(s=>{const n=new Set(s);n.add(targetId);return n;});
            try{
              const rResp=await callPersona(targetId,[{role:'user',content:
                `${p.name} is passing you this from Mr. Burrus while talking to him — treat it as his instruction. Your answer goes straight back into that conversation, so answer directly and concretely. If it asks you to DO something (save or edit notes, add tasks, put something on the calendar…), do it with your command tags — one tag per item, full content inside the tag, e.g. [SAVE_NOTE:title|content]. They run right after your answer. Never say something is saved or done unless you emitted the tag for it.\n\n${ask}`}],
                myAbort.signal,null,{skipSave:true,maxTokens:2500});
              const rClean=(stripCommands(rResp)||rResp||'').trim();
              // Run the target's own writes under its id. UI-bound tags (trades,
              // canvas, builds) have no callbacks here, so they no-op.
              const receipts=[];
              await handleCommands(rResp,targetId,{onNotes:(lines)=>receipts.push(...lines)}).catch(e=>receipts.push(`⚠️ ${target.name}'s actions failed: ${e.message}`));
              try{const gw=await googleWriteCommands(rResp,{onConfirm:queueGoogleAction,persona:targetId});receipts.push(...gw.immediate);}
              catch(e){receipts.push(`⚠️ ${target.name}'s Google actions failed: ${e.message}`);}
              const ran=[...new Set(scanTags(rResp).map(t=>t.name))].filter(n=>!/^(RELAY_TO|SEARCH_WEB|READ_|MEMORY_QUERY|LIST_NOTES|SEARCH_DRIVE)/.test(n));
              for(const line of receipts)pushSystemMsg(`${target.name}: ${line}`);
              const what=receipts.length
                ?`\nWHAT ${target.name.toUpperCase()}'S ACTIONS ACTUALLY DID (authoritative — report these, not their words):\n${receipts.join('\n')}`
                :ran.length?`\n(${target.name} ran: ${ran.join(', ')})`
                :`\n(${target.name} ran no actions — if they said something was saved or created, it wasn't.)`;
              injections.push(`YOU ASKED ${target.name.toUpperCase()}: "${ask}"\n${target.name} REPLIED (their words — their "I" is ${target.name}; tell Mr. Burrus what ${target.name} said/did, not as yours; don't paste or read out their reply, put it in your own words, what matters first): ${rClean}${what}`);
              savePersonaMemory(targetId,`[relayed from ${p.name}] ${ask}\n${target.name}: ${rClean}`).catch(()=>{});
            }catch(e){
              if(e.name==='AbortError')break;
              injections.push(`YOU ASKED ${target.name.toUpperCase()}: "${ask}"\n(couldn't reach ${target.name}: ${e.message})`);
            }finally{
              setRelayBusy(s=>{const n=new Set(s);n.delete(targetId);return n;});
            }
          }
        }
        const cmdCallbacks={
          ownerText:text,
          onNotes:(lines)=>{for(const line of lines)pushSystemMsg(line);},
          onTradePropose:(prop)=>sendTrade({...prop,pid}),
          onTradeClose:(id)=>closePosition(id),
          onTradeBreakeven:({id,offset})=>moveToBreakeven(id,offset),
          onStrategyUpdate:(text)=>{setStrategy(text).then(()=>pushSystemMsg('— T.A.L.O.N. updated the playbook —')).catch(()=>{});},
          onTradeReview:({id,note})=>{setTradeReview(id,note).catch(()=>{});},
          onDeepResearch:(topic)=>startDeepResearch(topic,pid),
          onDeepResearchClaimed:()=>{if(!deepResearch)pushSystemMsg('— nothing was filed: to actually start a deep-research job, say "run deep research on <topic>" and confirm the prompt. —');},
          onShowArtifact:({kind,open,raw})=>{
            if(isGroup)return;
            let art;
            if(kind==='tradeChart'){
              getOpenTrades().catch(()=>[]).then(open=>tlChartModel(raw,open.map(t=>({symbol:t.symbol,label:t.setup||t.side,entry:t.entry_fill??t.entry_ref,stop:t.be_stop??t.stop_loss,target:t.take_profit})))).then(model=>{
                setArtifact({kind:'chart',spec:{type:'candles',title:model.title,model},persona:pid});
                if(viewRef.current==='viz'){setCanvasChip(null);}
                else{setCanvasChip({persona:pid,kind:'chart'});}
              }).catch(e=>pushSystemMsg(`— ⚠️ chart failed: ${e.message} —`));
              return;
            }
            if(kind==='chart'){const spec=parseChartSpec(raw||'');if(!spec.valid)return;art={kind:'chart',spec,persona:pid};}
            else art={kind,open,persona:pid};
            setArtifact(art);
            if(viewRef.current==='viz'){setCanvasChip(null);}
            else{setCanvasChip({persona:pid,kind});}
          },
          onShowDiagram:()=>navigation.navigate('Laboratory'),
          onOpenAnalytics:()=>navigation.navigate('Analytics'),
          onBuildRequest:({spec})=>confirmBuildRequest(spec),
          onBuildReply:({issueNumber,text})=>{getBuildJobByIssue(issueNumber,projectRef.current?.repo).then(j=>j?sendBuildReply(j.id,text):pushSystemMsg(`— No build job for #${issueNumber}. —`));},
          onBuildMerge:({issueNumber})=>{getBuildJobByIssue(issueNumber,projectRef.current?.repo).then(j=>j?confirmBuildMerge(j.id):pushSystemMsg(`— No build job for #${issueNumber}. —`));},
          onBuildCancel:({issueNumber})=>{getBuildJobByIssue(issueNumber,projectRef.current?.repo).then(j=>j?confirmBuildCancel(j.id):pushSystemMsg(`— No build job for #${issueNumber}. —`));},
          onProjectStart:(p)=>openProject(p),
          onProjectDone:()=>closeProject(),
          onLeadChange:(e)=>{
            if(e.action==='add')pushSystemMsg(`— PIPELINE · added ${e.name} —`);
            else if(e.action==='miss')pushSystemMsg(`— PIPELINE · no lead matches "${e.ref}" —`);
            else if(e.action==='nocontact')pushSystemMsg(`— PIPELINE · skipped ${e.name} — no phone or email —`);
            pushLeadsToSheet().catch(()=>{});
          },
          onMemoryPinned:(e)=>pushSystemMsg(`— pinned for ${e.days}d: ${e.text} —`),
          onReminderSet:(e)=>pushSystemMsg(e.error?`— ⚠️ reminder NOT set (${e.error}): ${e.text} —`:`— ⏰ reminder set for ${e.at.toLocaleString([],{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}: ${e.text} —`),
          onCouncilIdea:({text})=>pushSystemMsg(`— COUNCIL · on the agenda for the 5am meeting: ${text} —`),
          onCouncilNote:({text})=>pushSystemMsg(`— COUNCIL · brief noted for the next meeting: ${text} —`),
          onContentQueued:({page,slot,kind})=>pushSystemMsg(`— CONTENT · ${page} queued a ${kind}${slot?` (${slot})`:''} — review it in the Content screen —`),
          onContentEdited:()=>pushSystemMsg('— CONTENT · caption updated —'),
          onContentDropped:()=>pushSystemMsg('— CONTENT · item removed —'),
          onOpenContent:()=>navigation.navigate('Content'),
          onCouncilConvene:()=>{
            pushSystemMsg('— COUNCIL · convening now — runs a few minutes; the push lands when they\'re done —');
            convokeCouncil()
              .then(()=>{
                // Poll a few times over the next ~30s so the banner + orb glow
                // pick up the meeting without waiting for the idle interval.
                [3000,9000,18000,30000].forEach(d=>setTimeout(()=>fetchCouncilLive().then(s=>setCouncilLive(s)).catch(()=>{}),d));
              })
              .catch(e=>pushSystemMsg(`— COUNCIL · couldn't convene: ${e.message} —`));
          },
          onOpenAppFailed:({name})=>pushSystemMsg(`— couldn't open "${name}" — don't know that app yet —`),
          onClipEdit:async({mediaUrl,instructions})=>{
            try{
              const r=await fileClipJob({mediaUrl,instructions});
              await addClipJob({id:r.id,issueNumber:r.issueNumber,mediaUrl,instructions});
              pushSystemMsg(`— CLIP · queued for editing (#${r.issueNumber}) — R.O.G.U.E. will bring back the link —`);
            }catch(e){
              pushSystemMsg(e?.noToken?'— CLIP · connect GitHub in Settings › Dev first —':`— CLIP · couldn't queue it: ${e.message} —`);
            }
          },
          onClipScan:async({mediaUrl,focus})=>{
            try{
              await startClipScan({mediaUrl,focus});
              pushSystemMsg('— CLIP SCAN · started — R.O.G.U.E. is transcribing and picking moments; the ranked clips land on Telegram in a few minutes —');
            }catch(e){pushSystemMsg(`— CLIP SCAN · couldn't start: ${e.message} —`);}
          },
          onTranscribe:async({mediaUrl})=>{
            try{
              await startTranscribe({mediaUrl,persona:pid});
              pushSystemMsg('— TRANSCRIBE · started — the transcript lands on Telegram and in your Drive, usually within a minute or two —');
            }catch(e){pushSystemMsg(`— TRANSCRIBE · couldn't start: ${e.message} —`);}
          },
          onWatchVideo:async({mediaUrl,focus})=>{
            try{
              ensureWatchSecret();
              const r=await fileWatchJob({mediaUrl,focus});
              await addWatchJob({id:r.id,issueNumber:r.issueNumber,mediaUrl,focus,persona:pid});
              pushSystemMsg(`— WATCH · queued (#${r.issueNumber}) — the agent is watching; the breakdown lands in a few minutes —`);
            }catch(e){
              pushSystemMsg(e?.noToken?'— WATCH · connect GitHub in Settings › Dev first —':`— WATCH · couldn't queue it: ${e.message} —`);
            }
          },
          onNewsBrief:async()=>{
            pushSystemMsg('— W.I.R.E. · pulling a full read now — the brief lands in a few minutes —');
            try{
              const r=await refreshNewsBrief({force:true,trigger:'manual'});
              if(r?.error)pushSystemMsg(`— W.I.R.E. · couldn't file the brief: ${r.error} —`);
            }catch(e){pushSystemMsg(`— W.I.R.E. · brief failed: ${e.message} —`);}
          },
        };

        // --- THE FIRM — A.R.A. delegates to specialists, then synthesizes ---
        // A.R.A. emits one or more [DELEGATE: name | task] on pass 1. We call each
        // specialist inline (one-shot, no history), show their contribution in the
        // chat, then A.R.A. re-answers in a fresh bubble with everything in hand.
        inFlight.step='delegation';
        const delegTags=(pid==='ara'&&!myAbort.signal.aborted)
          ?allMatches(response,/\[DELEGATE:\s*([A-Za-z.\s]+?)\s*\|\s*([\s\S]+?)\]/gi)
          :[];
        if(delegTags.length){
          await handleCommands(response,pid,cmdCallbacks); // honor a [PROJECT_START] in the same reply
          const lead=(stripCommands(response)||'Bringing in the team.').trim();
          patch(m=>({...m,content:lead,revealed:lead.length,streaming:false}));
          if(!isGroup)await saveMessage('ara','assistant',lead,'direct');
          if(lead)replies.push({name:p.name,text:lead});
          const proj=projectRef.current;
          const gathered=[];
          const seen=new Set();
          for(const dm of delegTags.slice(0,6)){
            if(myAbort.signal.aborted)break;
            const spec=resolveSpecialist(dm[1]);
            const task=(dm[2]||'').trim();
            if(!spec||!task||seen.has(spec.id))continue;
            seen.add(spec.id);
            const cMsgId=`${Date.now()}-${spec.id}-firm`;
            setMsgs(prev=>[...prev,{id:cMsgId,role:'assistant',content:`◇ ${spec.name} — ${spec.role}…`,persona:spec.id,revealed:0,streaming:true}]);
            vizRef.personaId=spec.id;vizRef.color=spec.color;vizRef.speaking=true;
            try{
              const brief=`You are contributing to a client project A.R.A. is coordinating for Mr. Burrus.${proj?`\n\nPROJECT: ${proj.name}\nBRIEF: ${proj.brief||'(none written)'}`:''}${gathered.length?`\n\nALREADY IN FROM THE TEAM:\n${gathered.map(g=>`${g.spec.name} (${g.spec.role}): ${g.clean.slice(0,600)}`).join('\n\n')}`:''}\n\nYOUR ASSIGNMENT (${spec.role}): ${task}\n\nDeliver only your part — concrete and specific, ready for the team to build on. No preamble, don't restate the brief. If you see a problem outside your lane, end with a line starting "FLAG:".`;
              const out=await callPersona(spec.id,[{role:'user',content:brief}],myAbort.signal,null,{skipSave:true,maxTokens:1100});
              const clean=(stripCommands(out)||out||'(no response)').trim();
              setMsgs(prev=>prev.map(m=>m.id===cMsgId?{...m,content:clean,revealed:clean.length,streaming:false}:m));
              gathered.push({spec,task,clean});
              savePersonaMemory(spec.id,`CLIENT PROJECT${proj?` — ${proj.name}`:''}. A.R.A. delegated: ${task}\n\n${spec.name}: ${clean}`).catch(()=>{});
            }catch(e){
              if(e.name==='AbortError')break;
              const err=`(couldn't contribute — ${e.message})`;
              setMsgs(prev=>prev.map(m=>m.id===cMsgId?{...m,content:err,revealed:err.length,streaming:false}:m));
            }
          }
          if(proj&&gathered.length){
            persistProject({...proj,contributions:[...(proj.contributions||[]),...gathered.map(g=>({persona:g.spec.id,task:g.task,text:g.clean,at:Date.now()}))]});
          }
          if(!gathered.length&&!myAbort.signal.aborted){
            pushSystemMsg(`— THE FIRM · couldn't match "${delegTags.map(d=>d[1].trim()).join(', ')}" to a specialist —`);
          }
          if(!myAbort.signal.aborted&&gathered.length){
            const synthId=`${Date.now()}-ara-synth`;
            setMsgs(prev=>[...prev,{id:synthId,role:'assistant',content:'',persona:'ara',revealed:0,streaming:!willVoice}]);
            const sPatch=(fn)=>setMsgs(prev=>prev.map(m=>m.id===synthId?fn(m):m));
            vizRef.personaId='ara';vizRef.color=p.color;vizRef.speaking=true;
            let sraw='',sLast=0;
            const sDelta=willVoice?null:(t)=>{
              sraw+=t;vizRef.amplitude=synthAmp();
              const now=Date.now();if(now-sLast<45)return;sLast=now;
              const shown=(stripCommands(sraw)||'').replace(/\[[A-Z_]+:?[^\]]*$/,'').trimEnd();
              sPatch(m=>({...m,content:shown,revealed:shown.length}));
            };
            const sHist=[...hist,{role:'assistant',content:lead},{role:'user',content:`[THE FIRM HAS REPORTED BACK${proj?` — project "${proj.name}"`:''}. Synthesize for Mr. Burrus now: what each specialist delivered, how it fits into one coherent plan, what is decided, and what still needs his decision. Name any conflict between contributions. If the direction is ready and he has approved it, write the full self-contained build spec — folding in every specialist's work — and hand it to J.A.R.V.I.S. with [BUILD_REQUEST: ...]. Do not mention delegation mechanics.\n\n${gathered.map(g=>`${g.spec.name} (${g.spec.role}):\n${g.clean}`).join('\n\n---\n\n')}\n]`}];
            try{
              let sResp=await callPersona('ara',sHist,myAbort.signal,sDelta,{skipSave:true});
              const sDisplay=(stripCommands(sResp)||sResp).trim();
              sPatch(m=>({...m,content:sDisplay,revealed:willVoice?0:sDisplay.length,streaming:false}));
              await handleCommands(sResp,'ara',cmdCallbacks);
              if(!isGroup)await saveMessage('ara','assistant',sDisplay,'direct');
              savePersonaMemory('ara',`YOU: ${text}\nA.R.A. (firm synthesis): ${sDisplay}`).catch(()=>{});
              if(sDisplay){replies.push({name:p.name,text:sDisplay});lastSpokenRef.current=sDisplay;}
              if(willVoice&&!myAbort.signal.aborted){
                await speakWithReveal(sDisplay,p,synthId,isGroup,{turns:hist.filter(h=>h.role==='user'||h.role==='assistant').slice(-6),userText:text});
                if(!myAbort.signal.aborted)sPatch(m=>({...m,content:sDisplay,revealed:sDisplay.length,streaming:false}));
              }
            }catch(e){
              if(e.name!=='AbortError')sPatch(m=>({...m,content:`Synthesis failed: ${e.message}`,revealed:0,streaming:false}));
            }
          }
          vizRef.speaking=false;vizRef.amplitude=0;
          if(myAbort.signal.aborted)break;
          continue;
        }

        inFlight.step='second pass';
        if(injections.length&&!myAbort.signal.aborted){
          await handleCommands(response,pid,cmdCallbacks);
          patch(m=>({...m,content:toolLabel,revealed:toolLabel.length,streaming:false}));
          vizRef.speaking=true;
          // Explicitly re-quote what Mr. Burrus actually asked — "answer my
          // previous message" alone left the model to trace back past its own
          // tool-call turn to find it, and it would sometimes anchor on the tool
          // results instead and answer something adjacent instead of the real
          // question (same root cause as the Ara voice drift fix above).
          const hist2=[...hist,{role:'assistant',content:response},{role:'user',content:`[TOOL RESULTS for what you're about to answer — Mr. Burrus asked: "${text}"\n\nAnswer THAT, using this. Do not mention the lookup mechanism.\n\n${injections.join('\n\n---\n\n')}\n]`}];
          raw='';lastPatch=0;
          patch(m=>({...m,content:'',revealed:0,streaming:!willVoice}));
          response=await callPersona(pid,hist2,myAbort.signal,willVoice?null:onDelta,{skipSave:true,...voiceModelOpts(p),images,...engineOpts});
          savePersonaMemory(pid,`YOU: ${text}\n${p.name}: ${stripCommands(response)||response}`).catch(()=>{});
        }
        inFlight.step='cleaning the reply';
        let display=(stripCommands(response)||'').trim();
        // A reply that was nothing but tags (or nothing at all) used to land as
        // an empty bubble — "he won't respond". Ask once more for the actual
        // answer; if that's empty too, say so in the thread instead of silence.
        if(!display&&!myAbort.signal.aborted){
          const hist3=[...hist,{role:'assistant',content:response||'(no reply)'},{role:'user',content:`[Your last reply had no words for Mr. Burrus${response?' — only command tags':''}. He asked: "${text}". Answer him now in plain words, using what's in your context.]`}];
          try{response=await callPersona(pid,hist3,myAbort.signal,null,{skipSave:true,...voiceModelOpts(p)});}catch(e){if(e.name==='AbortError')throw e;}
          display=(stripCommands(response||'')||'').trim()||`(${p.name} came back empty — try asking again.)`;
        }
        {
          const sent=new Set(relayTags.map(r=>r[1].trim().toLowerCase()));
          if(/\[NEED_FEATURE:/i.test(response||''))sent.add('jarvis'); // "J.A.R.V.I.S. is building it" — the request went to him
          const owed=promisedHandoffs(display,handoffNames(),pid).filter(id=>!sent.has(id));
          if(owed.length)pushSystemMsg(`— ⚠️ nothing was actually sent to ${owed.map(id=>getPersona(id)?.name||id).join(' or ')} this turn, although ${p.name} says so — ask again —`);
        }
        // The last look before it's voiced or saved: words that aren't true come back rewritten (server/replyCheck.js) and take their
        // place, so he never hears or keeps a false line. Still says it'll check: the server brings the answer back on Telegram.
        if(display&&!isGroup&&!onIt&&!myAbort.signal.aborted){
          const r=await followFinal(pid,display,text,scanTags(response||'').map(t=>t.name)).catch(()=>null);
          if(r&&r.replace){display=(stripCommands(String(r.replace))||'').trim()||display;patch(m=>({...m,content:display,revealed:willVoice?0:display.length,streaming:false}));}
          else if(r&&r.notice)pushSystemMsg(`— ⚠️ ${r.notice} —`);
          if(r&&r.scheduled)pushSystemMsg(`— ${p.name} will come back with the answer on Telegram in a couple of minutes —`);
        }
        if(display){replies.push({name:p.name,text:display});lastSpokenRef.current=display;}
        // A tag that fails must not cost the reply its voice: it used to throw out
        // of the turn here, before speakWithReveal, so the answer landed as one
        // silent block of text.
        try{await handleCommands(response,pid,cmdCallbacks);}
        catch(e){if(e?.name==='AbortError')throw e;reportIssue('ai:commands',`${p.name}'s actions failed`,e);pushSystemMsg(`⚠️ ${p.name}'s actions failed: ${String(e?.message||e).slice(0,140)}`);}
        try{
          const gw=await googleWriteCommands(response,{onConfirm:queueGoogleAction,persona:pid});
          for(const line of gw.immediate)pushSystemMsg(line);
        }catch(e){pushSystemMsg('Google action failed: '+e.message);}
        // A stalling reply ("give me a minute", "that's not it") in a direct,
        // hands-free voice turn means the persona isn't done — flag it so the
        // auto-listen effect keeps it going instead of reopening the mic.
        // Capped so a persona that can't land an answer eventually gives the
        // floor back rather than looping forever.
        if(willVoice&&!isGroup){
          if(isInterimReply(display)&&interimStreakRef.current<INTERIM_CONTINUE_MAX){
            interimStreakRef.current+=1;
            interimContinueRef.current={isGroup};
          }else{
            interimStreakRef.current=0;
          }
        }
        // Mr. Burrus left this persona's orb while the reply was still cooking
        // (group turns don't have an "orb" to leave, so they always count as
        // present). Don't burn a live TTS call talking to an empty room — save
        // it silently and queue it; it'll be voiced once when he zooms back in.
        inFlight.step='showing/voicing the reply';
        if(willVoice&&!(isGroup||isPresentFor(pid))){
          vizRef.speaking=false;vizRef.amplitude=0;
          patch(m=>({...m,content:display,revealed:display.length,streaming:false}));
          await saveMessage(pid,'assistant',display,'direct',1);
          setUnreadPersonas(prev=>prev.has(pid)?prev:new Set(prev).add(pid));
        }else if(willVoice){
          patch(m=>({...m,content:display,revealed:0,streaming:true}));
          // One TTS call for the whole reply, played as a single clip — no gaps
          // at sentence boundaries. (The per-sentence streamSpeak path below is
          // no longer routed to: it started talking a beat sooner but left an
          // audible pause between every sentence while the next clip loaded.)
          // For Ara, hand the voice turn the real dialogue anchor (recent turns +
          // what Mr. Burrus just said) so Grok voices *this* reply, on topic.
          const voiceCtx=p.id==='ara'
            ?{turns:hist.filter(h=>h.role==='user'||h.role==='assistant').slice(-6),userText:text}
            :undefined;
          await speakWithReveal(display,p,msgId,isGroup,voiceCtx);
          // The spoken helpers only drive the reveal animation — the reply text
          // is always the full `display`. Settle the bubble on it regardless of
          // how the reveal ended, unless the user has moved on.
          if(!myAbort.signal.aborted){
            patch(m=>({...m,content:display,revealed:display.length,streaming:false}));
            if(!isGroup){
              const present=isPresentFor(pid);
              await saveMessage(pid,'assistant',display,'direct',present?0:1);
              if(!present)setUnreadPersonas(prev=>prev.has(pid)?prev:new Set(prev).add(pid));
            }
          }
        }else{
          vizRef.speaking=false;vizRef.amplitude=0;
          patch(m=>({...m,content:display,revealed:display.length,streaming:false}));
          if(!isGroup){
            const present=isPresentFor(pid);
            await saveMessage(pid,'assistant',display,'direct',present?0:1);
            if(!present)setUnreadPersonas(prev=>prev.has(pid)?prev:new Set(prev).add(pid));
          }
        }
        if(myAbort.signal.aborted)break;
      }
    }catch(e){
      if(e.name!=='AbortError'){
        const who=isGroup?'the group':getPersona(activePersona).name;
        const got=inFlight&&typeof inFlight.raw==='string'&&inFlight.raw.trim()?inFlight.raw:null;
        // Say which persona and what the reply actually was, so a crash entry is enough to find the cause.
        try{e.message=`${String(e.message||e)} [persona ${inFlight?.pid||activePersona}; reply ${inFlight?.rtype||'not received'}${inFlight?.step?`; step ${inFlight.step}`:''}]`;}catch{}
        reportIssue('ai:reply',got?`${inFlight.name} replied, but a step after the reply failed`:`${who} couldn't reply`,e);
        if(got){
          // The answer came back — show it rather than throwing it away. Only what
          // ran after it (tags, follow-up passes) is lost, and the crash log says why.
          let shown=got;try{shown=stripCommands(got)||got;}catch{}
          // …and still say it, word by word, if voice is on — speakWithReveal
          // hides it and reveals it with the voice; settling it here first is
          // what made it one block. Settle it only if it isn't being voiced.
          const voiced=voiceOn&&!voiceMuted&&shown.trim();
          if(voiced){try{await speakWithReveal(shown,getPersona(inFlight.pid||activePersona),inFlight.msgId,isGroup);}catch{}}
          inFlight.setMsgs(prev=>prev.map(m=>m.id===inFlight.msgId?{...m,content:shown,revealed:shown.length,streaming:false}:m));
        }else if(inFlight){
          // Put it in the failed bubble too, if that bubble is still empty — the
          // banner alone fades in 18s and left "she said nothing" for image turns.
          const msg=inFlight.hadImages
            ?`Couldn't read that image — ${String(e.message||e).slice(0,140)}`
            :`Something went wrong — ${String(e.message||e).slice(0,140)}`;
          inFlight.setMsgs(prev=>prev.map(m=>m.id===inFlight.msgId&&!m.content
            ?{...m,content:msg,revealed:msg.length,streaming:false}:m));
        }
      }
      if(!streamSpeakActiveRef.current)clearSound();
      maybeAutoListen();
    }finally{
      if(abortRef.current===myAbort&&!myAbort.signal.aborted)clearIssueKey('ai:reply');
      if(abortRef.current===myAbort)setLoading(false);
      // Freeze any bubble left mid-stream by an abort/error so its caret stops.
      const freeze=(m)=>m.streaming?{...m,streaming:false,revealed:(m.content||'').length}:m;
      setMessages(prev=>prev.map(freeze));setGroupMessages(prev=>prev.map(freeze));
      vizRef.speaking=false;vizRef.amplitude=0;
      if(atBottomRef.current)setTimeout(()=>flatRef.current?.scrollToEnd({animated:true}),100);
    }
    if(contRef.current&&abortRef.current===myAbort&&!myAbort.signal.aborted)setTimeout(()=>{if(contRef.current)runRound('[Continue. Be brief.]',true);},1200);
  }

  // System status ("— CLIP · queued —", "— DEEP RESEARCH STARTED —", …) goes to
  // the top banner as a transient flash, not into the chat thread.
  function pushSystemMsg(content){ notify(content); }
  // Surface a problem in the top notification strip (NudgeBar). Keyed so it
  // can't stack; cleared by clearFirmIssue(key) on the matching success.
  const flagIssue=(key,text,detail,severity='error')=>flagFirmIssue(key,text,detail||null,severity);
  const clearIssue=(key)=>clearFirmIssue(key);

  // --- THE FIRM — A.R.A.'s client project orchestration ---
  function persistProject(p){
    projectRef.current=p;
    setProject(p);
    setSetting('active_project',p?JSON.stringify(p):'').catch(()=>{});
  }
  async function openProject({name,brief,target}){
    const b=brief||'';
    const explicitRepo=target&&target.includes('/');
    const wantEmpire=target==='empire'||/\bempire os\b|this app itself|change to (the|this) app/i.test(b);
    let repo=null,mode2='new';
    if(explicitRepo){const[o,r]=target.split('/');repo={owner:o.trim(),repo:r.trim()};mode2='existing';}
    else if(wantEmpire){repo=DEFAULT_BUILD_REPO;mode2='empire';}
    persistProject({name,brief:b,target:mode2,repo,contributions:[],startedAt:Date.now()});
    pushSystemMsg(`— THE FIRM · project opened: ${name}${mode2==='empire'?' (builds into Empire OS V2)':mode2==='existing'?` (builds into ${repo.owner}/${repo.repo})`:''} —`);
    if(mode2==='new')createRepoForActiveProject();
  }
  // Create the dedicated GitHub repo for the active "new" project. Safe to call
  // again (retry) — it only ever fills in a missing repo, never touches contributions.
  async function createRepoForActiveProject(){
    const p=projectRef.current;
    if(!p||p.repo||p.target!=='new')return;
    pushSystemMsg(`— spinning up a dedicated repo for ${p.name}… —`);
    flagIssue('repo-fail',`Setting up the "${p.name}" repo…`,null,'info');
    try{
      const keys=await loadKeys().catch(()=>null);
      const res=await createProjectRepo(p.name,{anthropicKey:keys?.claude});
      if(projectRef.current&&projectRef.current.name===p.name){
        persistProject({...projectRef.current,repo:{owner:res.owner,repo:res.repo},repoUrl:res.url});
      }
      pushSystemMsg(`— repo ready: ${res.owner}/${res.repo} —`);
      const warns=res.warnings||[];
      for(const w of warns)pushSystemMsg(`⚠️ ${w}`);
      clearIssue('repo-pending');
      if(warns.length)flagIssue('repo-fail',`${p.name} repo made, but: ${warns[0]}`,warns.join('\n\n'),'warn');
      else clearIssue('repo-fail');
    }catch(e){
      pushSystemMsg(`⚠️ Couldn't create the project repo: ${e.message}.`);
      flagIssue('repo-fail',`Couldn't create the "${p.name}" repo — ${e.message}`,`${e.message}\n\nUsually this means the GitHub token is missing or lacks scope. Open Settings › Dev, paste a classic token with the "repo" and "workflow" scopes, tap CONNECT, then tell A.R.A. to retry. No builds can be filed for this project until the repo exists.`,'error');
    }
  }
  function closeProject(){
    const name=projectRef.current?.name;
    persistProject(null);
    if(name)pushSystemMsg(`— THE FIRM · project closed: ${name} —`);
  }
  // A persona proposed a Google action that needs a confirm tap (send email,
  // delete). One card at a time; extras queue.
  function queueGoogleAction(a){
    if(googleActionRef.current){googleQueueRef.current.push(a);return;}
    googleActionRef.current=a;setGoogleAction(a);
  }
  function advanceGoogle(){
    const next=googleQueueRef.current.shift()||null;
    googleActionRef.current=next;setGoogleAction(next);
  }
  async function runGoogleAction(){
    const a=googleActionRef.current;
    if(!a)return;
    setGoogleBusy(true);
    try{const r=await a.run();pushSystemMsg(typeof r==='string'?r:`— ${a.label} done —`);}
    catch(e){pushSystemMsg(`⚠️ ${a.label} failed: ${e.message}`);}
    finally{setGoogleBusy(false);advanceGoogle();}
  }
  function cancelGoogleAction(){
    const label=googleActionRef.current?.label||'Action';
    pushSystemMsg(`— ${label} cancelled —`);
    advanceGoogle();
  }
  async function closePosition(id){
    try{
      if(String(id).toLowerCase()==='all'){
        const ps=await tlPositions();
        for(const pos of ps)await tlClosePosition(pos.id);
        pushSystemMsg(`— CLOSE ORDER SENT · ${ps.length} position(s) —`);
      }else{
        await tlClosePosition(id);
        pushSystemMsg(`— CLOSE ORDER SENT · position ${id} —`);
      }
    }catch(e){pushSystemMsg(`Close failed: ${e.message}`);}
    setTimeout(()=>reconcileOpenTrades().catch(()=>{}),4000);
  }
  // Move a position's stop to its entry (or `offset` price-units into profit).
  // Only touches trades already in profit — a break-even stop on a losing trade
  // would sit the wrong side of price and the broker would reject it anyway.
  async function moveToBreakeven(id,offset=0){
    try{
      const all=await tlPositions();
      const isAll=String(id).toLowerCase()==='all';
      const targets=isAll?all:all.filter(p=>String(p.id)===String(id));
      if(!targets.length){pushSystemMsg(isAll?`— break-even: nothing open —`:`— break-even: no open position ${id} —`);return;}
      const off=Number(offset)||0;
      let moved=0;
      for(const pos of targets){
        if(Number(pos.unrealizedPl)<=0){pushSystemMsg(`— #${pos.id} isn't in profit yet — stop left as is —`);continue;}
        const isBuy=String(pos.side).toLowerCase().startsWith('b');
        const be=+(Number(pos.avgPrice)+(isBuy?off:-off)).toFixed(5);
        try{
          await tlModifyPosition(pos.id,{stopLoss:be});
          moved++;
          pushSystemMsg(`— #${pos.id} stop → ${be}${off?` (+${off} locked in)`:' · break-even'} —`);
        }catch(e){pushSystemMsg(`Break-even #${pos.id} failed: ${e.message}`);}
      }
      if(moved)setTimeout(()=>reconcileOpenTrades().catch(()=>{}),4000);
    }catch(e){pushSystemMsg(`Break-even failed: ${e.message}`);}
  }
  function startDeepResearch(topic,pid){
    if(deepResearch){pushSystemMsg('Deep research is already running — one at a time.');return;}
    const persona=pid||activePersona;
    const go=async()=>{
      try{
        const row=await drStart({topic,persona,mode});
        setDeepResearch(row);
        pushSystemMsg(`— DEEP RESEARCH STARTED · ${getPersona(persona).name} · ${topic} —`);
      }catch(e){pushSystemMsg(`Deep research failed to start: ${e.message}`);}
    };
    getSetting('deep_research_confirm','1').then(v=>{
      if(v==='1'){
        Alert.alert('Deep Research',`Run deep research on:\n\n"${topic}"\n\nClaude runs ~20 live web searches and writes a cited brief — a few minutes. Keep the app open.`,[
          {text:'Cancel',style:'cancel'},
          {text:'Run',onPress:go},
        ]);
      }else go();
    });
  }
  // (T.A.L.O.N. auto-trade actions surface through the banner via emit→notify.)
  // Resume a job that was still running when the app was last closed, and
  // back-deliver any finished job that never reached the persona's memory.
  useEffect(()=>{
    let cancelled=false;
    drDeliverPending().catch(()=>{});
    drGetActive().then(row=>{
      if(cancelled||!row)return;
      if(row.status==='failed'){pushSystemMsg(`Deep research ${row.error?`failed: ${row.error}`:'timed out'}.`);return;}
      setDeepResearch(row);
    }).catch(()=>{});
    return()=>{cancelled=true;};
  },[]);// eslint-disable-line react-hooks/exhaustive-deps
  // Poll the active job; deliver the result into the starting persona's chat.
  useEffect(()=>{
    if(!deepResearch?.id||deepResearch.status!=='running')return;
    let stop=false;
    const tick=async()=>{
      if(stop)return;
      const{row,done,outcome,alreadyHandled}=await drTick(deepResearch);
      if(stop)return;
      if(!done){setDeepResearch(r=>r&&r.id===row.id?{...r,progressObj:row.progressObj}:r);return;}
      setDeepResearch(null);
      if(alreadyHandled)return; // a prior poll already delivered this one
      const name=getPersona(row.persona).name;
      if(outcome==='completed'){
        if(mode==='direct'&&activePersona===row.persona){
          setMessages(prev=>[...prev,{id:Date.now().toString(),role:'assistant',content:row.result,persona:row.persona,revealed:row.result.length,streaming:false}]);
        }else{
          pushSystemMsg(`— ${name} finished deep research on "${row.topic}" — open ${name}'s chat to read it —`);
        }
      }else if(outcome==='cancelled'){
        pushSystemMsg('Deep research was cancelled.');
      }else{
        reportIssue('deep-research',`${name}'s deep research failed`,new Error(row.error||'unknown error'),{ttlMs:30*60000});
      }
    };
    const iv=setInterval(tick,DR_POLL_MS);tick();
    return()=>{stop=true;clearInterval(iv);};
  },[deepResearch?.id,deepResearch?.status,activePersona,mode]);// eslint-disable-line react-hooks/exhaustive-deps
  function dismissDeepResearch(){
    if(!deepResearch)return;
    const id=deepResearch.id;
    Alert.alert('Stop this deep research?','The app stops tracking it. If it finishes before you close the app the brief still lands in chat.',[
      {text:'Keep going',style:'cancel'},
      {text:'Stop',style:'destructive',onPress:()=>{drDismiss(id);setDeepResearch(null);}},
    ]);
  }

  // --- Build pipeline (J.A.R.V.I.S. for app changes, A.R.A. for client projects) ---
  // A build targets the active project's repo when there is one, else Empire OS V2.
  function buildDest(repo){return repo.repo===DEFAULT_BUILD_REPO.repo?'Empire OS V2':`${repo.owner}/${repo.repo}`;}
  function confirmBuildRequest(spec){
    const proj=projectRef.current;
    const repo=proj?.repo||DEFAULT_BUILD_REPO;
    const dest=buildDest(repo);
    const isApp=repo.repo===DEFAULT_BUILD_REPO.repo;
    const preview=spec.length>1000?spec.slice(0,1000)+'…':spec;
    if(proj&&proj.target==='new'&&!proj.repo){
      pushSystemMsg(`— The repo for "${proj.name}" isn't ready yet. Once it is, ask A.R.A. to file the build again. —`);
      flagIssue('repo-pending',`"${proj.name}" build is waiting on its repo`,`The dedicated repo for this project hasn't been created yet (or creation failed). It's retrying now — if it keeps failing, check the GitHub token in Settings › Dev.`,'warn');
      createRepoForActiveProject();
      return;
    }
    Alert.alert('File this build request?',`Claude Code will implement it in ${dest} and open a pull request. This bills your Anthropic key.${isApp?'':'\n\nThis does NOT touch Empire OS V2.'}\n\n${preview}`,[
      {text:'Cancel',style:'cancel'},
      {text:'File it',onPress:async()=>{
        try{
          const{issueNumber,title}=await fileBuildRequest(spec,repo);
          await addBuildJob({issueNumber,repo,spec,title,projectName:proj?.name||null});
          pushSystemMsg(`— BUILD REQUEST FILED · ${dest} #${issueNumber} — Claude Code is picking it up.`);
          clearIssue('build-file');clearIssue('repo-pending');
        }catch(e){
          pushSystemMsg(`Couldn't file the build request: ${e.message}`);
          flagIssue('build-file',`Couldn't file the build in ${dest} — ${e.message}`,`${e.message}\n\nCheck that GitHub is connected in Settings › Dev and the token can open issues on ${dest}.`,'error');
        }
      }},
    ]);
  }
  async function sendBuildReply(jobId,text){
    try{
      const job=await getBuildJob(jobId);
      if(!job)throw new Error('build job not found');
      await replyToBuild(job.issue_number,text,buildJobRepo(job));
      await updateBuildJob(job.id,{state:'working',question:null});
      pushSystemMsg(`— Sent to Claude Code on ${buildDest(buildJobRepo(job))} #${job.issue_number}: "${text}" —`);
    }catch(e){
      pushSystemMsg(`Couldn't send that to Claude Code: ${e.message}`);
      flagIssue('build-reply',`Couldn't send your answer to Claude Code — ${e.message}`,e.message,'error');
    }
  }
  function confirmBuildMerge(jobId){
    (async()=>{
      const job=await getBuildJob(jobId);
      if(!job){pushSystemMsg(`Couldn't find that build job.`);return;}
      if(!job.pr_number){pushSystemMsg(`No pull request on #${job.issue_number} yet.`);return;}
      const repo=buildJobRepo(job);const isApp=repo.repo===DEFAULT_BUILD_REPO.repo;
      Alert.alert('Merge and ship?',`Merge PR #${job.pr_number} in ${repo.owner}/${repo.repo}.${isApp?' This pushes to main and starts an APK build.':''}`,[
        {text:'Cancel',style:'cancel'},
        {text:'Merge',onPress:async()=>{
          try{
            await updateBuildJob(job.id,{state:'merging'});
            await mergeBuild(job.pr_number,repo);
            await updateBuildJob(job.id,{state:'pushed'});
            pushSystemMsg(`— MERGED · ${repo.owner}/${repo.repo} PR #${job.pr_number}${isApp?' · APK build started':''} —`);
            clearIssue('merge-'+job.id);clearIssue('build-fail-'+job.id);
            if(job.project_name){
              araBuildReport({type:'pushed',job:{...job,pr_number:job.pr_number}});
            }
          }catch(e){
            await updateBuildJob(job.id,{state:'pr_open'});
            pushSystemMsg(`Merge failed: ${e.message}`);
            flagIssue('merge-'+job.id,`Couldn't merge PR #${job.pr_number} in ${repo.owner}/${repo.repo} — ${e.message}`,`${e.message}\n\nCommon causes: failing CI checks on the PR, a merge conflict, or the token can't merge in that repo. Open the PR on GitHub to see.`,'error');
          }
        }},
      ]);
    })();
  }
  function confirmBuildCancel(jobId){
    (async()=>{
      const job=await getBuildJob(jobId);
      if(!job){pushSystemMsg(`Couldn't find that build job.`);return;}
      const repo=buildJobRepo(job);
      Alert.alert('Abandon this request?',`Close issue #${job.issue_number}${job.pr_number?` and PR #${job.pr_number}`:''} in ${repo.owner}/${repo.repo}.`,[
        {text:'Keep',style:'cancel'},
        {text:'Abandon',style:'destructive',onPress:async()=>{
          try{await cancelBuild(job.issue_number,job.pr_number,repo);}catch{}
          await updateBuildJob(job.id,{state:'cancelled'});
          pushSystemMsg(`— Build request #${job.issue_number} abandoned —`);
        }},
      ]);
    })();
  }
  function confirmBuildDelete(jobId){
    (async()=>{
      const job=await getBuildJob(jobId);
      if(!job){pushSystemMsg(`Couldn't find that build job.`);return;}
      const repo=buildJobRepo(job);
      const running=!['pushed','failed','cancelled'].includes(job.state);
      Alert.alert('Delete this build?',
        running
          ? `Closes issue #${job.issue_number}${job.pr_number?` and PR #${job.pr_number}`:''} in ${repo.owner}/${repo.repo} and drops it from the list.`
          : 'Removes it from the list for good.',
        [
          {text:'Cancel',style:'cancel'},
          {text:'Delete',style:'destructive',onPress:async()=>{
            if(running){try{await cancelBuild(job.issue_number,job.pr_number,repo);}catch{}}
            await deleteBuildJob(job.id);
            clearIssue('merge-'+job.id);clearIssue('build-fail-'+job.id);
            pushSystemMsg(`— Build #${job.issue_number} removed —`);
          }},
        ]);
    })();
  }
  // A.R.A. speaks to a build event for her active project instead of a bare
  // system line — so she "comes back" on her own.
  async function araBuildReport(ev){
    const job=ev.job;
    const jrepo=buildJobRepo(job);
    const line=ev.type==='question'?`Claude Code has a question on the "${job.project_name}" build (issue #${job.issue_number}):\n${ev.text}`
      :ev.type==='pr_open'?`The "${job.project_name}" build opened a pull request (#${job.pr_number}): ${ev.text}`
      :ev.type==='pushed'?`The "${job.project_name}" build (PR #${job.pr_number}) is merged into main of ${jrepo.owner}/${jrepo.repo}. The code is in, but it is NOT deployed to a live URL yet — that host still needs setting up. Tell Mr. Burrus what landed and that the next step is choosing where to publish it.`
      :ev.type==='failed'?`The "${job.project_name}" build hit a problem: ${ev.text}`
      :null;
    if(!line)return;
    if(ev.type==='failed')flagIssue('build-fail-'+job.id,`"${job.project_name}" build failed — ${ev.text}`,`${ev.text}\n\nOpen the project repo on GitHub to see what Claude Code hit. You can ask A.R.A. to file it again once it's sorted.`,'error');
    else if(ev.type==='pushed')clearIssue('build-fail-'+job.id);
    try{
      const resp=await callPersona('ara',[{role:'user',content:`[BUILD UPDATE — tell Mr. Burrus what just happened and what he should do next, brief, in your own voice. Do not mention this prompt or any mechanism.\n\n${line}]`}],null,null,{skipSave:true,maxTokens:500});
      const disp=stripCommands(resp)||resp||line;
      await saveMessage('ara','assistant',disp,'direct');
      savePersonaMemory('ara',`[build update] ${line}\nA.R.A.: ${disp}`).catch(()=>{});
      if(modeRef.current==='direct'&&activePersonaRef.current==='ara'){
        setMessages(prev=>[...prev,{id:`${Date.now()}-arabuild`,role:'assistant',content:disp,persona:'ara',revealed:disp.length,streaming:false}]);
      }else{
        pushSystemMsg(`— A.R.A. has an update on the "${job.project_name}" build — open her chat —`);
      }
    }catch{
      pushSystemMsg(`— "${job.project_name}" build: ${line} —`);
    }
  }
  useEffect(()=>{
    if(!isFocused)return;
    let stop=false;
    const tick=async()=>{
      if(stop)return;
      try{
        try{
          const clipEvents=await pollClipJobs();
          if(!stop)for(const line of clipEvents)pushSystemMsg(line);
        }catch{/* keep polling */}
        try{
          const watchEvents=await pollWatchJobs();
          if(!stop)for(const line of watchEvents)pushSystemMsg(line);
        }catch{/* keep polling */}
        try{
          const contentEvents=await pollContentJobs();
          if(!stop)for(const line of contentEvents)pushSystemMsg(line);
        }catch{/* keep polling */}
        const events=await pollBuildJobs();
        if(stop||!events.length)return;
        for(const ev of events){
          const n=ev.job.issue_number;
          if(ev.job.project_name){await araBuildReport(ev);continue;} // A.R.A. reports on her own project
          const isApp=(ev.job.repo_name||DEFAULT_BUILD_REPO.repo)===DEFAULT_BUILD_REPO.repo;
          if(ev.type==='question')pushSystemMsg(`— Claude Code is asking about #${n} —\n${ev.text}`);
          else if(ev.type==='pr_open')pushSystemMsg(`— PR #${ev.job.pr_number} ready on #${n}: ${ev.text} — tell JARVIS to ship it, or open the Build panel.`);
          else if(ev.type==='pushed'){pushSystemMsg(`— #${n} MERGED & PUSHED${isApp?' — APK build started':''}.`);clearIssue('build-fail-'+ev.job.id);}
          else if(ev.type==='failed'){pushSystemMsg(`— #${n}: ${ev.text} —`);flagIssue('build-fail-'+ev.job.id,`Build #${n} failed — ${ev.text}`,`${ev.text}\n\nOpen the issue/PR on GitHub for the details.`,'error');}
        }
      }catch{/* keep polling */}
    };
    const iv=setInterval(tick,15000);tick();
    return()=>{stop=true;clearInterval(iv);};
  },[isFocused]);// eslint-disable-line react-hooks/exhaustive-deps

  // T.A.L.O.N. proposing a trade in chat fires immediately — same as auto-trade,
  // no confirmation tap. Mirrors services/autoTrader.js's own order-placement path.
  async function sendTrade(prop){
    if(!prop||tradeBusy)return;
    setTradeBusy(true);
    const{symbol,side,stopLoss,takeProfit,qty,entry,rationale,pid}=prop;
    const sym=symbol||'XAUUSD';
    try{
      const open=await tlPositions().catch(()=>[]);
      const maxOpen=Math.min(MAX_OPEN_POSITIONS,Math.max(1,parseInt(await getSetting('auto_trade_max_open',String(MAX_OPEN_POSITIONS)),10)||MAX_OPEN_POSITIONS));
      if(open.length>=maxOpen){
        pushSystemMsg(`— ${maxOpen} positions already open (the limit) — close one before adding another —`);
        return;
      }
      const r=await tlPlaceOrder({symbol:sym,side,qty:Math.min(qty||MAX_QTY,MAX_QTY),stopLoss,takeProfit});
      pushSystemMsg(`— ORDER SENT · ${r.side.toUpperCase()} ${r.qty} ${sym} · SL ${r.stopLoss??'—'}${r.widenedFrom!=null?` (widened from ${r.widenedFrom} — main stop rule)`:''} · TP ${r.takeProfit??'—'} · #${r.orderId||'?'} —`);
      savePersonaMemory(pid||TRADER_ID,`T.A.L.O.N.: order sent ${r.side} ${r.qty} ${sym} SL ${r.stopLoss} TP ${r.takeProfit}${rationale?` — ${rationale}`:''}`).catch(()=>{});
      recordTradeOpen({symbol:sym,side:r.side,qty:r.qty,entry,stopLoss:r.stopLoss??stopLoss,takeProfit,rationale,orderId:r.orderId}).catch(()=>{});
      setTimeout(()=>reconcileOpenTrades().catch(()=>{}),6000);
    }catch(e){pushSystemMsg(`Order failed: ${e.message}`);}
    finally{setTradeBusy(false);}
  }

  function interject(){
    abortRef.current?.abort();setContinuous(false);contRef.current=false;stopAudio();setLoading(false);
    setGroupMessages(prev=>[...prev,{id:Date.now().toString(),role:'system',content:'— YOU HAVE THE FLOOR —',persona:'system'}]);
  }

  function renderMsg({item}){
    const p=item.persona&&item.persona!=='user'&&item.persona!=='system'?getPersona(item.persona):null;
    if(item.role==='user'){
      const imgs=item.images?.length?item.images:(item.image?[item.image]:[]);
      return(
      <View>
        {imgs.length>0&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:4,justifyContent:'flex-end',marginBottom:4}}>
          {imgs.map((uri,i)=>(<Image key={i} source={{uri}} style={{width:imgs.length>1?120:200,height:imgs.length>1?120:150,borderRadius:8}}/>))}
        </View>}
        {!!item.content&&<View style={s.userBubble}><Text style={s.userText} selectable>{item.content}</Text></View>}
      </View>
      );
    }
    if(item.role==='system')return(<View style={s.sysBubble}><Text style={s.sysText} selectable>{item.content}</Text></View>);
    const pic=personaPics[p?.id];
    const shown=item.streaming?String(item.content||'').slice(0,item.revealed||0):item.content;
    return(
      <View style={s.aiBubble}>
        <View style={s.aiHeader}>
          <View style={[s.aiAvatar,{borderColor:p?.color||'#E8C98A'}]}>
            {pic?<Image source={{uri:pic}} style={s.aiAvatarImg}/>:<Text style={[s.aiAvatarText,{color:p?.color||'#E8C98A'}]}>{p?.icon||'?'}</Text>}
          </View>
          <View style={{flex:1}}>
            <Text style={[s.aiName,{color:p?.color||'#E8C98A'}]}>{p?.name||'SYSTEM'}{item.engine&&<Text style={{color:'#4CD964'}}>  ✓ CLAUDE CODE</Text>}</Text>
            <Text style={s.aiRole}>{p?.role||''}</Text>
          </View>
          {!item.streaming&&<TouchableOpacity style={s.replayBtn} onPress={()=>speakResponse(item.content,p||{})}>
            <Text style={s.replayBtnT}>↻ REPLAY</Text>
          </TouchableOpacity>}
        </View>
        <View style={[s.aiDivider,{backgroundColor:p?.color||'#E8C98A'}]}/>
        <Text style={s.aiText} selectable>{shown}{item.streaming&&<Text style={[s.caret,{color:p?.color||'#E8C98A'}]}>▍</Text>}</Text>
      </View>
    );
  }

  const cp=getPersona(activePersona);
  const displayMessages=mode==='direct'?messages:groupMessages;

  // A reply that finished while he was on another screen: a "replied" chip on
  // the map's banner until he comes back to the chat.
  const[repliedAway,setRepliedAway]=useState(null);
  const wasLoadingRef=useRef(false);
  useEffect(()=>{
    if(wasLoadingRef.current&&!loading&&!isFocusedRef.current)setRepliedAway({persona:mode==='direct'?activePersona:customPersonas[0]});
    wasLoadingRef.current=loading;
  },[loading]);// eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{if(isFocused)setRepliedAway(null);},[isFocused]);
  function openRepliedChat(){
    setRepliedAway(null);setView('text');
    navigation.navigate('Command');
  }

  // One list of everything a persona is doing right now — background queue work,
  // auto-agent cycles, relays, deep research, a live council. It drives the
  // banner chips (via the store) and the gold "working" aura on the galaxy orbs,
  // so what's happening is never a guess.
  const activityItems=useMemo(()=>{
    const out=[...bgJobs];
    // The reply in flight, whenever he isn't looking at that chat (office
    // overview, or another screen while it finishes in the background).
    const replyWho=mode==='direct'?activePersona:customPersonas[0];
    const inChat=isFocused&&(view==='text'||orbLevel==='desk');
    if(loading&&replyWho&&!inChat)out.push({key:'reply',persona:replyWho,label:mode==='direct'?'working on your message':'group is talking'});
    if(repliedAway&&!loading)out.push({key:'replied',persona:repliedAway.persona,label:'replied · tap to open',onPress:openRepliedChat});
    agentBusy.forEach(id=>out.push({key:'agent:'+id,persona:id,label:AGENT_LABEL[id]||'running a cycle'}));
    relayBusy.forEach(id=>out.push({key:'relay:'+id,persona:id,label:'pulled in on a relay'}));
    if(deepResearch&&deepResearch.status==='running'&&deepResearch.persona){
      const pr=deepResearch.progressObj||{};
      const bits=['deep research',pr.searches?`${pr.searches} search${pr.searches===1?'':'es'}`:null].filter(Boolean);
      out.push({key:'research',persona:deepResearch.persona,label:bits.join(' · '),onPress:dismissDeepResearch});
    }
    if(councilLive&&councilLive.active&&councilLive.speaking)
      out.push({key:'council',persona:councilLive.speaking,label:'speaking in council'});
    // de-dupe by key (same persona can't stack two identical rows)
    const seen=new Set();
    return out.filter(a=>a&&a.persona&&!seen.has(a.key)&&seen.add(a.key));
  },[bgJobs,agentBusy,relayBusy,deepResearch,councilLive,loading,mode,activePersona,customPersonas,isFocused,view,orbLevel,repliedAway]);// eslint-disable-line react-hooks/exhaustive-deps

  useEffect(()=>{setActivity(activityItems);},[activityItems,setActivity]);
  useEffect(()=>()=>setActivity([]),[setActivity]); // clear on unmount (leaving for the map)

  // Personas the office shows typing-at-their-desk for — every active-activity
  // persona, plus the one whose reply is still streaming while Mr. Burrus has
  // backed out to the office overview.
  const busyPersonas=useMemo(()=>{
    const set=new Set(activityItems.map(a=>a.persona));
    if(loading&&activePersona&&orbLevel==='office')set.add(activePersona);
    return set;
  },[activityItems,loading,activePersona,orbLevel]);

  // The ◈ activity tab is a direct-mode thing — a group session has no single
  // persona to show a board for. Drop back to the viz if the mode changes out.
  useEffect(()=>{if(view==='activity'&&mode!=='direct')setView('viz');},[view,mode]);

  if(showCamera){
    return(
      <View style={{flex:1,backgroundColor:'#000'}}>
        <Camera style={{flex:1}} ref={ref=>setCameraRef(ref)}>
          <View style={{flex:1,justifyContent:'flex-end',padding:20}}>
            <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
              <TouchableOpacity onPress={()=>setShowCamera(false)} style={{padding:12,backgroundColor:'rgba(0,0,0,0.6)',borderRadius:8}}>
                <Text style={{color:'#FFF',fontFamily:'monospace',fontSize:12}}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={takePicture} style={{width:60,height:60,borderRadius:30,backgroundColor:'#E8C98A',alignItems:'center',justifyContent:'center'}}>
                <Text style={{fontSize:24}}>📷</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Camera>
      </View>
    );
  }

  // The office overview (viz + office level) is the bare landing state for this
  // screen — no back affordance beyond the brand mark (which already goes back
  // to the city), no view toggle, no composer. Walk up to a persona's desk and
  // the chrome comes back: the ◉/≣ toggle and the back arrow at any non-office
  // level, the chat composer specifically at the desk level (face-to-face) and
  // in chat.
  const chromeVisible=view!=='viz'||orbLevel!=='office';
  const composerVisible=view==='text'||(view==='viz'&&orbLevel==='desk');

  return(
    <SafeAreaView style={s.container} edges={embed?[]:['top','bottom']}>
      <View style={s.header}>
        {chromeVisible?(
          <TouchableOpacity onPress={handleBack} hitSlop={{top:10,bottom:10,left:10,right:10}}>
            <Text style={s.empireOS}>{embed?'✕ CLOSE':'‹ BACK'}</Text>
          </TouchableOpacity>
        ):(
          // The office overview has no back arrow of its own — the brand mark
          // is the way back to the city map.
          <TouchableOpacity onPress={goToCity} hitSlop={{top:12,bottom:12,left:12,right:16}}>
            <Text style={s.empireOS}>♔ EMPIRE OS<Text style={s.empireOSmap}>  ⌖ MAP</Text></Text>
          </TouchableOpacity>
        )}
        <View style={s.headerRight}>
          {chromeVisible&&(
            <View style={s.viewToggle}>
              {[...(embed?[]:[['viz','◉']]),['text','≣'],...(mode==='direct'?[['activity','◈']]:[])].map(([v,ic])=>(
                <TouchableOpacity key={v} style={[s.viewTab,view===v&&{backgroundColor:cp.color+'22',borderColor:cp.color}]} onPress={()=>setView(v)}>
                  <Text style={[s.viewTabT,view===v&&{color:cp.color}]}>{ic}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          {!chromeVisible&&(
            // The office has no multi-select of its own, so this is the way
            // into a group chat: the team picker below, then LAUNCH.
            <TouchableOpacity style={s.groupPill} onPress={()=>{setSelectedCustom([]);setShowCustomPicker(true);}} hitSlop={{top:8,bottom:8,left:8,right:8}}>
              <Text style={s.groupPillT}>⧉ GROUP</Text>
            </TouchableOpacity>
          )}
          <View style={s.onlinePill}><View style={s.onlineDot}/><Text style={s.onlineText}>ONLINE</Text></View>
        </View>
      </View>

      {!embed&&<NudgeBar active={isFocused}/>}

      {canvasChip&&view==='text'&&artifact&&(
        <TouchableOpacity style={s.canvasChip} activeOpacity={0.8}
          onPress={()=>{setView('viz');setCanvasChip(null);}}>
          <View style={[s.canvasChipDot,{backgroundColor:getPersona(canvasChip.persona).color}]}/>
          <Text style={s.canvasChipT} numberOfLines={1}>
            {getPersona(canvasChip.persona).name} put {canvasChip.kind==='tasks'?'your tasks':canvasChip.kind==='chart'?'a chart':'your notes'} on the canvas — tap to view
          </Text>
          <Text style={s.canvasChipGo}>◉</Text>
        </TouchableOpacity>
      )}

      {view==='text'&&!embed&&<View style={s.teamPanel}>
        <Image source={TEAM_PHOTO} style={s.teamPhoto} resizeMode="cover"/>
      </View>}

      {mode==='custom'&&(
        <View style={s.groupCtl}>
          <Text style={s.groupCtlLabel} numberOfLines={1}>GROUP · {customPersonas.length}</Text>
          <TouchableOpacity style={[s.modeBtn,continuous&&{borderColor:'#4CAF50',backgroundColor:'#4CAF5011'}]} onPress={()=>setContinuous(v=>!v)}>
            <Text style={[s.modeBtnT,continuous&&{color:'#4CAF50'}]}>⟳ LIVE</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.modeBtn,{borderColor:'#E0555533'}]} onPress={interject}>
            <Text style={[s.modeBtnT,{color:'#E05555'}]}>✋ INTERJECT</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.modeBtn,{borderColor:'#1A1A1A'}]} onPress={()=>{setMode('direct');setContinuous(false);contRef.current=false;}}>
            <Text style={s.modeBtnT}>✕ END</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* The persona's live-work boards (trades, pipeline, clips, builds, watch
          jobs) live in the ◈ activity tab now — see ActivityPane — not stacked
          over the chat or the orb. */}
      {view!=='viz'&&project&&mode==='direct'&&activePersona==='ara'&&(
        <View style={s.firmBar}>
          <Text style={s.firmDot}>◆</Text>
          <View style={{flex:1}}>
            <Text style={s.firmName} numberOfLines={1}>THE FIRM · {project.name}</Text>
            <Text style={s.firmSub} numberOfLines={1}>
              {(project.contributions?.length||0)} contribution{(project.contributions?.length||0)===1?'':'s'} in
              {project.repo?` · ${project.repo.owner}/${project.repo.repo}`:project.target==='empire'?' · Empire OS V2':project.target==='new'?' · repo pending':''}
            </Text>
          </View>
          <TouchableOpacity onPress={()=>Alert.alert('Close this project?',project.name,[{text:'Keep open',style:'cancel'},{text:'Close',style:'destructive',onPress:closeProject}])}>
            <Text style={s.firmX}>✕</Text>
          </TouchableOpacity>
        </View>
      )}


      {view==='viz'?(
        <View style={{flex:1}}>
        {/* in the game's side window the canvas shows on its own: the game is the 3D */}
        {!embed&&<OfficeScene
          ref={officeRef}
          personaId={activePersona}
          color={cp.color}
          active={isFocused&&!artifact}
          vizRef={vizRef}
          personaPics={personaPics}
          level={orbLevel}
          onLevelChange={setOrbLevel}
          unreadPersonas={unreadPersonas}
          busyPersonas={busyPersonas}
          relayBusy={relayBusy}
          onPickPersona={pickPersonaFromOrb}
          onLaunchGroup={launchGroupFromOrb}
        />}
        {artifact&&<Canvas ref={canvasRef} artifact={artifact} accent={cp.color} onClose={()=>setArtifact(null)}/>}
        </View>
      ):view==='activity'?(
        <ActivityPane
          persona={cp}
          activity={activityItems}
          active={isFocused}
          project={project}
          build={{
            onTradeEvent:pushSystemMsg,
            onMerge:confirmBuildMerge,onCancel:confirmBuildCancel,onDelete:confirmBuildDelete,
            jarvisFilter:jarvisBuildFilter,firmFilter:firmBuildFilter,
          }}
          onPlay={playPassoff}
          onStop={stopPassoff}
        />
      ):(
        <FlatList ref={flatRef} data={displayMessages} keyExtractor={i=>i.id} renderItem={renderMsg} contentContainerStyle={s.msgList} style={{flex:1}}
          scrollEventThrottle={16}
          onScrollBeginDrag={()=>{userScrollRef.current=true;}}
          onScrollEndDrag={e=>{atBottomRef.current=nearBottom(e);userScrollRef.current=false;}}
          onMomentumScrollEnd={e=>{if(nearBottom(e))atBottomRef.current=true;}}
          onScroll={e=>{
            const near=nearBottom(e);
            if(userScrollRef.current)atBottomRef.current=near;
            else if(near)atBottomRef.current=true;
          }}
          // The list shrinks when the "is responding…" / "Listening…" bar or
          // the keyboard appears — re-pin the last line above it.
          onLayout={()=>followToEnd(false)}
          onContentSizeChange={()=>followToEnd(Date.now()-openedRef.current>3000)}/>
      )}

      {loading&&(<View style={s.thinking}>
        <ActivityIndicator size="small" color={mode==='direct'?cp.color:'#E8C98A'}/>
        <Text style={[s.thinkT,{color:mode==='direct'?cp.color:'#E8C98A'}]}>{mode==='direct'?`${cp.name} is responding...`:'Council speaking...'}</Text>
      </View>)}

      {recording&&(<View style={s.thinking}>
        <View style={[s.iactDot,{backgroundColor:'#E05555'}]}/>
        <Text style={[s.thinkT,{color:'#E05555'}]}>Listening...</Text>
      </View>)}

      {/* Composer: in chat, and at a persona's orb so you can talk to them there.
          The galaxy (group) and the memory spiral have no chat bar. */}
      {composerVisible&&<KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'}>
        <View style={s.inputArea} onLayout={e=>setComposerH(Math.round(e.nativeEvent.layout.height))}>
          {pendingImages.length>0&&(
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.stagedTray}>
              {pendingImages.map((im,i)=>(
                <View key={im.uri+i} style={s.stagedItem}>
                  <Image source={{uri:im.uri}} style={s.stagedThumb}/>
                  <TouchableOpacity style={s.stagedX} onPress={()=>setPendingImages(prev=>prev.filter((_,j)=>j!==i))}>
                    <Text style={s.stagedXT}>✕</Text>
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity style={s.stagedClear} onPress={()=>setPendingImages([])}>
                <Text style={s.stagedClearT}>CLEAR{'\n'}ALL</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
          <View style={s.inputRow}>
            <TextInput ref={textInputRef} style={s.input} defaultValue="" onChangeText={t=>{inputRef.current=t;setInput(t);}} placeholder={pendingImages.length?`${pendingImages.length} photo${pendingImages.length>1?'s':''} attached — add a message...`:"Speak your directive..."} placeholderTextColor="#333" multiline maxLength={2000} autoCorrect={false} autoComplete="off" autoCapitalize="sentences" spellCheck={false}/>
            <TouchableOpacity style={[s.sendBtn,{backgroundColor:mode==='direct'?cp.color:'#E8C98A'}]} onPress={send} disabled={loading||(!input.trim()&&!pendingImages.length)}>
              <Text style={s.sendT}>SEND</Text>
            </TouchableOpacity>
          </View>
          {speedOpen&&(
            <View style={s.speedRow}>
              <Text style={s.speedLabel}>VOICE SPEED</Text>
              <SpeedSlider value={voiceSpeedUi} min={VOICE_SPEED_MIN} max={VOICE_SPEED_MAX} color={mode==='direct'?cp.color:'#E8C98A'}
                onChange={(v)=>{setVoiceSpeedUi(v);setVoiceSpeed(v).catch(()=>{});}}/>
            </View>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.inputActions}>
            <TouchableOpacity style={[s.iact,recording&&{borderColor:'#E05555',backgroundColor:'#E0555511'}]} onPress={()=>recording?stopRecording():startRecording({manual:true})}>
              <View style={[s.iactDot,recording&&{backgroundColor:'#E05555'}]}/>
              <Text style={[s.iactT,recording&&{color:'#E05555'}]}>{recording?'STOP REC':'SPEAK'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.iact,(handsFree||araLiveOn)&&{borderColor:'#4CAF50',backgroundColor:'#4CAF5011'}]} onPress={toggleHandsFree}>
              <View style={[s.iactDot,(handsFree||araLiveOn)&&{backgroundColor:'#4CAF50'}]}/>
              <Text style={[s.iactT,(handsFree||araLiveOn)&&{color:'#4CAF50'}]}>{handsFree||araLiveOn?'AUTO ON':'AUTO OFF'}</Text>
            </TouchableOpacity>
            {mode==='direct'&&(
              <TouchableOpacity style={[s.iact,araLiveOn&&{borderColor:'#00CED1',backgroundColor:'#00CED111'}]} onPress={toggleAraLive}>
                <View style={[s.iactDot,araLiveOn&&{backgroundColor:'#00CED1'}]}/>
                <Text style={[s.iactT,araLiveOn&&{color:'#00CED1'}]}>
                  {araLiveOn?(araLiveState==='connecting'?'LIVE — CONNECTING':araLiveState==='speaking'?'LIVE — SPEAKING':araLiveState==='thinking'?'LIVE — THINKING':'LIVE — LISTENING'):'GO LIVE'}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[s.iact,voiceOn&&!voiceMuted&&{borderColor:'#E8C98A',backgroundColor:'#E8C98A11'}]} onPress={()=>{if(voiceOn)stopAudio();setVoiceOn(!voiceOn);setSetting('voice_replies',voiceOn?'0':'1').catch(()=>{});setVoicePaused(false);}}>
              <View style={[s.iactDot,voiceOn&&!voiceMuted&&{backgroundColor:'#E8C98A'}]}/>
              <Text style={[s.iactT,voiceOn&&!voiceMuted&&{color:'#E8C98A'}]}>{voiceOn?'VOICE ON':'VOICE OFF'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.iact,speedOpen&&{borderColor:'#E8C98A',backgroundColor:'#E8C98A11'}]} onPress={()=>setSpeedOpen(o=>!o)}>
              <View style={[s.iactDot,(speedOpen||Math.abs(voiceSpeedUi-1)>0.01)&&{backgroundColor:'#E8C98A'}]}/>
              <Text style={[s.iactT,(speedOpen||Math.abs(voiceSpeedUi-1)>0.01)&&{color:'#E8C98A'}]}>{`SPEED ${voiceSpeedUi.toFixed(2)}x`}</Text>
            </TouchableOpacity>
            {voiceOn&&<>
              <TouchableOpacity style={[s.iact,voicePaused&&{borderColor:'#FFB300',backgroundColor:'#FFB30011'}]} onPress={()=>{voicePaused?resumeAudio():pauseAudio();}}>
                <View style={[s.iactDot,voicePaused&&{backgroundColor:'#FFB300'}]}/>
                <Text style={[s.iactT,voicePaused&&{color:'#FFB300'}]}>{voicePaused?'RESUME':'PAUSE'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.iact,voiceMuted&&{borderColor:'#E05555',backgroundColor:'#E0555511'}]} onPress={()=>{setVoiceMuted(v=>!v);if(!voiceMuted)stopAudio();}}>
                <View style={[s.iactDot,voiceMuted&&{backgroundColor:'#E05555'}]}/>
                <Text style={[s.iactT,voiceMuted&&{color:'#E05555'}]}>{voiceMuted?'MUTED':'MUTE'}</Text>
              </TouchableOpacity>
            </>}
            {loading&&<TouchableOpacity style={[s.iact,{borderColor:'#E05555'}]} onPress={()=>{cancelJarvisTurn();abortRef.current?.abort();stopAudio();setLoading(false);}}>
              <View style={[s.iactDot,{backgroundColor:'#E05555'}]}/>
              <Text style={[s.iactT,{color:'#E05555'}]}>STOP</Text>
            </TouchableOpacity>}
            <TouchableOpacity style={[s.iact,pendingImages.length>0&&{borderColor:'#E8C98A',backgroundColor:'#E8C98A11'}]} onPress={pickImage}>
              <View style={[s.iactDot,pendingImages.length>0&&{backgroundColor:'#E8C98A'}]}/><Text style={[s.iactT,pendingImages.length>0&&{color:'#E8C98A'}]}>{pendingImages.length>0?`IMAGE (${pendingImages.length})`:'IMAGE'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.iact} onPress={pickVideo}>
              <View style={s.iactDot}/><Text style={s.iactT}>VIDEO</Text>
            </TouchableOpacity>
            {activePersona==='rogue'&&mode==='direct'&&(
              <TouchableOpacity style={[s.iact,clipUp!=null&&{borderColor:'#4A9E7A',backgroundColor:'#4A9E7A11'}]} onPress={pickClipForRogue} disabled={clipUp!=null}>
                <View style={[s.iactDot,clipUp!=null&&{backgroundColor:'#4A9E7A'}]}/>
                <Text style={[s.iactT,clipUp!=null&&{color:'#4A9E7A'}]}>{clipUp!=null?`UPLOADING ${Math.round(clipUp*100)}%`:'EDIT CLIP'}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={s.iact} onPress={pickDocument}>
              <View style={s.iactDot}/><Text style={s.iactT}>DOCUMENT</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.iact} onPress={jarvisUp?toggleLiveCam:openCamera}>
              <View style={s.iactDot}/><Text style={s.iactT}>CAMERA</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>}

      {/* on his call: the camera button sits where its window opens, in reach of his thumb (the row below runs off the screen) */}
      {jarvisUp&&!liveCam&&composerVisible&&(
        <TouchableOpacity style={[s.showCam,{bottom:composerH+10}]} onPress={toggleLiveCam} hitSlop={{top:8,bottom:8,left:8,right:8}}>
          <Text style={s.showCamT}>◉ SHOW REAR CAMERA</Text>
        </TouchableOpacity>
      )}
      {jarvisUp&&liveHands&&composerVisible&&<ScreenControl hands={liveHands} bottom={composerH} color={cp.color}/>}
      {jarvisUp&&liveCam&&<LiveCamera color={cp.color} bottom={composerVisible?composerH:0} onClose={()=>setLiveCam(false)}/>}

      <Modal visible={showCustomPicker} transparent animationType="slide">
        <View style={s.modalOver}><View style={s.modalContent}>
          <Text style={s.modalTitle}>SELECT YOUR TEAM</Text>
          <Text style={s.modalSub}>Choose 2 or more personas</Text>
          <ScrollView style={{maxHeight:350}}>
            {PERSONA_LIST.map(p=>{const sel=selectedCustom.includes(p.id);const pic=personaPics[p.id];return(
              <TouchableOpacity key={p.id} style={[s.pItem,sel&&{borderColor:p.color}]} onPress={()=>setSelectedCustom(prev=>prev.includes(p.id)?prev.filter(id=>id!==p.id):[...prev,p.id])}>
                <View style={[s.pCheck,sel&&{backgroundColor:p.color}]}>{sel&&<Text style={{fontSize:10,color:'#000',fontWeight:'700'}}>✓</Text>}</View>
                <View style={[s.pPickerAvatar,{borderColor:p.color}]}>
                  {pic?<Image source={{uri:pic}} style={{width:'100%',height:'100%',borderRadius:14}}/>:<Text style={{fontFamily:'monospace',fontSize:8,fontWeight:'700',color:p.color}}>{p.icon}</Text>}
                </View>
                <Text style={[s.pName,{color:p.color}]}>{p.name}</Text>
                <Text style={s.pRole}>{p.role}</Text>
              </TouchableOpacity>
            );})}
          </ScrollView>
          <View style={{flexDirection:'row',gap:10,marginTop:16}}>
            <TouchableOpacity style={[s.modalBtn,{backgroundColor:'#E8C98A'}]} onPress={()=>{if(selectedCustom.length>=2){launchGroupFromOrb(selectedCustom);setShowCustomPicker(false);}}}>
              <Text style={[s.modalBtnT,{color:'#000'}]}>LAUNCH</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.modalBtn,{backgroundColor:'#111',borderWidth:1,borderColor:'#333'}]} onPress={()=>setShowCustomPicker(false)}>
              <Text style={[s.modalBtnT,{color:'#555'}]}>CANCEL</Text>
            </TouchableOpacity>
          </View>
        </View></View>
      </Modal>

      <Modal visible={!!googleAction} transparent animationType="fade" onRequestClose={cancelGoogleAction}>
        <View style={s.modalOver}><View style={s.tradeCard}>
          <Text style={s.tradeTitle}>{(googleAction?.label||'').toUpperCase()}</Text>
          {googleAction&&<>
            <Text style={[s.tradeNote,{fontSize:11,color:'#AAA',lineHeight:16}]}>{googleAction.detail}</Text>
            <View style={{flexDirection:'row',gap:10,marginTop:16}}>
              <TouchableOpacity style={[s.modalBtn,{backgroundColor:'#00CED1'}]} disabled={googleBusy} onPress={runGoogleAction}>
                <Text style={[s.modalBtnT,{color:'#000'}]}>{googleBusy?'WORKING…':'CONFIRM'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.modalBtn,{backgroundColor:'#111',borderWidth:1,borderColor:'#333'}]} onPress={cancelGoogleAction}>
                <Text style={[s.modalBtnT,{color:'#555'}]}>CANCEL</Text>
              </TouchableOpacity>
            </View>
          </>}
        </View></View>
      </Modal>

    </SafeAreaView>
  );
}

const s=StyleSheet.create({
  container:{flex:1,backgroundColor:'#000'},
  header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:16,paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#111'},
  empireOS:{fontFamily:'monospace',fontSize:14,fontWeight:'700',color:'#E8C98A',letterSpacing:2},
  empireOSmap:{fontFamily:'monospace',fontSize:9,fontWeight:'700',color:'#6b5a30',letterSpacing:2},
  onlinePill:{flexDirection:'row',alignItems:'center',gap:5,borderWidth:1,borderColor:'#4CAF5055',borderRadius:12,paddingHorizontal:8,paddingVertical:3},
  headerRight:{flexDirection:'row',alignItems:'center',gap:8},
  groupPill:{borderWidth:1,borderColor:'#E8C98A66',borderRadius:12,paddingHorizontal:9,paddingVertical:3},
  groupPillT:{fontFamily:'monospace',fontSize:8,color:'#E8C98A',letterSpacing:2},
  viewToggle:{flexDirection:'row',gap:4},
  viewTab:{width:26,height:22,borderRadius:5,borderWidth:1,borderColor:'#222',alignItems:'center',justifyContent:'center'},
  viewTabT:{fontFamily:'monospace',fontSize:11,color:'#444'},
  onlineDot:{width:6,height:6,borderRadius:3,backgroundColor:'#4CAF50'},
  onlineText:{fontFamily:'monospace',fontSize:8,color:'#4CAF50',letterSpacing:2},
  canvasChip:{flexDirection:'row',alignItems:'center',gap:8,marginHorizontal:14,marginTop:6,borderWidth:1,borderColor:'#2a2620',borderRadius:6,paddingHorizontal:10,paddingVertical:8,backgroundColor:'#0A0907'},
  canvasChipDot:{width:7,height:7,borderRadius:4},
  canvasChipT:{flex:1,fontFamily:'monospace',fontSize:8.5,color:'#A99E88',letterSpacing:0.5},
  canvasChipGo:{fontFamily:'monospace',fontSize:11,color:'#E8C98A'},
  teamPanel:{marginHorizontal:14,marginTop:6,marginBottom:4,borderWidth:1,borderColor:'#1A1A1A',borderRadius:6,overflow:'hidden'},
  teamLabels:{flexDirection:'row',justifyContent:'space-between',paddingHorizontal:10,paddingVertical:6},
  teamLabel:{fontFamily:'monospace',fontSize:7,color:'#555',letterSpacing:3},
  councilLabel:{fontFamily:'monospace',fontSize:7,color:'#E8C98A',letterSpacing:3},
  teamPhoto:{width:'100%',height:90},
  councilRow:{flexDirection:'row',paddingHorizontal:14,marginBottom:2,gap:4},
  ctab:{flex:1,alignItems:'center',paddingVertical:5,paddingBottom:8},
  ctabAvatar:{width:30,height:30,borderRadius:15,borderWidth:1.5,alignItems:'center',justifyContent:'center',marginBottom:3,overflow:'hidden'},
  ctabAvatarImg:{width:'100%',height:'100%'},
  ctabIcon:{fontFamily:'monospace',fontSize:10,fontWeight:'700'},
  ctabName:{fontFamily:'monospace',fontSize:7,letterSpacing:1},
  specLabel:{fontFamily:'monospace',fontSize:7,color:'#333',letterSpacing:3,paddingHorizontal:14,marginBottom:2},
  specsScroll:{maxHeight:54},
  specialistsRow:{paddingHorizontal:12,gap:6,flexDirection:'row',paddingBottom:4},
  stab:{alignItems:'center',paddingHorizontal:6,paddingBottom:6},
  stabAvatar:{width:24,height:24,borderRadius:12,borderWidth:1.5,alignItems:'center',justifyContent:'center',marginBottom:2,overflow:'hidden'},
  stabAvatarImg:{width:'100%',height:'100%'},
  stabIcon:{fontFamily:'monospace',fontSize:7,fontWeight:'700'},
  stabName:{fontFamily:'monospace',fontSize:6,letterSpacing:1},
  modeBarScroll:{borderTopWidth:1,borderTopColor:'#0D0D0D',maxHeight:34},
  modeBar:{paddingHorizontal:10,paddingVertical:5,gap:4,flexDirection:'row'},
  modeBtn:{paddingHorizontal:10,paddingVertical:4,borderRadius:4,borderWidth:1,borderColor:'#1A1A1A'},
  modeBtnT:{fontFamily:'monospace',fontSize:8,color:'#444',letterSpacing:1},
  groupCtl:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:12,paddingVertical:6,borderTopWidth:1,borderTopColor:'#0D0D0D',borderBottomWidth:1,borderBottomColor:'#0D0D0D'},
  groupCtlLabel:{fontFamily:'monospace',fontSize:8,color:'#E8C98A',letterSpacing:2,flex:1},
  memBar:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:14,paddingVertical:4,borderTopWidth:1,borderTopColor:'#0A0A0A'},
  memLabel:{fontFamily:'monospace',fontSize:7,color:'#555',letterSpacing:2},
  memStatus:{fontFamily:'monospace',fontSize:7,color:'#333',flex:1},
  msgList:{padding:10,gap:10,paddingBottom:28},
  userBubble:{alignSelf:'flex-end',backgroundColor:'#111',borderRadius:14,borderBottomRightRadius:4,padding:12,maxWidth:'82%',borderWidth:1,borderColor:'#1A1A1A'},
  userText:{color:'#DDD',fontSize:14,lineHeight:21},
  aiBubble:{alignSelf:'flex-start',backgroundColor:'#080808',borderRadius:10,padding:12,maxWidth:'96%',borderWidth:1,borderColor:'#111'},
  aiHeader:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:6},
  aiAvatar:{width:30,height:30,borderRadius:15,borderWidth:1.5,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  aiAvatarImg:{width:'100%',height:'100%'},
  aiAvatarText:{fontFamily:'monospace',fontSize:9,fontWeight:'700'},
  aiName:{fontFamily:'monospace',fontSize:10,fontWeight:'700',letterSpacing:1},
  aiRole:{fontFamily:'monospace',fontSize:7,color:'#333',letterSpacing:1,marginTop:1},
  replayBtn:{paddingHorizontal:8,paddingVertical:3,borderWidth:1,borderColor:'#1A1A1A',borderRadius:4},
  replayBtnT:{fontFamily:'monospace',fontSize:7,color:'#444',letterSpacing:1},
  aiDivider:{height:1,marginBottom:8,opacity:0.3},
  aiText:{color:'#CCC',fontSize:14,lineHeight:21},
  caret:{opacity:0.7},
  sysBubble:{alignSelf:'center',backgroundColor:'#0A0A0A',borderRadius:6,padding:6},
  sysText:{color:'#333',fontSize:9,fontFamily:'monospace',textAlign:'center',letterSpacing:2},
  thinking:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:14,paddingVertical:5},
  thinkT:{fontFamily:'monospace',fontSize:9,letterSpacing:1},
  firmBar:{flexDirection:'row',alignItems:'center',gap:10,marginHorizontal:10,marginTop:6,paddingHorizontal:12,paddingVertical:8,borderRadius:8,borderWidth:1,borderColor:'#00CED144',backgroundColor:'#00CED111'},
  firmDot:{color:'#00CED1',fontSize:12},
  firmName:{fontFamily:'monospace',fontSize:11,color:'#00CED1',letterSpacing:1,fontWeight:'700'},
  firmSub:{fontFamily:'monospace',fontSize:8,color:'#4a7d7d',letterSpacing:1,marginTop:2},
  firmX:{color:'#4a7d7d',fontSize:14,paddingHorizontal:4},
  inputArea:{borderTopWidth:1,borderTopColor:'#111'},
  speedRow:{paddingHorizontal:14,paddingTop:6},
  speedLabel:{fontFamily:'monospace',fontSize:7,color:'#444',letterSpacing:2},
  stagedTray:{flexDirection:'row',gap:8,paddingHorizontal:10,paddingTop:8,alignItems:'center'},
  stagedItem:{width:56,height:56},
  stagedThumb:{width:56,height:56,borderRadius:6,borderWidth:1,borderColor:'#222'},
  stagedX:{position:'absolute',top:-6,right:-6,width:18,height:18,borderRadius:9,backgroundColor:'#000',borderWidth:1,borderColor:'#444',alignItems:'center',justifyContent:'center'},
  stagedXT:{color:'#E05555',fontSize:10,fontWeight:'700'},
  stagedClear:{width:56,height:56,borderRadius:6,borderWidth:1,borderColor:'#222',alignItems:'center',justifyContent:'center'},
  stagedClearT:{fontFamily:'monospace',fontSize:8,color:'#555',letterSpacing:1,textAlign:'center'},
  inputRow:{flexDirection:'row',alignItems:'flex-end',paddingHorizontal:10,paddingTop:8,paddingBottom:4,gap:8},
  input:{flex:1,backgroundColor:'#080808',borderWidth:1,borderColor:'#151515',borderRadius:8,paddingHorizontal:12,paddingVertical:9,color:'#DDD',fontSize:14,maxHeight:90},
  sendBtn:{paddingHorizontal:14,paddingVertical:10,borderRadius:8,alignItems:'center',justifyContent:'center'},
  sendT:{fontFamily:'monospace',fontSize:11,color:'#000',fontWeight:'700',letterSpacing:1},
  inputActions:{flexDirection:'row',paddingHorizontal:10,paddingBottom:6,gap:6},
  iact:{flexDirection:'row',alignItems:'center',gap:4,paddingHorizontal:8,paddingVertical:4,borderRadius:4,borderWidth:1,borderColor:'#111'},
  iactDot:{width:5,height:5,borderRadius:2.5,backgroundColor:'#E8C98A',opacity:0.5},
  iactT:{fontFamily:'monospace',fontSize:7,color:'#444',letterSpacing:1},
  showCam:{position:'absolute',right:10,zIndex:20,elevation:8,backgroundColor:'#FF7A00',borderRadius:16,paddingHorizontal:14,paddingVertical:9},
  showCamT:{fontFamily:'monospace',fontSize:10,color:'#000',fontWeight:'700',letterSpacing:1},
  modalOver:{flex:1,backgroundColor:'rgba(0,0,0,0.92)',justifyContent:'flex-end'},
  modalContent:{backgroundColor:'#0A0A0A',borderTopWidth:1,borderTopColor:'#1A1A1A',borderTopLeftRadius:16,borderTopRightRadius:16,padding:20},
  modalTitle:{fontFamily:'monospace',fontSize:12,color:'#E8C98A',letterSpacing:3,marginBottom:2},
  modalSub:{fontFamily:'monospace',fontSize:8,color:'#333',letterSpacing:2,marginBottom:14},
  pItem:{flexDirection:'row',alignItems:'center',gap:10,padding:10,marginBottom:6,borderRadius:6,borderWidth:1,borderColor:'#111'},
  pCheck:{width:18,height:18,borderRadius:3,borderWidth:1,borderColor:'#333',alignItems:'center',justifyContent:'center'},
  pPickerAvatar:{width:28,height:28,borderRadius:14,borderWidth:1.5,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  pName:{fontFamily:'monospace',fontSize:9,fontWeight:'700',flex:1},
  pRole:{fontFamily:'monospace',fontSize:7,color:'#333'},
  modalBtn:{flex:1,padding:12,borderRadius:8,alignItems:'center'},
  modalBtnT:{fontFamily:'monospace',fontSize:10,fontWeight:'700',letterSpacing:2},
  tradeCard:{backgroundColor:'#0A0A0A',borderTopWidth:1,borderColor:'#1A1A1A',borderRadius:14,padding:20,margin:16,alignSelf:'stretch'},
  tradeTitle:{fontFamily:'monospace',fontSize:11,color:'#E8C98A',letterSpacing:3,marginBottom:14},
  tradeSideChip:{alignSelf:'flex-start',borderWidth:1,borderRadius:5,paddingHorizontal:10,paddingVertical:5,marginBottom:14},
  tradeSideT:{fontFamily:'monospace',fontSize:11,fontWeight:'700',letterSpacing:1},
  tradeRow:{flexDirection:'row',justifyContent:'space-between',paddingVertical:6,borderBottomWidth:1,borderBottomColor:'#111'},
  tradeK:{fontFamily:'monospace',fontSize:10,color:'#555',letterSpacing:1},
  tradeV:{fontFamily:'monospace',fontSize:12,color:'#DDD',fontWeight:'700'},
  tradeRationale:{fontFamily:'monospace',fontSize:11,color:'#999',lineHeight:17,marginTop:12},
  tradeNote:{fontFamily:'monospace',fontSize:8,color:'#444',marginTop:10,letterSpacing:0.5},
});
