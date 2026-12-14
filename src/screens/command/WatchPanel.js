// Live board of video-watch jobs. Reads the local watch_jobs table (CommandScreen's
// poller keeps it current against the GitHub issue queue in empire-video-watch).
// Shown for every persona in direct text mode — renders nothing when there are no
// active or recently-finished jobs. Mirrors ClipPanel.
import React,{useState,useEffect,useRef,useCallback}from 'react';
import{panelOrder}from '../../services/stripJobs';
import{View,Text,StyleSheet,TouchableOpacity}from 'react-native';
import*as WebBrowser from 'expo-web-browser';
import{getWatchJobs,updateWatchJob,deleteWatchJob}from '../../services/database';
import{cancelWatchJob}from '../../services/buildAgent';
import{jobProgress}from '../../services/jobEta';
import ProgressBar from './ProgressBar';
import TaskRowActions from '../../components/TaskRowActions';

const POLL_MS=5000;
const ACCENT='#6E56CF';

const LABEL={queued:'QUEUED',watching:'WATCHING',done:'DONE',failed:'FAILED',cancelled:'CANCELLED'};
const COLOR={queued:'#7A6DA8',watching:'#9B87E0',done:'#5FA779',failed:'#C7614B',cancelled:'#666'};

function elapsed(ms){
  if(!ms)return'';
  const s=Math.max(0,Math.floor((Date.now()-ms)/1000));
  if(s<60)return`${s}s`;
  const m=Math.floor(s/60);
  if(m<60)return`${m}m`;
  return`${Math.floor(m/60)}h ${m%60}m`;
}
const open=u=>{if(u)WebBrowser.openBrowserAsync(u).catch(()=>{});};

export default function WatchPanel({active}){
  const[jobs,setJobs]=useState([]);
  const[hist,setHist]=useState([]);   // full recent list — feeds the ETA estimate
  const[,setTick]=useState(0);
  const[collapsed,setCollapsed]=useState(false);
  const alive=useRef(true);

  const load=useCallback(async()=>{
    try{
      const all=await getWatchJobs(20);
      const cutoff=Date.now()-3600000; // finished within the last hour still shows
      const list=all.filter(j=>!['done','failed','cancelled'].includes(j.status)||(j.updated_at||0)>cutoff);
      if(alive.current){setJobs(list);setHist(all);}
    }catch{}
  },[]);

  useEffect(()=>{
    alive.current=true;
    if(active){
      load();
      const iv=setInterval(load,POLL_MS);
      const tk=setInterval(()=>setTick(t=>t+1),1000);
      return()=>{alive.current=false;clearInterval(iv);clearInterval(tk);};
    }
    return()=>{alive.current=false;};
  },[active,load]);

  if(!jobs.length)return null;
  const openN=jobs.filter(j=>!['done','failed','cancelled'].includes(j.status)).length;
  // Still going first; what ended sits under its own FINISHED label, never mixed in (owner, 2026-12-13).
  const ordered=panelOrder(jobs,j=>!['done','failed','cancelled'].includes(j.status));

  return(
    <View style={[s.wrap,{borderColor:ACCENT+'33'}]}>
      <TouchableOpacity style={s.hdr} activeOpacity={0.7} onPress={()=>setCollapsed(c=>!c)}>
        <Text style={[s.hdrLabel,{color:ACCENT}]}>◆ WATCHING · {openN} IN FLIGHT</Text>
        <Text style={s.hdrChevron}>{collapsed?'▸':'▾'}</Text>
      </TouchableOpacity>
      {!collapsed&&ordered.rows.map((j,i)=>{
        const inFlight=j.status==='queued'||j.status==='watching';
        const prog=inFlight?jobProgress('watch',j,hist):null;
        return(
        <React.Fragment key={j.id}>
        {i===ordered.firstDone&&<Text style={s.finished}>FINISHED</Text>}
        <View style={s.row}>
          <View style={s.rowTop}>
            <Text style={[s.state,{color:COLOR[j.status]||'#888'}]}>{LABEL[j.status]||j.status?.toUpperCase()}</Text>
            <Text style={s.meta}>#{j.issue_number}{inFlight?` · ${elapsed(j.created_at)}`:''}</Text>
            <TaskRowActions what="video watch" running={inFlight}
              onStop={async()=>{try{await cancelWatchJob(j.issue_number);}catch{} await updateWatchJob(j.id,{status:'cancelled'}); load();}}
              onDelete={async()=>{if(inFlight){try{await cancelWatchJob(j.issue_number);}catch{}} await deleteWatchJob(j.id); load();}}/>
          </View>
          {prog&&(
            <View style={s.progRow}>
              <View style={s.progBar}><ProgressBar frac={prog.frac} color={ACCENT}/></View>
              {!!prog.caption&&<Text style={s.progCap}>{prog.caption}</Text>}
            </View>
          )}
          <Text style={s.brief} numberOfLines={2}>{j.focus||'full breakdown'}</Text>
          {j.status==='done'&&!!j.summary&&<Text style={s.summary} numberOfLines={4}>{j.summary}</Text>}
          {j.status==='failed'&&!!j.note&&<Text style={s.err} numberOfLines={3}>{j.note}</Text>}
          {j.status==='done'&&!!j.report_url&&(
            <View style={s.btnRow}>
              <TouchableOpacity style={s.btn} onPress={()=>open(j.report_url)}><Text style={s.btnT}>READ REPORT</Text></TouchableOpacity>
              {!!j.media_url&&<TouchableOpacity style={s.btn} onPress={()=>open(j.media_url)}><Text style={s.btnT}>THE VIDEO</Text></TouchableOpacity>}
            </View>
          )}
        </View>
        </React.Fragment>
        );
      })}
    </View>
  );
}

const s=StyleSheet.create({
  finished:{fontFamily:'monospace',fontSize:8,letterSpacing:2,color:'#666',paddingHorizontal:12,paddingTop:8,paddingBottom:2,borderTopWidth:1,borderTopColor:'#1a1a1a'},
  wrap:{marginHorizontal:10,marginTop:4,borderWidth:1,borderRadius:8,backgroundColor:'#080706',overflow:'hidden'},
  hdr:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:12,paddingVertical:8},
  hdrLabel:{fontFamily:'monospace',fontSize:9,letterSpacing:2},
  hdrChevron:{fontFamily:'monospace',fontSize:9,color:'#555'},
  row:{paddingHorizontal:12,paddingVertical:8,borderTopWidth:1,borderTopColor:'#141210',gap:4},
  rowTop:{flexDirection:'row',alignItems:'center',gap:8},
  progRow:{flexDirection:'row',alignItems:'center',gap:8},
  progBar:{flex:1},
  progCap:{fontFamily:'monospace',fontSize:7,letterSpacing:0.5,color:'#6a6155',minWidth:56,textAlign:'right'},
  state:{fontFamily:'monospace',fontSize:8,fontWeight:'700',letterSpacing:1},
  meta:{fontFamily:'monospace',fontSize:8,color:'#666',flex:1},
  x:{fontFamily:'monospace',fontSize:10,color:'#5a5145'},
  brief:{fontFamily:'monospace',fontSize:10,color:'#B7AC97',lineHeight:14},
  summary:{fontFamily:'monospace',fontSize:9,color:'#9B87E0',lineHeight:13},
  err:{fontFamily:'monospace',fontSize:9,color:'#C7614B',lineHeight:13},
  btnRow:{flexDirection:'row',gap:8,marginTop:4},
  btn:{borderWidth:1,borderColor:ACCENT+'66',borderRadius:4,paddingHorizontal:12,paddingVertical:4},
  btnT:{fontFamily:'monospace',fontSize:8,color:ACCENT,letterSpacing:1.5},
});
