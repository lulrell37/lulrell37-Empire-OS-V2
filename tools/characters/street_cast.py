# The people of the street (owner, 2026-12-25: "the most realism"): every passer-by used to be one face in one skin photo tinted darker.
# Seventeen people of their own instead: age, build, face, skin photographed for them, hair, clothes. python3 tools/characters/street_cast.py
# writes them into characters.json; build with .tools/game-checks/build-people.sh <id> ..., then pack-crowd.mjs <id> ... for the far copy.
import json,os
P=os.path.join(os.path.dirname(os.path.abspath(__file__)),'characters.json')
def face(**k):
    o={}
    for n,w in k.items():
        n=n.replace('__','/').replace('_','-')
        if n.split('/')[0] in('cheek','eyes'):
            a,b=n.split('/')
            for s in'lr':o[f'{a}/{s}-{b}']=w
        else:o[n]=w
    return o
def who(note,skin,hair,clothes,m,f,eyes='brown',color=None,brow=(.05,.035,.03),brows='eyebrow001',height=1.0,rough=.62,tint=None):
    d=dict(photo=None,who='street',name='Street: '+note.split(',')[0],note=note,macro=m,targets=f,skin=skin,eyes=eyes,hair=hair,hairRough=rough,browTint=list(brow),brows=brows,clothes=clothes,weights='mh',folds=True,height=height)
    if color:d['hairColor']=color
    if tint:d['skinTint']=tint
    if not hair:d.pop('hair')
    return d
def M(age,mus,w,h=.6,p=.65,a=0,s=0,c=0,g=1):return dict(gender=g,age=age,muscle=mus,weight=w,height=h,proportions=p,african=a,asian=s,caucasian=c)
K=dict(bodyKeepX=.115,rough=.86)
def C(n,**k):return{'name':n,**K,**k}
def S(n,**k):return{'name':n,'rough':.55,**k}
BLK=[22,19,18];DK=[44,32,25]
CAST={
 'st_marcus':who('Marcus, about 30, short black hair, green jacket over jeans','young_african_male','short01',[C('male_casualsuit05'),S('shoes02')],M(.5,.68,.48,.68,.7,a=1),
   face(head__head_oval=.5,nose__nose_width2_incr=.4,mouth__mouth_lowerlip_volume_incr=.4,chin__chin_width_incr=.3,cheek__cheek_bones_incr=.4),color=BLK),
 'st_otis':who('Otis, mid fifties, bald, work overalls','middleage_african_male',None,[C('male_worksuit01'),S('shoes01')],M(.7,.62,.72,.6,.5,a=1),
   face(head__head_square=.6,nose__nose_width1_incr=.3,nose__nose_volume_incr=.4,cheek__cheek_volume_incr=.6,neck__neck_double_incr=.4,eyes__eye_bag_incr=.5,chin__chin_jaw_drop_incr=.3)),
 'st_ray':who('Ray, late thirties, dark blond, blue shirt and jeans','middleage_caucasian_male','short04',[C('male_casualsuit01'),S('shoes01')],M(.56,.6,.5,.7,.65,c=1),
   face(head__head_rectangular=.6,nose__nose_hump_incr=.45,nose__nose_scale_vert_incr=.3,chin__chin_cleft_incr=.5,chin__chin_height_incr=.35,forehead__forehead_temple_decr=.3),eyes='blue',color=[92,70,46],brow=(.2,.14,.09),brows='eyebrow004'),
 'st_kenji':who('Kenji, mid twenties, black hair, white T-shirt and jeans','young_asian_male','short02',[C('male_casualsuit06',recolor=[{'rect':q} for q in ([.198,.11,.3,.165],[.445,.115,.625,.205],[.73,.15,.755,.18])]),S('shoes05')],M(.44,.5,.4,.55,.65,s=1),
   face(head__head_diamond=.5,cheek__cheek_bones_incr=.5,nose__nose_point_width_decr=.3,chin__chin_triangle=.3),color=BLK,brows='eyebrow004',tint=[.97,.87,.77]),
 'st_luis':who('Luis, forties, stocky, striped shirt and jeans','middleage_caucasian_male','culturalibre_hair_02',[C('male_casualsuit03'),S('shoes03')],M(.62,.55,.78,.42,.4,a=.1,s=.25,c=.65),
   face(head__head_round=.7,nose__nose_width3_incr=.4,nose__nose_curve_convex=.4,cheek__cheek_volume_incr=.5,neck__neck_double_incr=.3,mouth__mouth_scale_horiz_incr=.3),color=[26,21,19],brows='eyebrow009',tint=[.84,.71,.6]),
 'st_walter':who('Walter, seventies, white hair, jumper and wool trousers','old_caucasian_male','short04',[C('toigo_fisherman_sweater',recolor=[{'to':[52,62,74]}]),C('toigo_wool_pants',recolor=[{'to':[78,70,60]}],waist=[.6,.53,.006]),S('shoes01')],M(.86,.38,.52,.5,.45,c=1),
   face(nose__nose_scale_vert_incr=.5,nose__nose_point_down=.4,nose__nose_width3_incr=.3,cheek__cheek_volume_decr=.4,eyes__eye_bag_incr=.4),eyes='bluegreen',color=[176,172,166],brow=(.5,.48,.46),brows='eyebrow012'),
 'st_darnell':who('Darnell, early twenties, afro, polo shirt','young_african_male','afro01',[C('namuhekam_male_polo_shirt',recolor=[{'to':[150,64,40]}]),C('toigo_wool_pants',recolor=[{'to':[54,58,68]}],waist=[.6,.53,.006]),S('shoes05')],M(.42,.46,.34,.78,.7,a=1),
   face(head__head_rectangular=.45,nose__nose_flaring_incr=.35,mouth__mouth_upperlip_volume_incr=.4,mouth__mouth_lowerlip_volume_incr=.5,cheek__cheek_bones_incr=.25),color=[24,19,17],brows='eyebrow002',rough=.9),
 'st_naomi':who('Naomi, late twenties, natural hair, tee and trousers','young_african_female','afro01',[C('toigo_basic_tucked_t-shirt',recolor=[{'to':[196,150,58]}]),C('toigo_wool_pants',recolor=[{'to':[46,50,66]}]),S('toigo_flats',recolor=[{'to':[30,26,25]}])],M(.48,.42,.46,.5,.7,a=1,g=0),
   face(head__head_oval=.5,cheek__cheek_bones_incr=.4,mouth__mouth_lowerlip_volume_incr=.4,eyes__eye_scale_incr=.2,nose__nose_width2_decr=.2),color=[34,24,20],brows='eyebrow010',rough=.9),
 'st_mei':who('Mei, thirties, black bob, jumper and trousers','young_asian_female','toigo_blunt_bob',[C('toigo_fisherman_sweater',recolor=[{'to':[186,176,160]}]),C('toigo_wool_pants',recolor=[{'to':[38,38,42]}],waist=[.6,.53,.006]),S('toigo_ballet_flats')],M(.5,.36,.38,.38,.6,s=1,g=0),
   face(head__head_round=.35,cheek__cheek_bones_incr=.4,nose__nose_scale_vert_decr=.3,chin__chin_width_decr=.4),color=BLK,brows='eyebrow010',rough=.5,tint=[.97,.88,.79]),
 'st_claire':who('Claire, forties, chestnut bob, blouse and skirt','middleage_caucasian_female','toigo_inverted_bob',[C('female_elegantsuit01',recolor=[{'to':[104,112,112],'contrast':.75}]),S('toigo_flats',recolor=[{'to':[34,26,24]}])],M(.62,.4,.5,.6,.6,c=1,g=0),
   face(head__head_rectangular=.35,nose__nose_hump_incr=.3,nose__nose_point_up=.2,chin__chin_height_incr=.2,cheek__cheek_bones_incr=.3,mouth__mouth_scale_horiz_incr=.2),eyes='green',color=[84,48,30],brow=(.16,.09,.06),brows='eyebrow005',rough=.5),
 'st_gloria':who('Gloria, late sixties, short silver afro, skirt suit','old_african_female','afro01',[C('toigo_female_suit',recolor=[{'grey':150,'to':[62,34,48],'contrast':.6,'sat':.2}]),S('toigo_flats',recolor=[{'to':[40,24,30]}])],M(.82,.36,.7,.4,.4,a=1,g=0),
   face(head__head_round=.5,cheek__cheek_volume_incr=.5,nose__nose_width2_incr=.3,neck__neck_double_incr=.3,eyes__eye_bag_incr=.3),color=[128,124,120],brow=(.2,.18,.17),brows='eyebrow003',rough=.9,tint=[.8,.92,.95]),
 'st_hannah':who('Hannah, mid twenties, blonde ponytail, out for a run','young_caucasian_female2','ponytail01',[C('female_sportsuit01',recolor=[{'from':[44,92,170],'tol':80,'to':[52,112,104]}]),S('shoes05')],M(.44,.62,.36,.62,.75,c=1,g=0),
   face(head__head_oval=.4,nose__nose_point_up=.35,nose__nose_scale_horiz_decr=.3,cheek__cheek_volume_incr=.2,chin__chin_width_decr=.2),eyes='blue',color=[128,94,58],brow=(.42,.29,.17),brows='eyebrow008',rough=.5),
 'st_imani':who('Imani, thirties, bun, plain shift dress','young_african_female','rehmanpolanski_hair_bun_brown',[C('toigo_shift_dress',recolor=[{'to':[30,96,92]}]),S('toigo_ballet_flats')],M(.54,.4,.62,.55,.65,a=.8,c=.2,g=0),
   face(head__head_diamond=.3,cheek__cheek_bones_incr=.5,mouth__mouth_upperlip_volume_incr=.3,nose__nose_width3_incr=.2,eyes__eye_corner2_up=.3),color=[30,22,20],brows='eyebrow011',rough=.6),
 'st_rosa':who('Rosa, fifties, dark bob, trouser suit','middleage_asian_female','toigo_curled_under_bob',[C('toigo_female_suit_2',recolor=[{'from':[200,40,200],'tol':140,'to':[44,60,92]}]),S('toigo_flats',recolor=[{'to':[28,26,28]}])],M(.68,.36,.62,.35,.5,s=.6,c=.4,g=0),
   face(head__head_square=.3,cheek__cheek_volume_incr=.35,nose__nose_width2_incr=.25,mouth__mouth_scale_horiz_incr=.2,eyes__eye_bag_incr=.3),color=[36,26,23],brows='eyebrow001',rough=.5,tint=[.95,.85,.75]),
 'st_james':who('James, late forties, close-cut grey hair, charcoal suit and tie','middleage_african_male','short01',[C('toigo_male_suit_tie_and_jacket'),S('shoes03')],M(.64,.6,.56,.68,.65,a=1),
   face(head__head_oval=.4,cheek__cheek_volume_decr=.3,nose__nose_width1_incr=.3,chin__chin_height_incr=.3,mouth__mouth_laugh_lines_in=.3),color=[70,68,66],brow=(.09,.08,.08),brows='eyebrow009'),
 'st_arjun':who('Arjun, thirties, black hair, navy double-breasted suit','young_caucasian_male','short01',[C('toigo_male_double-breasted_suit'),S('shoes01')],M(.52,.48,.46,.55,.6,s=.35,c=.65),
   face(head__head_rectangular=.35,nose__nose_hump_incr=.3,nose__nose_point_width_incr=.3,eyes__eye_scale_incr=.2,cheek__cheek_bones_incr=.2),color=BLK,brows='eyebrow009',tint=[.6,.46,.36]),
 'st_cruz':who('Cruz, thirties, police officer, uniform shirt and trousers','young_caucasian_male2','short04',[C('namuhekam_male_polo_shirt',recolor=[{'to':[34,44,66]}]),C('toigo_wool_pants',recolor=[{'to':[24,28,40]}],waist=[.6,.53,.006]),S('shoes03')],M(.54,.78,.5,.68,.75,a=.1,s=.15,c=.75),
   face(head__head_square=.5,chin__chin_width_incr=.4,chin__chin_jaw_drop_incr=.2,nose__nose_width3_incr=.2),color=[24,20,18],brows='eyebrow004',tint=[.8,.67,.56]),
}
for v in CAST.values():v['targets']={k:w for k,w in v['targets'].items() if w}
if __name__=='__main__':
    d=json.load(open(P));d.update(CAST);s=json.dumps(d,indent=1,ensure_ascii=False);open(P,'w').write(s);print(len(d),'people')
