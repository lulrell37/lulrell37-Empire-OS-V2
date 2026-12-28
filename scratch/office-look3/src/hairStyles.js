// The longer hairstyles as data (strands.js grows them, simLook.js lists them). No three.js.
// len metres; g guides; n locks; seg steps along; w lock width; thick how deep the hair lies; curl [radius, pitch]; clump 0-1 how tight the tips gather; how: which way it is combed
export const STYLES={
  afro:{label:'Afro',how:'out',len:.062,g:700,n:7600,seg:16,w:.0034,curl:[.0030,.015],loose:1,frizz:1,fall:.05,clump:.15},
  bigafro:{label:'Big afro',how:'out',len:.125,g:800,n:9800,seg:20,w:.0040,curl:[.0042,.021],loose:1,frizz:1,fall:.12,clump:.15},
  curls:{label:'Curls',how:'fall',len:.15,g:330,n:5200,seg:34,w:.0016,curl:[.0068,.026],frizz:.5,fall:.55,clump:.86,lift:.022,thick:.012,part:.012},
  longcurls:{label:'Long curls',how:'fall',len:.29,g:330,n:5400,seg:46,w:.0018,curl:[.0085,.036],frizz:.45,fall:.8,clump:.84,lift:.018,thick:.016,part:.02},
  tapered:{label:'Curly top',how:'fall',len:.062,g:300,n:4600,seg:24,w:.0014,curl:[.0042,.016],frizz:.6,fall:.15,clump:.85,lift:.03,thick:.008,top:1,cut:'fade'},
  boxbraids:{label:'Box braids',how:'fall',len:.42,g:150,n:150*9,seg:54,w:.0021,braid:[.0036,.026],frizz:.12,fall:1,clump:1,lift:.004,thick:.010,part:.0,grid:1,scalp:.18},
  bobbraids:{label:'Braided bob',how:'fall',len:.20,g:150,n:150*9,seg:34,w:.0021,braid:[.0036,.024],frizz:.12,fall:1,clump:1,lift:.006,thick:.012,part:.01,grid:1,scalp:.18},
  locs:{label:'Locs',how:'fall',len:.26,g:135,n:135*12,seg:26,w:.0030,rope:.0043,frizz:.75,fall:.9,clump:1,lift:.007,thick:.014,part:.008,grid:1,scalp:.25,dull:.6},
  shortlocs:{label:'Short locs',how:'fall',len:.105,g:260,n:260*11,seg:14,w:.0030,rope:.0046,frizz:.75,fall:.35,clump:1,lift:.016,thick:.006,part:.0,grid:1,scalp:.6,dull:.6},
  cornrows:{label:'Cornrows',how:'rows',len:.34,g:14,n:14*27,seg:180,w:.0027,braid:[.0050,.021],frizz:.12,scalp:.12},
  straight:{label:'Long, middle part',how:'fall',len:.36,g:520,n:6600,seg:20,w:.0026,frizz:.12,fall:1,clump:.35,lift:.002,thick:.010,part:.0},
  sidepart:{label:'Long, side part',how:'fall',len:.31,g:520,n:6600,seg:20,w:.0026,frizz:.14,fall:1,clump:.4,lift:.003,thick:.011,part:.034,wave:[.006,.13]},
  wavy:{label:'Long waves',how:'fall',len:.33,g:420,n:9000,seg:44,w:.0019,frizz:.14,fall:1,clump:.22,lift:.006,thick:.016,part:.016,wave:[.013,.085]},
  bob:{label:'Bob',how:'fall',len:.185,g:480,n:6000,seg:16,w:.0025,frizz:.1,fall:1,clump:.3,lift:.004,thick:.012,part:.022,under:1},
  ponytail:{label:'Ponytail',how:'tie',len:.36,g:420,n:8200,seg:30,w:.0018,frizz:.14,clump:.04,tie:[.0,.62,-1.],wave:[.007,.12]},
  highpony:{label:'High ponytail',how:'tie',len:.40,g:420,n:8200,seg:32,w:.0018,frizz:.14,clump:.04,tie:[.0,1.12,-.62],wave:[.006,.13]},
  puff:{label:'Afro puff',how:'tie',len:.10,g:420,n:9000,seg:26,w:.0026,frizz:1,clump:.03,tie:[.0,1.18,-.40],puff:1,curl:[.0032,.015]},
  bun:{label:'Sleek bun',how:'tie',len:.30,g:420,n:7600,seg:40,w:.0018,frizz:.08,clump:.04,tie:[.0,.70,-.98],bun:.030},
  messybun:{label:'Messy high bun',how:'tie',len:.42,g:460,n:9600,seg:46,w:.0018,frizz:.55,clump:.45,tie:[.0,.92,-.86],bun:.052,mess:1,part:.0,sweep:1,frame:9,tails:9,strays:.05,strayLen:.15},
  longwaves:{label:'Long waves, middle part',how:'fall',len:.42,g:440,n:9800,seg:50,w:.0019,frizz:.14,fall:1,clump:.24,lift:.004,thick:.018,part:.0,wave:[.012,.082],edges:.5,front:1},
  short:{label:'Short and neat',how:'comb',len:.034,g:420,n:7200,seg:8,w:.0017,frizz:.3,clump:.4,comb:[.8,.2,.9],lift:.012,thick:.004,cut:'fade'},
  slick:{label:'Slicked back',how:'comb',len:.085,g:420,n:6400,seg:12,w:.0021,frizz:.08,clump:.4,comb:[0,.25,-1],lift:.007,thick:.005,cut:'fade'},
  quiff:{label:'Quiff',how:'comb',len:.07,g:420,n:6400,seg:12,w:.0019,frizz:.25,clump:.5,comb:[.25,1.3,-.55],lift:.026,thick:.006,cut:'fade'},
  pixie:{label:'Pixie',how:'comb',len:.062,g:420,n:7600,seg:11,w:.0017,frizz:.14,clump:.35,comb:[.9,-.1,.55],lift:.010,thick:.006},
};
export const isStrand=id=>Object.hasOwn(STYLES,id);
