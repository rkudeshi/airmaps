// Writes ../index.html from src.html, inlining MapLibre's stylesheet.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const css = fs.readFileSync(path.join(here, 'maplibre-gl.css'), 'utf8');
const body = fs.readFileSync(path.join(here, 'src.html'), 'utf8').replace('/*MAPLIBRE_CSS*/', () => css);
const head = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
  '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}[hidden]{display:none!important}</style></head><body>';
fs.writeFileSync(path.join(here, '..', 'index.html'), head + body + '</body></html>');
console.log('wrote index.html');
