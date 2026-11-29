import { PMTiles } from 'pmtiles';
import fs from 'fs';
const p = new PMTiles('https://build.protomaps.com/20261127.pmtiles');
const W=-77.56,E=-77.02,S=38.58,N=39.08; // Fairfax County + margin
function tx(lon,z){return Math.floor((lon+180)/360*2**z);}
function ty(lat,z){const r=lat*Math.PI/180;return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z);}
const out={}; let total=0, count=0;
const jobs=[];
for(let z=0;z<=14;z++){for(let x=tx(W,z);x<=tx(E,z);x++)for(let y=ty(N,z);y<=ty(S,z);y++)jobs.push([z,x,y]);}
console.log('tiles',jobs.length);
fs.mkdirSync('raw',{recursive:true});
let i=0;
async function worker(){while(i<jobs.length){const [z,x,y]=jobs[i++];const r=await p.getZxy(z,x,y);if(r){fs.writeFileSync(`raw/${z}_${x}_${y}.pbf`,Buffer.from(r.data));total+=r.data.byteLength;count++;}}}
await Promise.all(Array.from({length:12},worker));
console.log(count,(total/1e6).toFixed(1)+'MB');
