// What the top strip may show as "working" (owner, 2026-12-13: "Why do I still see things in the progress bar from
// old jobs that are already done?"). Only work that is still going: a job that ended (done, failed, stopped,
// cancelled, needs you) leaves the strip the moment it ends and goes to the separate Finished list. Pure, no imports,
// so server/scripts/test-finished-jobs.js runs it in Node.

// Server items (GET /workers, GET /jobs): running, or waiting for a slot.
export const LIVE_STATUSES=['running','queued'];
export function liveItems(items){return(Array.isArray(items)?items:[]).filter(x=>x&&LIVE_STATUSES.includes(x.status));}
export function finishedItems(items){
  return(Array.isArray(items)?items:[]).filter(x=>x&&x.status&&!LIVE_STATUSES.includes(x.status))
    .sort((a,b)=>(b.endedAt||0)-(a.endedAt||0));
}

// The phone's own job tables. A build that has a PR waiting or a question for him isn't "building" (the nudges show
// those); only these states are work in progress.
export const STRIP_BUILD_STATES=['queued','working','merging'];
export const STRIP_WATCH_STATES=['queued','watching'];
export const STRIP_CLIP_STATES=['queued','editing'];
// A row nothing has moved for this long is not shown as working even before its poller closes it (the pollers fail
// a silent watch / clip / build after 45 min; this covers a phone that hasn't polled since).
export const STRIP_STALE_MS=2*3600e3;
const fresh=(r,now)=>{const t=Number(r&&(r.updated_at||r.created_at))||0;return!t||now-t<STRIP_STALE_MS;};
export function stripLocalRows({watch=[],clip=[],build=[]}={},now=Date.now()){
  return{
    watch:watch.filter(r=>STRIP_WATCH_STATES.includes(r.status)&&fresh(r,now)),
    clip:clip.filter(r=>STRIP_CLIP_STATES.includes(r.status)&&fresh(r,now)),
    build:build.filter(r=>STRIP_BUILD_STATES.includes(r.state)&&fresh(r,now)),
  };
}

// The poller's stale rule, applied even when GitHub can't be reached (no token, repo gone, offline): a row still
// in flight with no progress past `limitMs` gets a final status instead of sitting "in progress" forever.
export function staleLocalPatch(row,{active,field='status',limitMs=45*60*1000,now=Date.now(),what='the agent'}){
  if(!row||!active.includes(row[field]))return null;
  const since=Number(row.updated_at||row.created_at)||0;
  if(!since||now-since<=limitMs)return null;
  const mins=Math.round((now-since)/60000);
  return{[field]:'failed',...(field==='status'?{note:`No word from ${what} for ${mins} min — the run looks stalled. Send it again to retry.`}:{})};
}

// The Watch / Clip / Build panels: rows still going first, then what ended (newest first), so the panel can put the
// ended ones under their own FINISHED label instead of mixing them in. Returns { rows, firstDone } (-1: none ended).
export function panelOrder(rows,isLive){
  const list=Array.isArray(rows)?rows:[];
  const live=list.filter(isLive),done=list.filter(r=>!isLive(r))
    .sort((a,b)=>(Number(b.updated_at||b.created_at)||0)-(Number(a.updated_at||a.created_at)||0));
  return{rows:[...live,...done],firstDone:done.length?live.length:-1};
}
