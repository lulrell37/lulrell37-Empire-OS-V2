// What is printed on what (prints.js puts it on the cloth). Plain data, no three.js: the clothes list (simLook.js) reads it too.
const tee=(label,color,front,back)=>({of:'tee',label,color,front,back});
export const PRINTS={
  bv_basic_white:tee('Blessed Visionary Basic Tee, white','#f4f4f2','bv_white','head_pink_white'),bv_basic_black:tee('Blessed Visionary Basic Tee, black','#1b1b1d','bv_black','head_pink'),bv_basic_green:tee('Blessed Visionary Basic Tee, black and green','#1b1b1d','bv_black','head_green'),
  bv_dove_logo:tee('Blessed Visionary Dove Logo','#f4f4f2','dove_logo'),bv_doves_black:tee('Blessed Visionary Doves Fly, black','#1b1b1d','doves_black'),bv_doves_white:tee('Blessed Visionary Doves Fly, white','#f4f4f2','doves_white'),
  bv_mark_black:tee('Blessed Visionary Mark 11:24, black','#1b1b1d','mark_black'),bv_mark_white:tee('Blessed Visionary Mark 11:24, white','#f4f4f2','mark_white')};
export const printOf=id=>Object.hasOwn(PRINTS,id)?PRINTS[id]:null,plainOf=id=>printOf(id)?PRINTS[id].of:id;
