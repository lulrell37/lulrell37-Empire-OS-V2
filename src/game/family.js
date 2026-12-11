// Family trees (Mr. Burrus, 2026-12-11): every character has relatives and a tree you can view. Only what he told us is
// here; anyone he has not given a family shows "no family on record yet" instead of an invented one.
// Edges: [a, relation, b] reads "a is the <relation> of b".
export const EDGES=[
  ['dion','husband','elisa'],['dion','husband','dina'],           // married to BOTH, all three in the mansion (his correction, 12:02 PM)
  ['dion','father','diondre'],['dina','mother','diondre'],
  ['dion','father','dino'],['dina','mother','dino'],
  ['elisa','mother','stephanie'],['dion','stepfather','stephanie'],
  ['diondre','brother','dino'],
  ['stephanie','partner','malaysia'],                              // girlfriend, living together in the big mansion
];
export const PEOPLE={
  dion:{name:'Dion',role:'Playable · rich, lives in his mansion',home:'dionMansion'},
  elisa:{name:'Elisa',role:"Dion's wife · Stephanie's mother",home:'dionMansion'},
  dina:{name:'Dina',role:"Dion's wife · mother of Diondre and Dino",home:'dionMansion'},
  diondre:{name:'Diondre',role:'Teenager · Dion and Dina\'s son',home:'dionMansion'},
  dino:{name:'Dino',role:'Young child · Dion and Dina\'s son',home:'dionMansion'},
  stephanie:{name:'S.T.E.P.H.A.N.I.E.',role:'Scientist · works in the Empire',home:'mansion'},
  malaysia:{name:'Malaysia',role:"Stephanie's girlfriend",home:'mansion'},
  burrus:{name:'Mr. Burrus',role:'Playable · you',home:'box'},
};
// for an edge [a, rel, b] ("a is the rel of b"): what b is to a
const TO_A={husband:'wife',father:'child',mother:'child',stepfather:'stepchild',brother:'brother',partner:'partner'};
export function relativesOf(id){
  const out=[];
  for(const[a,rel,b]of EDGES){
    if(a===id)out.push({id:b,relation:TO_A[rel]||rel});
    else if(b===id)out.push({id:a,relation:rel});   // a is the <rel> of me
  }
  return out.map(r=>({...r,name:(PEOPLE[r.id]||{}).name||r.id}));
}
// the tree, as plain rows a screen can draw: the person, spouses, parents, children, siblings, step relations
export function treeOf(id){
  const rel=relativesOf(id);
  const by=k=>rel.filter(r=>r.relation===k);
  const tree={id,name:(PEOPLE[id]||{}).name||id,spouses:[...by('wife'),...by('husband'),...by('partner')],
    parents:[...by('father'),...by('mother'),...by('stepfather')],children:[...by('child'),...by('stepchild')],siblings:[...by('brother'),...by('sister')],known:rel.length>0};
  tree.text=tree.known?[
    tree.spouses.length&&'Partners: '+tree.spouses.map(r=>r.name).join(', '),tree.parents.length&&'Parents: '+tree.parents.map(r=>r.name).join(', '),
    tree.children.length&&'Children: '+tree.children.map(r=>r.name).join(', '),tree.siblings.length&&'Siblings: '+tree.siblings.map(r=>r.name).join(', '),
  ].filter(Boolean).join('\n'):'No family on record yet.';
  return tree;
}
