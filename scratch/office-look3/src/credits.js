// The makers of the openly licensed models our cars started from (CC BY 4.0: use and change allowed, the maker named). Shown in the phone's
// Settings › Credits. Written from tools/vehicles/real_specs.py; a new car adds its line here (test-credits.mjs fails without it).
export const CAR_CREDITS=[
  ["Halden Kaiser RS","stefrolland",'981462d1149b48628fc3d8d993a3f959'],
  ["Halden K3 Evo","Lexyc16",'8fa21fe97a6042a2a09e0b09fd546b91'],
  ["Halden Neun T","Lexyc16",'de1ffd344c41481892511f7fd332c136'],
  ["Corsario Rosso 12","Lexyc16",'82b38bec977044be82822ce598abafc6'],
  ["Corsario Tempesta","Lexyc16",'d76b94884432422b966d1a7f8815afb5'],
  ["Kitsune Pepper R","Lexyc16",'9482f251f9c34a6e91d7777db5934cfc'],
  ["Kitsune Mirage","Lexyc16",'d51fcd44b74f4daf8012c41e0400c041'],
  ["Kitsune Raijin","Lexyc16",'ff8fb2251dfa4bb9979e7022c5a6666c'],
  ["Regent Sovereign","kurojishi",'1f614e803fc24946b83bdc2dd9926d62'],
  ["Brawn Metro","Mac CGI",'35a1d4c543174abab8ae05a49612bdd3'],
  ["Brawn Montclair SS","loadversus",'77070028e72641dea7b0f903b15e25ac'],
  ["Brawn Mainstay","Neakster",'30705ef951a64da9bedd426d0d3aab70'],
  ["Kitsune Pico","tiedtke",'b9604dd71c6546ec842702682019492a'],
  ["Halden K3 S","Martin Trafas",'762b90efd3dc413cb61c3e3c8097b8ac'],
  ["Brawn Mako","Martin Trafas",'2b509d1bce104224b147c81757f6f43a'],
  ["Kitsune Hachi 86","Martin Trafas",'80854ba302034431b517f523db328129'],
  ["Halden Senator E","Peter_D",'119c5e10733142b197aa53b86f6aeb04'],
  ["Kitsune Civitas","Aldios",'ff844e296f214e709c0d0691d031c68b'],
  ["Regent Consul","3DDomino",'b2513829cdf4410daf821ade477e657c'],
  ["Ridgeline Summit","3DDomino",'4edbe2e7fd0143b8a155c953d8f4956d'],
  ["Kitsune Vireo","Artem P",'72f36689982a4066b4382a7c2b5ecaa4'],
  ["Regent Eldora Brougham","scorpion81",'e0bbaf9283b2413a8dae9b991fe121ff'],
  ["Ridgeline Homestead 66","Raphael Baget",'0a2ae2eea2cf4073a843ee7a381c74af'],
  ["Brawn Vandal SC","_the.render.box_",'c3be292e50774be98bac9de749579d80'],
  ["Brawn Marauder 427","Artem P",'915d29c2e6af4ef8a48a93337835f3c8'],
  ["Corsario Vento","Artem P",'ff0eb2242d0e42eb8b7034b4db639e56'],
  ["Kitsune Ronin GT-X","Martin Trafas",'1a950b81ee274a0eb8014bd84ba047f5'],
];
const by=()=>{const m=new Map();for(const c of CAR_CREDITS){if(!m.has(c[1]))m.set(c[1],[]);m.get(c[1]).push(c);}return m;};
export const creditsHtml=()=>'<div class="note">Our cars are our own designs, built over 3D models shared by these makers. Each was changed: name, badge, plate, wheels, lamps and trim.</div>'+
  [...by()].map(([who,L])=>`<div class="row" style="display:block"><b>${who}</b><div class="note" style="margin:2px 0 0">${L.map(([n,,id])=>`<a href="https://sketchfab.com/3d-models/${id}" target="_blank" rel="noopener" style="color:inherit">${n}</a>`).join(' · ')}</div></div>`).join('')+
  '<div class="note">Used under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener" style="color:inherit">Creative Commons Attribution 4.0</a>. The makers do not endorse this game.</div>';
