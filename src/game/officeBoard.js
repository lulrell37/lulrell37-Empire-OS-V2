// The progress board on the office wall (Mr. Burrus, 2026-12-11: "like a board on the wall instead of across the top of
// the screen"). Pure: turns the server's job list ({personaName,title,percent,current,status}) into the rows the board draws.
export const MAX_ROWS=7;
export function boardRows(items){
  const list=(Array.isArray(items)?items:[]).filter(i=>i&&i.title).map(i=>{
    const pct=Number.isFinite(i.percent)?Math.max(0,Math.min(100,Math.round(i.percent))):null;
    return{who:String(i.personaName||i.persona||'').replace(/\./g,'')||'TEAM',title:String(i.title).slice(0,46),percent:pct,step:String(i.current||'').slice(0,40),
      state:i.status==='failed'?'failed':i.status==='done'?'done':'running',color:i.color||null};
  });
  list.sort((a,b)=>(a.state==='running'?0:1)-(b.state==='running'?0:1));
  const shown=list.slice(0,MAX_ROWS);
  return{rows:shown,more:Math.max(0,list.length-shown.length),empty:list.length===0,title:'IN PROGRESS',summary:list.filter(x=>x.state==='running').length+' running'};
}
