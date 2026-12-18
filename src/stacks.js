/* ---------- The Stacks: library aisle, bookcases, book pop-up ---------- */
const stkHome=new Map();let stackOpen=-1,stackView='covers',stackTag='';
const READ_LOG_KEY='reading-grove-read-log-1';
// Books marked as read in the Stacks mockup; applied once, never over a decision already made in the app.
const READ_LOG=['A Court of Thorns and Roses','A Psalm for the Wild-Built','Atomic Habits','Braiding Sweetgrass','The Light Eaters','The Hobbit','American Gods','Harry Potter','Outlander','The Famous Five','The Left Hand of Darkness'];
function logReadMarks(list){
 try{if(localStorage.getItem(READ_LOG_KEY))return false}catch{}
 let n=0;for(const b of list){if(READ_LOG.includes(b.Title)&&!['Finished','Reading','Not for me','Shelved'].includes(b.Status)){b.Status='Finished';b.Horizon=null;n++}}
 try{localStorage.setItem(READ_LOG_KEY,'1')}catch{}
 return n>0;
}
const stk_c={fin:'#3f8f5b',rd:'#7b5aa6',tbr:'#3f7cb5',int:'#d4658a',shf:'#8b8466'};
function stkInfo(b){const s=b.Status;if(s==='Finished')return['fin','✓','Read'];if(s==='Reading')return['rd','▶','Reading now'];if(s==='TBR')return['tbr',(b.Horizon||'T')[0],'TBR · '+(b.Horizon||'unplanned')];if(s==='Interested')return['int','♥','Interested'];if(s==='Shelved')return['shf','▫','Shelved'];if(s==='Not for me')return['nfm','✕','Not for me'];return null}
const stkSticker=b=>{const k=stkInfo(b);return k?'<i class="stk '+k[0]+'" title="'+k[2]+'">'+k[1]+'</i>':''};
const stkFade=b=>b.Status==='Not for me'?' nfm':'';
function stkSty(b,small){const h=hash(b.Title),[bg,fg]=color(b);return '--bg:'+bg+';--fg:'+fg+';--w:'+(small?(9+h%6):(34+h%12))+'px;--h:'+(small?(26+(h>>3)%16):(120+(h>>3)%40))+'px'}
/* filing: one home stack (most theme hits; ties -> first-listed theme's stack, then the smaller stack), cross-listed under the others */
function stackData(){
 const defs=STACK_DEFS.map(d=>({...d,filed:[],cross:[],tags:{}})),by=Object.fromEntries(defs.map(d=>[d.n,d]));
 const hit=b=>{const h={};themesOf(b).forEach(t=>{const s=STACK_MAP[t];if(s)h[s]=(h[s]||0)+1});return h};
 const size={};books.forEach(b=>Object.keys(hit(b)).forEach(s=>size[s]=(size[s]||0)+1));
 const loose=[];
 books.forEach(b=>{const h=Object.entries(hit(b));if(!h.length){loose.push(b);return}
  const first=STACK_MAP[themesOf(b)[0]];h.sort((x,y)=>y[1]-x[1]||(y[0]===first)-(x[0]===first)||size[x[0]]-size[y[0]]);
  h.forEach(([s],i)=>{const o=by[s];(i?o.cross:o.filed).push(b);themesOf(b).filter(t=>STACK_MAP[t]===s).forEach(t=>o.tags[t]=(o.tags[t]||0)+1)});
  stkHome.set(key(b),h[0][0])});
 if(loose.length)defs.push({n:'Not yet shelved',code:'NEW',filed:loose,cross:[],tags:{}});
 defs.forEach(d=>{d.tagList=Object.entries(d.tags).sort((a,b)=>b[1]-a[1]).map(([t])=>t);d.filed.sort((a,b)=>a.Title.localeCompare(b.Title));d.cross.sort((a,b)=>a.Title.localeCompare(b.Title))});
 return defs.sort((a,b)=>b.filed.length-a.filed.length);
}
const stkCode=n=>(STACK_DEFS.find(d=>d.n===n)||{}).code||'';
function stkAisle(ds){
 return '<div class="room"><div class="ceiling"><i></i><i></i><i></i><i></i></div><div class="aisle">'+ds.map((s,i)=>{
  const per=Math.max(1,Math.ceil(s.filed.length/8)),rows=[];for(let k=0;k<8;k++)rows.push(s.filed.slice(k*per,(k+1)*per));
  return '<button class="range" data-stkopen="'+i+'" aria-label="Open '+e(s.n)+'"><span class="sign"><b>'+s.code+' · '+s.filed.length+'</b><em>'+e(s.n.split(/,| &/)[0])+'</em><span>'+e(s.n)+'</span></span><span class="case">'+rows.map(r=>'<span class="shelfrow">'+r.map(b=>{const k=stkInfo(b);return '<i class="sp'+(hash(b.Title)%23===0?' lean':'')+stkFade(b)+'" title="'+e(b.Title)+'" style="'+stkSty(b,true)+'">'+(k&&b.Status!=='Not for me'?'<b class="dot" style="background:'+stk_c[k[0]]+'"></b>':'')+'</i>'}).join('')+'</span>').join('')+'</span><span class="plinth"></span></button>'}).join('')+'</div><div class="floor"></div></div>';
}
function stkCapacity(){const w=Math.max(500,Math.min(1300,window.innerWidth)-130);return stackView==='covers'?Math.max(4,Math.floor(w/112)):Math.max(10,Math.floor(w/44))}
/* shelf packing: busy themes get full-width shelves, small ones share a shelf as half/third bays */
function stkPack(sections,cap){const rows=[],bays=[];
 sections.forEach(sec=>{let i=0;const n=sec.books.length;while(n-i>=cap){rows.push([{...sec,books:sec.books.slice(i,i+cap),slots:cap,cont:i>0}]);i+=cap}
  const rem=n-i;if(rem>0)bays.push({...sec,books:sec.books.slice(i),slots:Math.max(rem,stackView==='covers'?2:4),cont:i>0})});
 bays.sort((a,b)=>b.slots-a.slots);const fill=[];
 bays.forEach(b=>{let r=fill.find(r=>r.used+b.slots<=cap);if(!r){r={used:0,bays:[]};fill.push(r)}r.used+=b.slots;r.bays.push(b)});
 return rows.concat(fill.map(r=>r.bays));
}
function stkBook(b,slots,home){
 const hit=stackTag&&themesOf(b).includes(stackTag)?' hit':'',id=e(key(b));
 if(stackView==='spines')return '<button class="bsp'+stkFade(b)+hit+'" data-stkbook="'+id+'" style="'+stkSty(b)+'" title="'+e(b.Title+' — '+(b.Author||''))+'"><span>'+e(b.Title)+'</span>'+stkSticker(b)+'</button>';
 const url=safeURL(b['Cover URL']);
 return '<div class="cvw" style="--slots:'+slots+'"><button class="cv'+stkFade(b)+hit+'" data-stkbook="'+id+'" style="'+stkSty(b)+'" title="'+e(b.Title+' — '+(b.Author||''))+'">'+(home?'<span class="from">'+stkCode(stkHome.get(key(b)))+'</span>':'')+'<span class="o">✳</span><span class="t">'+e(b.Title)+'</span><span class="a">'+e((b.Author||'').split(';')[0])+'</span>'+(url?'<img src="'+e(url)+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">':'')+stkSticker(b)+'</button></div>';
}
function stkRows(rows,cap,home){return rows.map(r=>'<div class="lrow"><div class="bays">'+r.map(bay=>'<div class="bay'+(home?' xbay':'')+'" style="flex:0 0 '+(bay.slots/cap*100)+'%"><div class="items">'+bay.books.map(b=>stkBook(b,bay.slots,home)).join('')+'</div><div class="lip"><span class="label"><b>'+e(bay.label)+'</b>'+(bay.cont?'cont. · ':'')+bay.books.length+'</span></div></div>').join('')+'</div></div>').join('')}
function stkCase(s){
 const rank=Object.fromEntries(s.tagList.map((t,k)=>[t,k])),top=s.tagList.slice(0,9),sec={};top.forEach(t=>sec[t]=[]);sec['Other themes']=[];
 s.filed.forEach(b=>{const t=themesOf(b).filter(x=>x in rank).sort((a,c)=>rank[a]-rank[c]).find(x=>top.includes(x))||'Other themes';sec[t].push(b)});
 const sections=Object.keys(sec).filter(k=>sec[k].length).map(k=>({label:k,books:sec[k]})),cap=stkCapacity();
 const xs=s.cross.length?stkPack([{label:'Cross-listed from other stacks',books:s.cross}],cap):[];
 return '<div class="room inside-room"><div class="inside"><div class="bigsign"><div class="sign"><b>'+s.code+' · '+s.filed.length+' books</b><span>'+e(s.n)+'</span></div><div><h2>'+e(s.n)+'</h2><small>'+s.filed.length+' filed here · '+s.cross.length+' cross-listed · '+s.tagList.length+' themes</small></div><div class="seg"><button data-stkview="covers" class="'+(stackView==='covers'?'on':'')+'">▦ Covers</button><button data-stkview="spines" class="'+(stackView==='spines'?'on':'')+'">▥ Spines</button></div></div><div class="bigcase">'+stkRows(stkPack(sections,cap),cap,false)+(xs.length?'<div class="xnote">▸ Also cross-listed here — filed in other stacks (red tag = home range)</div>'+stkRows(xs,cap,true):'')+'</div><div class="plinth"></div></div><div class="floor"></div></div>';
}
function stacksView(){
 const ds=stackData(),cur=stackOpen>=0&&stackOpen<ds.length?ds[stackOpen]:null,total=books.length;
 const allThemes=[...new Set(books.flatMap(themesOf))].sort();
 const legend='<div class="legend"><span>Sticker key:</span><span><i class="stk fin">✓</i> Read</span><span><i class="stk rd">▶</i> Reading now</span><span><i class="stk tbr">S</i> TBR (N / S / L)</span><span><i class="stk int">♥</i> Interested</span><span><i class="stk nfm">✕</i> Not for me (faded)</span><span class="legend-end">no sticker = still to sort</span></div>';
 const tools='<div class="stk-tools">'+(cur?'<button class="btn" data-stkback>← Back to the aisle</button>':'')+'<input id="stk-theme" list="stk-themes" placeholder="Find a theme… try “fae” or “trees”" autocomplete="off" value="'+e(stackTag)+'"><datalist id="stk-themes">'+allThemes.map(t=>'<option value="'+e(t)+'">').join('')+'</datalist></div>';
 return heading('The Stacks','Walk the aisle. Every spine is one of your '+total+' books, standing in the range it’s filed under. Click a range to step up to the shelves; click any book to take it down.')+'<div class="stk-bar">'+tools+'</div>'+legend+(cur?stkCase(ds[stackOpen]):stkAisle(ds))+'<p class="stk-note">Each book is filed under one main stack and cross-listed under the others its themes touch. Every detailed theme is still searchable in All books.</p>';
}
function stkDialog(b){
 let dlg=document.getElementById('stk-dlg');if(!dlg){dlg=document.createElement('dialog');dlg.id='stk-dlg';document.body.appendChild(dlg);dlg.addEventListener('click',ev=>{if(ev.target===dlg)dlg.close()})}
 const k=stkInfo(b),home=stkHome.get(key(b)),others=[...new Set(themesOf(b).map(t=>STACK_MAP[t]).filter(s=>s&&s!==home))];
 const url=safeURL(b['Cover URL']);
 const opt=(act,cls,g,txt)=>'<button class="btn" data-stkact="'+act+'" data-id="'+e(key(b))+'"><i class="stk '+cls+'">'+g+'</i>'+txt+'</button>';
 dlg.innerHTML='<div class="dh"><span>book_details.exe</span><button class="x" data-close="stk-dlg" aria-label="Close">×</button></div><div class="db"><div><div class="cv big-cv'+stkFade(b)+'" style="'+stkSty(b)+'"><span class="o">✳</span><span class="t">'+e(b.Title)+'</span><span class="a">'+e((b.Author||'').split(';')[0])+'</span>'+(url?'<img src="'+e(url)+'" alt="" referrerpolicy="no-referrer" onerror="this.remove()">':'')+stkSticker(b)+'</div></div><div><h2>'+e(b.Title)+'</h2><p class="by">'+e(b.Author||'Unknown author')+(b.Type?' · '+e(b.Type):'')+'</p><div class="tg">'+themesOf(b).map(t=>'<span>'+e(t)+'</span>').join('')+'</div><p class="facts"><b>Status</b>'+(k?e(k[2]):'Still to sort')+'<br>'+(home?'<b>Filed in</b>'+e(home)+' ('+stkCode(home)+')':'')+(others.length?'<br><b>Also in</b>'+others.map(e).join(' · '):'')+(b.Source?'<br><b>Source</b>'+e(b.Source):'')+'</p>'+(b['Why read it']?'<div class="why"><b>Why read it</b><br>“'+e(b['Why read it'])+'”</div>':'')+'<div class="setrow"><h4>Set status</h4><div class="opts">'+opt('finished','fin','✓','I’ve read it')+opt('reading','rd','▶','Reading now')+opt('tbr:Now','rd','N','TBR · Now')+opt('tbr:Soon','tbr','S','TBR · Soon')+opt('tbr:Later','tbr','L','TBR · Later')+opt('interested','int','♥','Interested')+opt('shelved','shf','▫','Shelve')+opt('notforme','nfm','✕','Not for me')+'</div><p class="more"><button class="text-btn" data-stkdetail="'+e(key(b))+'">Edit all details →</button></p></div></div></div>';
 if(!dlg.open)dlg.showModal();
}
