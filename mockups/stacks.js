// Proposed "Stacks": every theme tag belongs to one parent stack; each book is FILED under one stack, cross-listed under the others its tags touch.
const fs=require('fs'),path=require('path');
const cat=JSON.parse(fs.readFileSync(path.join(__dirname,'../src/catalogue.json'),'utf8')).books;
const alias={myth:'mythology','artificial intelligence':'ai','problem-solving':'problem solving',peat:'peatlands'},sp={ai:'AI',stem:'STEM',okrs:'OKRs'};
const lab=t=>{const k=alias[t.toLowerCase()]||t.toLowerCase();return sp[k]||k[0].toUpperCase()+k.slice(1)};
const STACKS={
 'Work, Money & Habits':'entrepreneurship,sales,marketing,money mindset,personal finance,saving,wealth mindset,business,business operations,business fable,copywriting,brand strategy,operations,management,leadership,strategy,organizational strategy,okrs,delegation,careers,career,mentorship,finance fable,abundance,ambition,capitalism,habits,productivity,focus,personal growth,self-development,problem solving,goals,prioritization,planning,consistency,incremental progress,personal effectiveness,multipotentiality,purpose,resilience,investigation',
 'Society, Power & History':'power,governance,commons,politics,authoritarianism,capitalism,labor,extraction,resistance,economics,activism,collective governance,gift economies,journalism,inequality,china,social change,equality,inclusion,justice,marginalization,society,gender,community,cooperative living,agency,autonomy,hope,interconnectedness,interconnected lives,reciprocity,family,outreach,history,black history,african diaspora,indigenous knowledge,traditional knowledge,archaeology,memoir,reading history,ecological knowledge',
 'Climate & Nature':'climate,sustainability,ecology,nature,trees,botany,forest ecology,ocean ecology,biodiversity,extinction,wetlands,fungi,peatlands,forest renewal,reforestation,pollinators,conservation,restoration,environment,climate policy,environmental policy,climate adaptation,climate history,climate fiction,climate repair,carbon,ecosystem science,sensory ecology,stewardship,mycorrhizae,symbiosis,plant intelligence,tree communication,animal minds,animal intelligence,natural intelligence,nature connection,ethnobotany,biology,pesticides,polar regions,adaptation,e-waste,ecological knowledge,biotechnology,ocean,science,food',
 'Fantasy, Myth & Fae':'fantasy,speculative fiction,science fantasy,romance,adventure,mystery,speculative mystery,fiction,literature,mythology,folklore,fae,magic,epic,ritual,portals,matriarchy,spirituality,fable,world-building',
 'Science Fiction & Time':'speculative futures,hopeful futures,utopia,dystopia,post-scarcity,post-collapse,speculative catastrophe,science thriller,conspiracy,fabrication,science fiction,space,time travel,time manipulation,time,apocalypse,first contact,terraforming,settlement,parallel worlds,chaos theory,collapse,generations,choice',
 'AI & Technology':'ai,technology,ai ethics,ai governance,ethics,public interest technology,automation,robotics,nanotechnology,decentralization,networks,intelligence,consciousness,collective intelligence,emergence,systems,collective systems,ai agency,infrastructure,stem,pipeline,memory,collective memory',
 'Relationships & Mind':'relationships,empathy,psychology,attachment,communication,boundaries,conflict,identity,emotional patterns,vulnerability,self-compassion,fear,courage,confidence,neurodivergence,behavioral psychology,behavior change,persuasion,negotiation,influence,self-narrative,transformation,language,personal philosophy,philosophy,memoir,reading history',
 'Writing & Craft':'writing craft,literary craft,fiction comparison,writing influences,writing,storytelling,narrative,art,creativity,books',
};
const map={};for(const [s,l] of Object.entries(STACKS))l.split(',').forEach(t=>{if(!map[lab(t)])map[lab(t)]=s});
const books=cat.map(b=>({t:b.Title,a:b.Author||'',tags:[...new Set(String(b.Themes||'').split(';').map(x=>x.trim()).filter(Boolean).map(lab))],type:b.Type,s:b.Status,why:b['Why read it']||'',src:b.Source||'',aud:b['Audio availability']||''}));
const unmapped={};books.forEach(b=>b.tags.forEach(t=>{if(!map[t])unmapped[t]=(unmapped[t]||0)+1}));
// co-occurrence fallback for unmapped tags
const co={};books.forEach(b=>{const ss=b.tags.map(t=>map[t]).filter(Boolean);b.tags.forEach(t=>{if(map[t])return;ss.forEach(s=>{co[t]=co[t]||{};co[t][s]=(co[t][s]||0)+1})})});
const auto={};for(const t of Object.keys(unmapped)){const c=co[t];if(c){auto[t]=Object.entries(c).sort((a,b)=>b[1]-a[1])[0][0];map[t]=auto[t]}}
// file each book: stack with most tag hits; ties -> larger stack (computed later) -> order
const hits=b=>{const h={};b.tags.forEach(t=>{const s=map[t];if(s)h[s]=(h[s]||0)+1});return h};
const sizeAll={};books.forEach(b=>Object.keys(hits(b)).forEach(s=>sizeAll[s]=(sizeAll[s]||0)+1));
const filed={},cross={};let unfiled=[];
books.forEach(b=>{const h=hits(b),e=Object.entries(h);if(!e.length){unfiled.push(b);return}
 const first=map[b.tags[0]];e.sort((x,y)=>y[1]-x[1]||(y[0]===first)-(x[0]===first)||sizeAll[x[0]]-sizeAll[y[0]]);b.stack=e[0][0];(filed[b.stack]=filed[b.stack]||[]).push(b);e.slice(1).forEach(([s])=>(cross[s]=cross[s]||[]).push(b))});
const rows=Object.keys(STACKS).map(s=>({s,filed:(filed[s]||[]).length,cross:(cross[s]||[]).length}));
console.log('stacks',rows.length,'unfiled',unfiled.length,'tags still unmapped',Object.keys(unmapped).filter(t=>!map[t]).length);
console.table(rows.sort((a,b)=>b.filed-a.filed));
module.exports={STACKS,map,books,filed,cross,unfiled,lab};
