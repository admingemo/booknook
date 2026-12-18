'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const STORAGE_KEY='reading-grove-local-v1', BACKUP_KEY='reading-grove-last-backup';
const statuses=['Discovered','Interested','TBR','Reading','Finished','Shelved','Not for me','Check status'];
const legacyStatuses=['Up next'];
const horizons=['Now','Soon','Later'];
const types=['Fiction','Nonfiction','Novella','Short story','Collection','Essay','Series'];
const modes=[['shelf','▥','Shelf'],['stack','▤','Stack'],['gallery','▦','Covers'],['list','☷','List']];
const pages=[['home','⌂','My Grove'],['library','▥','All books'],['tbr','▤','My TBR'],['finished','✓','Finished'],['sort','✳','Sorting room'],['audio','♫','Listening room'],['stacks','❧','The Stacks']];
const colors=[['#41654e','#fcf1d5'],['#b17d5b','#fff8df'],['#5b7778','#faf4df'],['#c4a15b','#26392e'],['#776b8a','#fff9e5'],['#843f49','#faeada'],['#cfbca0','#493b2d'],['#263f3b','#e8e2c7'],['#8b965b','#fbf5df'],['#c67d68','#fbf5df'],['#aa9d69','#31413a'],['#5c6f90','#f9f1de']];
const unsortedStatuses=['Check status','Discovered','Interested'];
const defaultMode=t=>t==='library'||t==='audio'||t==='stacks'?'list':t==='tbr'?'stack':'shelf';
let books=[],tab='home',mode='shelf',search='',statusFilter='',typeFilter='',topic='',limit=48,toastTimer,toastUndo=null,storageOK=true,savedAt=0,originalHTML='';
// selection (shared by All books list and Sorting room) + sorting-room state
const sel=new Set();let viewIds=[],lastSel=null,bulkThemeOpen=false;
let sortMode='source',sortKey=null,sortOffset=0,sortedThisVisit=0,focusAfter=null,popIds=[],dragIds=[];
const BATCH=9;
const modeSettings={}; const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const key=b=>b._id;const count=s=>books.filter(b=>b.Status===s).length;
const byId=id=>books.find(b=>key(b)===id);
const safeURL=s=>{try{const u=new URL(s);return u.protocol==='https:'?u.href:''}catch{return ''}};
const hash=s=>[...String(s)].reduce((a,c)=>(a*31+c.codePointAt(0))>>>0,0);
function color(b){return colors[hash(b.Title)%colors.length]}
function sty(b){const h=hash(b.Title),[bg,fg]=color(b);return '--bg:'+bg+';--fg:'+fg+';--h:'+(125+h%46)+'px;--w:'+(34+h%17)+'px;--sw:'+(78+h%21)+'%;--offset:'+((h%13)-6)+'px'}

/* ---------- themes: one canonical spelling per idea ---------- */
const themeAlias={'myth':'mythology','artificial intelligence':'ai','problem-solving':'problem solving','peat':'peatlands'};
const themeSpecial={ai:'AI',stem:'STEM',okrs:'OKRs'};
function themeLabel(t){const k=themeAlias[t.toLowerCase()]||t.toLowerCase();return themeSpecial[k]||k.charAt(0).toUpperCase()+k.slice(1)}
function themesOf(b){const seen=new Set(),out=[];String(b.Themes||'').split(';').map(s=>s.trim()).filter(Boolean).forEach(t=>{const l=themeLabel(t);if(!seen.has(l)){seen.add(l);out.push(l)}});return out}
function migrate(list){
 let changed=false;
 for(const b of list){
  if(b.Status==='Up next'){b.Status='Reading';b.Horizon=null;changed=true}
  if(b.Status==='TBR'&&b.Horizon==='Now'){b.Status='Reading';b.Horizon=null;changed=true}
  if(b.Status==='TBR'&&!horizons.includes(b.Horizon)){b.Horizon='Soon';changed=true}
  if(b.Themes){const t=themesOf(b).join('; ');if(t!==b.Themes){b.Themes=t;changed=true}}
 }
 return changed;
}

/* ---------- status display ---------- */
function tag(s,b){
 const label=s==='TBR'&&b&&b.Horizon?'TBR · '+b.Horizon:(s||'Unsorted');
 return '<span class="tag '+norm(s).replace(/ /g,'-')+'">'+e(label)+'</span>';
}
function opts(values,selected,blank=''){return (blank?'<option value="">'+e(blank)+'</option>':'')+values.map(v=>'<option '+(v===selected?'selected':'')+' value="'+e(v)+'">'+e(v)+'</option>').join('')}
function plant(){return '<div class="plant" aria-hidden="true"><i class="stem"></i><i class="leaf" style="--b:45px;--l:7px;--r:12deg;--c:#829b64"></i><i class="leaf" style="--b:58px;--l:27px;--r:-22deg;--c:#66804f"></i><i class="leaf" style="--b:71px;--l:9px;--r:27deg;--c:#93aa72"></i><i class="leaf" style="--b:34px;--l:27px;--r:-15deg;--c:#9bb276"></i><i class="pot"></i></div>'}
function cover(b){const url=safeURL(b['Cover URL']);return '<div class="cover" style="'+sty(b)+'"><span class="cover-ornament">✳</span><span class="cover-title">'+e(b.Title)+'</span><span class="cover-author">'+e(b.Author||'Author unknown')+'</span>'+(url?'<img src="'+e(url)+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">':'')+'</div>'}
const bookAttr=b=>'data-book="'+e(key(b))+'" title="'+e(b.Title+' — '+(b.Author||'Unknown author'))+'"';
function shelf(list){
 if(!list.length)return empty('An open shelf','There are no books here yet.');
 const w=Math.max(4, Math.floor((Math.min(window.innerWidth,1500)-(window.innerWidth>1000?350:window.innerWidth>720?280:75))/55));
 const size=Math.min(w,20);let rows=[];
 for(let i=0;i<list.length;i+=size){let part=list.slice(i,i+size);rows.push('<div class="shelf-row">'+part.map(b=>'<button class="book-spine" '+bookAttr(b)+' style="'+sty(b)+'" aria-label="'+e(b.Title)+'"><span class="spine-title">'+e(b.Title)+'</span></button>').join('')+(part.length<size-1?plant():'')+'</div>')}
 return '<div class="shelf-frame">'+rows.join('')+'</div>';
}
function shelfWide(list){
 if(!list.length)return empty('An open shelf','There are no books here yet.');
 const avail=Math.min(window.innerWidth,1500)-(window.innerWidth>1000?350:window.innerWidth>720?280:60);
 const size=Math.max(2,Math.min(12,Math.floor(avail/158)));let rows=[];
 for(let i=0;i<list.length;i+=size){const part=list.slice(i,i+size);rows.push('<div class="shelf-row wide-row">'+part.map(b=>'<button class="book-wide" '+bookAttr(b)+' style="'+sty(b)+'"><span class="bw-title">'+e(b.Title)+'</span><span class="bw-author">'+e(b.Author||'')+'</span></button>').join('')+(part.length<size-1?plant():'')+'</div>')}
 return '<div class="shelf-frame">'+rows.join('')+'</div>';
}
const pileOpen=new Set();
function pile(label,sub,list,drop,id){
 const open=pileOpen.has(id),max=open?list.length:6,shown=list.slice(0,max);
 return '<div class="pile" data-drop="'+drop+'"><div class="pile-head"><b>'+e(label)+'</b><small>'+e(sub)+' · '+list.length+'</small></div><div class="pile-books">'+(shown.length?shown.map(b=>'<button class="stack-book flat" draggable="true" data-sid="'+e(key(b))+'" '+bookAttr(b)+' style="'+sty(b)+'"><span>'+e(b.Title)+'</span><small>'+e((b.Author||'').split(';')[0].trim())+'</small></button>').join(''):'<div class="pile-empty">Drag a book here</div>')+'</div><div class="pile-base"></div>'+(list.length>6?'<button class="text-btn pile-more" data-pile="'+id+'">'+(open?'Show fewer ↑':'+ '+(list.length-6)+' more ↓')+'</button>':'')+'</div>';
}
function tbrStacks(list){
 const g=h=>list.filter(b=>b.Status==='TBR'&&b.Horizon===h);
 const reading=list.filter(b=>b.Status==='Reading');
 const waiting=unsorted().length;
 return '<div class="tbr-wrap">'+pile('On the nightstand','reading now · "Now"',reading,'tbr:Now','reading').replace('class="pile"','class="pile pile-reading"')+'<div class="piles">'+pile('Soon','coming up',g('Soon'),'tbr:Soon','Soon')+pile('Later','someday',g('Later'),'tbr:Later','Later')+'<button class="pile pile-link" data-go="library"><b>Looking for something else?</b><span>'+waiting+' books are still waiting in your library.</span><span class="pile-link-cta">Browse all books →</span></button></div><p class="sort-hints">Drag a book between piles to change when you’ll read it. Click one for details.</p></div>';
}
function stack(list){let parts=[];for(let i=0;i<list.length;i+=7){parts.push('<div class="stack">'+list.slice(i,i+7).map(b=>'<button class="stack-book" '+bookAttr(b)+' style="'+sty(b)+'"><span>'+e(b.Title)+'</span><small>'+e((b.Author||'').split(' ').pop())+'</small></button>').join('')+'</div>')}return '<div class="stack-grid">'+parts.join('')+'</div>'}
function gallery(list){return '<div class="gallery">'+list.map(b=>'<button class="gallery-item" '+bookAttr(b)+'>'+cover(b)+'<h3>'+e(b.Title)+'</h3><p>'+e(b.Author||'Unknown author')+'</p>'+tag(b.Status,b)+'</button>').join('')+'</div>'}
function table(list){
 const all=list.length&&list.every(b=>sel.has(key(b)));
 return '<div class="list-wrap"><table><thead><tr><th class="chk"><input type="checkbox" data-selall aria-label="Select all shown" '+(all?'checked':'')+'></th><th>Title / author</th><th>Type</th><th>Audio</th><th>Themes</th><th>Status</th></tr></thead><tbody>'+list.map(b=>'<tr '+bookAttr(b)+' tabindex="0" role="button" class="'+(sel.has(key(b))?'selected':'')+'"><td class="chk"><input type="checkbox" data-sel="'+e(key(b))+'" aria-label="Select '+e(b.Title)+'" '+(sel.has(key(b))?'checked':'')+'></td><td><div class="title-cell"><span class="mini-icon" style="'+sty(b)+'">'+e(b.Title[0])+'</span><div><b>'+e(b.Title)+'</b><small>'+e(b.Author||'Unknown author')+'</small></div></div></td><td>'+e(b.Type||'—')+'</td><td>'+e(b['Audio availability']||'Not checked')+'</td><td>'+e(b.Themes||'—')+'</td><td>'+tag(b.Status,b)+'</td></tr>').join('')+'</tbody></table></div>'}
function empty(title,desc,cta=''){return '<div class="empty"><div class="empty-mark">❧</div><h3>'+e(title)+'</h3><p>'+e(desc)+'</p>'+cta+'</div>'}
function go(t){if(t==='research')t='stacks';if(!pages.some(p=>p[0]===t))t='home';if(tab!==t){modeSettings[tab]=mode;tab=t;mode=modeSettings[t]||defaultMode(t);search='';statusFilter='';typeFilter='';topic='';limit=48;sel.clear();sortOffset=0;}location.hash=t;$('#sidebar').classList.remove('open');render();window.scrollTo(0,0)}
const roomFile={home:'my_grove',library:'all_books',tbr:'my_tbr',finished:'finished',sort:'sorting_room',audio:'listening_room',stacks:'the_stacks'};
function heading(title,description){return '<div class="intro win"><div class="win-bar"><i></i><i></i><i></i><span>'+(roomFile[tab]||'grove')+'.exe</span></div><div class="win-body">'+sprite(tab,'win-icon')+'<div><h1>'+e(title)+'</h1><p>'+e(description)+'</p></div></div></div>'}
/* pixel-art icons: 8x8 grids drawn as crisp SVG rects */
const SPRITES={
 home:['...##...','..####..','.######.','########','.######.','.##..##.','.##..##.','.######.'],
 library:['.##.##..','.##.##.#','.##.##.#','.##.##.#','.##.##.#','.##.##.#','.##.##.#','########'],
 tbr:['........','.######.','########','........','.######.','########','........','########'],
 finished:['.......#','......##','#....##.','##..##..','.####...','..##....','........','........'],
 sort:['...##...','...##...','.######.','########','.######.','...##...','...##...','..#..#..'],
 audio:['...#####','...#...#','...#...#','...#..##','.###.###','####..##','.##.....','........'],
 stacks:['.####...','########','#......#','#.####.#','#......#','#.####.#','########','........']
};
function sprite(name,cls=''){
 const g=SPRITES[name];if(!g)return '';let r='';
 g.forEach((row,y)=>{[...row].forEach((c,x)=>{if(c==='#')r+='<rect x="'+x+'" y="'+y+'" width="1" height="1"/>'})});
 return '<svg class="sprite '+cls+'" viewBox="0 0 8 8" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">'+r+'</svg>';
}
function sectionHeading(title,action='',label='See all'){return '<div class="section-bar"><h2>'+e(title)+'</h2>'+(action?'<button class="text-btn" data-go="'+action+'">'+e(label)+' ↗</button>':'')+'</div>'}
function stat(label,num,where,sub){return '<button class="stat" data-go="'+where+'"><span class="stat-top">'+e(label)+'</span><strong>'+num+'</strong><span>'+e(sub)+'</span></button>'}
function mini(b){return '<button class="mini-book" '+bookAttr(b)+'><span class="mini-icon" style="'+sty(b)+'">'+e(b.Title[0])+'</span><span><strong>'+e(b.Title)+'</strong><small>'+e(b.Author||'Unknown author')+' · '+e(b.Status==='TBR'&&b.Horizon?'TBR · '+b.Horizon:b.Status)+'</small></span></button>'}
const activeBooks=()=>books.filter(b=>b.Status!=='Not for me');
const tbrBooks=()=>books.filter(b=>b.Status==='TBR'||b.Status==='Reading');
function home(){
 const tbr=books.filter(b=>b.Status==='TBR'), interested=books.filter(b=>b.Status==='Interested'), finished=books.filter(b=>b.Status==='Finished'), audio=activeBooks().filter(b=>/confirmed/i.test(b['Audio availability']||''));
 const pending=unsorted().length;
 const previewLimit=window.innerWidth<720?5:12;
 const hz='Now: '+count('Reading')+' · Soon: '+tbr.filter(b=>b.Horizon==='Soon').length+' · Later: '+tbr.filter(b=>b.Horizon==='Later').length;
 return heading('Welcome to your grove, Georgia.','A little space to grow your curiosity.')+'<div class="hero"><div class="hero-info"><div class="eyebrow">THE SORTING ROOM</div><h2>'+ (pending?pending+' books await your decision.':'Your catalogue is up to date.')+'</h2><p>Discoveries are not commitments. Choose the books you genuinely want to read, and let the rest wait on their own shelves.</p><button class="btn primary" data-go="sort">Start sorting →</button></div></div><div class="stats">'+stat('Catalogue',activeBooks().length,'library','All discoveries')+stat('To be read',tbr.length,'tbr','Your chosen queue')+stat('Finished',finished.length,'finished','Books completed')+stat('Audio available',audio.length,'audio','Verified recordings')+'</div>'+
 sectionHeading(tbr.length?'Your TBR shelf':'Your interest shelf',tbr.length?'tbr':'library',tbr.length?'View TBR':'Browse catalogue')+shelf((tbr.length?tbr:interested.length?interested:activeBooks()).slice(0,previewLimit))+
 sectionHeading('Your reading spaces')+'<div class="two-col"><div class="paper-card"><h3>📚 Your TBR</h3><p>'+(tbr.length?'The books you have committed to. '+hz:'Your queue is yours to curate. Make the first deliberate choice.')+'</p>'+(tbr.length?'<div class="mini-list">'+tbr.slice(0,3).map(mini).join('')+'</div>':'<button class="btn" data-go="sort">Choose a book →</button>')+'</div><div class="paper-card"><h3>✦ Finished</h3><p>Your growing record of stories and ideas.</p>'+(finished.length?'<div class="mini-list">'+finished.slice(0,3).map(mini).join('')+'</div>':'<button class="btn" data-go="finished">Visit your finished shelf</button>')+'</div><div class="paper-card"><h3>♫ Listening room</h3><p>Audiobooks and podcast readings already verified in your catalogue.</p><button class="btn" data-go="audio">Find your next listen →</button></div><div class="paper-card"><h3>❧ The Stacks</h3><p>Walk the aisle of library stacks: every book filed under one main stack, cross-listed under the rest.</p><button class="btn" data-go="stacks">Walk the stacks →</button></div></div>';
}
function baseList(){
 if(tab==='tbr')return tbrBooks();
 if(tab==='finished')return books.filter(b=>b.Status==='Finished');
 const pool=statusFilter==='Not for me'?books:activeBooks();
 if(tab==='audio')return pool.filter(b=>/confirmed/i.test(b['Audio availability']||''));
 return pool;
}
const horizonRank=b=>b.Status==='Reading'?-1:(horizons.indexOf(b.Horizon)+1||4)-1;
function browserView(){
 let title={library:'All books',tbr:'My TBR',finished:'Finished books',audio:'Listening room',stacks:'The Stacks'}[tab];
 let desc={library:'Every discovery, with its provenance and reading status.',tbr:'Your deliberate choices — now, soon, later — plus what you’re currently reading.',finished:'A visual record of the books you’ve completed.',audio:'Only the audiobooks and recorded readings confirmed in your catalogue.',stacks:'Find books and ideas by theme or project.'}[tab];
 let base=baseList();const terms=search.toLowerCase().trim();
 let list=base.filter(b=>(!terms||[b.Title,b.Author,b.Themes,b.Projects,b.Description].join(' ').toLowerCase().includes(terms))&&(!statusFilter||b.Status===statusFilter)&&(!typeFilter||b.Type===typeFilter)&&(!topic||[b.Themes,b.Projects].join(';').toLowerCase().includes(topic.toLowerCase())));
 list.sort((a,b)=>tab==='tbr'?(horizonRank(a)-horizonRank(b)||a.Title.localeCompare(b.Title)):a.Title.localeCompare(b.Title));
 viewIds=list.map(key);
 let themes=[];if(tab==='stacks'){let frequency={};base.forEach(b=>themesOf(b).forEach(s=>frequency[s]=(frequency[s]||0)+1));themes=Object.keys(frequency).sort((a,b)=>frequency[b]-frequency[a]).slice(0,15);}
 const controls='<div class="filters"><input id="search" type="search" placeholder="Search titles, authors, themes…" aria-label="Search books" value="'+e(search)+'">'+(tab==='library'||tab==='audio'||tab==='stacks'?'<select id="status-filter" aria-label="Filter status">'+opts(statuses,statusFilter,'All statuses')+'</select>':'')+'<select id="type-filter" aria-label="Filter type">'+opts(types,typeFilter,'All types')+'</select><div class="view-switch" aria-label="Display mode">'+modes.map(([id,icon,name])=>'<button class="'+(mode===id?'active':'')+'" data-mode="'+id+'" aria-pressed="'+(mode===id)+'">'+icon+' '+name+'</button>').join('')+'</div></div>';
 const data=list.slice(0,limit);
 let main=(!data.length?empty(tab==='tbr'?'Your TBR is waiting to grow':tab==='finished'?'A fresh chapter':'Nothing matches',tab==='tbr'?'Choose books from the sorting room to add them to your reading queue.':tab==='finished'?'When you finish a book, mark it Finished to see it here.':'Try clearing your filters or adding more books.',tab==='tbr'?'<button class="btn primary" data-go="sort">Visit sorting room →</button>':''):({shelf:tab==='finished'?shelfWide:shelf,stack:tab==='tbr'?tbrStacks:stack,gallery,list:table}[mode])(tab==='tbr'&&mode==='stack'?list:data));
 const selNote=mode==='list'&&list.length?(sel.size<list.length?'<button class="text-btn" data-bulk="selmatching">Select all '+list.length+' '+(list.length===1?'book':'matching')+'</button>':''):'';
 return heading(title,desc)+(themes.length?'<div class="topic-list"><button data-topic="" class="'+(!topic?'active':'')+'">All themes</button>'+themes.map(t=>'<button data-topic="'+e(t)+'" class="'+(topic.toLowerCase()===t.toLowerCase()?'active':'')+'">'+e(t)+'</button>').join('')+'</div>':'')+controls+'<div class="results-line"><span>'+list.length+' '+(list.length===1?'book':'books')+(list.length>limit?' · Showing '+limit:'')+'</span>'+(mode==='gallery'?'<span>Custom covers where available · otherwise styled placeholders</span>':selNote)+'</div>'+main+(data.length<list.length&&!(tab==='tbr'&&mode==='stack')?'<button id="more" class="btn load-more">Show '+Math.min(48,list.length-limit)+' more books ↓</button>':'');
}

/* ---------- actions shared by Sorting room, pop-up menu and bulk bar ---------- */
const ACTIONS={
 finished:{patch:{Status:'Finished',Horizon:null},to:'the shelf'},
 'tbr:Now':{patch:{Status:'Reading',Horizon:null},to:'the nightstand'},
 'tbr:Soon':{patch:{Status:'TBR',Horizon:'Soon'},to:'the stack · Soon'},
 'tbr:Later':{patch:{Status:'TBR',Horizon:'Later'},to:'the stack · Later'},
 reading:{patch:{Status:'Reading',Horizon:null},to:'Reading now'},
 interested:{patch:{Status:'Interested'},to:'Interested'},
 shelved:{patch:{Status:'Shelved',Horizon:null},to:'Shelved'},
 notforme:{patch:{Status:'Not for me',Horizon:null},to:'Not for me'}
};
function applyPatch(ids,patch){
 const undo=[];
 for(const id of ids){const b=byId(id);if(!b)continue;const prev={};for(const k in patch){prev[k]=b[k];b[k]=patch[k]}undo.push([b,prev])}
 persist();return undo;
}
function revert(undo){for(const [b,prev] of undo)Object.assign(b,prev);persist()}
function doAction(ids,action,{animate=false}={}){
 const a=ACTIONS[action];if(!a||!ids.length)return;
 const undo=applyPatch(ids,a.patch);
 const first=byId(ids[0]);
 const what=ids.length===1?'“'+(first?first.Title:'Book')+'”':ids.length+' books';
 const inSorting=tab==='sort';
 if(inSorting)sortedThisVisit+=undo.length;
 ids.forEach(id=>sel.delete(id));
 toast('Moved '+what+' to '+a.to+'.',()=>{revert(undo);if(inSorting)sortedThisVisit=Math.max(0,sortedThisVisit-undo.length);render()});
 if(animate){ids.forEach(id=>{const t=document.querySelector('[data-sid="'+CSS.escape(id)+'"]');if(t)t.classList.add('leaving')});setTimeout(render,230)}else render();
}

/* ---------- Sorting room ---------- */
const unsorted=()=>books.filter(b=>unsortedStatuses.includes(b.Status));
function sortGroups(){
 const map=new Map();
 const add=(k,label,b)=>{if(!map.has(k))map.set(k,{key:k,label,items:[]});map.get(k).items.push(b)};
 for(const b of unsorted()){
  if(sortMode==='author'){const a=(b.Author||'').trim();if(a)add(norm(a),a,b)}
  else if(sortMode==='theme'){themesOf(b).forEach(t=>add(t.toLowerCase(),t,b))}
  else if(sortMode==='source'){const s=(b.Source||'No source recorded').trim();add(norm(s),s,b)}
  else add('all','Everything waiting',b);
 }
 let groups=[...map.values()];
 if(sortMode==='author'||sortMode==='theme')groups=groups.filter(g=>g.items.length>=2);
 groups.forEach(g=>g.items.sort((a,b)=>['Interested','Check status','Discovered'].indexOf(a.Status)-['Interested','Check status','Discovered'].indexOf(b.Status)||a.Title.localeCompare(b.Title)));
 if(sortMode==='author')groups.sort((a,b)=>b.items.length-a.items.length||a.label.localeCompare(b.label));
 else if(sortMode==='theme'||sortMode==='source')groups.sort((a,b)=>Math.abs(a.items.length-BATCH)-Math.abs(b.items.length-BATCH)||b.items.length-a.items.length||a.label.localeCompare(b.label));
 return groups;
}
const sortModes=[['source','Where I found it'],['author','Same author'],['theme','Same theme'],['mixed','Surprise me']];
function zones(){
 const tbr=books.filter(b=>b.Status==='TBR');
 return '<div class="zones"><div class="zone zone-shelf" data-drop="finished"><div class="zone-title">▥ The shelf</div><p>Drop books you’ve read</p><div class="mini-shelf" aria-hidden="true"><i style="--c:#41654e;height:46px"></i><i style="--c:#b17d5b;height:38px"></i><i style="--c:#776b8a;height:50px"></i><i style="--c:#c4a15b;height:42px"></i><b></b></div><small>'+count('Finished')+' finished so far</small></div>'+
 '<div class="zone zone-stack"><div class="zone-title">▤ The stack</div><p>Books you want to read — when?</p><div class="lanes">'+horizons.map(h=>'<div class="lane" data-drop="tbr:'+h+'"><b>'+h+'</b>'+(h==='Now'?'<em class="lane-sub">nightstand</em>':'')+'<span class="lane-books" aria-hidden="true"><i></i><i></i><i></i></span><small>'+(h==='Now'?count('Reading'):tbr.filter(b=>b.Horizon===h).length)+(h==='Now'?' reading':' waiting')+'</small></div>').join('')+'</div></div>'+
 '<div class="zone zone-bin" data-drop="notforme"><div class="zone-title">✕ Not for me</div><small>Hidden from your lists, never deleted</small></div></div>';
}
function sortTile(b){
 const checked=sel.has(key(b));
 return '<div class="sort-tile'+(checked?' selected':'')+'" draggable="true" tabindex="0" data-sid="'+e(key(b))+'" role="button" aria-label="'+e(b.Title+' by '+(b.Author||'unknown author')+'. Press Enter for options.')+'"><label class="tile-check" title="Select (shift-click for a range)"><input type="checkbox" data-sel="'+e(key(b))+'" '+(checked?'checked':'')+' aria-label="Select '+e(b.Title)+'"></label>'+cover(b)+'<div class="tile-meta"><b>'+e(b.Title)+'</b><span>'+e(b.Author||'Unknown author')+'</span></div></div>';
}
function sorting(){
 const head=heading('Sorting room','Deal a handful of related books, then drag each to where it belongs.');
 const left=unsorted().length;
 const groups=sortGroups();
 const modeBar='<div class="sort-modes" role="tablist" aria-label="Group books by">'+sortModes.map(([id,name])=>'<button class="chip'+(sortMode===id?' active':'')+'" data-sortmode="'+id+'">'+name+'</button>').join('')+'</div>';
 const progress='<div class="sort-progress"><div class="meter"><i style="width:'+Math.round(100*sortedThisVisit/Math.max(1,sortedThisVisit+left))+'%"></i></div><span><b>'+sortedThisVisit+'</b> sorted this visit · <b>'+left+'</b> still waiting</span></div>';
 if(!left)return head+progress+empty('All sorted','Every book has a home. New discoveries will appear here.');
 if(!groups.length)return head+modeBar+progress+empty('Nothing to group this way','No '+(sortMode==='author'?'author':'theme')+' has two or more waiting books. Try another grouping.');
 let gi=Math.max(0,groups.findIndex(g=>g.key===sortKey));const g=groups[gi];sortKey=g.key;
 if(sortOffset>=g.items.length)sortOffset=0;
 const batch=g.items.slice(sortOffset,sortOffset+BATCH);viewIds=batch.map(key);
 const batches=Math.ceil(g.items.length/BATCH),batchNo=Math.floor(sortOffset/BATCH)+1;
 const picker='<div class="sort-pick"><label>Group <select id="sort-group">'+groups.map(x=>'<option value="'+e(x.key)+'" '+(x.key===g.key?'selected':'')+'>'+e(x.label.length>46?x.label.slice(0,45)+'…':x.label)+' · '+x.items.length+'</option>').join('')+'</select></label><span class="batch-no">'+g.items.length+' waiting'+(batches>1?' · batch '+batchNo+' of '+batches:'')+'</span><button class="btn" data-sortnext>'+(batches>1&&batchNo<batches?'Next batch →':'Next group →')+'</button></div>';
 const selBar=sel.size?'<div class="sort-selnote"><b>'+sel.size+'</b> selected — drag any selected card to move them together. <button class="text-btn" data-bulk="clear">Clear</button></div>':'';
 return head+modeBar+progress+picker+'<div class="sort-layout"><div><div class="sort-grid">'+batch.map(sortTile).join('')+'</div>'+selBar+'<div class="peek" id="peek" aria-live="polite">Hover a book to see why it was recommended.</div><p class="sort-hints"><b>Drag</b> to a target · <b>click</b> a card for more choices · or focus a card and press <kbd>R</kbd> read · <kbd>N</kbd> <kbd>S</kbd> <kbd>L</kbd> now / soon / later · <kbd>I</kbd> interested · <kbd>X</kbd> not for me</p></div>'+zones()+'</div>';
}
function peekHTML(b){
 return '<b>'+e(b.Title)+'</b> · '+e(b.Author||'Unknown author')+(b.Type?' · '+e(b.Type):'')+(b['Why read it']?'<br><span class="peek-why">“'+e(b['Why read it'])+'”</span>':'')+(b.Themes?'<br><span class="peek-themes">'+e(b.Themes)+'</span>':'')+'<br><span class="peek-src">'+e(b.Source||'Source not recorded')+'</span>';
}

/* ---------- pop-up menu, bulk bar, toast ---------- */
function openPop(ids,anchor){
 popIds=ids;const p=$('#pop');const n=ids.length;
 p.innerHTML='<div class="pop-head">'+(n>1?n+' books selected':'Move to…')+'</div><button data-act="finished">▥ Shelf · I’ve read it</button><div class="pop-row"><span>▤ Stack</span><button data-act="tbr:Now">Now</button><button data-act="tbr:Soon">Soon</button><button data-act="tbr:Later">Later</button></div><button data-act="interested">♡ Keep interested</button><button data-act="shelved">Shelve for now</button><button data-act="notforme">✕ Not for me</button>'+(n===1?'<button data-act="details">Details…</button>':'');
 p.hidden=false;const r=anchor.getBoundingClientRect(),pw=p.offsetWidth,ph=p.offsetHeight;
 let x=Math.min(r.right+8,innerWidth-pw-10);if(x<10)x=10;let y=Math.min(r.top,innerHeight-ph-10);if(y<10)y=10;
 p.style.left=x+'px';p.style.top=y+'px';
}
function closePop(){$('#pop').hidden=true}
function renderBulk(){
 const b=$('#bulk');if(!sel.size||tab==='sort'||tab==='home'){b.hidden=true;return}
 b.hidden=false;
 b.innerHTML='<b class="bulk-count">'+sel.size+' selected</b><button class="btn primary" data-act="finished">✓ Finished</button><span class="seg">+ TBR <button class="btn" data-act="tbr:Now">Now</button><button class="btn" data-act="tbr:Soon">Soon</button><button class="btn" data-act="tbr:Later">Later</button></span><button class="btn" data-act="interested">Interested</button><button class="btn" data-act="notforme">Not for me</button><select id="bulk-audio" aria-label="Set audio"><option value="">Audio…</option><option>Audiobook confirmed</option><option>Podcast confirmed</option><option>Not checked</option></select>'+(bulkThemeOpen?'<span class="seg"><input id="bulk-theme" placeholder="Theme name" aria-label="Theme to add"><button class="btn" data-bulk="theme-go">Add</button></span>':'<button class="btn" data-bulk="theme">＋ Theme</button>')+'<button class="text-btn" data-bulk="clear">Clear</button>';
 if(bulkThemeOpen){const i=$('#bulk-theme');if(i)i.focus()}
}
function toast(msg,undo){
 const t=$('#toast');toastUndo=undo||null;t.innerHTML='<span>'+e(msg)+'</span>'+(undo?' <button id="toast-undo">Undo</button>':'');t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.classList.remove('show');toastUndo=null},undo?9000:5000);
}

function lastBackup(){return Number(localStorage.getItem(BACKUP_KEY))||0}
function backupLine(){
 let lb=0;try{lb=lastBackup()}catch{}
 const days=lb?Math.floor((Date.now()-lb)/864e5):null;
 const stale=!lb||(days>=7&&savedAt>lb);
 return {stale,text:lb?'Last backup '+(days<1?'today':days+(days===1?' day':' days')+' ago'):'No backup yet'};
}
function render(){
 closePop();
 $('#nav').innerHTML=pages.map(([id,icon,name])=>'<button class="'+(tab===id?'active':'')+'" data-go="'+id+'" data-room="'+id+'"><span class="nav-icon">'+sprite(id)+'</span>'+name+'</button>').join('');
 $('#breadcrumb').textContent=pages.find(p=>p[0]===tab)[2];
 $('#side-status').textContent=storageOK?'Local catalogue · saved':'Local catalogue · session only';
 $('.connection').classList.toggle('live',storageOK);
 const bl=backupLine();
 $('#connection-banner').innerHTML=!storageOK?'<div class="banner"><span><b>Session only</b> · Browser storage is unavailable. Save a portable copy before closing this page.</span><button id="backup-banner">Data & backups</button></div>':'<div class="banner '+(bl.stale?'':'live')+'"><span><b>Local library</b> · '+books.length+' books · Saved in this browser · '+bl.text+(bl.stale?' — make a portable copy so nothing is lost.':'.')+'</span><button id="backup-banner">'+(bl.stale?'Back up now':'Data & backups')+'</button></div>';
 document.body.dataset.room=tab;
 $('#content').innerHTML=tab==='home'?home():tab==='sort'?sorting():tab==='stacks'?stacksView():browserView();
 renderBulk();
 if(tab==='stacks'&&stackOpen>=0&&stackView==='covers'){const d=stackData()[stackOpen];if(d)queueCovers([...d.filed,...d.cross])}
 if(tab==='sort')queueCovers($$('.sort-tile').map(t=>byId(t.dataset.sid)));
 if(focusAfter!==null&&tab==='sort'){const tiles=$$('.sort-tile');const t=tiles[Math.min(focusAfter,tiles.length-1)];if(t)t.focus();focusAfter=null}
}
function validate(data){
 if(!data||data.format!=='reading-grove-v1'||!Array.isArray(data.books)||data.books.length>50000||!Number.isFinite(data.savedAt))throw new Error('Not a valid Reading Grove backup.');
 const seen=new Set(),ok=statuses.concat(legacyStatuses);
 for(const b of data.books){if(!b||typeof b.Title!=='string'||!b.Title.trim()||typeof b._id!=='string'||seen.has(b._id)||!ok.includes(b.Status))throw new Error('Backup contains invalid or duplicate book records.');seen.add(b._id);}
 return data;
}
function state(){return {format:'reading-grove-v1',savedAt,books};}
function persist(){savedAt=Date.now();try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state()));storageOK=true;}catch{storageOK=false;}}
function markBackup(){try{localStorage.setItem(BACKUP_KEY,String(Date.now()))}catch{}}
function downloadFile(filename,contents,type){
 const blob=new Blob([contents],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function fileDate(){return new Date().toISOString().slice(0,10)}
function downloadBackup(){downloadFile('Reading Grove backup '+fileDate()+'.json',JSON.stringify(state(),null,2),'application/json');markBackup();render();toast('Backup prepared. Keep this file somewhere safe.')}
function downloadPortable(){
 const parsed=new DOMParser().parseFromString(originalHTML,'text/html');
 parsed.getElementById('embedded-catalogue').textContent=JSON.stringify(state()).replace(/</g,'\\u003c');
 downloadFile('The Reading Grove '+fileDate()+'.html','<!doctype html>\n'+parsed.documentElement.outerHTML,'text/html;charset=utf-8');
 markBackup();render();toast('Portable app prepared with your current catalogue.');
}
function backupDialog(){
 const d=$('#backup-dialog');
 d.innerHTML='<div class="dialog-head"><strong>Data & backups</strong><button class="close" data-close="backup-dialog" aria-label="Close">×</button></div><div class="dialog-body"><p class="form-info">This app runs entirely on your device. No account or server is required. Your original HTML contains the initial catalogue; edits are saved in this browser when storage is available.</p><div class="paper-card backup-card"><h3>Book covers</h3><p>Covers are looked up on Open Library (free, no account). Only the title and first author of a book are sent. Everything else stays on your device.</p><label class="check-row"><input type="checkbox" id="covers-toggle" '+(coversOn()?'checked':'')+'> Look up covers online</label><div><button class="btn" id="find-covers">Find covers for all books</button> <span class="form-info" id="cover-progress"></span></div></div><div class="paper-card backup-card"><h3>Portable app</h3><p>Download a new self-contained HTML file containing the latest catalogue. Open it in another browser or device, even offline.</p><button class="btn primary" id="download-portable">Save updated HTML</button></div><div class="paper-card backup-card"><h3>Catalogue backup</h3><p>Export all records, statuses, ratings and notes as a JSON file. Restore a previous backup by choosing it below. Restoring replaces this browser’s current catalogue.</p><button class="btn" id="download-json">Export JSON</button><label class="field" style="margin-top:15px">Restore from JSON<input id="restore-file" type="file" accept=".json,application/json"></label><div class="dialog-error" id="backup-error"></div></div></div><div class="dialog-actions"><button class="btn" data-close="backup-dialog">Done</button></div>';
 d.showModal();$('#restore-file').onchange=async ev=>{const file=ev.target.files[0];if(!file)return;try{const data=validate(JSON.parse(await file.text()));if(!confirm('Replace the current '+books.length+' books with the '+data.books.length+' books in this backup? Export your current catalogue first if you want to preserve it.'))return;books=data.books;migrate(books);persist();sel.clear();render();d.close();toast('Restored '+books.length+' books.');}catch(err){$('#backup-error').textContent=err.message}};
}
async function save(b,patch){Object.assign(b,patch);migrate(books);persist();toast(storageOK?'Saved in this browser.':'Changed for this session — save updated HTML before closing.');render();}
function detail(b){
 let dlg=$('#detail');
 // [label, kind, values, key]
 const fields=[['Title','text'],['Author','text'],['Type','select',types],['Status','select',statuses],['When to read','select',horizons,'Horizon'],['Preferred format','select',['Audiobook','Ebook','Physical','Podcast','Any']],['Rating (1–5)','rating'],['Date finished','date',null,'date:Date finished:start'],['In library?','select',['Yes','Y - audible','Y - physical copy','Wish list/Waiting','No']],['Themes','text'],['Projects','text'],['Cover URL','url'],['Description','textarea'],['Reflections','textarea']];
 dlg.innerHTML='<div class="dialog-head"><strong>Book details</strong><button class="close" data-close="detail" aria-label="Close">×</button></div><form id="detail-form"><div class="dialog-body"><div class="detail-top">'+cover(b)+'<div>'+tag(b.Status,b)+'<h2>'+e(b.Title)+'</h2><p>'+e(b.Author||'Unknown author')+' · '+e(b.Type||'Type not recorded')+'</p><p>'+e(b.Description||'')+'</p></div></div>'+(b['Why read it']?'<div class="source-box"><b>Why read it:</b> '+e(b['Why read it'])+'</div>':'')+'<div class="detail-note">'+'<b>Source:</b> '+e(b.Source||'Not recorded')+(b['Notes / provenance']?'<br>'+e(b['Notes / provenance']):'')+(b['Original recommendation context']?'<br>'+e(b['Original recommendation context']):'')+'<br><b>Audio:</b> '+e(b['Audio availability']||'Not checked')+(safeURL(b['Verification / audio URL'])?' · <a href="'+e(safeURL(b['Verification / audio URL']))+'" target="_blank" rel="noopener">Source / audio ↗</a>':'')+'</div><div class="field-grid">'+fields.map(([name,kind,values,k])=>{const actual=k||name;let v=b[actual]??'';return '<label class="field '+(kind==='textarea'?'full':'')+'">'+e(name)+(kind==='select'?'<select name="'+e(actual)+'">'+opts(values,v,'Not set')+'</select>':kind==='textarea'?'<textarea name="'+e(actual)+'">'+e(v)+'</textarea>':'<input name="'+e(actual)+'" type="'+(kind==='rating'?'number':kind)+'" value="'+e(v)+'" '+(kind==='rating'?'min="1" max="5" step="1"':'')+'>')+'</label>'}).join('')+'</div><p class="detail-note">'+(storageOK?'Changes save to this browser. Back up your catalogue regularly.':'Session only — download an updated HTML copy after editing.')+'</p><div class="dialog-error" id="detail-error"></div></div><div class="dialog-actions"><button type="button" class="btn" data-close="detail">Cancel</button><button type="submit" class="btn primary">Save changes</button></div></form>';
 dlg.showModal();
 $('#detail-form').onsubmit=async ev=>{ev.preventDefault();const form=ev.currentTarget, data=new FormData(form),patch={};for(const [name,value] of data){let old=b[name]??'';if(String(old)!==value){if(name==='Cover URL'&&value&&!safeURL(value)){ $('#detail-error').textContent='Cover URL must use HTTPS.';return; }patch[name]=name==='Rating (1–5)'?(value?Number(value):null):value||null;}}
 if(patch.Themes)patch.Themes=themesOf({Themes:patch.Themes}).join('; ');
 if(!Object.keys(patch).length){dlg.close();return}if(!data.get('Title')?.trim()){$('#detail-error').textContent='Please enter a title.';return}if(!data.get('Status')){$('#detail-error').textContent='Please select a reading status.';return}
 let button=form.querySelector('[type=submit]');button.disabled=true;try{await save(b,patch);dlg.close()}catch(err){$('#detail-error').textContent='Could not save. '+err.message;button.disabled=false;}};
}
function addDialog(){let d=$('#add-dialog');d.innerHTML='<div class="dialog-head"><strong>Add discoveries</strong><button class="close" data-close="add-dialog" aria-label="Close">×</button></div><form id="add-form"><div class="dialog-body"><p class="form-info">Paste one book per line, using <b>Title — Author</b> or <b>Title | Author</b>. Titles already present with the same author will be skipped. New books start as Discovered.</p><label class="field">Books<textarea name="books" rows="8" required placeholder="A book title — Author name"></textarea></label><label class="field" style="margin-top:14px">Source<input name="source" placeholder="e.g. book club, screenshot, friend"></label><p class="form-info">'+'New records are saved locally. Only book titles and authors are ever sent anywhere — to Open Library, to find covers (you can turn that off in Data & backups).'+'</p><div id="add-error" class="dialog-error"></div></div><div class="dialog-actions"><button class="btn" type="button" data-close="add-dialog">Cancel</button><button class="btn primary" type="submit">Add discoveries</button></div></form>';d.showModal();$('#add-form').onsubmit=async ev=>{ev.preventDefault();let f=new FormData(ev.currentTarget),records=[],dupes=0,seen=new Set(books.map(b=>norm(b.Title)+'|'+norm(b.Author)));
 for(let line of String(f.get('books')).split(/\r?\n/)){if(!line.trim())continue;let parts=line.split(/\s+—\s+|\s*\|\s*/);let Title=parts.shift().trim(),Author=parts.join(' — ').trim();if(!Title)continue;const k=norm(Title)+'|'+norm(Author);if(seen.has(k)||(!Author&&books.some(b=>norm(b.Title)===norm(Title)))){dupes++;continue}seen.add(k);records.push({Title,Author,Status:'Discovered','Audio availability':'Not checked',Source:String(f.get('source')||'Added in Reading Grove')})}
 if(!records.length){$('#add-error').textContent='No unique new titles found. '+dupes+' duplicate(s) skipped.';return}if(records.length>25){$('#add-error').textContent='Please add no more than 25 titles at once.';return}
 const btn=ev.currentTarget.querySelector('[type=submit]');btn.disabled=true;try{books.push(...records.map((b,i)=>({...b,_id:'added-'+Date.now()+'-'+i})));persist();d.close();render();toast('Added '+records.length+' books; '+dupes+' duplicate(s) skipped.');}catch(err){$('#add-error').textContent='Could not confirm addition. '+err.message;btn.disabled=false}};
}

/* ---------- covers from Open Library (title + author only are sent; can be switched off) ---------- */
const COVER_KEY='reading-grove-covers';
const coversOn=()=>{try{return localStorage.getItem(COVER_KEY)!=='off'}catch{return true}};
const coverWait=new Set();let coverBusy=false,coverBulk=null;
async function lookupCover(b){
 const q=new URLSearchParams({title:b.Title,limit:'5',fields:'title,author_name,cover_i'});
 const first=(b.Author||'').split(/[;,&]|\band\b/)[0].trim();if(first)q.set('author',first);
 const res=await fetch('https://openlibrary.org/search.json?'+q,{referrerPolicy:'no-referrer'});
 if(!res.ok)throw new Error('lookup '+res.status);
 const docs=(await res.json()).docs||[],want=norm(b.Title);
 const hit=docs.find(d=>d.cover_i&&norm(d.title)===want)||docs.find(d=>d.cover_i&&(norm(d.title).startsWith(want)||want.startsWith(norm(d.title))));
 return hit?'https://covers.openlibrary.org/b/id/'+hit.cover_i+'-M.jpg?default=false':'';
}
async function fetchCoverFor(b){
 try{const url=await lookupCover(b);b['Cover checked']=Date.now();if(url)b['Cover URL']=url;persist();return !!url}
 catch{return null}   // network trouble: leave unchecked so it can retry later
}
function refreshTileCover(b){const t=document.querySelector('[data-sid="'+CSS.escape(key(b))+'"] .cover')||document.querySelector('.cv[data-stkbook="'+CSS.escape(key(b))+'"]');if(t&&b['Cover URL']){const img=document.createElement('img');img.src=b['Cover URL'];img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();t.append(img)}}
async function queueCovers(list){
 if(!coversOn())return;
 for(const b of list)if(b&&!b['Cover URL']&&!b['Cover checked'])coverWait.add(key(b));
 if(coverBusy)return;coverBusy=true;
 try{while(coverWait.size){const id=coverWait.values().next().value;coverWait.delete(id);const b=byId(id);if(!b||b['Cover URL']||b['Cover checked'])continue;const ok=await fetchCoverFor(b);if(ok)refreshTileCover(b);if(ok===null){coverWait.clear();break}await new Promise(r=>setTimeout(r,250))}}
 finally{coverBusy=false}
}
async function findAllCovers(){
 if(coverBulk)return;const todo=activeBooks().filter(b=>!b['Cover URL']&&!b['Cover checked']);
 coverBulk={done:0,found:0,total:todo.length};
 const upd=()=>{const el=$('#cover-progress');if(el)el.textContent=coverBulk?coverBulk.done+' of '+coverBulk.total+' checked · '+coverBulk.found+' covers found':''};
 for(const b of todo){const ok=await fetchCoverFor(b);if(ok===null){toast('Couldn’t reach Open Library — covers will retry later.');break}coverBulk.done++;if(ok)coverBulk.found++;upd();await new Promise(r=>setTimeout(r,250))}
 const found=coverBulk.found;coverBulk=null;render();toast('Cover search finished · '+found+' covers found.');
}

/* ---------- selection helpers ---------- */
function toggleSel(id,on,shift){
 if(shift&&lastSel&&viewIds.includes(lastSel)&&viewIds.includes(id)){
  const a=viewIds.indexOf(lastSel),b=viewIds.indexOf(id);
  viewIds.slice(Math.min(a,b),Math.max(a,b)+1).forEach(x=>on?sel.add(x):sel.delete(x));
 }else on?sel.add(id):sel.delete(id);
 lastSel=id;render();
}
function targetIds(id){return sel.has(id)&&sel.size>1?[...sel]:[id]}

/* ---------- events ---------- */
document.addEventListener('click',async ev=>{
 const t=ev.target;
 if(!t.closest('#pop')&&!t.closest('.sort-tile'))closePop();
 if(t.matches('input[data-selall]')){const on=t.checked;viewIds.forEach(id=>on?sel.add(id):sel.delete(id));render();return}
 if(t.matches('input[data-sel]')){ev.stopPropagation();toggleSel(t.dataset.sel,t.checked,ev.shiftKey);return}
 if(t.closest('.tile-check'))return;
 if(t.id==='toast-undo'){const u=toastUndo;toastUndo=null;$('#toast').classList.remove('show');if(u)u();return}
 const tile=t.closest('.sort-tile');
 if(tile){const id=tile.dataset.sid;openPop(targetIds(id),tile);popIds=targetIds(id);focusAfter=$$('.sort-tile').indexOf(tile);return}
 let el=t.closest('button,[data-book]');if(!el)return;
 if('stkopen' in el.dataset){stackOpen=Number(el.dataset.stkopen);stackTag='';render();window.scrollTo(0,0);return}
 if('stkback' in el.dataset){stackOpen=-1;stackTag='';render();window.scrollTo(0,0);return}
 if(el.dataset.stkview){stackView=el.dataset.stkview;render();return}
 if(el.dataset.stkbook){const b=byId(el.dataset.stkbook);if(b)stkDialog(b);return}
 if(el.dataset.stkact){const id=el.dataset.id;doAction([id],el.dataset.stkact);const b=byId(id);if(b)stkDialog(b);return}
 if(el.dataset.stkdetail){const b=byId(el.dataset.stkdetail);if(b){$('#stk-dlg').close();detail(b)}return}
 if(el.dataset.act){
  const ids=popIds.length&&!$('#pop').hidden?popIds:[...sel];
  if(el.dataset.act==='details'){const b=byId(ids[0]);closePop();if(b)detail(b);return}
  const fromBulk=!!el.closest('#bulk');const list=fromBulk?[...sel]:ids;closePop();doAction(list,el.dataset.act,{animate:tab==='sort'});return;
 }
 if(el.dataset.bulk){
  const k=el.dataset.bulk;
  if(k==='clear'){sel.clear();bulkThemeOpen=false;render();return}
  if(k==='selmatching'){viewIds.forEach(id=>sel.add(id));render();return}
  if(k==='theme'){bulkThemeOpen=true;renderBulk();return}
  if(k==='theme-go'){const v=($('#bulk-theme')||{}).value||'';const label=v.trim()&&themeLabel(v.trim());if(!label)return;const ids=[...sel],undo=ids.map(id=>byId(id)).filter(Boolean).map(b=>{const prev={Themes:b.Themes};b.Themes=themesOf({Themes:(b.Themes?b.Themes+'; ':'')+label}).join('; ');return [b,prev]});persist();bulkThemeOpen=false;sel.clear();render();toast('Added theme “'+label+'” to '+undo.length+' books.',()=>{revert(undo);render()});return}
 }
 if(el.dataset.pile){const p=el.dataset.pile;pileOpen.has(p)?pileOpen.delete(p):pileOpen.add(p);render();return}
 if(el.dataset.sortmode){sortMode=el.dataset.sortmode;sortKey=null;sortOffset=0;sel.clear();render();return}
 if('sortnext' in el.dataset){const gs=sortGroups();const g=gs.find(x=>x.key===sortKey);if(g&&sortOffset+BATCH<g.items.length)sortOffset+=BATCH;else{const i=gs.findIndex(x=>x.key===sortKey);sortKey=gs.length?gs[(i+1)%gs.length].key:null;sortOffset=0}sel.clear();render();return}
 if(el.dataset.go)return go(el.dataset.go);
 if(el.dataset.mode){mode=el.dataset.mode;render();return}
 if(el.dataset.topic!==undefined){topic=el.dataset.topic;limit=48;render();return}
 if(el.dataset.close){$('#'+el.dataset.close).close();return}
 if(['backup','backup-banner','backup-side'].includes(el.id))return backupDialog();
 if(el.id==='find-covers'){if(!coversOn()){toast('Turn on “Look up covers online” first.');return}findAllCovers();return}
 if(el.id==='download-portable')return downloadPortable();
 if(el.id==='download-json')return downloadBackup();
 if(el.id==='menu'){ $('#sidebar').classList.toggle('open');return}
 if(el.id==='add')return addDialog();
 if(el.id==='more'){limit+=48;render();return}
 if(el.dataset.book){const b=books.find(b=>key(b)===el.dataset.book);if(b)detail(b)}
});
document.addEventListener('change',ev=>{
 if(ev.target.id==='stk-theme'){const v=ev.target.value.trim(),t=v&&themeLabel(v);if(!t)return;const ds=stackData();let i=ds.findIndex(s=>s.tagList.includes(t));if(i<0)i=ds.findIndex(s=>[...s.filed,...s.cross].some(b=>themesOf(b).includes(t)));if(i>=0){stackOpen=i;stackTag=t;render();window.scrollTo(0,0)}else toast('No theme called “'+v+'”.')}
 if(ev.target.id==='status-filter'){statusFilter=ev.target.value;limit=48;render()}
 if(ev.target.id==='type-filter'){typeFilter=ev.target.value;limit=48;render()}
 if(ev.target.id==='covers-toggle'){try{localStorage.setItem(COVER_KEY,ev.target.checked?'on':'off')}catch{}}
 if(ev.target.id==='sort-group'){sortKey=ev.target.value;sortOffset=0;sel.clear();render()}
 if(ev.target.id==='bulk-audio'&&ev.target.value){const v=ev.target.value,ids=[...sel];const undo=applyPatch(ids,{'Audio availability':v});sel.clear();render();toast('Marked '+undo.length+' books: '+v+'.',()=>{revert(undo);render()})}
});
document.addEventListener('input',ev=>{if(ev.target.id==='search'){const pos=ev.target.selectionStart;search=ev.target.value;limit=48;render();const input=$('#search');input.focus();try{input.setSelectionRange(pos,pos)}catch{}}});
document.addEventListener('keydown',ev=>{
 if(ev.key==='Escape')closePop();
 if(ev.target.id==='bulk-theme'&&ev.key==='Enter'){ev.preventDefault();document.querySelector('[data-bulk="theme-go"]').click();return}
 if((ev.key==='Enter'||ev.key===' ')&&ev.target.matches('tr[data-book]')){ev.preventDefault();ev.target.click();return}
 const tile=ev.target.closest&&ev.target.closest('.sort-tile');
 if(tile&&!ev.metaKey&&!ev.ctrlKey&&!ev.altKey&&!ev.target.matches('input,select,textarea')){
  const map={r:'finished',n:'tbr:Now',s:'tbr:Soon',l:'tbr:Later',i:'interested',x:'notforme'};const k=ev.key.toLowerCase();
  if(map[k]){ev.preventDefault();focusAfter=$$('.sort-tile').indexOf(tile);doAction(targetIds(tile.dataset.sid),map[k],{animate:true});return}
  if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();openPop(targetIds(tile.dataset.sid),tile);return}
  if(k==='d'){const b=byId(tile.dataset.sid);if(b)detail(b)}
 }
});
// hover/focus peek in the Sorting room
function peek(ev){const tile=ev.target.closest&&ev.target.closest('.sort-tile');if(!tile)return;const b=byId(tile.dataset.sid),p=$('#peek');if(b&&p)p.innerHTML=peekHTML(b)}
document.addEventListener('mouseover',peek);document.addEventListener('focusin',peek);
// drag & drop
document.addEventListener('dragstart',ev=>{const tile=ev.target.closest&&ev.target.closest('.sort-tile,.stack-book[data-sid]');if(!tile)return;closePop();dragIds=targetIds(tile.dataset.sid);ev.dataTransfer.setData('text/plain',dragIds.join(','));ev.dataTransfer.effectAllowed='move';dragIds.forEach(id=>{const x=document.querySelector('[data-sid="'+CSS.escape(id)+'"]');if(x)x.classList.add('dragging')});document.body.classList.add('is-dragging')});
document.addEventListener('dragend',()=>{dragIds=[];document.body.classList.remove('is-dragging');$$('.dragging,.over').forEach(x=>x.classList.remove('dragging','over'))});
document.addEventListener('dragover',ev=>{const z=ev.target.closest&&ev.target.closest('[data-drop]');if(!z||!dragIds.length)return;ev.preventDefault();ev.dataTransfer.dropEffect='move';$$('.over').forEach(x=>{if(x!==z)x.classList.remove('over')});z.classList.add('over')});
document.addEventListener('dragleave',ev=>{const z=ev.target.closest&&ev.target.closest('[data-drop]');if(z&&!z.contains(ev.relatedTarget))z.classList.remove('over')});
document.addEventListener('drop',ev=>{const z=ev.target.closest&&ev.target.closest('[data-drop]');if(!z||!dragIds.length)return;ev.preventDefault();const ids=dragIds;dragIds=[];z.classList.remove('over');document.body.classList.remove('is-dragging');doAction(ids,z.dataset.drop,{animate:true})});
window.addEventListener('hashchange',()=>{let x=location.hash.slice(1);if(x!==tab)go(x)});
let lastWidth=window.innerWidth;window.addEventListener('resize',()=>{if(Math.abs(lastWidth-window.innerWidth)>60){lastWidth=window.innerWidth;render()}});
(()=>{originalHTML=document.documentElement.outerHTML;const seed=validate(JSON.parse($('#embedded-catalogue').textContent));let current=seed;try{const saved=localStorage.getItem(STORAGE_KEY);if(saved){const parsed=validate(JSON.parse(saved));if(parsed.savedAt>=seed.savedAt)current=parsed;}}catch{storageOK=false;}
 books=current.books;savedAt=current.savedAt;migrate(books);logReadMarks(books);
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state()))}catch{storageOK=false}
 tab=pages.some(p=>p[0]===location.hash.slice(1))?location.hash.slice(1):'home';mode=defaultMode(tab);render()})();
