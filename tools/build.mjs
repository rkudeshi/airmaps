import fs from 'fs';
const css = fs.readFileSync('mlgl.css','utf8');
fs.writeFileSync('out/index.html', fs.readFileSync('src.html','utf8').replace('/*MAPLIBRE_CSS*/', () => css));
