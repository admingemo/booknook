// node mockups/make.js  -> mockups/research-shelves.html (uses real catalogue counts)
const fs=require('fs'),path=require('path');
const cat=JSON.parse(fs.readFileSync(path.join(__dirname,'../src/catalogue.json'),'utf8')).books;
const alias={'myth':'mythology','artificial intelligence':'ai','problem-solving':'problem solving','peat':'peatlands'},special={ai:'AI',stem:'STEM'};
const label=t=>{const k=alias[t.toLowerCase()]||t.toLowerCase();return special[k]||k[0].toUpperCase()+k.slice(1)};
const m={};cat.forEach(b=>{if(b.Status==='Not for me')return;new Set(String(b.Themes||'').split(';').map(s=>s.trim()).filter(Boolean).map(label)).forEach(t=>{(m[t]=m[t]||[]).push(b)})});
const tags=Object.entries(m).map(([n,bs])=>({n,count:bs.length,books:bs.slice(0,9).map(b=>({t:b.Title,a:b.Author||'',s:b.Status}))})).sort((a,b)=>b.count-a.count);
const data={tags:tags.slice(0,28),rest:tags.slice(28).length,restBooks:tags.slice(28).reduce((s,t)=>s+t.count,0),total:cat.length,all:tags.length};
const tpl=fs.readFileSync(path.join(__dirname,'template.html'),'utf8');
fs.writeFileSync(path.join(__dirname,'research-shelves.html'),tpl.replace('/*DATA*/null',()=>JSON.stringify(data)));
console.log('ok',data.tags.length,'of',data.all);
