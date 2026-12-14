// Reconciles local watch_jobs against their GitHub issues — the same pattern as
// clipJobs.js. The empire-video-watch agent (GitHub Actions, in WATCH_REPO)
// leaves HTML-comment markers on the issue; this reads them and moves the local
// row along. Called on a timer while the Command screen is focused; returns
// events for the caller to surface.
import{getActiveWatchJobs,updateWatchJob}from './database';
import{getWatchActivity,WATCH_REPO}from './buildAgent';
import{staleLocalPatch}from './stripJobs';

const REPO=WATCH_REPO;

// Same guard as clipJobs.js: if a job sits in queued/watching long past the
// Action's own timeout with no progress (updated_at only advances when this
// poller moves the row), the run died without a watch-failed marker. Fail it
// locally so it stops showing as in-flight.
const STALE_MS=45*60*1000;

function scan(body){
  const b=String(body||'');
  const res=b.match(/<!--\s*watch-result:\s*([\s\S]*?)-->/i);
  if(res){try{const j=JSON.parse(res[1].trim());if(j&&(j.report||j.summary))return{kind:'done',report:j.report||'',summary:j.summary||''};}catch{}}
  const fail=b.match(/<!--\s*watch-failed:\s*([\s\S]*?)-->/i);
  if(fail)return{kind:'failed',note:fail[1].trim().slice(0,300)};
  if(/<!--\s*watch-status:\s*watching\s*-->/i.test(b))return{kind:'watching'};
  return null;
}

export async function pollWatchJobs(){
  let jobs;
  try{jobs=await getActiveWatchJobs();}catch{return[];}
  const events=[];

  for(const job of jobs){
    try{
      const{state,comments}=await getWatchActivity(job.issue_number,job.last_comment_id,REPO);
      let patch={};
      let maxId=job.last_comment_id||0;
      for(const c of comments){
        if(c.id>maxId)maxId=c.id;
        const s=scan(c.body);
        if(!s)continue;
        if(s.kind==='watching'&&job.status==='queued'){
          patch.status='watching';
          patch.started_at=Date.now();   // anchor for the "time remaining" estimate
          events.push(`— WATCH · the agent is watching your video —`);
        }else if(s.kind==='done'){
          patch={status:'done',report_url:s.report,summary:s.summary};
          events.push(`— WATCH · analysis ready 👁  ${s.summary||s.report} —`);
        }else if(s.kind==='failed'){
          patch={status:'failed',note:s.note};
          events.push(`— WATCH · couldn't watch it: ${s.note} —`);
        }
      }
      if(maxId!==job.last_comment_id)patch.last_comment_id=maxId;
      // Issue closed with no result marker → treat as cancelled.
      if(state==='closed'&&!patch.status&&job.status!=='done'&&job.status!=='failed'){
        patch.status='cancelled';
      }
      // No result and no progress for far longer than the agent's own timeout —
      // the run stalled. Fail it so it stops showing as in-flight.
      if(!patch.status&&(job.status==='queued'||job.status==='watching')){
        const since=job.updated_at||job.created_at||0;
        if(since&&Date.now()-since>STALE_MS){
          const mins=Math.round((Date.now()-since)/60000);
          patch.status='failed';
          patch.note=`No word from the watch agent for ${mins} min — the run looks stalled. Send the video again to retry.`;
          events.push(`— WATCH · the run stalled — the agent never came back. Re-send the video for another go. —`);
        }
      }
      if(Object.keys(patch).length)await updateWatchJob(job.id,patch);
    }catch{
      // GitHub unreachable (no token, repo gone, offline): the stale rule still applies, so a dead run can't sit
      // "in progress" on the strip forever (owner, 2026-12-13).
      const p=staleLocalPatch(job,{active:['queued','watching'],what:'the watch agent'});
      if(p){try{await updateWatchJob(job.id,p);events.push(`— WATCH · the run stalled — the agent never came back. Re-send the video for another go. —`);}catch{/* try again next tick */}}
    }
  }
  return events;
}
