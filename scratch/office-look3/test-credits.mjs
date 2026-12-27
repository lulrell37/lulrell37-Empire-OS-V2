// every real car in the game names the maker of the model it started from
import {readFileSync} from 'fs';import {CAR_CREDITS,creditsHtml} from './src/credits.js';
const cat=JSON.parse(readFileSync('../../assets/models/vehicles/catalog.json','utf8')),names=new Set(CAR_CREDITS.map(c=>c[0])),miss=Object.entries(cat).filter(([,d])=>d.real&&!names.has(`${d.maker} ${d.name}`)).map(([k])=>k);
const html=creditsHtml(),ok=!miss.length&&CAR_CREDITS.every(c=>html.includes(c[1])&&html.includes(c[2])&&/^[0-9a-f]{32}$/.test(c[2]));
console.log(ok?'ok   every real car has its credit':'FAIL no credit for '+miss.join());process.exit(ok?0:1);
