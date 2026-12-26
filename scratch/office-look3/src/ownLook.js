// Mr. Burrus and Dion on the new people's bodies (Create-A-Sim, human.js; 2026-12-26): real hands with fingers that close on what they hold, real cloth, hair by the strand.
// Tarell is laid out after his own photo (tapered curls, goatee, white button-up, black trousers, slip-ons); Dion as he always was in the game: heavyset, his hair tied up. Data only.
const fits=(everyday,more={})=>({everyday,...more});
export const OWN_LOOK={
  tarell:{sex:'m',skin:'#6b3f28',eyes:'#2b1509',oil:.3,hair:{id:'tapered',color:'#0b0807'},beard:{id:'goatee',len:.6},stubble:.22,outfits:fits({top:{id:'work_shirt',color:'#f2f1ed'},bottom:{id:'dark_jeans',color:'#16171a'},shoes:{id:'shoes05',color:'#111114'}},{hot:{top:{id:'tee',color:'#1d2740'},bottom:{id:'@shorts',color:'#c9b48f'},shoes:{id:'sneakers',color:'#f2f1ed'}}})},
  dion:{sex:'m',skin:'#74442b',eyes:'#2b1509',oil:.4,hair:{id:'bun',color:'#0b0807'},beard:{id:'boxed'},stubble:.4,outfits:fits({top:{id:'tee',color:'#2f3a2f'},bottom:{id:'dark_jeans',color:'#23262c'},shoes:{id:'sneakers',color:'#f2f1ed'}})}};
export const OWN_SHAPE={tarell:{'m:muscle':.25,'m:fat':-.1},dion:{'m:fat':.95,'m:muscle':.35}};
