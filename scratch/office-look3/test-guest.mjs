// node test-guest.mjs : who is a visitor, whose save they get, and which devices run the full city (guest.js, full.js, life.js, sim.js)
import {build} from 'esbuild';import assert from 'assert';import fs from 'fs';import os from 'os';import path from 'path';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'guest-'));let n=0;
async function load(href,ls={}){globalThis.location=new URL(href);globalThis.localStorage={d:{...ls},getItem(k){return this.d[k]??null;},setItem(k,v){this.d[k]=String(v);},removeItem(k){delete this.d[k];}};
  const out=path.join(dir,++n+'.mjs');await build({stdin:{contents:"export {Life} from './src/life.js';export {FULL,isComputer} from './src/full.js';export {REACH} from './src/reach.js';export {CIRCLE} from './src/centre.js';export {PLACES} from './src/areas.js';",resolveDir:process.cwd()},bundle:true,format:'esm',outfile:out,logLevel:'silent'});return import(out);}
const api=(linked,get)=>({linked,token:linked?'k':'',get,put:async()=>({})});
const S='https://city.example/city/',his=JSON.stringify({player:'tarell',savedAt:5,money:{pocket:77}});
{const {Life}=await load(S,{'empire-city-life':his});const l=new Life(api(false));await l.load();assert(l.guest);assert.equal(l.s.money.pocket,0);l.s.player='x';await l.save(true);assert.equal(localStorage.d['empire-city-life'],his);assert(localStorage.d['empire-city-life:guest']);}
{const {Life}=await load(S,{'empire-city-life':his});const a=api(true,async()=>{throw new Error('unauthorized');}),l=new Life(a);await l.load();assert(l.guest);assert.equal(a.token,'');}
{const {Life}=await load(S,{'empire-city-life':his});const l=new Life(api(true,async()=>({state:{player:'tarell',savedAt:9,money:{pocket:88}}})));await l.load();assert(!l.guest);assert.equal(l.s.money.pocket,88);}
{const {Life}=await load(S,{'empire-city-life':his});const l=new Life(api(true,async()=>{throw new Error('The server took too long.');}));await l.load();assert(!l.guest);assert.equal(l.s.money.pocket,77);assert.equal(l.serverOk,false);}
{const {Life}=await load('http://localhost/city/');const l=new Life(api(false));await l.load();assert(!l.guest);}
// signing in on a computer where a new game was already started: his own save opens, the new one is put aside, and can be swapped back and forth
const real={player:'tarell',savedAt:100,rel:{},sim:{lastTick:50,cash:{tarell:9000},bank:{},property:[{kind:'a',owners:['tarell']}]}},fresh1={player:'tarell',savedAt:900,sim:{lastTick:900,cash:{tarell:500},bank:{},property:[]}};
{const {Life}=await load(S,{'empire-city-life':JSON.stringify(fresh1)});let srv=structuredClone(real);const a={...api(true,async()=>({state:structuredClone(srv)})),put:async(p,b)=>{srv=structuredClone(b.state);}};let l=new Life(a);await l.load();assert.equal(l.s.sim.cash.tarell,9000);
  assert.equal(l.kept().cash,500);assert.equal(l.now().homes,1);await l.save(true);assert.equal(srv.sim.cash.tarell,9000);await l.bringBack();await l.save(true);assert.equal(srv.sim.cash.tarell,500,'a save after the swap must not undo it');
  l=new Life(a);await l.load();assert.equal(l.s.sim.cash.tarell,500);assert.equal(l.kept().cash,9000);await l.bringBack();l=new Life(a);await l.load();assert.equal(l.s.sim.cash.tarell,9000);}
// a device with nothing on it: the blank game the page starts with is never joined into his (sim.js mergeSim takes the newest tick)
{const {Life}=await load(S);let puts=0;const l=new Life({...api(true,async()=>({state:structuredClone(real)})),put:async()=>{puts++;}});l.s.sim={lastTick:9e15,cash:{tarell:500}};l.addJoiner(o=>{if(o.sim&&o.sim.lastTick>l.s.sim.lastTick)l.s.sim=o.sim;});await l.load();assert.equal(l.s.sim.cash.tarell,9000);}
// and when the server does not answer on a new device, nothing of it goes up
{const {Life}=await load(S);let puts=0,up=false,rel=0;location.reload=()=>{rel++;};const l=new Life({...api(true,async()=>{if(!up)throw new Error('The server took too long.');return {state:structuredClone(real)};}),put:async()=>{puts++;}});await l.load();await l.save(true);up=true;await l.save(true);await l.save(true);assert.deepEqual([puts,rel],[0,1]);}
// a device that has been in step with the server before still keeps what it did while the line was down
{const {Life}=await load(S,{'empire-city-life':JSON.stringify(fresh1),'empire-city-synced':'1'});const l=new Life(api(true,async()=>({state:structuredClone(real)})));await l.load();assert.equal(l.s.sim.cash.tarell,500);assert.equal(l.kept(),null);}
for(const [q,r,c,p] of [['?all=1',0,300,Infinity],['?all=0',30,22,300],['?q=low',30,22,300],['?q=low&all=1',0,300,Infinity]]){const m=await load(S+q);assert.deepEqual([m.REACH,m.CIRCLE,m.PLACES],[r,c,p],q);}
{const {isComputer:c}=await load(S);const W='Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140',M='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';assert(c({userAgent:W,maxTouchPoints:10}));assert(c({userAgent:M,maxTouchPoints:0}));assert(!c({userAgent:M,maxTouchPoints:5}));assert(!c({userAgent:'Mozilla/5.0 (Linux; Android 16; SM-X910) Chrome/140'}));assert(!c({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) Mobile'}));}
fs.rmSync(dir,{recursive:true});console.log('test-guest: all right');
