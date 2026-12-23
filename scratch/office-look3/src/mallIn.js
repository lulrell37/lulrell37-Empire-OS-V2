// The inside of Westgate Mall (REQUESTS section 14: "two floors, atrium, escalators, food court, anchor department store, clothing / shoe /
// electronics / jewellery / sporting goods / toy / book stores, a cinema… Buying works"), a plan as data like airportIn.js, so
// test-venues.mjs proves every shop can be walked to. Metres; the car park and the doors are to the south (+z).
// Ground: the court with its fountain and the two escalators, three shops down each side, Burrus & Co. across the back.
// Upstairs: a gallery round the void, the food court over the department store, the cinema to the west, books and home to the east.
// Furniture: tools/interiors/mall_in.py (ml…). What is for sale: SHOPS (main.js mallAct).
import {walls,Floor} from './neighborPlans.js';
const PI=Math.PI,E=PI/2;
export const MALL={hw:24,z0:-22,z1:18,H:4.4,Y2:4.9};
// the escalators: the foot of each flight (first step), going north. `up` = which way the steps run
export const ESC={rise:4.9,run:8.8,w:1,steps:22,z:6,at:[{x:.86,up:true},{x:-.86,up:false}]};
// the line the steps follow: flat, easing into the slope, easing out, flat (q = metres north of the foot). The model (b_escalator) has the same bends
export function escY(q){const {rise:R,run:L}=ESC,s=R/L,a=-.378,b=.722,k=s*.72*.49;if(q<=a)return 0;if(q<b){const t=(q-a)/(b-a);return k*t*t;}if(q<=L-b)return k+(R-2*k)*(q-b)/(L-2*b);if(q<L-a){const t=(L-a-q)/(b-a);return R-k*t*t;}return R;}
// the shops: [what, price, kind]. kind: what it does for him (main.js): style, gift, tech, sport, toy, book, home, food…
export const SHOPS={mlproshop:{who:'The golf professional',line:'New season, and the irons are in.',goods:[['Dozen balls, club crest',58,'sport'],['Cabretta glove',34,'sport'],['Club polo shirt',95,'style'],['Rope-front cap',42,'style'],['Leather stand bag',420,'sport'],['Forged irons, set of seven',1650,'sport'],['Persimmon driver',780,'sport']]},
  mlclothes:{who:'Crown & Thread',line:'New coats on the left rail, knits on the table.',goods:[['Camel overcoat',420,'style'],['Navy field jacket',180,'style'],['Selvedge jeans',95,'style'],['Merino knit',85,'style']]},
  mlshoe:{who:'Sole District',line:'Every pair on that wall is in the back in your size.',goods:[['Court Classic sneakers',110,'style'],['High-top Empires',145,'style'],['Suede runners',125,'style']]},
  mljewel:{who:'Regalia',line:'Tell me what the occasion is and I will tell you which tray.',goods:[['Gold signet ring',850,'gem'],['Steel dive watch',1400,'gem'],['Ruby pendant',620,'gem'],['Emerald ring',2300,'gem']]},
  mltech:{who:'Voltage',line:'Everything on the tables is live. Pick it up.',goods:[['Voltage laptop',1200,'tech'],['Phone, 256 GB',799,'tech'],['Headphones',249,'tech'],['Tablet',549,'tech']]},
  mlsport:{who:'Overtime',line:'Balls by size, bats by weight, jerseys up top.',goods:[['Basketball',35,'sport'],['Football',30,'sport'],['Tennis racket',120,'sport'],['Dumbbell pair, 40 lb',90,'sport']]},
  mltoy:{who:'Toybox',line:'Please do squeeze the bears.',goods:[['Teddy bear',28,'toy'],['Tin robot',34,'toy'],['Letter blocks',22,'toy'],['Board game: Empire!',40,'toy']]},
  mldept:{who:'Burrus & Co.',line:'Three generations of doing it properly, sir.',goods:[['Maison Burrus cologne',140,'style'],['Leather holdall',310,'style'],['Dress shirt',75,'style'],['Evening dress',360,'gift']]},
  mlbook:{who:'Chapter One',line:'New titles on the round table, everything else by the author.',goods:[['Crowns, a history',28,'book'],['The Long Road',19,'book'],['Night City, a thriller',17,'book']]},
  mlhome:{who:'Hearth & Home',line:'Lamps are lit so you can see what you are getting.',goods:[['Brass table lamp',95,'home'],['Glazed vase',45,'home'],['Pair of cushions',60,'home']]},
};
export const FOODS={pwbar:['The Anchor',[['Draft beer',6,2],['Rum and ginger',9,2],['Coffee, black',3,2],['Fish and chips',14,42],['Crab rolls',16,34],['Bowl of chowder',10,30]]],mlclubdine:['The Terrace Room',[['Sea bass, lemon butter',48,46],['Rib eye, bone in',72,58],['Club sandwich',24,34],['Tomato soup and toast',16,22],['Lemon tart',14,12]]],mlclubbar:['The Nineteenth Hole',[['Iced tea and lemonade',7,4],['Old fashioned',19,2],['Ginger beer',6,3],['Sliders, three',18,26],['Bar nuts, warm',9,10]]],mlfood1:['Big Crown Burger',[['Crown burger',9.5,34],['Double',12,44],['Fries',4,14],['Shake',5.5,16]]],mlfood2:['Napoli Slice',[['Margherita slice',5,22],['Pepperoni slice',5.75,24],['Whole pie',22,70],['Garlic knots',4.5,14]]],
  mlfood3:['Golden Wok',[['Orange chicken',10.5,38],['Lo mein',9.75,34],['Fried rice',8.5,30],['Spring rolls',5,14]]],mlfood4:['Sweet Court',[['Two scoops',6,16],['Sundae',8,22],['Waffle cone',7,18],['Milkshake',6.5,16]]],
  mlfood5:['Crown Coffee',[['Espresso',3.5,3],['Cappuccino',5,8],['Iced latte',5.5,8],['Blueberry muffin',4,16]]]};
export const FILMS=[['Crown of the City',14],['Last Train North',14],['The Savage Coast',14]];
export function mallPlan(){const {hw,z0,z1,H,Y2}=MALL,G=new Floor(0,[hw,z0,z1]),U=new Floor(1,[hw,z0,z1]);
  const kit=F=>({put:(k,x,z,y=0,h=0,fit)=>F.put(k,x,z,y,h,fit),blk:(x,z,w,d)=>F.block(x-w/2,z-d/2,x+w/2,z+d/2),use:(u,label,x,z,gx,gz,w,d,h,y0=0)=>F.uses.push({use:u,label,x,z,go:[gx,gz],box:[x-w/2,y0,z-d/2,x+w/2,h,z+d/2]}),
    S:(k,x,z,f,y=0,off=.07)=>F.set(x,z,f).p(k,0,off,0,y),
    // hung from the ceiling (pendants 1, the ring chandelier 2); a flat thing on a wall at height y
    hang:(i,x,z)=>F.put('mlPend'+i,x,z,0,H-1.5),
    // a piece with its back to a wall: half its width, its depth
    wall:(k,x,z,f,w,d,y=0)=>{const s=F.set(x,z,f);s.p(k,0,d/2+.02,0,y);if(!y)s.b(-w/2,0,w/2,d+.04);return s;}});
  const W='#ddd8cd',o={trim:'#f6f3ec'},r=(id,name,x0,a,x1,b,floor,wall,e={})=>({id,name,x0,z0:a,x1,z1:b,floor,wall,...o,...e});
  const c=9,n=-8;
  // ================================================================ the ground floor
  // each shop's own look: the floor inside a border let in with brass (band) and what is on its walls (finish, interior.js)
  const fr=(fill,rail,e={})=>({style:'frames',fill,rail,...e}),sl=(mat,e={})=>({style:'slats',mat,...e});
  const g=[r('court','The court',-c,n,c,z1,'concourse','#d9d2c4',{lamp:34,band:{floor:'blackmarble',w:.32,in:.9},finish:fr('#e6e0d3','#f3eee3',{pilasters:true})}),
    r('thread','Crown & Thread',-hw,9.5,-c,z1,'oak','#2f3b3a',{lamp:20,trim:'#c9b27c',band:{floor:'walnut',w:.22,in:.5},finish:fr('#384745','#3f4f4d',{step:1.5})}),
    r('sole','Sole District',-hw,.5,-c,9.5,'terrazzo','#2a2b30',{lamp:22,trim:'#17181b',finish:sl('darkoak',{y1:3.3})}),
    r('regalia','Regalia',-hw,n,-c,.5,'navycarpet','#23283c',{lamp:20,trim:'#caa24a',band:{floor:'calacatta',w:.7},finish:fr('#2c3350','#b08d42',{pilasters:true,step:1.15})}),
    r('volt','Voltage',c,9.5,hw,z1,'epoxylight','#eceef2',{lamp:22,trim:'#23262c',finish:sl('panel',{y1:3.1,tint:'#cfc4b4',step:.11,back:'#22252b'})}),
    r('over','Overtime',c,.5,hw,9.5,'court','#38414d',{lamp:22,trim:'#d85a24',band:{floor:'epoxy',w:1.1},finish:fr('#444f5d','#2a313b',{step:2.2})}),
    r('toys','Toybox',c,n,hw,.5,'schoolgreen','#ffd86b',{lamp:20,trim:'#e2574c',band:{floor:'toyblue',w:.55},finish:fr('#6fc3d6','#ffffff',{step:1.0})}),
    // Burrus & Co.: marble aisles, carpeted departments either side, oak at the back for the house
    ...[['aisle',-hw,-9.7,hw,n,'marble'],['dept',-4.6,z0,4.6,-9.7,'marble'],['aisle2',-hw,-17.9,-4.6,-16,'marble'],['aisle3',4.6,-17.9,hw,-16,'marble'],
      ['men',-hw,-16,-4.6,-9.7,'taupecarpet'],['ladies',4.6,-16,hw,-9.7,'rosecarpet'],['tailor',-hw,z0,-12.2,-17.9,'taupecarpet'],['salon',12.2,z0,hw,-17.9,'rosecarpet'],['china',-12.2,z0,-4.6,-17.9,'herring'],['linen',4.6,z0,12.2,-17.9,'herring']]
      .map(([id,a,b,x,d,f])=>r(id,'Burrus & Co.',a,b,x,d,f,'#e6d6ba',{lamp:26,g:'dept',...(f==='marble'?{}:{band:{floor:'blackmarble',w:.16}}),finish:fr('#efe0c6','#f8ecd6',{pilasters:true,step:1.4})}))];
  const go=[['D',0,z1,3.2],['p',-4.6,n,3.6],['p',4.6,n,3.6],['w',0,n,4.6,.16,2.62]];
  for(const x of [-7.4,-4.4,4.4,7.4])go.push(['w',x,z1,2.3,.12,4.0]);
  const front=(L,z)=>{for(const s of [-1,1])L.push(['p',s*c,z,3.2],['w',s*c,z-2.88,2.3,.16,2.62],['w',s*c,z+2.88,2.3,.16,2.62]);};front(go,13.75);front(go,5);front(go,-3.75);
  {const {put,blk,use,S,wall,hang}=kit(G);
    // the court: the fountain under the void, planters to sit round, the directory, the two escalators (venues.js moves their steps)
    put('mlFountain',0,11.2);blk(0,11.2,3.2,3.2);use('mlfount','The fountain',0,11.2,0,13.5,3.2,3.2,1.8);
    for(const x of [-5.9,5.9]){put('mlPlanter',x,-1.6,E);blk(x,-1.6,2,3.2);for(const d of [-.45,.45])put(d>0?'calathea':'fern',x,-1.6+d,d*3,.6);use('mlsit','Planter seat',x,-1.6,x-Math.sign(x)*1.6,-1.6,2,3.2,1);put('mlPlanter',x,8.6,E);blk(x,8.6,2,3.2);for(const d of [-.45,.45])put(d>0?'fern':'calathea',x,8.6+d,d*5,.6);use('mlsit','Planter seat',x,8.6,x-Math.sign(x)*1.6,8.6,2,3.2,1);}
    put('mlMedal',0,11.2,0,.004);put('mlKiosk',5.3,3.4,E);blk(5.3,3.4,1.7,3.2);use('mlfood5','Crown Coffee',5.3,3.4,6.9,3.4,1.6,3,2.7);for(const x of [-6.2,6.2]){put('mlBench',x,15.7,PI);blk(x,15.7,1.85,.68);use('mlsit','Bench',x,15.7,x,14.7,1.8,.6,.9);}
    put('mlDir',-3.1,15.4);blk(-3.1,15.4,1.05,.55);use('mldir','Directory',-3.1,15.4,-3.1,16.4,1,.5,2.2);
    for(const e of ESC.at){put('mlEsc',e.x,ESC.z-ESC.run/2);blk(e.x,ESC.z-ESC.run/2,1.64,ESC.run);for(const s of [-1,1])blk(e.x+s*.68,ESC.z+.85,.3,1.7);}
    const sign=(i,x,z,f,y=2.86)=>S('mlSign'+i,x,z,f,y);sign(1,-c,13.75,'e');sign(2,-c,5,'e');sign(3,-c,-3.75,'e');sign(4,c,13.75,'w');sign(5,c,5,'w');sign(6,c,-3.75,'w');sign(7,0,n,'s');
    // ---- Crown & Thread
    for(const [k,x,z] of [[1,-21.3,15.9],[2,-18.7,15.9],[3,-16.1,15.9],[1,-13.4,15.9]]){put('mlRack'+k,x,z);blk(x,z,1.8,.62);}use('mlclothes','Coats and jackets',-18.7,15.9,-18.7,14.9,6,.6,1.9);use('mlclothes','Dresses',-13.4,15.9,-13.4,14.9,1.8,.6,1.9);
    put('mlTable',-14.6,13.8);blk(-14.6,13.8,1.95,1.1);use('mlclothes','Knits and jeans',-14.6,13.8,-13,13.8,1.9,1.05,1.4);put('mlForms',-18.4,12.6);blk(-18.4,12.6,1.3,.55);wall('mlFit',-20.6,9.5,'s',3.72,1.3);use('mlfit','Fitting rooms',-20.6,10.2,-20.6,11.6,3.7,1.3,2.4);
    put('mlTill',-22.2,13.4,E);blk(-22.2,13.4,.82,2.35);use('mlclothes','Till',-22.2,13.4,-21,13.4,.8,2.3,1.5);wall('mlMirror',-16.6,9.5,'s',.9,.25);
    for(const [i,x] of [[1,-21.9],[2,-19.2],[1,-16.5],[2,-13.8]])wall('mlBay'+i,x,z1,'n',2.56,.6);wall('mlBay1',-14,9.5,'s',2.56,.6);use('mlclothes','Suits and knits',-14,9.9,-14,11.1,2.5,.6,2.6);
    put('mlBags',-11.3,11.1);blk(-11.3,11.1,1.55,1.55);use('mlclothes','Bags and shoes',-11.3,11.1,-11.3,12.4,1.7,1.7,1.5);S('mlArt1',-hw,13.4,'e',1.75);hang(1,-14.6,13.8);hang(1,-18.6,13.9);
    // ---- Sole District
    for(const z of [2.4,5,7.6])wall('mlShoes',-hw,z,'e',2.6,.44);use('mlshoe','The sneaker wall',-23.7,5,-22.5,5,.5,7.6,2.5);for(const z of [2.2,7.8]){put('mlBench',-19.4,z);blk(-19.4,z,1.85,.68);}use('mlsit','Bench',-19.4,7.8,-19.4,6.9,1.8,.6,.9);
    wall('mlShoes',-16.6,.5,'s',2.6,.44);wall('mlShoes',-13.6,.5,'s',2.6,.44);use('mlshoe','High tops',-15.1,.8,-15.1,1.9,5.4,.5,2.5);put('mlTill',-15.4,8.3,PI);blk(-15.4,8.3,2.35,.82);use('mlshoe','Till',-15.4,8.3,-15.4,7.1,2.3,.8,1.5);
    put('mlShoes',-14.6,5.15);put('mlShoes',-14.6,4.69,PI);blk(-14.6,4.92,2.6,.95);use('mlshoe','Running shoes',-14.6,4.92,-14.6,6.3,2.6,.9,2.5);put('xRug',-19.4,5);
    wall('mlShoes',-19.6,.5,'s',2.6,.44);wall('mlShoes',-20.4,9.5,'n',2.6,.44);S('mlArt2',-15.4,9.5,'n',1.7);put('mlTrack',-11.4,8);blk(-11.4,8,1.8,.62);use('mlshoe','To go with them',-11.4,8,-11.4,6.9,1.8,.6,1.8);
    // ---- Regalia
    for(const [x,z,y] of [[-19.6,-5.6,0],[-16.6,-5.6,0],[-19.6,-1.8,PI],[-16.6,-1.8,PI]]){put('mlJewel',x,z,y);blk(x,z,2.05,.68);}use('mljewel','Rings and necklaces',-19.6,-5.6,-19.6,-4.5,2,.7,1.1);use('mljewel','Watches',-16.6,-1.8,-16.6,-2.9,2,.7,1.1);
    put('mlJewel',-13,-6.4,0);blk(-13,-6.4,2.05,.68);put('mlTill',-22.4,-3.7,E);blk(-22.4,-3.7,.82,2.35);use('mljewel','Till',-22.4,-3.7,-21.2,-3.7,.8,2.3,1.5);for(const x of [-15.3,-21.2])wall('mlMirror',x,.5,'n',.9,.25);
    put('mlJewel',-12.4,-.95,PI);blk(-12.4,-.95,2.05,.68);use('mljewel','Bracelets',-12.4,-.95,-12.4,-2,2,.7,1.1);S('mlArt3',-hw,-3.7,'e',1.85);hang(2,-18.1,-3.7);for(const x of [-21.8,-18.1,-14.8]){S('mlSconce',x,n,'s',2.05,.04);if(x!==-21.8)S('mlSconce',x+.6,.5,'n',2.05,.04);}
    // ---- Voltage
    for(const x of [13.2,16.4,19.6]){put('mlTech',x,13.8);blk(x,13.8,2.45,1.05);use('mltech',x<15?'Laptops and phones':x<18?'Tablets and headphones':'Cameras and consoles',x,13.8,x,12.6,2.4,1,1.3);}wall('mlTv',hw,13.75,'w',4.4,.5);use('mltv','The television wall',23.7,13.75,22.2,13.75,.6,4.4,2.6);
    put('mlTill',13.8,17.1,PI);blk(13.8,17.1,2.35,.82);use('mltech','Till',13.8,17.1,13.8,15.9,2.3,.8,1.5);wall('mlBench',18.6,9.5,'s',1.85,.68);use('mlsit','Bench',18.6,9.9,18.6,10.8,1.8,.6,.9);
    for(const x of [18.2,21.4])wall('mlAcc',x,z1,'n',2.6,.46);wall('mlAcc',13.4,9.5,'s',2.6,.46);use('mltech','Sound, games and power',19.8,17.7,19.8,16.6,5.6,.5,2.6);use('mltech','Chargers and cables',13.4,9.8,13.4,10.9,2.6,.5,2.6);
    // ---- Overtime
    for(const x of [13.2,16.6,20])wall('mlSport',x,.5,'s',3.05,.55);use('mlsport','Balls, bats and jerseys',16.6,.8,16.6,2,9.8,.6,2.6);wall('mlWeights',hw,4,'w',1.98,.6);wall('mlWeights',hw,6.6,'w',1.98,.6);use('mllift','Dumbbells',23.6,4,22.5,4,.7,2,1.3);use('mlsport','Dumbbell rack',23.6,6.6,22.5,6.6,.7,2,1.3);
    put('mlTill',14.6,8.3,PI);blk(14.6,8.3,2.35,.82);use('mlsport','Till',14.6,8.3,14.6,7.1,2.3,.8,1.5);put('scBallrack',19.6,6.2);blk(19.6,6.2,1.35,.5);for(const [k,x] of [['mlTrack',13.2],['mlTrack',15.7]]){put(k,x,4.7);blk(x,4.7,1.8,.62);}use('mlsport','Warm-ups',13.4,4.7,13.4,3.6,1.8,.6,1.9);put('mlSforms',18.2,4.4);blk(18.2,4.4,1.65,.5);
    wall('mlHoop',19.6,9.5,'n',1.9,1.04,2.5);use('mlhoop','The hoop',19.6,8.9,19.6,7.7,1.8,1,3.7,2.5);S('mlArt4',14.6,9.5,'n',1.75);
    // ---- Toybox
    for(const z of [-6.2,-2])wall('mlToys',hw,z,'w',2.8,.5);for(const x of [14.4,17.6])wall('mlToys',x,n,'s',2.8,.5);use('mltoy','Bears and robots',23.6,-2,22.5,-2,.6,2.8,2.4);use('mltoy','Games and blocks',16,-7.7,16,-6.7,6,.6,2.4);
    put('mlTill',14.8,-.7,PI);blk(14.8,-.7,2.35,.82);use('mltoy','Till',14.8,-.7,14.8,-1.9,2.3,.8,1.5);put('scSrug',18.2,-3.6);put('scKtable',18.2,-3.6);blk(18.2,-3.6,1.9,1.9);put('mlTtable',13.7,-4.5);blk(13.7,-4.5,2.15,1.35);use('mltrain','The railway table',13.7,-4.5,13.7,-3.3,2.1,1.3,.9);put('mlBigbear',10.6,-6.7);blk(10.6,-6.7,1.3,1.3);use('mlbear','The big bear',10.6,-6.7,11.6,-5.7,1.3,1.3,2);
    for(const x of [18.7,21.7])wall('mlToys',x,.5,'n',2.8,.5);S('mlArt5',14.8,.5,'n',1.75);
    // ---- Burrus & Co.: beauty inside the doors, men to the west, ladies to the east, the house at the back
    for(const [x,z] of [[-1.7,-11.4],[1.7,-11.4],[-1.7,-14.6],[1.7,-14.6]]){const y=x<0?-E:E;put('mlBeauty',x,z,y);blk(x,z,.8,2.1);}use('mldept','Maison Burrus',1.7,-11.4,2.9,-11.4,.8,2.1,1.6);use('mldept','Beauty counter',-1.7,-14.6,-2.9,-14.6,.8,2.1,1.6);
    for(const s of [-1,1]){for(const [k,x,z] of [[s<0?1:3,9.6,-11],[2,12.8,-11],[s<0?1:3,9.6,-14.4],[1,12.8,-14.4]]){put('mlRack'+k,s*x,z);blk(s*x,z,1.8,.62);}put('mlForms',s*6.4,-12.6);blk(s*6.4,-12.6,1.3,.55);if(s<0){put('mlTable',-17.2,-12.6);blk(-17.2,-12.6,1.95,1.1);}else{put('mlBags',17.2,-12.6);blk(17.2,-12.6,1.6,1.6);use('mldept','Handbags',17.2,-12.6,15.9,-12.6,1.7,1.7,1.5);}
      for(const x of [12.6,15.3,18,20.7])wall('mlBay'+(s<0?1:2),s*x,n,'n',2.56,.6);wall('mlBay'+(s<0?1:2),s*14.3,z0,'s',2.56,.6);wall('mlShoes',s*hw,-14.9,s<0?'e':'w',2.6,.44);hang(1,s*11.2,-12.7);hang(1,s*17.2,-12.6);hang(2,s*6.4,-14.9);
      wall('mlFit',s*20.6,z0,'s',3.72,1.3);use('mlfit','Fitting rooms',s*20.6,-21.3,s*20.6,-19.9,3.7,1.3,2.4);use('mldept',s<0?'Menswear':'Ladies',s*11.2,-14.4,s*11.2,-13.2,5,.7,1.7);wall('mlMirror',s*17.4,z0,'s',.9,.25);}
    wall('mlShoes',-hw,-12,'e',2.6,.44);wall('mlShoes',hw,-12,'w',2.6,.44);use('mldept','Shoes',-23.7,-12,-22.6,-12,.5,2.6,2.5);use('mldept','Shoes',23.7,-12,22.6,-12,.5,2.6,2.5);
    for(const x of [-10.4,-7.6,7.6,10.4])wall('mlHomeShelf',x,z0,'s',2.44,.4);use('mldept','For the house',7.6,-21.7,7.6,-20.6,2.4,.5,2.1);put('mlTill',0,-19.8);blk(0,-19.8,2.35,.82);use('mldept','Till',0,-19.8,0,-18.6,2.3,.8,1.5);G.set(0,z0,'s').p('mlMirror',0,.16);put('mlForms',0,-8.75);blk(0,-8.75,1.3,.55);put('mlScent',0,-16.8);blk(0,-16.8,1.9,1.9);use('mldept','Fragrance',0,-16.8,0,-15.4,1.9,1.9,2.1);for(const s of [-1,1]){put('fern',s*1.7,-8.8);blk(s*1.7,-8.8,.6,.6);}
    for(const s of [-1,1]){for(const [x,z] of [[5.2,-10.3],[5.2,-15.4],[15.2,-15.4]]){put('mlColumn',s*x,z);blk(s*x,z,.9,.9);}
      put('mlFigures',s*18.2,-16.9);blk(s*18.2,-16.9,2.2,2.2);use('mldept','Dressed for the season',s*18.2,-16.9,s*16.6,-16.9,2.2,2.2,2.2);
      put('mlChina',s*9,-19.4);blk(s*9,-19.4,2.4,1.1);use('mldept','A table laid for eight',s*9,-19.4,s*9,-18.4,2.4,1.1,1.2);hang(2,s*9,-19.4);
      put('xRug',s*14.2,-19.3);for(const q of [-1,1]){put('xArm',s*14.2+q*.95,-19.3,q>0?-E:E);blk(s*14.2+q*.95,-19.3,.95,.95);}put('mtable2',s*14.2,-19.3,E,0,{w:.7});blk(s*14.2,-19.3,.5,.7);}}
  // ================================================================ upstairs
  const vx=5.4,v0=ESC.z-ESC.run-.12,v1=14.2;
  const gal={style:'frames',fill:'#e6e0d3',rail:'#f3eee3',pilasters:true},food={style:'tile',mat:'subway',y1:2.75,tile:1.5,tint:'#dfeee6'};
  const u=[r('gw','The gallery',-c,n,-vx,z1,'concourse',W,{finish:gal,lamp:20,g:'up'}),r('ge','The gallery',vx,n,c,z1,'concourse',W,{finish:gal,lamp:20,g:'up'}),r('gn','The gallery',-vx,n,vx,v0,'concourse',W,{lamp:14,g:'up'}),r('gs','The gallery',-vx,v1,vx,z1,'concourse',W,{finish:gal,lamp:14,g:'up'}),r('void','The court below',-vx,v0,vx,v1,'concourse',W,{void:'up'}),
    r('screen','Screen one',-hw,n,-c,6,'navycarpet','#23222b',{lamp:7,trim:'#4a4038',finish:{style:'frames',fill:'#4a1a22',rail:'#15141a',step:1.7,pilasters:true}}),r('lobby','Empire Cinema',-hw,6,-c,z1,'cinemared','#3a1c20',{lamp:20,trim:'#caa24a',band:{floor:'blackmarble',w:.8},finish:{style:'frames',fill:'#5a1f28',rail:'#b08d42',step:1.5,pilasters:true}}),r('books','Chapter One',c,5,hw,z1,'herring','#24372f',{lamp:20,trim:'#e9dfc6',band:{floor:'walnut',w:.3},finish:{style:'frames',fill:'#2c4439',rail:'#2f493d',step:1.4}}),r('home','Hearth & Home',c,n,hw,5,'oak','#cdd4c8',{lamp:20,finish:{style:'frames',fill:'#d9dfd4',rail:'#eef0ea',step:1.6}}),
    r('food','The food court',-hw,z0,c,n,'foodtile','#efe7d8',{finish:food,lamp:28,g:'up'}),r('food2','The food court',c,z0,14.6,n,'foodtile','#efe7d8',{finish:food,lamp:14,g:'up'}),r('wc','Restrooms',14.6,z0,hw,-14.6,'publictile','#dfe7e8',{lamp:12,finish:{style:'tile',mat:'subway',y1:2.4,tile:1.4}}),r('food3','The food court',14.6,-14.6,hw,n,'foodtile','#efe7d8',{finish:food,lamp:14,g:'up'})];
  const uo=[['p',-c,12,3.4],['w',-c,15.8,2,.3,2.55],['w',-c,8.2,2,.3,2.55],['d',-10.4,6,1.3],['p',c,11.5,3.2],['w',c,15.2,2,.3,2.55],['w',c,7.8,2,.3,2.55],['p',c,-1.6,3.2],['w',c,-5.4,2,.3,2.55],['w',c,2.2,2,.3,2.55],['d',19.2,-14.6,1.2]];
  for(const x of [-7.2,-4,0,4,7.2])uo.push(['w',x,z1,2.6,.12,4.0]);for(const z of [-19,-12])uo.push(['w',-hw,z,3,.6,3.8]);uo.push(['w',hw,-11.3,3,.6,3.8],['w',hw,-3,2.4,.8,3.6],['w',hw,1.6,2.4,.8,3.6]);
  {const {put,blk,use,S,wall,hang}=kit(U);
    for(const e of ESC.at)for(const s of [-1,1])blk(e.x+s*.68,ESC.z-ESC.run-1.23,.3,1.04);
    const sign=(i,x,z,f,y=2.86)=>S('mlSign'+i,x,z,f,y);sign(9,-c,12,'e');sign(8,c,11.5,'w');sign(10,c,-1.6,'w');
    for(const [x,z] of [[-7.2,1],[7.2,5]]){put('mlBench',x,z,E);blk(x,z,.68,1.85);use('mlsit','Bench',x,z,x+Math.sign(x)*-1,z+(z>3?-1.4:1.4),.7,1.8,.9);}put('mlDir',3.4,-6.4);blk(3.4,-6.4,1.05,.55);use('mldir','Directory',3.4,-6.4,3.4,-5.4,1,.5,2.2);
    use('mlview','The court, from above',vx,9,vx+.9,9,.3,3,1.2);for(const [x,z] of [[-7.8,16.8],[7.8,16.8],[-4.7,-7.3]]){put(z<0?'calathea':'fern',x,z);blk(x,z,.7,.7);}
    // ---- the food court: four kitchens along the back wall, round tables in front of them
    for(let i=1;i<=4;i++){const x=-22+i*4.7-2.4+.2;put('mlFood'+i,x,z0+1.33);blk(x,z0+1.33,4.35,2.75);use('mlfood'+i,FOODS['mlfood'+i][0],x,-19.5,x,-18.4,4,.8,1.5);}
    for(const [x,z] of [[-20.8,-15.2],[-16.8,-15.2],[-12.8,-15.2],[-8.8,-15.2],[-4.8,-15.2],[-22,-11.7],[-18,-11.7],[-14,-11.7],[2.6,-16.6],[6.6,-16.6],[2.6,-12.6],[6.6,-12.6],[18.6,-11.2]]){put('mlFtable',x,z,x*.3);blk(x,z,1.9,1.9);}
    use('mltable','A table',-12.8,-15.2,-12.8,-13.7,1.9,1.9,1);use('mltable','A table',2.6,-12.6,2.6,-11.1,1.9,1.9,1);use('mltable','A table',-18,-11.7,-16.5,-11.7,1.9,1.9,1);
    for(const x of [-21.3,-19,-16.7,-14.4,-12.1]){put('mlBooth',x,-8.86,E);blk(x,-8.86,2.2,1.45);}use('mltable','A booth',-16.7,-8.86,-16.7,-10.2,2.1,1.4,1.2);wall('mlTray',-hw,-15.4,'e',1.55,.66);wall('mlTray',16.4,-14.6,'s',1.55,.66);for(const [x,z] of [[-18.8,-13.4],[-14.8,-13.4],[-10.8,-13.4],[4.6,-14.6]])hang(1,x,z);
    U.set(12.4,z0,'s').p('mlSign11',0,.07,0,2.9);wall('scFountain',11.4,z0,'s',1,.42).use('scdrink','Drinking fountain',0,.2,0,.95,[-.5,0,.5,.45],0,1.5);for(const [x,z] of [[-23.3,-8.7],[13.9,-21.3],[23.3,-8.7]]){put('calathea',x,z);blk(x,z,.75,.75);}
    // ---- restrooms
    for(const x of [15.6,17.1,18.6,20.1]){U.toilet(x,z0,'s');U.uses[U.uses.length-1].go=[x,-19.9];}put('mlStalls',17.85,z0+.97);blk(17.85,z0+.97,6.1,1.72);wall('mlVanity',hw,-18.6,'w',4.6,.56,.44);blk(23.6,-18.6,.62,4.6);for(const q of [-1.68,-.56,.56,1.68])use('sink','Basin',23.55,-18.6+q,22.7,-18.6+q,.6,.9,1.2);wall('mlDryers',16.9,-14.6,'n',2.8,.56);wall('mlMirror',14.6,-17.6,'e',.9,.25);put('mlBench',20.4,-17.9);blk(20.4,-17.9,1.85,.68);use('mlsit','Bench',20.4,-17.9,20.4,-16.9,1.8,.6,.9);put('fern',22.9,-15.5);blk(22.9,-15.5,.7,.7);
    // ---- the cinema: the lobby, then the dark
    put('mlTicket',-22.4,12.2,E);blk(-22.6,12.2,2.4,3.5);use('mlticket','Box office',-22.2,12.2,-20.4,12.2,2,3.4,1.5);put('mlPopcorn',-17.2,7.5);blk(-17.2,7.1,3.5,1.9);use('mlpop','Popcorn and drinks',-17.2,7.5,-17.2,8.9,3.4,.8,2);
    for(const [i,x] of [[1,-21],[2,-18.6],[3,-16.2],[1,-13.8]])S('mlPoster'+i,x,z1,'n',1.0);S('mlPoster2',-12.9,6,'s',1.0);S('mlPoster3',-21.4,6,'s',1.0);put('mlBench',-15,15.4);blk(-15,15.4,1.85,.68);use('mlsit','Bench',-15,15.4,-15,14.3,1.8,.6,.9);put('mlRope',-18.1,10.5);blk(-18.1,10.5,3.7,.36);put('mlRope',-18.1,13.9);blk(-18.1,13.9,3.7,.36);hang(2,-14.2,11.9);for(const x of [-19.8,-17.4,-15])S('mlSconce',x,z1,'n',2.05,.04);for(const x of [-21,-18,-15,-12]){S('mlSconce',x,n,'s',2.1,.04);S('mlSconce',x,6,'n',2.1,.04);}put('fern',-9.8,17.2);blk(-9.8,17.2,.7,.7);
    U.set(-hw,-1,'e').p('mlScreen',0,.46);blk(-23.4,-1,1.1,7.9);for(const x of [-18.2,-16.8,-15.4,-14,-12.6])for(const z of [-4.9,-1,2.9]){put('mlSeats',x,z,-E);blk(x,z,.62,3.25);}
    use('mlfilm','Screen one',-14,-1,-14.7,.85,.7,3.2,1.2);use('mlfilm','Front row',-18.2,-1,-18.95,-1,.7,3.2,1.2);
    // ---- Chapter One
    for(const z of [7.2,10.2,13.2,16.2])U.books(hw,z,'w',2);for(const z of [8.4,12,15.6])for(const x of [16.4,18.6]){put('scLibshelf',x,z,E);blk(x,z,.62,1.85);}use('mlbook','Shelves',17.5,12,17.5,13.4,2.8,1.8,1.6);
    put('mlBooks',12.6,14.6);blk(12.6,14.6,1.45,1.45);use('mlbook','New titles',12.6,14.6,12.6,13.3,1.4,1.4,1.1);put('mlTill',12.6,6.3);blk(12.6,6.3,2.35,.82);use('mlbook','Till',12.6,6.3,12.6,7.5,2.3,.8,1.5);put('xRug',21.2,8.6,E);for(const [x,z,y] of [[21.6,7.4,.2],[20.9,9.8,2.7]]){put('xArm',x,z,y);blk(x,z,.95,.95);}use('mlread','Reading chair',20.9,9.8,20.9,8.5,1,1,1);
    for(const x of [16.3,19.3])wall('mlBookwall',x,5,'s',2.95,1.2);wall('mlBookwall',11.8,z1,'n',2.95,1.2);use('mlbook','The wall of books',16.3,5.3,16.3,6.9,2.9,.6,3);hang(1,12.6,12.9);
    // ---- Hearth & Home: rooms set out as they would be at home
    for(const x of [12.4,15,17.6,20.2])wall('mlHomeShelf',x,n,'s',2.44,.4);use('mlhome','Lamps and vases',15,-7.7,15,-6.7,5,.5,2.1);put('xRug',19.8,-.7);put('sofa3',19.8,.9,PI);blk(19.8,.9,2.65,1);put('mtable2',19.8,-.8);blk(19.8,-.8,1.2,.8);put('cvase1',19.9,-.8,0,.4);for(const s of [-1,1]){put('xArm',19.8+s*.8,-2.4,-s*.14);blk(19.8+s*.8,-2.4,.95,.95);}
    use('mlsit','Show sofa',19.8,.9,17.9,.9,2.6,1,.9);put('mlTill',13,3.8,PI);blk(13,3.8,2.35,.82);use('mlhome','Till',13,3.8,13,2.6,2.3,.8,1.5);U.dining(20.4,3.4,'x',{pend:false});hang(1,20.4,3.4);put('xRug',14.6,-2.4);put('bedQ',14.6,-3.4);blk(14.6,-3.4,2.1,2.7);for(const q of [-1,1]){put('night',14.6+q*1.41,-4.46);put('alamp',14.6+q*1.41,-4.48,0,.58);blk(14.6+q*1.41,-4.5,.6,.55);}use('mlhome','Beds and bedding',14.6,-3.4,14.6,-1.6,2.1,2.7,1);U.console(hw,-5.4,'w');put('calathea',9.75,4.3);blk(9.75,4.3,.7,.7);}
  const lost=[],flights=ESC.at.map(e=>({x:e.x,z:ESC.z,dir:'n',w:ESC.w,to:1,steps:ESC.steps,run:ESC.run/ESC.steps,rail:'none',bare:true}));
  const floors=[[G,0,g,go,flights],[U,Y2,u,uo,[]]].map(([F,y,rooms,op,stairs])=>{const q=walls(rooms,op);lost.push(...q.lost);return {y,h:H,rooms,walls:q.walls,stairs,items:F.items,blocks:F.blocks,uses:F.uses};});
  // the balustrade opens where the escalators land
  for(const w of floors[1].walls)if(w.rail&&Math.abs(w.a[1]-v0)<.01&&Math.abs(w.b[1]-v0)<.01)w.open=[{at:-w.a[0],w:3.44,kind:'pass'}];
  g.find(q=>q.id==='court').well=[-vx,v0,vx,v1];
  floors[1].over=[{key:'mlVault',y:-.96,x:0,z:(v0+v1)/2}];   // the glass roof over the court (its opening is this one's size: b_vault X, Y)
  return {name:'mall',title:'Westgate Mall',cell:.25,escalators:true,floors,lost,spawn:[0,z1-1.3,0],door:[0,z1-.1,0,0,-.9]};}
