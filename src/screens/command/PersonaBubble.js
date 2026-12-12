// The small chat bubble beside a persona (Mr. Burrus, 2026-12-11): the persona stays where they are on screen, the world stays
// visible behind, and the bubble holds the FULL conversation (scrolls, and he can type in it) with a button to that persona's
// activity view. Same for every persona. The two relationship bars (friendship, romance) sit in its header.
import React,{useRef,useEffect}from 'react';
import{View,Text,TextInput,FlatList,TouchableOpacity,StyleSheet,Dimensions}from 'react-native';
import{placeBubble,bubbleMessages}from '../../game/bubble';

function Bar({label,value,fill,color,text}){
  return(
    <View style={s.barRow}>
      <Text style={s.barL}>{label}</Text>
      <View style={s.barTrack}>
        <View style={s.barMid}/>
        <View style={[s.barFill,{width:`${Math.round(fill*100)}%`,backgroundColor:value<0?'#E05555':color}]}/>
      </View>
      <Text style={[s.barV,{color:value<0?'#E05555':color}]} numberOfLines={1}>{text}</Text>
    </View>
  );
}

export default function PersonaBubble({persona,anchor,messages,rel,input,onChangeText,onSend,sending,onActivity,onClose,onFamily}){
  const screen=anchor&&anchor.w?{w:anchor.w,h:anchor.h}:Dimensions.get('window');
  const box=placeBubble(anchor,screen);
  const list=useRef(null);
  const data=bubbleMessages(messages);
  useEffect(()=>{const t=setTimeout(()=>list.current&&list.current.scrollToEnd&&list.current.scrollToEnd({animated:true}),60);return()=>clearTimeout(t);},[data.length,data[data.length-1]&&data[data.length-1].text]);
  const color=persona.color;
  return(
    <View style={[s.wrap,{left:box.x,top:box.y,width:box.w,height:box.h,borderColor:color}]}>
      <View style={[s.tail,box.side==='right'?{left:-7}:{right:-7},{top:box.tail.y-6,borderColor:color}]}/>
      <View style={s.head}>
        <Text style={[s.name,{color}]} numberOfLines={1}>{persona.name}</Text>
        <TouchableOpacity onPress={onActivity} style={[s.act,{borderColor:color}]} hitSlop={{top:6,bottom:6,left:6,right:6}}><Text style={[s.actT,{color}]}>ACTIVITY ›</Text></TouchableOpacity>
        <TouchableOpacity onPress={onClose} hitSlop={{top:8,bottom:8,left:8,right:8}}><Text style={s.x}>✕</Text></TouchableOpacity>
      </View>
      {rel&&(
        <View style={s.bars}>
          <Bar label="FRIEND" value={rel.friendship} fill={rel.friendFill} color="#4CAF50" text={rel.friendLabel}/>
          <Bar label="ROMANCE" value={rel.romance} fill={rel.romanceFill} color="#EC4899" text={rel.romanceLabel}/>
        </View>
      )}
      <FlatList ref={list} style={s.list} data={data} keyExtractor={(m,i)=>String(m.id||i)}
        renderItem={({item})=>(
          <View style={[s.msg,item.role==='user'?s.me:[s.them,{borderColor:color+'55'}]]}>
            <Text style={[s.msgT,item.role==='user'&&{color:'#dfe6f2'}]}>{item.text}</Text>
          </View>
        )}
        ListEmptyComponent={<Text style={s.empty}>Say something to {persona.name.replace(/\./g,'')}.</Text>}
        onContentSizeChange={()=>list.current&&list.current.scrollToEnd&&list.current.scrollToEnd({animated:false})}/>
      <View style={s.inRow}>
        <TextInput style={s.input} value={input} onChangeText={onChangeText} placeholder="Type to them…" placeholderTextColor="#667" multiline/>
        <TouchableOpacity style={[s.send,{backgroundColor:color}]} onPress={onSend} disabled={sending||!String(input||'').trim()}><Text style={s.sendT}>{sending?'…':'SEND'}</Text></TouchableOpacity>
      </View>
      {onFamily&&<TouchableOpacity onPress={onFamily}><Text style={s.family}>FAMILY TREE ›</Text></TouchableOpacity>}
    </View>
  );
}

const s=StyleSheet.create({
  wrap:{position:'absolute',backgroundColor:'rgba(10,13,20,0.93)',borderRadius:14,borderWidth:1,padding:8,zIndex:20,elevation:20},
  tail:{position:'absolute',width:12,height:12,backgroundColor:'rgba(10,13,20,0.93)',borderLeftWidth:1,borderBottomWidth:1,transform:[{rotate:'45deg'}]},
  head:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:4},
  name:{flex:1,fontFamily:'monospace',fontSize:11,fontWeight:'700',letterSpacing:1.5},
  act:{borderWidth:1,borderRadius:6,paddingHorizontal:7,paddingVertical:3},
  actT:{fontFamily:'monospace',fontSize:8,fontWeight:'700',letterSpacing:1},
  x:{color:'#889',fontSize:15},
  bars:{gap:3,marginBottom:5},
  barRow:{flexDirection:'row',alignItems:'center',gap:5},
  barL:{width:46,color:'#8a93a6',fontFamily:'monospace',fontSize:7,letterSpacing:1},
  barTrack:{flex:1,height:5,borderRadius:3,backgroundColor:'rgba(255,255,255,0.1)',overflow:'hidden',justifyContent:'center'},
  barMid:{position:'absolute',left:'50%',width:1,height:5,backgroundColor:'rgba(255,255,255,0.35)'},
  barFill:{height:5,borderRadius:3,opacity:0.9},
  barV:{width:62,fontFamily:'monospace',fontSize:7,textAlign:'right'},
  list:{flex:1,marginVertical:2},
  msg:{borderRadius:10,paddingVertical:5,paddingHorizontal:8,marginVertical:2,maxWidth:'92%'},
  me:{alignSelf:'flex-end',backgroundColor:'rgba(46,134,255,0.28)'},
  them:{alignSelf:'flex-start',backgroundColor:'rgba(255,255,255,0.06)',borderWidth:1},
  msgT:{color:'#cfd6e4',fontSize:11,lineHeight:15},
  empty:{color:'#667',fontSize:10,fontFamily:'monospace',textAlign:'center',marginTop:20},
  inRow:{flexDirection:'row',gap:6,alignItems:'flex-end',marginTop:4},
  input:{flex:1,maxHeight:60,minHeight:32,borderRadius:8,borderWidth:1,borderColor:'#2a3040',paddingHorizontal:8,paddingVertical:4,color:'#e8ecf5',fontSize:11,backgroundColor:'rgba(255,255,255,0.04)'},
  send:{borderRadius:8,paddingHorizontal:10,paddingVertical:8},
  sendT:{color:'#000',fontFamily:'monospace',fontSize:9,fontWeight:'700',letterSpacing:1},
  family:{color:'#8a93a6',fontFamily:'monospace',fontSize:8,letterSpacing:1.5,textAlign:'center',paddingTop:4},
});
