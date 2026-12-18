// Stitches src/ into the single-file app: node build.js
const fs=require('fs'),path=require('path');
const r=f=>fs.readFileSync(path.join(__dirname,'src',f),'utf8');
let html=r('index.template.html');
html=html.replace('{{CSS}}',()=>r('base.css')+'\n'+r('styles.css'))
 .replace('{{DATA}}',()=>'<script id="embedded-catalogue" type="application/json">'+r('catalogue.json').trim()+'</script>')
 .replace('{{JS}}',()=>r('stacks-map.js')+'\n'+r('stacks.js')+'\n'+r('app.js'));
fs.writeFileSync(path.join(__dirname,'The Reading Grove.html'),html);
console.log('built',(html.length/1024).toFixed(0)+'KB');
