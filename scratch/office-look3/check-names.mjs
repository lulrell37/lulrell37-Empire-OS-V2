// node check-names.mjs : every name the game's code uses is declared somewhere it can be seen from (the bundler doesn't say: the page just stops
// while loading). Run by js-build.mjs. Scopes are read off the syntax tree (acorn).
import fs from 'fs';import {createRequire} from 'module';
let acorn=null;for(const p of ['./node_modules/acorn','/home/runner/workspace/node_modules/acorn'])try{acorn=createRequire(import.meta.url)(p);break;}catch{}
const G=new Set([...Object.getOwnPropertyNames(globalThis),...('__HAIR_WORKER window document location navigator localStorage sessionStorage self addEventListener removeEventListener dispatchEvent requestAnimationFrame cancelAnimationFrame matchMedia innerWidth innerHeight devicePixelRatio screen history alert confirm prompt parent top open close getComputedStyle Image Audio AudioContext webkitAudioContext OfflineAudioContext MediaRecorder SpeechSynthesisUtterance speechSynthesis Worker OffscreenCanvas ImageData ImageBitmap createImageBitmap HTMLElement HTMLCanvasElement HTMLImageElement HTMLVideoElement HTMLInputElement Element Node Path2D FontFace FileReader File DOMParser XMLHttpRequest IntersectionObserver ResizeObserver MutationObserver PointerEvent KeyboardEvent MouseEvent TouchEvent Touch WebGLRenderingContext WebGL2RenderingContext VideoFrame ImageDecoder indexedDB caches CSS importScripts arguments undefined NaN Infinity process requestIdleCallback cancelIdleCallback focus blur scrollTo webkitSpeechRecognition SpeechRecognition CustomEvent StorageEvent getSelection').split(' ')]);
const pat=(p,add)=>{if(!p)return;if(p.type==='Identifier')add(p.name);else if(p.type==='ObjectPattern')p.properties.forEach(q=>pat(q.type==='RestElement'?q.argument:q.value,add));else if(p.type==='ArrayPattern')p.elements.forEach(q=>pat(q,add));else if(p.type==='AssignmentPattern')pat(p.left,add);else if(p.type==='RestElement')pat(p.argument,add);};
const kids=n=>Object.entries(n).filter(([k])=>k!=='type'&&k!=='start'&&k!=='end').flatMap(([k,v])=>Array.isArray(v)?v.filter(q=>q&&q.type):v&&v.type?[v]:[]);
export function undeclared(src){const T=acorn.parse(src,{ecmaVersion:'latest',sourceType:'module'}),bad=[];
  const fn=n=>/Function/.test(n.type),hoist=(n,S)=>{for(const c of kids(n)){if(c.type==='VariableDeclaration'&&c.kind==='var')c.declarations.forEach(d=>pat(d.id,x=>S.add(x)));if(!fn(c))hoist(c,S);}};
  const block=(n,S)=>{for(let c of kids(n)){if(/^Export(Named|Default)/.test(c.type)&&c.declaration)c=c.declaration;if(c.type==='VariableDeclaration')c.declarations.forEach(d=>pat(d.id,x=>S.add(x)));else if((c.type==='FunctionDeclaration'||c.type==='ClassDeclaration')&&c.id)S.add(c.id.name);else if(c.type==='ImportDeclaration')c.specifiers.forEach(s=>S.add(s.local.name));}};
  const go=(n,C)=>{if(!n)return;let D=C;const t=n.type;
    if(t==='Program'||t==='BlockStatement'||t==='StaticBlock'||/^For/.test(t)||t==='SwitchCase'||t==='SwitchStatement'){const S=new Set();block(n,S);if(t==='SwitchStatement')n.cases.forEach(c=>block(c,S));if(t==='Program')hoist(n,S);D=[S,C];}
    if(fn(n)){const S=new Set(['arguments']);if(n.id)S.add(n.id.name);n.params.forEach(p=>pat(p,x=>S.add(x)));hoist(n,S);D=[S,C];}
    if(/^Class/.test(t)&&n.id)D=[new Set([n.id.name]),C];
    if(t==='CatchClause'){const S=new Set();pat(n.param,x=>S.add(x));D=[S,C];}
    if(t==='Identifier'){for(let c=C;c;c=c[1])if(c[0].has(n.name))return;if(!G.has(n.name))bad.push([n.name,src.slice(0,n.start).split('\n').length]);return;}
    if(t==='UnaryExpression'&&n.operator==='typeof'&&n.argument.type==='Identifier')return;
    if(t==='MemberExpression'){go(n.object,D);if(n.computed)go(n.property,D);return;}
    if(t==='Property'||t==='MethodDefinition'||t==='PropertyDefinition'){if(n.computed)go(n.key,D);go(n.value,D);return;}
    if(/^(Labeled|Break|Continue)Statement$/.test(t)){go(n.body,D);return;}if(/^Import/.test(t)&&t!=='ImportExpression'||t==='MetaProperty'||t==='ExportAllDeclaration')return;if(t==='ExportNamedDeclaration'){if(n.declaration)go(n.declaration,D);return;}
    for(const c of kids(n))go(c,D);};
  go(T,null);return bad;}
export function checkNames(dir='src'){if(!acorn){console.log('check-names: no parser here, skipped');return 0;}let n=0;for(const f of fs.readdirSync(dir).filter(f=>/\.js$/.test(f)))for(const [x,l] of undeclared(fs.readFileSync(dir+'/'+f,'utf8'))){console.log(`UNDECLARED ${dir}/${f}:${l} ${x}`);n++;}return n;}
if(process.argv[1]&&process.argv[1].endsWith('check-names.mjs')){const n=checkNames();console.log(n?n+' undeclared':'every name is declared');process.exit(n?1:0);}
