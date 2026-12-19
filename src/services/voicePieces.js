// A spoken answer in pieces, so the voice starts on the first sentence while the rest is still being made (owner, 2026-12-19: turn by
// turn "to be faster too… it talks word by word instead of waiting for whole paragraph"). The first sentence goes alone (cut at a
// comma when it's long), then whole sentences are gathered to about `size` characters. "3,568.11", "J.A.R.V.I.S." and "Mr. Burrus"
// never split. Nothing is dropped: the pieces joined are the text. node server/scripts/test-voice-pieces.js
export function voicePieces(text,size=220,first=110){
  const t=String(text||'').replace(/\s+/g,' ').trim();if(!t)return[];
  const s=[];let from=0;const re=/[.!?…]+["')\]]*\s+/g;let m;
  while((m=re.exec(t))){const end=m.index+m[0].length,word=t.slice(from,m.index+1).split(' ').pop();
    if(/^(?:\(?(?:[A-Za-z]\.)+|(?:mr|mrs|ms|dr|st|vs|etc|no|inc|co|a\.m|p\.m)\.)$/i.test(word)&&!/^[A-Z]\.$/.test(word)&&!/^(?:a\.m|p\.m|etc|inc|co)\./i.test(word))continue;
    s.push(t.slice(from,end));from=end;}
  if(from<t.length)s.push(t.slice(from));
  if(s[0].length>first*1.6){const c=s[0].slice(0,Math.round(first*1.4)),at=Math.max(c.lastIndexOf(', '),c.lastIndexOf('; '),c.lastIndexOf(' — '));
    if(at>30)s.splice(0,1,s[0].slice(0,at+2),s[0].slice(at+2));}
  const out=[s.shift()];let buf='';
  for(const x of s){if(buf&&(buf+x).length>size){out.push(buf);buf='';}buf+=x;}
  if(buf.trim())out.push(buf);
  // a piece with no words of its own ("[laughs]") rides with the next one
  for(let i=0;i<out.length-1;i++)if(!/[a-z0-9]/i.test(out[i].replace(/\[[^\]]*\]/g,''))){out[i+1]=out[i]+out[i+1];out.splice(i--,1);}
  return out.map(x=>x.trim()).filter(Boolean);
}
