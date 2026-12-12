// Play-mode HUD for the Empire City (Mr. Burrus, 2026-12-11): who he's playing, who is near, Sims-style things to do with them
// (each moves the two relationship bars), the elevator / hatch / home buttons, the family tree, and CASH / BANK he sets by hand.
// No shop and nothing to buy: money is just two numbers he edits.
import React,{useEffect,useState}from 'react';
import{View,Text,TouchableOpacity,StyleSheet,Modal,TextInput}from 'react-native';
import{colors,FONTS}from '../theme';
import{relationshipOf,touch,loadMoney,saveMoney}from '../game/gameStore';
import{treeOf}from '../game/family';
import{fmt}from '../game/money';

const ACTS=[['chat','CHAT'],['joke','JOKE'],['compliment','COMPLIMENT'],['help','HELP'],['flirt','FLIRT'],['insult','INSULT']];
const Bar=({label,value,text,color})=>(
  <View style={s.bar}><Text style={s.barL}>{label} · {text}</Text>
    <View style={s.track}><View style={[s.mid]}/><View style={[s.fill,{backgroundColor:color,left:value>=0?'50%':`${50+value/2}%`,width:`${Math.abs(value)/2}%`}]}/></View></View>
);
export default function CityPlayHud({state,who,onSwitch,onWalkHome,onElevator,onUnder,onUp,onChatPersona,onStop}){
  const[rel,setRel]=useState(null);const[tree,setTree]=useState(false);const[money,setMoney]=useState(null);const[edit,setEdit]=useState(false);
  const[cash,setCash]=useState('');const[bank,setBank]=useState('');const[line,setLine]=useState('');
  const t=state&&state.talker,door=state&&state.door;
  useEffect(()=>{let live=true;if(t)relationshipOf(t.id).then(r=>live&&setRel(r)).catch(()=>{});else setRel(null);return()=>{live=false;};},[t&&t.id]);
  useEffect(()=>{loadMoney().then(setMoney).catch(()=>{});},[]);
  const act=async a=>{if(!t)return;const r=await touch(t.id,a);setRel(r);setLine(`${t.name}: ${a==='insult'?'…that was rude.':a==='flirt'?'hm, okay.':'nice.'}`);};
  const saveM=async()=>{const m=await saveMoney({cash:cash===''?undefined:Number(cash),bank:bank===''?undefined:Number(bank)});if(m)setMoney(m);setEdit(false);};
  const treeText=tree&&t?treeOf(t.id).text:null;
  return(
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <View style={s.top} pointerEvents="box-none">
        <TouchableOpacity style={s.chip} onPress={onSwitch}><Text style={s.chipT}>PLAYING: {who==='dion'?'DION':'MR. BURRUS'} ⇄</Text></TouchableOpacity>
        <TouchableOpacity style={s.chip} onPress={()=>{setCash(String(money?money.cash:''));setBank(String(money?money.bank:''));setEdit(true);}}>
          <Text style={s.chipT}>CASH {fmt(money?money.cash:0)} · BANK {fmt(money?money.bank:0)}</Text></TouchableOpacity>
        <TouchableOpacity style={s.chip} onPress={onStop}><Text style={s.chipT}>✕ STOP PLAYING</Text></TouchableOpacity>
      </View>
      <View style={s.bottom} pointerEvents="box-none">
        {!!line&&<Text style={s.line}>{line}</Text>}
        {t&&rel&&(
          <View style={s.card}>
            <Text style={s.name}>{t.name}</Text>
            <Bar label="FRIEND" value={rel.friendship} text={rel.friendLabel} color="#4fe39a"/>
            <Bar label="ROMANCE" value={rel.romance} text={rel.romanceLabel} color="#ff6fae"/>
            <View style={s.acts}>{ACTS.map(([a,l])=><TouchableOpacity key={a} style={s.act} onPress={()=>act(a)}><Text style={s.actT}>{l}</Text></TouchableOpacity>)}</View>
            <View style={s.acts}>
              {t.persona&&<TouchableOpacity style={s.act} onPress={()=>onChatPersona(t.persona)}><Text style={s.actT}>CHAT IN APP ›</Text></TouchableOpacity>}
              <TouchableOpacity style={s.act} onPress={()=>setTree(v=>!v)}><Text style={s.actT}>FAMILY TREE ›</Text></TouchableOpacity>
            </View>
            {!!treeText&&<Text style={s.tree}>{treeText}</Text>}
          </View>)}
        <View style={s.acts}>
          {door&&door.kind==='elevator'&&<TouchableOpacity style={[s.act,s.go]} onPress={onElevator}><Text style={s.actT}>▲ TAKE THE ELEVATOR UP</Text></TouchableOpacity>}
          {door&&door.kind==='place'&&door.under&&<TouchableOpacity style={[s.act,s.go]} onPress={()=>onUnder(door.id)}><Text style={s.actT}>▼ GO DOWN</Text></TouchableOpacity>}
          {state&&state.mode!=='city'&&<TouchableOpacity style={[s.act,s.go]} onPress={onUp}><Text style={s.actT}>▲ GO BACK UP</Text></TouchableOpacity>}
          {state&&state.mode==='city'&&<TouchableOpacity style={s.act} onPress={onWalkHome}><Text style={s.actT}>⌂ GO HOME</Text></TouchableOpacity>}
        </View>
        <Text style={s.hint}>TAP THE GROUND TO WALK</Text>
      </View>
      <Modal visible={edit} transparent animationType="fade" onRequestClose={()=>setEdit(false)}>
        <View style={s.modal}><View style={s.mCard}>
          <Text style={s.name}>YOUR MONEY</Text>
          <Text style={s.hint}>Two numbers you set yourself. Nothing is bought or sold here.</Text>
          <TextInput style={s.input} value={cash} onChangeText={setCash} keyboardType="numeric" placeholder="cash" placeholderTextColor="#666"/>
          <TextInput style={s.input} value={bank} onChangeText={setBank} keyboardType="numeric" placeholder="bank" placeholderTextColor="#666"/>
          <View style={s.acts}><TouchableOpacity style={s.act} onPress={saveM}><Text style={s.actT}>SAVE</Text></TouchableOpacity><TouchableOpacity style={s.act} onPress={()=>setEdit(false)}><Text style={s.actT}>CANCEL</Text></TouchableOpacity></View>
        </View></View>
      </Modal>
    </View>
  );
}
const s=StyleSheet.create({
  top:{position:'absolute',top:78,left:8,right:8,flexDirection:'row',flexWrap:'wrap',gap:6},
  chip:{backgroundColor:'rgba(4,4,7,0.75)',borderWidth:1,borderColor:'#6C5A2A',borderRadius:4,paddingHorizontal:8,paddingVertical:5},
  chipT:{fontFamily:FONTS.mono,fontSize:9,color:colors.gold,letterSpacing:1},
  bottom:{position:'absolute',bottom:30,left:8,right:8,gap:6},
  card:{backgroundColor:'rgba(4,4,7,0.85)',borderWidth:1,borderColor:'#6C5A2A',borderRadius:6,padding:10,gap:6},
  name:{fontFamily:FONTS.displaySemi,fontSize:15,color:colors.gold,letterSpacing:2},
  bar:{gap:2},barL:{fontFamily:FONTS.mono,fontSize:8,color:'#cfc6a8',letterSpacing:1},
  track:{height:7,backgroundColor:'#1a1710',borderRadius:3,overflow:'hidden'},mid:{position:'absolute',left:'50%',width:1,height:7,backgroundColor:'#6C5A2A'},fill:{position:'absolute',top:0,height:7},
  acts:{flexDirection:'row',flexWrap:'wrap',gap:6},
  act:{backgroundColor:'rgba(20,18,10,0.9)',borderWidth:1,borderColor:'#6C5A2A',borderRadius:4,paddingHorizontal:9,paddingVertical:7},go:{borderColor:'#4fe39a'},
  actT:{fontFamily:FONTS.mono,fontSize:9,color:colors.gold,letterSpacing:1},
  tree:{fontFamily:FONTS.mono,fontSize:9,color:'#cfc6a8'},line:{fontFamily:FONTS.mono,fontSize:10,color:'#fff',textAlign:'center'},
  hint:{fontFamily:FONTS.mono,fontSize:8,color:'#8a7e63',textAlign:'center',letterSpacing:1},
  modal:{flex:1,backgroundColor:'rgba(0,0,0,0.7)',justifyContent:'center',padding:24},mCard:{backgroundColor:'#0b0a07',borderWidth:1,borderColor:'#6C5A2A',borderRadius:8,padding:16,gap:8},
  input:{borderWidth:1,borderColor:'#6C5A2A',borderRadius:4,color:'#fff',padding:8,fontFamily:FONTS.mono},
});
