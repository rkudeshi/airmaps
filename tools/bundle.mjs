import fs from 'fs'; import zlib from 'zlib';
const groups={};
for(const f of fs.readdirSync('raw')){const [z,x,y]=f.replace('.pbf','').split('_').map(Number);
 const key = z<12 ? 'low' : `${x>>(z-12)}_${y>>(z-12)}`; (groups[key]??=[]).push([`${z}/${x}/${y}`,fs.readFileSync('raw/'+f)]);}
fs.rmSync('out',{recursive:true,force:true}); fs.mkdirSync('out/tiles',{recursive:true});
let tot=0;
for(const [k,list] of Object.entries(groups)){const idx={};let off=0;for(const [id,b] of list){idx[id]=[off,b.length];off+=b.length;}
 const j=Buffer.from(JSON.stringify(idx));const head=Buffer.alloc(4);head.writeUInt32LE(j.length);
 const gz=zlib.gzipSync(Buffer.concat([head,j,...list.map(l=>l[1])]),{level:9});fs.writeFileSync(`out/tiles/${k}.bin`,gz);tot+=gz.length;}
console.log(Object.keys(groups).length,'bundles',(tot/1e6).toFixed(1)+'MB'); 
const sizes=fs.readdirSync('out/tiles').map(f=>fs.statSync('out/tiles/'+f).size);console.log('max',Math.max(...sizes));
