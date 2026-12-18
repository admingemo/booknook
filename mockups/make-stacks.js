const fs=require('fs'),path=require('path');
const {STACKS,map,books,lab}=require('./stacks.js');
const names=Object.keys(STACKS);
// statuses from Georgia's own screenshots (the seed file only has 1 Finished), so the stickers have something to show
const DEMO={'A Court of Thorns and Roses':['Finished'],'A Psalm for the Wild-Built':['Finished'],'Atomic Habits':['Finished'],'Braiding Sweetgrass':['Finished'],'The Light Eaters':['Finished'],'All We Can Save':['TBR','Soon'],'Artificial Intelligence: A Guide for Thinking Humans':['TBR','Later'],'Station Eternity':['Reading']};
const hits=b=>{const h={};b.tags.forEach(t=>{const s=map[t];if(s)h[s]=(h[s]||0)+1});return h};
const out=names.map(n=>({n,filed:[],cross:[],tags:{}}));const by=Object.fromEntries(out.map(o=>[o.n,o]));
books.forEach(b=>{const h=hits(b),e=Object.entries(h);if(!e.length)return;const first=map[b.tags[0]];
 e.sort((x,y)=>y[1]-x[1]||(y[0]===first)-(x[0]===first));
 e.forEach(([s],i)=>{const o=by[s];const rec={t:b.t,a:b.a.split(';')[0],tags:b.tags.filter(t=>map[t]===s),allTags:b.tags,s:DEMO[b.t]?DEMO[b.t][0]:b.s,h:DEMO[b.t]?DEMO[b.t][1]||'':'',why:b.why,src:b.src,type:b.type,home:e[0][0]};(i===0?o.filed:o.cross).push(rec);rec.tags.forEach(t=>o.tags[t]=(o.tags[t]||0)+1)})});
out.forEach(o=>{o.tagList=Object.entries(o.tags).sort((a,b)=>b[1]-a[1]).map(([t,c])=>({t,c}));delete o.tags;o.filed.sort((a,b)=>a.t.localeCompare(b.t));o.cross.sort((a,b)=>a.t.localeCompare(b.t))});
out.sort((a,b)=>b.filed.length-a.filed.length);
const allTags=Object.keys(map).map(t=>({t,stack:map[t]}));
const data={stacks:out,allTags,total:books.length,tagCount:Object.keys(map).length};
fs.writeFileSync(path.join(__dirname,'the-stacks.html'),fs.readFileSync(path.join(__dirname,'stacks-template.html'),'utf8').replace('/*DATA*/null',()=>JSON.stringify(data)));
console.log('ok',out.map(o=>o.n+':'+o.filed.length+'+'+o.cross.length).join(' | '));
// second output: the vertical library-aisle mockup
const codes=['FMF','SOC','SFT','AIT','CLN','WMH','REL','WRC'];
data.stacks.forEach((s,i)=>s.code=codes[i]||('S'+i));
if(fs.existsSync(path.join(__dirname,'aisle-template.html')))
 fs.writeFileSync(path.join(__dirname,'the-stacks-aisle.html'),fs.readFileSync(path.join(__dirname,'aisle-template.html'),'utf8').replace('/*DATA*/null',()=>JSON.stringify(data)));
