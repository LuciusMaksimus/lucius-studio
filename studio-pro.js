/* Lucius Studio workspace. Originals are referenced by ID; edits are nondestructive. */
(function(){
'use strict';
const $p=s=>document.querySelector(s), $$p=s=>Array.from(document.querySelectorAll(s));
const id=()=>uid(), copy=x=>structuredClone(x), limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const sections={
 photo:[['library','Библиотека'],['photo','Свет и детали'],['photo-color','Цвет'],['photo-filters','Фильтры'],['layers','Слои и ретушь'],['print','Печать и галерея']],
 video:[['library','Библиотека'],['cut','Быстрая сборка'],['edit','Монтаж'],['color','Цвет'],['audio','Звук']]
};
const isPhotoTab=t=>['photo','photo-color','photo-filters','layers'].includes(t);
const hues=['Красный','Оранжевый','Жёлтый','Зелёный','Бирюзовый','Синий','Фиолетовый','Пурпурный'];
const basic=[['exposure','Экспозиция'],['contrast','Контраст'],['highlights','Света'],['shadows','Тени'],['whites','Белый'],['blacks','Чёрный'],['temperature','Температура'],['tint','Оттенок'],['saturation','Насыщенность'],['texture','Текстура'],['clarity','Чёткость'],['sharpness','Резкость']];
const neutral=()=>Object.fromEntries(basic.map(([k])=>[k,0]));
const line=()=>[[0,0],[1,1]];
const grade=()=>({...neutral(),curves:{rgb:line(),r:line(),g:line(),b:line()},hsl:Array.from({length:8},()=>[0,0,0]),wheels:{}});
const track=(kind,name)=>({id:id(),kind,name,mute:false,solo:false,volume:100,pan:0,eq:[0,0,0]});
function data(){
 if(!state.pro||state.pro.version!==1)state.pro={version:1,assets:[],timeline:{ratio:'9:16',tracks:[track('video','Видео 1'),track('audio','Аудио 1')],clips:[]},photos:{},book:[]};
 return state.pro;
}
let ui={split:50,mode:'photo',tab:'library',asset:null,photo:null,layer:null,clip:null,time:0,sourceTime:0,source:false,markIn:0,markOut:null,zoom:65,tool:'select',trim:'ripple',curve:'rgb',hsl:0,brush:'mask',brushSize:35,playing:false,clock:0,base:0,raf:0,drawSeq:0,viewGen:0,search:'',rating:0,tag:'',bookPage:0,undo:[],redo:[],media:new Map(),audio:null,mix:null,record:null,recording:false,prepared:null};
const root=()=>document.getElementById('pro-root');
const asset=k=>data().assets.find(a=>a.id===k);
const timeline=()=>data().timeline;
const clip=k=>timeline().clips.find(c=>c.id===k);
const layer=()=>data().photos[ui.photo]?.layers.find(l=>l.id===ui.layer);
const duration=()=>Math.max(0,...timeline().clips.map(c=>c.start+c.dur));
const fmt=t=>{t=Math.max(0,Number(t)||0);return Math.floor(t/60)+':'+pad(Math.floor(t%60))+'.'+pad(Math.floor(t*100)%100)};
function snapshot(){let d=data();return copy({timeline:d.timeline,photos:d.photos,book:d.book})}
function restore(s){Object.assign(data(),copy(s));ui.clip=null;ui.layer=null;ui.viewGen++;stop();save();show()}
function commit(before){ui.undo.push(before);if(ui.undo.length>40)ui.undo.shift();ui.redo=[];save()}
function change(fn,refresh=true){if(ui.playing)stop();let before=snapshot();fn();commit(before);if(refresh)show();else paint()}
function save(){persist()}
function undo(){if(!ui.undo.length)return;ui.redo.push(snapshot());restore(ui.undo.pop())}
function redo(){if(!ui.redo.length)return;ui.undo.push(snapshot());restore(ui.redo.pop())}
function button(label,act,extra='',cls='btn'){return '<button type="button" class="'+cls+'" data-act="'+act+'" '+extra+'>'+label+'</button>'}
function field(label,key,value,type='number',attrs=''){return '<label>'+label+'<input type="'+type+'" data-field="'+key+'" value="'+esc(value??'')+'" '+attrs+'></label>'}
function select(label,key,value,items){return '<label>'+label+'<select data-field="'+key+'">'+items.map(([v,l])=>'<option value="'+esc(v)+'" '+(String(v)===String(value)?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>'}
const choices=a=>a.map(x=>[x,x]);
function slider(label,key,v,min=-100,max=100){return '<label>'+label+' <span class="pro-muted" data-val="'+key+'">'+Number(v||0).toFixed(0)+'</span><input type="range" min="'+min+'" max="'+max+'" step="1" data-field="'+key+'" value="'+(v||0)+'"></label>'}
function header(title,desc,actions=''){return '<div class="page-head"><div><div class="eyebrow">Lucius Studio / Мастерская</div><h1>'+title+'</h1><p class="sub">'+desc+'</p></div><div class="pro-actions">'+actions+'</div></div>'}
function tabsHTML(){
 return '<div class="pro-mode-switch" role="group" aria-label="Тип редактора">'+
 [['photo','Фото','Обработка снимков'],['video','Видео','Монтаж и звук']].map(([k,l,d])=>'<button data-mode="'+k+'" aria-pressed="'+(ui.mode===k)+'" class="'+(ui.mode===k?'active':'')+'"><strong>'+l+'</strong><small>'+d+'</small></button>').join('')+
 '</div><nav class="pro-tabs" aria-label="Разделы редактора">'+sections[ui.mode].map(([k,l])=>'<button data-tab="'+k+'" aria-pressed="'+(ui.tab===k)+'" class="'+(ui.tab===k?'active':'')+'">'+l+'</button>').join('')+'</nav>'
}
function switchMode(mode){
 if(!sections[mode]||mode===ui.mode)return;
 stop();ui.mode=mode;ui.tab='library';ui.source=false;ui.cropMode=false;show();
}
function show(){
 if(page!=='pro')return;
 if(ui.photo&&!asset(ui.photo)){ui.photo=null;ui.layer=null}
 if(isPhotoTab(ui.tab)&&!ui.photo){let first=data().assets.find(a=>a.kind==='image');if(first){ui.photo=first.id;if(!data().photos[first.id])data().photos[first.id]={layers:[{id:id(),kind:'image',asset:first.id,name:first.name,grade:grade(),opacity:100,blend:'source-over',strokes:[]}]};ui.layer=data().photos[first.id].layers.at(-1).id}}
 let r=root();if(!r)return;let scroll=$p('#pro-scroll')?.scrollLeft||0;
 r.innerHTML=tabsHTML()+'<div id="pro-content">'+(ui.tab==='library'?libraryHTML():isPhotoTab(ui.tab)?photoHTML():ui.tab==='print'?printHTML():editHTML())+'</div>';
 bind();if($p('#pro-scroll'))$p('#pro-scroll').scrollLeft=scroll;if(ui.tab==='print')paintBook();else if(ui.tab!=='library'){bindCanvas();paint();if(isPhotoTab(ui.tab))drawCurve()}
}
function mount(){
 let r=$p('#workspace');r.innerHTML=header('Мастерская','Монтаж и обработка с общими исходниками.',button('↶ Отменить','undo')+button('↷ Повторить','redo'))+'<div id="pro-root"></div>';
 // Keep the tabs and inspector intact while updating the project.
 show();
}
function libraryHTML(){
 let list=data().assets.filter(a=>(ui.mode==='video'||a.kind==='image')&&(!ui.rating||a.rating>=ui.rating)&&(!ui.tag||a.tags.some(t=>t.toLowerCase().includes(ui.tag.toLowerCase())))&&(!ui.search||(a.name+' '+a.tags.join(' ')).toLowerCase().includes(ui.search.toLowerCase())));
 return '<section class="pro-panel"><div class="pro-row">'+button(ui.mode==='photo'?'＋ Импорт фото':'＋ Импорт медиа','import','','btn primary')+'<input hidden id="pro-files" type="file" accept="image/jpeg,image/png,image/webp,video/*,audio/*" multiple>'+button('Изменить рейтинг / теги','metadata',ui.asset?'':'disabled')+'</div>'+
 '<div class="pro-row" style="margin-top:10px"><input id="pro-search" placeholder="Поиск по имени и тегам" value="'+esc(ui.search)+'"><select id="pro-rating"><option value="0">Все рейтинги</option>'+[1,2,3,4,5].map(n=>'<option '+(ui.rating===n?'selected':'')+' value="'+n+'">От '+n+' ★</option>').join('')+'</select></div>'+
 '<div class="pro-library">'+list.map(a=>'<article class="pro-asset" style="'+(ui.asset===a.id?'border-color:var(--glow)':'')+'"><button data-asset="'+a.id+'" style="width:100%;padding:0;text-align:left">'+(a.thumb||a.kind==='image'?'<img src="'+esc(imageSrc(a.thumb||a.file))+'" alt="">':'<div class="placeholder">♫</div>')+'<strong>'+esc(a.name)+'</strong></button><div class="pro-stars">'+[1,2,3,4,5].map(n=>'<button data-star="'+n+'" data-id="'+a.id+'">'+(n<=a.rating?'★':'☆')+'</button>').join('')+'</div><div class="pro-muted">'+esc(({image:'Фото',video:'Видео',audio:'Аудио'})[a.kind]+' · '+a.tags.join(', '))+'</div>'+(ui.mode==='video'?button('В исходную ленту','open-source','data-id="'+a.id+'"'):(a.kind==='image'?button('Обработать','open-photo','data-id="'+a.id+'"'):''))+'</article>').join('')+'</div>'+(!list.length?'<p class="pro-muted" style="padding:18px">Импортируй исходники или измени фильтр поиска.</p>':'')+'</section>';
}
async function importFiles(files){
 let added=[];
 for(let f of files){
  try{
   let kind=f.type.startsWith('image/')?'image':f.type.startsWith('video/')?'video':f.type.startsWith('audio/')?'audio':null;
   if(!kind)throw Error('неподдерживаемый тип');
   if(f.size>100*1024*1024)throw Error('файл больше 100 МБ');
   let a={id:id(),name:f.name,kind,rating:0,tags:[],duration:kind==='image'?3:0,file:'',thumb:''};
   if(kind==='image'){
    let blob=f;if(!/^image\/(jpeg|png|webp)$/.test(f.type))throw Error('используй JPEG, PNG или WebP');
    a.file=storeImage(await blobData(blob));a.thumb=a.file;
   }else{
    if(storageMode!=='indexedDB')throw Error('для медиа требуется IndexedDB');
    a.duration=await mediaDuration(f,kind);
    a.file='vid_'+id();state.videos=state.videos||{};state.videos[a.file]=f;
    if(kind==='video'){let thumb=await videoThumb(f);if(thumb)a.thumb=storeImage(thumb)}
   }
   data().assets.push(a);added.push(a);
  }catch(e){toast(f.name+': '+e.message)}
 }
 if(added.length){ui.asset=added[0].id;save();show();toast('Импортировано: '+added.length)}return added;
}
function mediaDuration(blob,kind){
 return new Promise((resolve,reject)=>{
  let el=document.createElement(kind),url=URL.createObjectURL(blob),timer=setTimeout(()=>done(false),10000);
  function done(ok){clearTimeout(timer);let d=el.duration;el.removeAttribute('src');el.load();URL.revokeObjectURL(url);ok&&Number.isFinite(d)&&d>0?resolve(d):reject(Error('кодек или длительность не поддерживаются'))}
  el.onloadedmetadata=()=>done(true);el.onerror=()=>done(false);el.src=url;
 });
}
function metadata(){
 let a=asset(ui.asset);if(!a)return;
 showModal(modalHead('Метаданные')+'<div class="field"><label>Название<input id="pro-meta-name" value="'+esc(a.name)+'"></label><label>Теги через запятую<input id="pro-meta-tags" value="'+esc(a.tags.join(', '))+'"></label></div><div class="modal-actions"><button class="btn primary" id="pro-meta-save">Сохранить</button></div>');
 $p('#pro-meta-save').onclick=()=>{a.name=$p('#pro-meta-name').value.trim()||a.name;a.tags=$p('#pro-meta-tags').value.split(',').map(x=>x.trim()).filter(Boolean);closeModal();save();show()};
}
function newClip(a,start=0,src=0,dur=null,trackId=null){
 let tr=timeline().tracks.find(t=>t.id===trackId)||timeline().tracks.find(t=>t.kind===(a?.kind==='audio'?'audio':'video'));
 return {id:id(),kind:a?.kind||'title',asset:a?.id||null,track:tr.id,start,dur:dur??a?.duration??3,src,grade:grade(),transform:{x:0,y:0,scale:100,rotation:0,opacity:100},blend:'source-over',keys:{},speed:[[0,1],[1,1]],text:'Новый титр',color:'#ffffff',volume:100,fadeIn:0,fadeOut:0};
}
function insertAsset(a,at=duration(),src=0,dur=null,trackId=null){
 if(!a)return;
 change(()=>{let c=newClip(a,at,src,dur,trackId);timeline().clips.push(c);ui.clip=c.id;ui.time=at;ui.source=false;ui.mode='video';ui.tab='edit'});
}
function openPhoto(k){
 stop();ui.cropMode=false;let a=asset(k);if(!a||a.kind!=='image')return;
 if(!data().photos[k])data().photos[k]={layers:[{id:id(),kind:'image',asset:k,grade:grade(),opacity:100,blend:'source-over',strokes:[],mask:null}]};
 ui.mode='photo';ui.photo=k;ui.layer=data().photos[k].layers.at(-1).id;ui.tab='photo';ui.source=false;save();show();
}
function addTrack(kind){
 change(()=>{let n=timeline().tracks.filter(t=>t.kind===kind).length+1;timeline().tracks.push(track(kind,(kind==='audio'?'Аудио':kind==='adjust'?'Коррекция':'Видео')+' '+n))});
}
function mapSpeed(c,t){
 let pts=(c.speed?.length?c.speed:[[0,1],[1,1]]).slice().sort((a,b)=>a[0]-b[0]),x=limit(t/Math.max(.001,c.dur),0,1),sum=0;
 for(let i=1;i<pts.length;i++){let [a,va]=pts[i-1],[b,vb]=pts[i];if(x<=a)break;let z=Math.min(x,b),d=z-a,vz=va+(vb-va)*d/Math.max(.0001,b-a);sum+=d*(va+vz)/2;if(x<=b)break}
 return sum*c.dur;
}
function speedAt(c,t){let p=(c.speed?.length?c.speed:[[0,1],[1,1]]),x=limit(t/Math.max(.001,c.dur),0,1);for(let i=1;i<p.length;i++){if(x<=p[i][0]){let [a,u]=p[i-1],[b,v]=p[i];return u+(v-u)*(x-a)/Math.max(.0001,b-a)}}return p.at(-1)[1]}
function valueAt(c,k,t){
 let base=c.transform?.[k]??({x:0,y:0,scale:100,rotation:0,opacity:100})[k],ks=c.keys?.[k]||[];if(!ks.length)return base;
 let p=ks.slice().sort((a,b)=>a.t-b.t);if(t<=p[0].t)return p[0].v;
 for(let i=1;i<p.length;i++)if(t<=p[i].t){let a=p[i-1],b=p[i],f=(t-a.t)/Math.max(.0001,b.t-a.t);if(b.ease==='smooth')f=f*f*(3-2*f);else if(b.ease==='in')f=f*f;else if(b.ease==='out')f=1-(1-f)**2;return a.v+(b.v-a.v)*f}
 return p.at(-1).v;
}
function splitClip(c,at){
 let off=at-c.start;if(off<.05||off>c.dur-.05)return;
 let n=copy(c);n.id=id();n.start=at;n.src=c.src+mapSpeed(c,off);n.dur=c.dur-off;
 // Preserve animation at the split boundary.
 for(let k of Object.keys(c.keys||{})){let v=valueAt(c,k,off),old=c.keys[k];n.keys[k]=[{t:0,v,ease:'linear'},...old.filter(p=>p.t>off).map(p=>({...p,t:p.t-off}))];c.keys[k]=[...old.filter(p=>p.t<off),{t:off,v,ease:'linear'}]}
 c.dur=off;c.speed=[[0,1],[1,1]];n.speed=[[0,1],[1,1]];
 timeline().clips.push(n);ui.clip=n.id;
}
function moveRipple(c,delta){for(let x of timeline().clips)if(x.id!==c.id&&x.track===c.track&&x.start>=c.start+c.dur-.001)x.start=Math.max(0,x.start+delta)}
function edgeBounds(c,side){
 let a=asset(c.asset),limited=a&&['video','audio'].includes(a.kind),first=c.speed?.[0]?.[1]||1,last=c.speed?.at(-1)?.[1]||1;
 if(side==='start')return [Math.max(-c.start,limited?-c.src/first:-c.start),c.dur-.05];
 return [-c.dur+.05,limited?Math.max(0,(a.duration-c.src-mapSpeed(c,c.dur))/last):120];
}
function edge(c,side,d){
 let old=c.dur,sp=copy(c.speed||[[0,1],[1,1]]),first=sp[0][1],last=sp.at(-1)[1];
 if(side==='start'){
  if(d>=0){let shift=mapSpeed(c,d);c.speed=speedSlice(c,d,old);c.src+=shift;
   for(let k of Object.keys(c.keys||{})){let v=valueAt(c,k,d);c.keys[k]=[{t:0,v,ease:'linear'},...c.keys[k].filter(p=>p.t>d).map(p=>({...p,t:p.t-d}))]}}
  else{let extra=-d,newDur=old+extra;c.src=Math.max(0,c.src-extra*first);c.speed=[[0,first],...sp.map(([x,v])=>[(extra+x*old)/newDur,v])];for(let k of Object.keys(c.keys||{}))c.keys[k].forEach(p=>p.t+=extra)}
  c.start+=d;c.dur-=d;
 }else{
  if(d<=0)c.speed=speedSlice(c,0,old+d);
  else{let n=old+d;c.speed=[...sp.map(([x,v])=>[x*old/n,v]),[1,last]]}
  c.dur+=d;for(let k of Object.keys(c.keys||{}))c.keys[k]=c.keys[k].filter(p=>p.t<=c.dur);
 }
}
function trim(c,side,amount,mode){
 let a=asset(c.asset);
 if(mode==='slip'){let max=a&&['video','audio'].includes(a.kind)?a.duration:Infinity;c.src=limit(c.src+amount,0,Math.max(0,max-mapSpeed(c,c.dur)));return}
 if(mode==='slide'){
  let others=timeline().clips.filter(x=>x.track===c.track&&x.id!==c.id),left=others.find(x=>Math.abs(x.start+x.dur-c.start)<.02),right=others.find(x=>Math.abs(x.start-c.start-c.dur)<.02);
  if(!left||!right){toast('Для сдвига клипа нужны соседние клипы');return}
  let l=edgeBounds(left,'end'),r=edgeBounds(right,'start'),d=limit(amount,Math.max(l[0],r[0]),Math.min(l[1],r[1]));
  edge(left,'end',d);c.start+=d;edge(right,'start',d);return;
 }
 if(mode==='roll'){
  let at=side==='end'?c.start+c.dur:c.start,other=timeline().clips.find(x=>x.track===c.track&&x.id!==c.id&&Math.abs((side==='end'?x.start:x.start+x.dur)-at)<.02);
  if(!other){toast('Нет соседнего стыка');return}
  let a=edgeBounds(c,side),b=edgeBounds(other,side==='end'?'start':'end'),d=limit(amount,Math.max(a[0],b[0]),Math.min(a[1],b[1]));
  edge(c,side,d);edge(other,side==='end'?'start':'end',d);return;
 }
 let b=edgeBounds(c,side),d=limit(amount,b[0],b[1]),oldStart=c.start,oldEnd=c.start+c.dur;
 edge(c,side,d);
 if(mode==='ripple'){
  if(side==='start')c.start=oldStart;
  let shift=side==='end'?d:-d;
  for(let x of timeline().clips)if(x.id!==c.id&&x.track===c.track&&x.start>=oldEnd-.001)x.start=Math.max(0,x.start+shift);
 }
}
function sourceItems(){return data().assets.filter(a=>a.kind==='video'||a.kind==='image'||a.kind==='audio')}
function sourceAt(t){let n=0;for(let a of sourceItems()){if(t<n+a.duration||a===sourceItems().at(-1))return {a,offset:limit(t-n,0,a.duration),start:n};n+=a.duration}return null}
const sourceDuration=()=>sourceItems().reduce((n,a)=>n+a.duration,0);
function snapTime(t,trackId,exclude){let edges=[0,...timeline().clips.filter(c=>c.id!==exclude&&(!trackId||c.track===trackId)).flatMap(c=>[c.start,c.start+c.dur])];let best=edges.reduce((a,b)=>Math.abs(a-t)<Math.abs(b-t)?a:b);return Math.abs(best-t)<.12?best:t}
function smartInsert(){
 let at=sourceAt(ui.markIn);if(!at)return;
 let end=ui.markOut??Math.min(sourceDuration(),at.start+at.a.duration),d=Math.min(end-at.start-at.offset,at.a.duration-at.offset);
 if(d<.05){toast('Отметь диапазон внутри одного исходника');return}
 let t=ui.time,tr=timeline().tracks.find(x=>x.kind===(at.a.kind==='audio'?'audio':'video'));
 let edges=[0,...timeline().clips.filter(c=>c.track===tr.id).flatMap(c=>[c.start,c.start+c.dur])];
 t=edges.reduce((a,b)=>Math.abs(a-t)<Math.abs(b-t)?a:b);
 change(()=>{for(let c of timeline().clips)if(c.track===tr.id&&c.start>=t-.001)c.start+=d;let c=newClip(at.a,t,at.offset,d,tr.id);timeline().clips.push(c);ui.clip=c.id;ui.time=t;ui.source=false;ui.tab='cut'});
}
function timelineHTML(){
 let scale=ui.zoom,span=Math.max(10,duration()+2),width=Math.max(400,span*scale),tracks=timeline().tracks;
 let overview=ui.tab==='cut'?'<div class="pro-muted">Весь проект</div><div class="pro-overview" id="pro-overview">'+timeline().clips.filter(c=>c.kind!=='audio').map(c=>'<i style="left:'+(100*c.start/span)+'%;width:'+(100*c.dur/span)+'%"></i>').join('')+'<b class="pro-playhead" style="left:'+(100*ui.time/span)+'%"></b></div>':'';
 let ruler=Array.from({length:Math.min(1500,Math.ceil(width/scale))},(_,i)=>'<span style="position:absolute;left:'+(i*scale)+'px;font-size:10px;color:var(--muted)">'+i+'с</span>').join('');
 return '<section class="pro-panel pro-timeline"><div class="pro-row"><h2>Таймлайн</h2>'+button('＋ Видео','track-video')+button('＋ Аудио','track-audio')+button('＋ Коррекция','track-adjust')+button('＋ Титр','title')+button('＋ Слой коррекции','adjustment')+button('Переход','transition')+button('Генератор','generator')+'</div>'+overview+
 '<div class="pro-row"><span class="pro-muted">Масштаб</span><input id="pro-zoom" type="range" min="20" max="180" value="'+scale+'"></div>'+
 '<div class="pro-scroll" id="pro-scroll"><div style="width:'+width+'px;position:relative" id="pro-lanes"><div class="pro-ruler" id="pro-ruler">'+ruler+'</div>'+
 tracks.map(t=>'<div class="pro-track-head">'+esc(t.name)+' '+button(t.mute?'Вкл':'Приглушить','track-mute','data-id="'+t.id+'"')+button(t.solo?'Соло ✓':'Соло','track-solo','data-id="'+t.id+'"')+(t.kind!=='audio'?button(t.hidden?'Показать':'Скрыть','track-visible','data-id="'+t.id+'"'):'')+'</div><div class="pro-lane" data-track="'+t.id+'">'+timeline().clips.filter(c=>c.track===t.id).map(c=>'<button class="pro-clip '+(c.kind==='audio'?'audio':c.kind==='adjust'?'adjust':c.kind==='title'?'title':'')+' '+(ui.clip===c.id||ui.multi?.has(c.id)?'active':'')+'" data-clip="'+c.id+'" style="left:'+(c.start*scale)+'px;width:'+Math.max(12,c.dur*scale)+'px"><span>'+esc(asset(c.asset)?.name||c.text||c.kind)+'</span>'+(Object.values(c.keys||{}).some(k=>k.length)?'<span class="pro-key">◆</span>':'')+'</button>').join('')+'</div>').join('')+
 '<b class="pro-playhead" id="pro-head" style="left:'+(ui.time*scale)+'px"></b></div></div></section>';
}
function clipInspector(){
 let c=clip(ui.clip);if(!c)return '<p class="pro-muted">Выбери клип на таймлайне.</p>';
 let t=limit(ui.time-c.start,0,c.dur);
 let trim=select('Сторона','trim-side',ui.side||'end',[['end','Конец'],['start','Начало']])+
 select('Операция','trim-mode',ui.trim,[['ripple','Сдвиг дорожки'],['roll','Сдвиг стыка'],['slip','Сдвиг содержимого'],['slide','Сдвиг клипа']])+
 field('Сдвиг, сек. (+/−)','trim-delta',0,'number','step=".1"')+button('Применить обрезку','trim')+
 '<div class="pro-row">'+button('Разрезать','split')+button('Удалить','delete')+'</div>';
 if(ui.tab==='cut')return '<h3>Быстрая обрезка</h3><p class="pro-muted">'+esc(asset(c.asset)?.name||c.kind)+'</p>'+group('Стык клипов',trim);
 return '<h3>Клип</h3><p class="pro-muted">'+esc(asset(c.asset)?.name||c.kind)+'</p>'+
 group('Положение и обрезка',select('Дорожка','clip-track',c.track,timeline().tracks.filter(x=>x.kind===(c.kind==='audio'?'audio':c.kind==='adjust'?'adjust':'video')).map(x=>[x.id,x.name]))+
 field('Позиция, сек.','clip-start',c.start.toFixed(2),'number','min="0" step=".01"')+
 field('Длительность, сек.','clip-dur',c.dur.toFixed(2),'number','min=".05" step=".01"')+trim+
 button('Объединить клипы','compound')+(c.kind==='compound'?button('Разобрать','ungroup'):'')+
 (c.kind==='image'?button('Открыть в фото','open-photo','data-id="'+c.asset+'"'):'')+
 (c.kind==='generator'?field('Цвет фона','clip-color',c.color,'color'):'')+
 (c.kind==='title'?'<label>Титр<textarea data-field="clip-text">'+esc(c.text)+'</textarea></label>'+field('Цвет','clip-color',c.color,'color')+select('Шаблон','title-template',c.template||'center',[['center','По центру'],['lower','Нижняя плашка'],['outline','Контур']])+select('Анимация титра','title-anim',c.anim||'none',[['none','Без анимации'],['fade','Появление'],['rise','Подъём']]):''))+
 group('Трансформация', ['x','y','scale','rotation','opacity'].map(k=>slider(({x:'X %',y:'Y %',scale:'Масштаб %',rotation:'Поворот °',opacity:'Непрозрачность %'})[k],'transform-'+k,valueAt(c,k,t),k==='scale'?10:k==='opacity'?0:k==='rotation'?-180:-100,k==='scale'?300:k==='opacity'?100:k==='rotation'?180:100)+button('◆ Ключевой кадр','key','data-key="'+k+'"')).join('')+
 select('Плавность ключа','ease',ui.ease||'smooth',[['linear','Линейно'],['in','Плавный вход'],['out','Плавный выход'],['smooth','Плавный вход и выход']])+
 select('Наложение','blend',c.blend,[['source-over','Обычный'],['multiply','Умножение'],['screen','Экран'],['overlay','Перекрытие'],['lighten','Светлее'],['darken','Темнее']]),false)+
 group('Скорость',field('Начало ×','speed-a',c.speed[0][1],'number','min=".1" max="4" step=".1"')+field('Середина ×','speed-b',c.speed[Math.floor(c.speed.length/2)]?.[1]||1,'number','min=".1" max="4" step=".1"')+field('Конец ×','speed-c',c.speed.at(-1)[1],'number','min=".1" max="4" step=".1"')+button('Применить кривую','speed')+'<label>Кривая скорости ×0.1–4</label><canvas class="pro-curve" id="pro-speed-graph" width="240" height="160"></canvas>',false)+
 group('Ключевые кадры','<select id="pro-key-channel">'+[['x','Позиция X'],['y','Позиция Y'],['scale','Масштаб'],['rotation','Поворот'],['opacity','Непрозрачность']].map(([k,l])=>'<option value="'+k+'">'+l+'</option>').join('')+'</select><canvas class="pro-curve" id="pro-key-graph" width="240" height="160"></canvas>',false)+
 group('Звук',field('Громкость клипа %','clip-volume',c.volume,'number','min="0" max="200"')+field('Появление, сек.','fade-in',c.fadeIn,'number','min="0" step=".1"')+field('Затухание, сек.','fade-out',c.fadeOut,'number','min="0" step=".1"'),false);
}
function group(title,body,open=true){
 return '<details class="pro-group" '+(open?'open':'')+'><summary>'+title+'</summary><div>'+body+'</div></details>';
}
function basicControls(g,prefix='g'){
 return group('Свет',basic.slice(0,6).map(([k,l])=>slider(l,prefix+'-'+k,g[k])).join(''))+
 group('Цвет и детали',basic.slice(6).map(([k,l])=>slider(l,prefix+'-'+k,g[k])).join(''));
}
function advancedControls(g,prefix='g'){
 return group('Тоновая кривая',select('Канал', 'curve-channel',ui.curve,[['rgb','Все каналы'],['r','Красный'],['g','Зелёный'],['b','Синий']])+
 '<canvas class="pro-curve" id="pro-curve" width="240" height="240"></canvas>'+button('Сбросить кривую','curve-reset'))+
 group('Микшер цветов',select('Цветовой диапазон','hsl-index',ui.hsl,hues.map((h,i)=>[i,h]))+
 ['Оттенок','Насыщенность','Яркость'].map((l,i)=>slider(l,prefix+'-hsl-'+i,g.hsl[ui.hsl][i])).join(''))+
 group('Цветовые круги',wheelMarkup(),false);
}
function colorControls(g,prefix='g'){
 return basicControls(g,prefix)+advancedControls(g,prefix);
}
function editHTML(){
 let t=timeline(),c=clip(ui.clip),cut=ui.tab==='cut',color=ui.tab==='color',audio=ui.tab==='audio';
 if(audio)return '<div class="pro-row">'+button(ui.playing?'Ⅱ Пауза':'▶ Воспроизвести','play')+'<input class="pro-seek" id="pro-seek" type="range" min="0" max="'+Math.max(.01,duration())+'" step=".01" value="'+ui.time+'"><span id="pro-time">'+fmt(ui.time)+'</span></div><canvas id="pro-canvas" hidden></canvas>'+audioHTML();
 let source=ui.source?'<div class="pro-row"><span class="pro-muted">Исходная лента · '+esc(sourceAt(ui.sourceTime)?.a.name||'Нет исходников')+'</span></div>':'';
 return '<div class="pro-grid"><section class="pro-panel"><div class="pro-view" id="pro-photo-view"><canvas id="pro-canvas" width="720" height="1280"></canvas><span class="pro-view-note">'+(ui.source?'Исходная лента':'Программа')+'</span></div>'+
 '<div class="pro-row">'+button(ui.playing?'Ⅱ Пауза':'▶ Воспроизвести','play')+'<input class="pro-seek" id="pro-seek" type="range" min="0" max="'+Math.max(.01,ui.source?sourceDuration():duration())+'" step=".01" value="'+(ui.source?ui.sourceTime:ui.time)+'"><span id="pro-time" class="pro-muted">'+fmt(ui.source?ui.sourceTime:ui.time)+'</span></div>'+
 '<div class="pro-row">'+button('Программа','program')+button('Исходная лента','source')+(ui.source?button('I · Начало','mark-in')+button('O · Конец','mark-out')+button('Умная вставка','insert'):'')+'</div>'+source+(ui.source?'<div class="pro-source-tape">'+sourceItems().map(a=>'<button data-source-id="'+a.id+'">'+(a.thumb?'<img src="'+esc(imageSrc(a.thumb))+'">':'♫')+'<span>'+esc(a.name)+'</span></button>').join('')+'</div>':'')+'</section>'+
 '<aside class="pro-panel">'+(color?(c?'<h3>Цвет клипа</h3>'+colorControls(c.grade):'<p class="pro-muted">Выбери клип.</p>'):clipInspector())+
 select('Формат проекта','ratio',t.ratio,choices(['9:16','4:5','1:1','16:9']))+
 '<div class="pro-row">'+button('Скачать видео','export')+'</div></aside></div>'+timelineHTML();
}
function audioHTML(){
 return '<section class="pro-panel"><h2>Микшер</h2><p class="pro-muted">Громкость дорожек, панорама и трёхполосный EQ.</p>'+
 timeline().tracks.map(t=>'<section class="pro-panel" style="margin-top:8px"><h3>'+esc(t.name)+'</h3>'+
 field('Громкость %','mix-volume-'+t.id,t.volume,'number','min="0" max="200"')+
 field('Панорама слева / справа','mix-pan-'+t.id,t.pan,'range','min="-100" max="100"')+
 t.eq.map((v,i)=>field(['Низкие dB','Средние dB','Высокие dB'][i],'mix-eq-'+t.id+'-'+i,v,'range','min="-18" max="18"')).join('')+
 button(t.mute?'Включить':'Приглушить','track-mute','data-id="'+t.id+'"')+button(t.solo?'Соло ✓':'Соло','track-solo','data-id="'+t.id+'"')+'</section>').join('')+
 '<div class="pro-row">'+button('▶ Прослушать','audio-play')+button('Скачать WAV','wav')+'</div></section>'+timelineHTML();
}
function setField(key,v,live=false){
 let c=clip(ui.clip),t=timeline(),g=currentGrade(),l=layer();
 if(key.startsWith('crop-')&&photoDoc()){let d=photoDoc();d.crop=d.crop||{x:0,y:0,w:100,h:100};d.crop[key.slice(5)]=Number(v);d.crop.x=limit(d.crop.x,0,99);d.crop.y=limit(d.crop.y,0,99);d.crop.w=limit(d.crop.w,1,100-d.crop.x);d.crop.h=limit(d.crop.h,1,100-d.crop.y);return}
 if(key==='ratio'){t.ratio=v;return}
 if(key==='trim-mode'){ui.trim=v;return}if(key==='trim-side'){ui.side=v;return}
 if(key==='ease'){ui.ease=v;return}
 if(key==='curve-channel'){ui.curve=v;return}
 if(key==='hsl-index'){ui.hsl=Number(v);return}
 if(key.startsWith('mix-')){let m=key.match(/^mix-(volume|pan|eq)-([a-z0-9]+)(?:-(\d))?$/);if(m){let tr=t.tracks.find(x=>x.id===m[2]);if(tr){if(m[1]==='eq')tr.eq[Number(m[3])]=Number(v);else tr[m[1]]=Number(v)}}return}
 if(key.startsWith('g-')&&g){let k=key.slice(2);if(k.startsWith('hsl-'))g.hsl[ui.hsl][Number(k.slice(4))]=Number(v);else g[k]=Number(v);return}
 if(!c)return;
 if(key.startsWith('transform-')){let k=key.slice(10);if(c.keys[k]?.length){let tt=limit(ui.time-c.start,0,c.dur),p=c.keys[k].find(p=>Math.abs(p.t-tt)<.02);if(p)p.v=Number(v);else c.keys[k].push({t:tt,v:Number(v),ease:ui.ease||'smooth'})}else c.transform[k]=Number(v);return}
 if(key==='clip-start')c.start=Math.max(0,Number(v)||0);
 else if(key==='clip-dur')c.dur=Math.max(.05,Math.min(Number(v)||.05,Math.max(.05,(asset(c.asset)?.kind==='image'?Infinity:asset(c.asset)?.duration??Infinity)-c.src)));
 else if(key==='clip-track')c.track=v;
 else if(key==='clip-text')c.text=v;
 else if(key==='clip-color')c.color=v;
 else if(key==='title-anim')c.anim=v;else if(key==='title-template')c.template=v;
 else if(key==='blend')c.blend=v;
 else if(key==='clip-volume')c.volume=limit(Number(v),0,200);
 else if(key==='fade-in')c.fadeIn=Math.max(0,Number(v));
 else if(key==='fade-out')c.fadeOut=Math.max(0,Number(v));
}
function currentGrade(){
 if(isPhotoTab(ui.tab))return layer()?.grade;
 return clip(ui.clip)?.grade;
}
function action(act,el){
 let c=clip(ui.clip),t=timeline();
 if(act==='transition'){transition();return}if(act==='generator'){generator();return}
 if(act==='import'||act==='import-photo'){$p('#pro-files').click();return}
 if(act==='metadata'){metadata();return}
 if(act==='undo'){undo();return}if(act==='redo'){redo();return}
 if(act==='photo-preset'){let g=currentGrade(),preset=presets[el.dataset.name];if(g&&preset)change(()=>Object.assign(g,grade(),preset));return}
 if(act==='goto-photo'||act==='goto-photo-color'){ui.tab=act==='goto-photo'?'photo':'photo-color';ui.cropMode=false;show();return}
 if(act==='open-photo'){openPhoto(el.dataset.id);return}
 if(act==='open-source'){ui.mode='video';ui.source=true;ui.tab='cut';let n=0;for(let a of sourceItems()){if(a.id===el.dataset.id)break;n+=a.duration}ui.sourceTime=n;ui.markIn=n;ui.markOut=null;show();return}
 if(act==='play'){play();return}if(act==='program'||act==='source'){stop();ui.source=act==='source';show();return}
 if(act==='mark-in'){ui.markIn=ui.sourceTime;ui.markOut=null;show();return}
 if(act==='mark-out'){ui.markOut=ui.sourceTime;show();return}
 if(act==='insert'){smartInsertAll();return}
 if(act.startsWith('track-')&&['video','audio','adjust'].includes(act.slice(6))){addTrack(act.slice(6));return}
 if(act==='track-visible'){change(()=>{let tr=t.tracks.find(x=>x.id===el.dataset.id);if(tr)tr.hidden=!tr.hidden});return}
 if(act==='track-mute'||act==='track-solo'){change(()=>{let tr=t.tracks.find(x=>x.id===el.dataset.id);if(tr)tr[act==='track-mute'?'mute':'solo']=!tr[act==='track-mute'?'mute':'solo']});return}
 if(act==='title'){change(()=>{let n=newClip(null,ui.time);n.kind='title';n.dur=3;t.clips.push(n);ui.clip=n.id});return}
 if(act==='split'&&c){change(()=>splitPrecise(c,ui.time));return}
 if(act==='delete'&&c){change(()=>{t.clips=t.clips.filter(x=>x.id!==c.id);ui.clip=null});return}
 if(act==='trim'&&c){let d=Number($p('[data-field="trim-delta"]')?.value)||0;change(()=>trim(c,ui.side||'end',d,ui.trim));return}
 if(act==='key'&&c){let k=el.dataset.key;change(()=>{let at=limit(ui.time-c.start,0,c.dur),v=valueAt(c,k,at);c.keys[k]=[...(c.keys[k]||[]).filter(p=>Math.abs(p.t-at)>.02),{t:at,v,ease:ui.ease||'smooth'}].sort((a,b)=>a.t-b.t)});return}
 if(act==='speed'&&c){change(()=>{let read=k=>limit(Number($p('[data-field="'+k+'"]').value)||1,.1,4);let p=[[0,read('speed-a')],[.5,read('speed-b')],[1,read('speed-c')]],a=asset(c.asset);let old=c.speed;c.speed=p;if(a&&a.kind!=='image'&&c.src+mapSpeed(c,c.dur)>a.duration+.01){c.speed=old;toast('Кривая выходит за пределы исходника')}});return}
 if(act==='compound'&&c){groupSelected();return}
 if(act==='ungroup'){ungroup();return}
 if(act==='adjustment'){change(()=>{let tr=t.tracks.find(x=>x.kind==='adjust');if(!tr){tr=track('adjust','Коррекция 1');t.tracks.push(tr)}let n=newClip(null,ui.time,0,3,tr.id);n.kind='adjust';t.clips.push(n);ui.clip=n.id});return}
 if(act==='curve-reset'){change(()=>{let g=currentGrade();if(g)g.curves[ui.curve]=line()});return}
 if(act==='export'){exportVideo();return}if(act==='wav'){exportWav();return}if(act==='audio-play'){play();return}
 photoAction(act,el);
}
function canvas(w,h){let c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c}
function ctx(c){return c.getContext('2d',{willReadFrequently:true})}
function duplicate(c){let d=canvas(c.width,c.height);ctx(d).drawImage(c,0,0);return d}
function curveLUT(points){
 let p=(points?.length?points:line()).slice().sort((a,b)=>a[0]-b[0]),lut=new Float32Array(256),j=1;
 for(let i=0;i<256;i++){let x=i/255;while(j<p.length-1&&x>p[j][0])j++;let [a,u]=p[j-1],[b,v]=p[j];lut[i]=limit(u+(v-u)*limit((x-a)/Math.max(.00001,b-a),0,1),0,1)*255}
 return lut;
}
function rgbHsl(r,g,b){
 r/=255;g/=255;b/=255;let max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2,h=0,s=0;
 if(d){s=d/(1-Math.abs(2*l-1));if(max===r)h=((g-b)/d)%6;else if(max===g)h=(b-r)/d+2;else h=(r-g)/d+4;h=(h*60+360)%360}return [h,s,l];
}
function hslRgb(h,s,l){
 h=((h%360)+360)%360;let c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
 let v=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return v.map(n=>(n+m)*255);
}
function gradeCanvas(c,g){
 if(!g)return c;
 let active=basic.some(([k])=>g[k])||(g.hsl||[]).some(v=>v.some(Boolean))||Object.values(g.wheels||{}).some(v=>v.s)||Object.values(g.curves||{}).some(p=>p.length!==2||p[0][0]!==0||p[0][1]!==0||p[1][0]!==1||p[1][1]!==1);
 if(!active)return c;
 let w=c.width,h=c.height,ct=ctx(c),im=ct.getImageData(0,0,w,h),a=im.data;
 let luts=['rgb','r','g','b'].map(k=>curveLUT(g.curves?.[k])),hs=g.hsl||[],hslOn=hs.some(v=>v.some(Boolean));
 let ex=2**((g.exposure||0)/100*2),con=1+(g.contrast||0)/125,sat=1+(g.saturation||0)/100,temp=(g.temperature||0)*.35,tint=(g.tint||0)*.22;
 let sh=g.shadows||0,hi=g.highlights||0,wh=g.whites||0,bl=g.blacks||0;
 for(let i=0;i<a.length;i+=4){
  let r=a[i]*ex,gg=a[i+1]*ex,b=a[i+2]*ex,lum=limit((r*.2126+gg*.7152+b*.0722)/255,0,1);
  let lift=sh*.55*(1-lum)**3+hi*.55*lum**3+wh*.35*lum**6+bl*.35*(1-lum)**6;
  r=(r+lift-127.5)*con+127.5+temp+tint;gg=(gg+lift-127.5)*con+127.5-tint*.5;b=(b+lift-127.5)*con+127.5-temp+tint;
  lum=r*.2126+gg*.7152+b*.0722;r=lum+(r-lum)*sat;gg=lum+(gg-lum)*sat;b=lum+(b-lum)*sat;
  r=luts[1][Math.round(limit(luts[0][Math.round(limit(r,0,255))],0,255))];
  gg=luts[2][Math.round(limit(luts[0][Math.round(limit(gg,0,255))],0,255))];
  b=luts[3][Math.round(limit(luts[0][Math.round(limit(b,0,255))],0,255))];
  if(hslOn){let [h,s,l]=rgbHsl(r,gg,b),centers=[0,30,60,120,180,240,270,300],dh=0,ds=0,dl=0,weight=0;
   for(let j=0;j<8;j++){let dist=Math.abs(((h-centers[j]+540)%360)-180),range=j===3||j===4?65:45,v=Math.max(0,1-dist/range);if(v&&hs[j]){dh+=v*hs[j][0]*.35;ds+=v*hs[j][1]/100;dl+=v*hs[j][2]/220;weight+=v}}
   if(weight){let rgb=hslRgb(h+dh,limit(s*(1+ds),0,1),limit(l+dl,0,1));[r,gg,b]=rgb}
  }
  a[i]=r;a[i+1]=gg;a[i+2]=b;
 }
 ct.putImageData(im,0,0);
 let detail=(g.texture||0)*.004+(g.clarity||0)*.005+(g.sharpness||0)*.005;
 if(detail){let blur=canvas(w,h),bc=ctx(blur);bc.filter='blur('+Math.max(1,Math.round(Math.min(w,h)*.006))+'px)';bc.drawImage(c,0,0);let z=bc.getImageData(0,0,w,h).data,orig=ct.getImageData(0,0,w,h);for(let i=0;i<orig.data.length;i+=4)for(let k=0;k<3;k++)orig.data[i+k]+=detail*(orig.data[i+k]-z[i+k]);ct.putImageData(orig,0,0)}
 applyWheels(ct,w,h,g);return c;
}
function curveDraw(){
 let el=$p('#pro-curve'),g=currentGrade();if(!el||!g)return;
 let ct=ctx(el),w=el.width,h=el.height;ct.fillStyle='#111b20';ct.fillRect(0,0,w,h);ct.strokeStyle='#34444c';ct.lineWidth=1;
 for(let n=1;n<4;n++){ct.beginPath();ct.moveTo(w*n/4,0);ct.lineTo(w*n/4,h);ct.moveTo(0,h*n/4);ct.lineTo(w,h*n/4);ct.stroke()}
 let p=g.curves[ui.curve],colors={rgb:'#e1e5eb',r:'#f06c72',g:'#71cb8d',b:'#7c9dff'};ct.strokeStyle=colors[ui.curve];ct.fillStyle=colors[ui.curve];ct.lineWidth=2;ct.beginPath();p.forEach(([x,y],i)=>i?ct.lineTo(x*w,(1-y)*h):ct.moveTo(x*w,(1-y)*h));ct.stroke();p.forEach(([x,y])=>{ct.beginPath();ct.arc(x*w,(1-y)*h,4,0,Math.PI*2);ct.fill()});
}
function bindCurve(){
 let el=$p('#pro-curve');if(!el)return;let drag=null,before;
 const point=e=>{let r=el.getBoundingClientRect();return [limit((e.clientX-r.left)/r.width,0,1),limit(1-(e.clientY-r.top)/r.height,0,1)]};
 el.onpointerdown=e=>{let g=currentGrade();if(!g)return;before=snapshot();let p=g.curves[ui.curve],[x,y]=point(e);let ix=p.findIndex(([a,b])=>Math.hypot(a-x,b-y)<.065);
  if(ix<0&&p.length<12){p.push([x,y]);p.sort((a,b)=>a[0]-b[0]);ix=p.findIndex(v=>v[0]===x)}if(ix<0)return;drag=ix;el.setPointerCapture(e.pointerId);curveDraw();paint()};
 el.onpointermove=e=>{if(drag===null)return;let p=currentGrade().curves[ui.curve],[x,y]=point(e);p[drag]=[drag===0?0:drag===p.length-1?1:limit(x,p[drag-1][0]+.001,p[drag+1][0]-.001),y];curveDraw();paint()};
 el.onpointerup=el.onpointercancel=()=>{if(drag!==null){drag=null;commit(before)}};
}
function photoDoc(){
 if(!ui.photo)return null;return data().photos[ui.photo]||null;
}
function comparisonHTML(){
 return '<div class="pro-compare" style="--split:'+ui.split+'%"><canvas id="pro-canvas" width="720" height="900"></canvas>'+
 '<canvas id="pro-original" width="720" height="900" aria-hidden="true"></canvas>'+
 '<span class="pro-compare-label before">До</span><span class="pro-compare-label after">После</span>'+
 '<div class="pro-compare-line"></div><button type="button" class="pro-compare-handle" id="pro-compare-handle" role="slider" aria-label="Граница до и после" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+ui.split+'">‹ ›</button></div>';
}
function bindCompare(){
 let h=$p('#pro-compare-handle');if(!h)return;let frame=h.parentElement,drag=false;
 function set(n){ui.split=limit(Math.round(n),0,100);frame.style.setProperty('--split',ui.split+'%');h.setAttribute('aria-valuenow',ui.split)}
 function from(e){let r=frame.getBoundingClientRect();if(r.width)set((e.clientX-r.left)/r.width*100)}
 h.onpointerdown=e=>{drag=true;h.setPointerCapture(e.pointerId);e.preventDefault()};
 h.onpointermove=e=>{if(drag)from(e)};
 h.onpointerup=h.onpointercancel=()=>{drag=false};
 h.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();set(e.key==='Home'?0:e.key==='End'?100:ui.split+(e.key==='ArrowRight'?2:-2))};
}
function photoHTML(){
 let images=data().assets.filter(a=>a.kind==='image'),doc=photoDoc(),l=layer(),g=l?.grade;
 let chooser='<div class="pro-photo-bar"><label>Снимок <select id="pro-photo-select">'+[['','Выбери фото'],...images.map(a=>[a.id,a.name])].map(([v,n])=>'<option value="'+v+'" '+(v===ui.photo?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>'+
 button('＋ Импорт','import-photo')+'<input hidden id="pro-files" type="file" accept="image/jpeg,image/png,image/webp" multiple>'+button('Скачать фото','photo-export',doc?'':'disabled')+button('В монтаж','photo-insert',doc?'':'disabled')+'</div>';
 let crop=doc&&ui.tab==='photo'?group('Кадрирование', '<div class="pro-crop-fields">'+['x','y','w','h'].map((k,i)=>field(['Слева %','Сверху %','Ширина %','Высота %'][i],'crop-'+k,(doc.crop||{x:0,y:0,w:100,h:100})[k],'number','min="0" max="100" step="1"')).join('')+'</div>'+
 '<div class="pro-row">'+button('Повернуть 90°','photo-rotate')+button('Сброс кадра','photo-crop-reset')+button(ui.cropMode?'Готово':'Рамка кадрирования','crop-mode')+'</div>'): '';
 let brush=doc&&ui.tab==='layers'?'<div class="pro-brush">'+select('Инструмент','brush-mode',ui.brush,[['move','Переместить слой'],['mask','Открыть маску'],['erase','Скрыть маску'],['heal','Восстановление'],['liquify','Пластика']])+field('Размер %','brush-size',ui.brushSize,'range','min="2" max="150"')+
 (ui.brush==='heal'?field('Источник X %','heal-x',ui.healX??35,'number','min="0" max="100"')+field('Источник Y %','heal-y',ui.healY??35,'number','min="0" max="100"'):'')+'<p class="pro-muted">Работай прямо на снимке.</p></div>':'';
 let inspector='<p class="pro-muted">Импортируй снимок или выбери его в библиотеке.</p>';
 if(doc&&ui.tab==='photo')inspector='<h3>Свет и детали</h3>'+(g?basicControls(g):'<p>Выбери слой с цветокоррекцией.</p>')+crop;
 if(doc&&ui.tab==='photo-filters')inspector='<h3>Фильтры</h3>'+(g?'<div class="pro-row">'+Object.keys(presets).map(n=>button(esc(n),'photo-preset','data-name="'+esc(n)+'"')).join('')+'</div><p class="pro-muted">Фильтр заменяет настройки выбранного слоя.</p>':'<p>Выбери слой с цветокоррекцией.</p>');
 if(doc&&ui.tab==='photo-color')inspector='<h3>Цвет</h3>'+(g?advancedControls(g):'<p>Выбери слой с цветокоррекцией.</p>');
 if(doc&&ui.tab==='layers')inspector='<h3>Слои</h3>'+doc.layers.slice().reverse().map(x=>'<div class="pro-layer '+(x.id===ui.layer?'active':'')+'"><button data-layer="'+x.id+'"><span>'+esc(x.name||x.kind)+'</span></button><button data-visible="'+x.id+'">'+(x.visible===false?'○':'●')+'</button></div>').join('')+
 '<div class="pro-row">'+button('＋ Коррекция','layer-adjust')+button('＋ Текст','layer-text')+button('＋ Фото','layer-image')+'</div>'+
 (l?'<hr>'+field('Непрозрачность %','layer-opacity',l.opacity??100,'range','min="0" max="100"')+
 select('Наложение','layer-blend',l.blend||'source-over',[['source-over','Обычный'],['multiply','Умножение'],['screen','Экран'],['overlay','Перекрытие'],['frequency','Текстура']])+
 (l.kind==='image'?field('X %','layer-x',l.x??50)+field('Y %','layer-y',l.y??50)+field('Масштаб %','layer-scale',l.scale??100,'number','min="10" max="300"'):'')+
 (l.kind==='text'?'<label>Текст<textarea data-field="layer-text">'+esc(l.text||'')+'</textarea></label>'+field('Цвет','layer-color',l.color||'#ffffff','color')+field('Размер %','layer-size',l.size||6,'number','min="1" max="40"')+field('X %','layer-x',l.x??50)+field('Y %','layer-y',l.y??50):'')+
 '<div class="pro-row">'+button('↑','layer-up')+button('↓','layer-down')+button('Удалить','layer-delete')+button(l.mask?'Сброс маски':'Создать маску','layer-mask')+'</div>':'')+
 (l?.grade?'<div class="pro-row">'+button('Свет и детали','goto-photo')+button('Цвет слоя','goto-photo-color')+'</div>':'')+
 '<hr>'+button('Синхронизировать цвет','sync')+button('Разделить частоты','frequency');
 return chooser+'<div class="pro-grid pro-photo-grid"><section class="pro-panel pro-preview-panel"><div class="pro-view" id="pro-photo-view">'+(doc&&!ui.cropMode&&['photo','photo-color','photo-filters'].includes(ui.tab)?comparisonHTML():'<canvas id="pro-canvas" width="720" height="900" class="'+(ui.tab==='layers'?'paintable':'')+'"></canvas>')+(ui.cropMode&&ui.tab==='photo'?'<div id="pro-crop-box"><i></i></div>':'')+'</div>'+brush+'</section>'+
 '<aside class="pro-panel pro-inspector">'+inspector+'</aside></div>';
}
function maskCanvas(w,h,mask){
 let c=canvas(w,h),ct=ctx(c);if(!mask)return c;
 ct.fillStyle=mask.base==='show'?'white':'black';ct.fillRect(0,0,w,h);
 for(let s of mask.strokes||[]){ct.fillStyle=s.mode==='erase'?'black':'white';ct.beginPath();ct.arc(s.x*w,s.y*h,Math.max(1,s.r*Math.min(w,h)),0,Math.PI*2);ct.fill()}
 return c;
}
function applyMask(c,mask){
 if(!mask)return;let ct=ctx(c),m=ctx(maskCanvas(c.width,c.height,mask)).getImageData(0,0,c.width,c.height).data,im=ct.getImageData(0,0,c.width,c.height);
 for(let i=0;i<im.data.length;i+=4)im.data[i+3]=im.data[i+3]*m[i]/255;ct.putImageData(im,0,0);
}
function strokeRetouch(c,strokes){
 if(!strokes?.length)return;let w=c.width,h=c.height,ct=ctx(c);
 for(let s of strokes){if(!['heal','liquify'].includes(s.mode))continue;
  let x=limit(Math.round(s.x*w),0,w-1),y=limit(Math.round(s.y*h),0,h-1),r=Math.max(2,Math.round(s.r*Math.min(w,h)));
  let x0=Math.max(0,x-r),y0=Math.max(0,y-r),ww=Math.min(w-x0,2*r+1),hh=Math.min(h-y0,2*r+1),src=ct.getImageData(0,0,w,h).data,out=ct.getImageData(x0,y0,ww,hh);
  for(let yy=0;yy<hh;yy++)for(let xx=0;xx<ww;xx++){let px=x0+xx,py=y0+yy,d=Math.hypot(px-x,py-y)/r;if(d>1)continue;let f=(1-d)**2,tx,ty;
   if(s.mode==='heal'){tx=limit(Math.round(px+(s.sx-s.x)*w),0,w-1);ty=limit(Math.round(py+(s.sy-s.y)*h),0,h-1)}
   else{tx=limit(Math.round(px-(s.dx||0)*w*f),0,w-1);ty=limit(Math.round(py-(s.dy||0)*h*f),0,h-1)}
   let i=(yy*ww+xx)*4,j=(ty*w+tx)*4;for(let k=0;k<3;k++)out.data[i+k]=out.data[i+k]*(1-f)+src[j+k]*f;
  }ct.putImageData(out,x0,y0);
 }
}
async function renderPhoto(k,maxSide=1000,uncropped=false){
 let doc=data().photos[k],base=asset(k);if(!doc||!base)throw Error('Фото отсутствует');
 let im=await loadPhoto(base.file),scale=Math.min(1,maxSide/Math.max(im.width,im.height)),w=Math.round(im.width*scale),h=Math.round(im.height*scale),out=canvas(w,h),ot=ctx(out);
 for(let l of doc.layers){if(l.visible===false)continue;let top=canvas(w,h),ct=ctx(top);
  if(l.kind==='image'){
   let src=await loadPhoto(asset(l.asset)?.file||l.file);let scale=(l.scale??100)/100,dx=(l.x??50)/100*w,dy=(l.y??50)/100*h;let sw=src.width,sh=src.height,fit=l.asset===k?Math.min(w/sw,h/sh):Math.min(w/sw,h/sh),dw=sw*fit*scale,dh=sh*fit*scale;ct.drawImage(src,dx-dw/2,dy-dh/2,dw,dh);strokeRetouch(top,l.strokes);gradeCanvas(top,l.grade);
  }else if(l.kind==='adjust'){
   ct.drawImage(out,0,0);gradeCanvas(top,l.grade);
   if(l.mask)applyMask(top,l.mask)
  }else if(l.kind==='text'){
   ct.fillStyle=l.color||'#fff';ct.font='600 '+Math.round(w*(l.size||6)/100)+'px Segoe UI,Arial';ct.textAlign='center';ct.textBaseline='middle';ct.fillText(l.text||'Текст',w*(l.x??50)/100,h*(l.y??50)/100,w*.95);gradeCanvas(top,l.grade);
  }
  if(l.kind!=='adjust'&&l.mask)applyMask(top,l.mask);
  ot.save();ot.globalAlpha=limit((l.opacity??100)/100,0,1);
  if(l.blend==='frequency'){
   let a=ot.getImageData(0,0,w,h),b=ct.getImageData(0,0,w,h);
   for(let i=0;i<a.data.length;i+=4)for(let j=0;j<3;j++)a.data[i+j]+=(b.data[i+j]-128)*2*(l.opacity??100)/100*b.data[i+3]/255;ot.putImageData(a,0,0);
  }else{ot.globalCompositeOperation=l.blend||'source-over';ot.drawImage(top,0,0)}ot.restore();
 }
 if(uncropped)return out;
 return cropPhotoCanvas(out,doc);
}
function cropPhotoCanvas(out,doc){
 let w=out.width,h=out.height;
 let crop=doc.crop||{x:0,y:0,w:100,h:100},x=limit(Math.round(w*crop.x/100),0,w-1),y=limit(Math.round(h*crop.y/100),0,h-1),cw=limit(Math.round(w*crop.w/100),1,w-x),ch=limit(Math.round(h*crop.h/100),1,h-y),turn=(doc.rotation||0)%4;
 if(x===0&&y===0&&cw===w&&ch===h&&!turn)return out;
 let result=canvas(turn%2?ch:cw,turn%2?cw:ch),rc=ctx(result);rc.translate(result.width/2,result.height/2);rc.rotate(turn*Math.PI/2);rc.drawImage(out,x,y,cw,ch,-cw/2,-ch/2,cw,ch);return result;
}
function photoAction(act){
 let doc=photoDoc(),l=layer();if(!doc)return;
 if(act==='crop-mode'){ui.cropMode=!ui.cropMode;show();return}
 if(act==='photo-rotate'){change(()=>{doc.rotation=((doc.rotation||0)+1)%4});return}
 if(act==='photo-crop-reset'){change(()=>{doc.crop={x:0,y:0,w:100,h:100};doc.rotation=0});return}
 if(act==='layer-adjust'||act==='layer-text'){change(()=>{let n={id:id(),kind:act==='layer-adjust'?'adjust':'text',name:act==='layer-adjust'?'Коррекция':'Текст',grade:grade(),opacity:100,blend:'source-over',visible:true,text:'Надпись',color:'#ffffff',size:6,x:50,y:50};doc.layers.push(n);ui.layer=n.id});return}
 if(act==='layer-image'){
  let images=data().assets.filter(a=>a.kind==='image');showModal(modalHead('Добавить слой')+'<select id="pro-layer-source">'+images.map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join('')+'</select><div class="modal-actions"><button class="btn primary" id="pro-layer-add">Добавить</button></div>');
  $p('#pro-layer-add').onclick=()=>{let a=asset($p('#pro-layer-source').value);if(!a)return;closeModal();change(()=>{let n={id:id(),kind:'image',asset:a.id,name:a.name,grade:grade(),opacity:100,blend:'source-over',strokes:[]};doc.layers.push(n);ui.layer=n.id})};return
 }
 if(!l)return;
 if(act==='layer-delete'){if(doc.layers.length<2){toast('Оставь хотя бы один слой');return}change(()=>{doc.layers=doc.layers.filter(x=>x!==l);ui.layer=doc.layers.at(-1).id});return}
 if(act==='layer-up'||act==='layer-down'){change(()=>{let i=doc.layers.indexOf(l),j=i+(act==='layer-up'?1:-1);if(j>=0&&j<doc.layers.length)[doc.layers[i],doc.layers[j]]=[doc.layers[j],doc.layers[i]]});return}
 if(act==='layer-mask'){change(()=>{l.mask=l.mask?null:{base:'hide',strokes:[]};ui.brush='mask';ui.tab='layers'});return}
 if(act==='sync'){let images=data().assets.filter(a=>a.kind==='image'&&a.id!==ui.photo);if(!images.length){toast('Нужны другие фото');return}
  showModal(modalHead('Синхронизация цвета')+'<p class="notice">Настройки выбранного слоя будут скопированы в базовый слой других фото.</p><div id="pro-sync-list">'+images.map(a=>'<label style="display:block"><input type="checkbox" value="'+a.id+'" checked> '+esc(a.name)+'</label>').join('')+'</div><div class="modal-actions"><button class="btn primary" id="pro-sync-go">Применить</button></div>');
  $p('#pro-sync-go').onclick=()=>{let ids=$$p('#pro-sync-list input:checked').map(e=>e.value);closeModal();change(()=>{for(let k of ids){if(!data().photos[k])data().photos[k]={layers:[{id:id(),kind:'image',asset:k,name:asset(k).name,grade:grade(),opacity:100,blend:'source-over',strokes:[]}]};data().photos[k].layers[0].grade=copy(l.grade)}})};return
 }
 if(act==='frequency'){frequencySplit();return}
 if(act==='photo-export'||act==='photo-insert'){photoOutput(act==='photo-insert');return}
}
async function frequencySplit(){
 try{
  let c=await renderPhoto(ui.photo,4096),w=c.width,h=c.height,low=canvas(w,h),lc=ctx(low);lc.filter='blur('+Math.max(2,Math.round(Math.min(w,h)*.004))+'px)';lc.drawImage(c,0,0);
  let hi=canvas(w,h),hc=ctx(hi),a=ctx(c).getImageData(0,0,w,h).data,b=lc.getImageData(0,0,w,h).data,d=hc.createImageData(w,h);
  for(let i=0;i<d.data.length;i+=4){for(let j=0;j<3;j++)d.data[i+j]=128+(a[i+j]-b[i+j])/2;d.data[i+3]=255}hc.putImageData(d,0,0);
  let lo=storeImage(low.toDataURL('image/png')),high=storeImage(hi.toDataURL('image/png'));
  data().assets.push({id:id(),name:'Частоты · цвет',kind:'image',file:lo,thumb:lo,duration:3,rating:0,tags:[]});
  let loA=data().assets.at(-1);data().assets.push({id:id(),name:'Частоты · текстура',kind:'image',file:high,thumb:high,duration:3,rating:0,tags:[]});let hiA=data().assets.at(-1);
  change(()=>{let doc=photoDoc();doc.layers.push({id:id(),kind:'image',asset:loA.id,name:'Низкие частоты',grade:grade(),opacity:100,blend:'source-over',strokes:[]});let n={id:id(),kind:'image',asset:hiA.id,name:'Высокие частоты',grade:grade(),opacity:100,blend:'frequency',strokes:[]};doc.layers.push(n);ui.layer=n.id;ui.tab='layers'});toast('Частотные слои созданы');
 }catch(e){toast(e.message)}
}
async function photoOutput(insert){
 try{
  let c=await renderPhoto(ui.photo,insert?4096:8192);
  let blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!blob)throw Error('Не удалось подготовить фото');
  if(insert){
   let file=storeImage(await blobData(blob)),a={id:id(),name:'Обработка · '+(asset(ui.photo)?.name||'Фото'),kind:'image',file,thumb:file,duration:3,rating:0,tags:[]};
   data().assets.push(a);insertAsset(a);return;
  }
  saveBlob(blob,'Lucius-Фото.png');
 }catch(e){toast(e.message)}
}
function printHTML(){
 let images=data().assets.filter(a=>a.kind==='image');
 return '<section class="pro-panel">'+header('Печать и галерея','Страницы фотокниги и веб-галерея.')+
 '<div class="pro-row"><select id="book-source">'+images.map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join('')+'</select>'+button('＋ Страница','book-add')+button('Печать / PDF','book-print')+button('Веб-галерея','web-export')+'</div>'+
 '<div class="pro-grid" style="margin-top:12px"><div class="pro-view"><canvas id="book-canvas" width="594" height="840"></canvas></div><div class="pro-panel">'+
 data().book.map((p,i)=>'<div class="pro-layer '+(i===ui.bookPage?'active':'')+'">'+button((i+1)+'. '+esc(asset(p.asset)?.name||'Фото'),'book-select','data-index="'+i+'"')+button('×','book-remove','data-index="'+i+'"')+'</div>').join('')+
 (data().book[ui.bookPage]?'<div class="pro-row">'+button('↑','book-up')+button('↓','book-down')+'</div><label>Подпись<input id="book-caption" value="'+esc(data().book[ui.bookPage].caption||'')+'"></label><label>Макет<select id="book-layout">'+[['fit','Фото целиком'],['fill','На всю страницу'],['half','Фото и подпись']].map(([v,l])=>'<option value="'+v+'" '+(data().book[ui.bookPage].layout===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>':'')+'</div></div></section>';
}
async function bookPageCanvas(p,w=2480,h=3508){
 let c=canvas(w,h),ct=ctx(c);ct.fillStyle='#fff';ct.fillRect(0,0,w,h);if(!p)return c;
 let im=data().photos[p.asset]?await renderPhoto(p.asset,Math.max(w,h)):await loadPhoto(asset(p.asset).file);
 let sw=im.width,sh=im.height,box=p.layout==='fill'?[0,0,w,h]:p.layout==='half'?[w*.08,h*.08,w*.84,h*.58]:[w*.06,h*.06,w*.88,h*.80];
 let [x,y,bw,bh]=box,scale=p.layout==='fill'?Math.max(bw/sw,bh/sh):Math.min(bw/sw,bh/sh);ct.save();ct.beginPath();ct.rect(x,y,bw,bh);ct.clip();ct.drawImage(im,x+(bw-sw*scale)/2,y+(bh-sh*scale)/2,sw*scale,sh*scale);ct.restore();
 if(p.caption&&p.layout!=='fill'){ct.fillStyle='#272727';ct.font=Math.round(w*.025)+'px Georgia';ct.textAlign='center';ct.fillText(p.caption,w/2,p.layout==='half'?h*.75:h*.94,w*.86)}return c;
}
async function paintBook(){
 try{let c=await bookPageCanvas(data().book[ui.bookPage],594,840),target=$p('#book-canvas');if(target)ctx(target).drawImage(c,0,0)}catch(e){toast(e.message)}
}
async function printBook(){
 if(!data().book.length){toast('Добавь страницы');return}
 let win=window.open('','_blank');if(!win){toast('Разреши всплывающие окна для печати');return}
 win.document.write('<p>Подготовка страниц…</p>');
 try{let pages=[];for(let p of data().book)pages.push((await bookPageCanvas(p)).toDataURL('image/jpeg',.95));
  win.document.open();win.document.write('<!doctype html><meta charset="utf-8"><title>Lucius Book</title><style>@page{size:A4 portrait;margin:0}body{margin:0}img{display:block;width:210mm;height:297mm;break-after:page}img:last-child{break-after:auto}</style>'+pages.map(s=>'<img src="'+s+'">').join(''));win.onload=()=>win.print();win.document.close();
 }catch(e){win.close();toast(e.message)}
}
async function webExport(){
 let list=data().assets.filter(a=>(ui.mode==='video'||a.kind==='image')&&a.kind==='image');if(!list.length){toast('Нет фотографий');return}
 try{let cards=[];for(let a of list){let c=data().photos[a.id]?await renderPhoto(a.id,1600):null;let src=c?c.toDataURL('image/jpeg',.9):imageSrc(a.file);cards.push('<figure><img src="'+src+'"><figcaption>'+esc(a.name)+'</figcaption></figure>')}
  saveBlob(new Blob(['<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lucius Gallery</title><style>body{background:#17242b;color:#eee;font:16px Georgia;margin:3vw}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px}figure{margin:0}img{width:100%;border-radius:8px}figcaption{padding:8px}</style><h1>Галерея</h1><main>'+cards.join('')+'</main></html>'],{type:'text/html'}),'Lucius-Gallery.html');
 }catch(e){toast(e.message)}
}
function bookAction(act,el){
 if(act==='book-add'){let a=asset($p('#book-source')?.value);if(!a)return;change(()=>{data().book.push({asset:a.id,caption:'',layout:'fit'});ui.bookPage=data().book.length-1});return}
 if(act==='book-select'){ui.bookPage=Number(el.dataset.index);show();return}
 if(act==='book-remove'){change(()=>{data().book.splice(Number(el.dataset.index),1);ui.bookPage=Math.max(0,Math.min(ui.bookPage,data().book.length-1))});return}
 if(act==='book-up'||act==='book-down'){change(()=>{let a=data().book,i=ui.bookPage,j=i+(act==='book-up'?-1:1);if(j>=0&&j<a.length){[a[i],a[j]]=[a[j],a[i]];ui.bookPage=j}});return}
 if(act==='book-print')printBook();if(act==='web-export')webExport();
}
// Shared timeline compositor and audio mixer.
function trackOn(t){let tracks=timeline().tracks,solo=tracks.some(x=>x.solo);return !t?.mute&&(!solo||t.solo)}
function mediaItem(a,key){
 if(!a)return null;if(ui.media.has(key))return ui.media.get(key);
 let item={key,a};ui.media.set(key,item);
 if(a.kind==='image'){item.ready=loadPhoto(a.file).then(im=>{item.image=im;return item});return item}
 let blob=state.videos?.[a.file];if(!blob){item.ready=Promise.reject(Error('Исходник отсутствует'));return item}
 let el=document.createElement(a.kind==='audio'?'audio':'video');item.el=el;item.url=URL.createObjectURL(blob);el.preload='auto';el.playsInline=true;
 item.ready=new Promise((resolve,reject)=>{el.onloadeddata=()=>resolve(item);el.onerror=()=>reject(Error('Кодек не поддерживается: '+a.name));el.src=item.url});
 return item;
}
function leaves(c,local=0,depth=0){
 if(depth>8)return [];
 if(c.kind==='compound')return (c.children||[]).filter(x=>local>=x.start&&local<x.start+x.dur).flatMap(x=>leaves(x,local-x.start,depth+1));
 return [{c,local}];
}
function activeAt(t){
 let out=[];for(let tr of timeline().tracks){if(tr.kind==='audio'?!trackOn(tr):tr.hidden)continue;for(let c of timeline().clips.filter(c=>c.track===tr.id).sort((a,b)=>a.start-b.start)){if(t>=c.start&&t<c.start+c.dur)out.push({c,local:t-c.start,tr})}}return out;
}
function sourceActive(t){let s=sourceAt(t);return s?[{c:{id:'source_'+s.a.id,kind:s.a.kind,asset:s.a.id,src:0,dur:s.a.duration,grade:null,transform:{},keys:{},speed:[[0,1],[1,1]],volume:100},local:s.offset,tr:{volume:100,pan:0,eq:[0,0,0]}}]:[]}
function audioInit(){
 if(!ui.audio){let A=window.AudioContext||window.webkitAudioContext;if(!A)return;ui.audio=new A();ui.mix=ui.audio.createMediaStreamDestination()}
 if(ui.audio.state==='suspended')ui.audio.resume().catch(()=>{});
}
function route(item,c,tr,local){
 if(!item?.el||!ui.audio)return;
 if(!item.node){
  try{let ac=ui.audio;item.node=ac.createMediaElementSource(item.el);item.gain=ac.createGain();item.pan=ac.createStereoPanner?ac.createStereoPanner():null;
   item.eq=['lowshelf','peaking','highshelf'].map((type,i)=>{let f=ac.createBiquadFilter();f.type=type;f.frequency.value=[150,1000,6000][i];return f});
   let n=item.node;for(let f of item.eq){n.connect(f);n=f}n.connect(item.gain);n=item.gain;if(item.pan){n.connect(item.pan);n=item.pan}n.connect(ac.destination);n.connect(ui.mix);
  }catch(e){return}
 }
 let fade=Math.min(1,c.fadeIn?local/c.fadeIn:1,c.fadeOut?(c.dur-local)/c.fadeOut:1);
 let audible=!tr.mute&&(!timeline().tracks.some(t=>t.solo)||tr.solo||String(c.id).startsWith('source_'));
 item.gain.gain.value=audible?limit((c.volume??100)/100*(tr.volume??100)/100*fade,0,4):0;
 if(item.pan)item.pan.pan.value=limit((tr.pan||0)/100,-1,1);
 item.eq.forEach((f,i)=>f.gain.value=tr.eq?.[i]||0);
}
function pauseMedia(){for(let m of ui.media.values())m.el?.pause()}
function stop(){
 ui.prepared=null;ui.viewGen++;ui.playing=false;cancelAnimationFrame(ui.raf);pauseMedia();ui.drawSeq++;syncTransport();
}
function syncTransport(){
 let t=ui.source?ui.sourceTime:ui.time,s=$p('#pro-seek'),label=$p('#pro-time'),head=$p('#pro-head');
 if(s)s.value=t;if(label)label.textContent=fmt(t);if(head)head.style.left=(ui.time*ui.zoom)+'px';
 let b=$p('[data-act="play"]');if(b)b.textContent=ui.playing?'Ⅱ Пауза':'▶ Воспроизвести';
}
function sourceFrame(t){return ui.source?sourceActive(t):activeAt(t)}
async function preload(){
 let list=ui.source?sourceItems().map(a=>({a,key:'source_'+a.id})):timeline().clips.flatMap(c=>{let walk=x=>x.kind==='compound'?(x.children||[]).flatMap(walk):[{a:asset(x.asset),key:x.id}];return walk(c)});
 await Promise.all(list.filter(x=>x.a).map(x=>mediaItem(x.a,x.key).ready));
}
async function composite(target,c,local,tr,playing,used,seq,depth=0){
 if(depth>8)return;
 let w=target.width,h=target.height,ct=ctx(target);
 if(c.kind==='audio'){let m=mediaItem(asset(c.asset),c.id);if(m){await m.ready;await syncMedia(m,c,tr,local,playing);used.add(c.id)}return}
 if(c.kind==='adjust'){let tmp=duplicate(target);gradeCanvas(tmp,c.grade);ct.save();ct.globalAlpha=limit((valueAt(c,'opacity',local)??100)/100,0,1);ct.drawImage(tmp,0,0);ct.restore();return}
 let source=null;
 if(!['title','generator','compound'].includes(c.kind)){
  let m=mediaItem(asset(c.asset),c.id);if(!m)return;await m.ready;if(seq!==null&&seq!==ui.drawSeq)return;
  if(m.el){await syncMedia(m,c,tr,local,playing);used.add(c.id);if(m.el.seeking||m.el.readyState<2)return}
  source=m.image||m.el;
  if(c.kind==='image'&&data().photos[c.asset]){source=ui.prepared?.get(c.asset)||await renderPhoto(c.asset,Math.max(w,h)*2)}
 }
 let tmp=canvas(w,h),tc=ctx(tmp),content=null;
 if(c.kind==='compound'){
  content=canvas(w,h);let inner=c.src+mapSpeed(c,local);
  for(let child of c.children||[])if(inner>=child.start&&inner<child.start+child.dur)await composite(content,child,inner-child.start,tr,playing,used,seq,depth+1);
 }
 let x=valueAt(c,'x',local)||0,y=valueAt(c,'y',local)||0,scale=(valueAt(c,'scale',local)||100)/100,rot=(valueAt(c,'rotation',local)||0)*Math.PI/180,opacity=limit((valueAt(c,'opacity',local)??100)/100,0,1);
 let fade=Math.min(1,c.fadeIn?local/c.fadeIn:1,c.fadeOut?(c.dur-local)/c.fadeOut:1);opacity*=Math.max(0,fade);
 tc.save();tc.translate(w*(.5+x/100),h*(.5+y/100));tc.rotate(rot);tc.scale(scale,scale);
 if(c.kind==='generator'){tc.fillStyle=c.color||'#27363f';tc.fillRect(-w/2,-h/2,w,h)}
 else if(c.kind==='title'){
  let a=c.anim&&c.anim!=='none'?Math.min(1,local/.5,Math.max(0,(c.dur-local)/.5)):1;tc.globalAlpha=a;tc.fillStyle=c.color||'#fff';tc.textAlign='center';tc.textBaseline='middle';tc.font='600 '+Math.round(w*.065)+'px Segoe UI,Arial';
  if(c.template==='lower'){tc.fillStyle='#192930dd';tc.fillRect(-w*.45,h*.28,w*.9,h*.13);tc.fillStyle=c.color||'#fff';tc.textAlign='left';tc.fillText(c.text||'Титр',-w*.41,h*.345,w*.82)}
  else{if(c.template==='outline'){tc.strokeStyle=c.color||'#fff';tc.lineWidth=Math.max(2,w*.004);tc.strokeText(c.text||'Титр',0,0,w*.9)}else tc.fillText(c.text||'Титр',0,c.anim==='rise'?(1-a)*h*.1:0,w*.9)}
 }else if(content)tc.drawImage(content,-w/2,-h/2,w,h);
 else if(source){let sw=source.videoWidth||source.width,sh=source.videoHeight||source.height;if(sw&&sh){let s=Math.min(w/sw,h/sh);tc.drawImage(source,-sw*s/2,-sh*s/2,sw*s,sh*s)}}
 tc.restore();if(c.grade)gradeCanvas(tmp,c.grade);
 ct.save();ct.globalAlpha=opacity;ct.globalCompositeOperation=c.blend||'source-over';ct.drawImage(tmp,0,0);ct.restore();
}
async function renderFrame(target,t,playing=false,seq=null){
 if(!target)return;let out=canvas(target.width,target.height),ct=ctx(out),used=new Set();
 ct.fillStyle='#080e12';ct.fillRect(0,0,out.width,out.height);
 for(let {c,local,tr} of sourceFrame(t)){await composite(out,c,local,tr,playing,used,seq);if(seq!==null&&seq!==ui.drawSeq)return}
 if(seq!==null&&seq!==ui.drawSeq)return;
 ctx(target).drawImage(out,0,0);
 if(playing)for(let [k,m] of ui.media)if(m.el&&!used.has(k))m.el.pause();
}
async function syncMedia(m,c,tr,local,playing){
 let el=m.el;if(!el)return;let target=c.src+mapSpeed(c,local),rate=speedAt(c,local);
 if(ui.audio)route(m,c,tr,local);
 else el.volume=limit((c.volume??100)/100*(tr.volume??100)/100,0,1);
 try{el.playbackRate=limit(rate,.1,4)}catch(e){el.playbackRate=limit(rate,.25,4)}let max=Math.max(0,(el.duration||0)-.025);
 if(Math.abs(el.currentTime-limit(target,0,max))>(playing?.18:.025)){try{el.currentTime=limit(target,0,max)}catch(e){}}
 if(playing&&el.paused&&!el.seeking)el.play().catch(()=>{});
 if(!playing){el.pause();if(el.seeking)await new Promise(resolve=>{let timer=setTimeout(done,1500);function done(){clearTimeout(timer);el.removeEventListener('seeked',done);resolve()}el.addEventListener('seeked',done,{once:true})})}
}
async function paint(){
 if(page!=='pro')return;
 if(isPhotoTab(ui.tab)){
  let target=$p('#pro-canvas'),seq=++ui.drawSeq;if(!target)return;
  if(!photoDoc()){ctx(target).clearRect(0,0,target.width,target.height);return}
  try{let c=await renderPhoto(ui.photo,1100,ui.cropMode&&ui.tab==='photo');if(seq!==ui.drawSeq||!target.isConnected)return;target.width=c.width;target.height=c.height;ctx(target).drawImage(c,0,0);
   let original=$p('#pro-original');
   if(original){
    let im=await loadPhoto(asset(ui.photo).file);if(seq!==ui.drawSeq||!original.isConnected)return;
    let scale=Math.min(1,1100/Math.max(im.width,im.height)),raw=canvas(Math.round(im.width*scale),Math.round(im.height*scale));
    ctx(raw).drawImage(im,0,0,raw.width,raw.height);
    let aligned=cropPhotoCanvas(raw,photoDoc());original.width=aligned.width;original.height=aligned.height;ctx(original).drawImage(aligned,0,0);
   }
   if(ui.cropMode)syncCropBox()}catch(e){toast(e.message)}return;
 }
 if(ui.tab==='library'||ui.tab==='print')return;
 let target=$p('#pro-canvas');if(!target)return;
 let r=timeline().ratio.split(':').map(Number),ratio=r[0]/r[1];let w=ratio>=1?800:Math.round(600*ratio),h=ratio>=1?Math.round(800/ratio):600;
 if(target.width!==w||target.height!==h){target.width=w;target.height=h}
 let seq=++ui.drawSeq;try{await renderFrame(target,ui.source?ui.sourceTime:ui.time,ui.playing,seq)}catch(e){if(seq===ui.drawSeq){stop();toast(e.message)}}syncTransport();
}
async function preparePhotos(){
 let ids=new Set(),walk=c=>{if(c.kind==='compound')(c.children||[]).forEach(walk);else if(c.kind==='image'&&data().photos[c.asset])ids.add(c.asset)};
 if(ui.source)sourceItems().filter(a=>a.kind==='image'&&data().photos[a.id]).forEach(a=>ids.add(a.id));else timeline().clips.forEach(walk);
 let prepared=new Map();for(let k of ids)prepared.set(k,await renderPhoto(k,2160));ui.prepared=prepared;
}
async function play(){
 if(ui.playing){stop();paint();return}
 audioInit();let token=++ui.viewGen;try{await preload();await preparePhotos()}catch(e){toast(e.message);return}
 if(token!==ui.viewGen||page!=='pro'){ui.prepared=null;return}
 let max=ui.source?sourceDuration():duration();if(max<=0){toast('Таймлайн пуст');return}
 if((ui.source?ui.sourceTime:ui.time)>=max-.01){if(ui.source)ui.sourceTime=0;else ui.time=0}
 ui.base=ui.source?ui.sourceTime:ui.time;ui.clock=performance.now();ui.playing=true;tick();
}
async function tick(){
 if(!ui.playing)return;
 let t=ui.base+(performance.now()-ui.clock)/1000,max=ui.source?sourceDuration():duration();
 if(ui.source)ui.sourceTime=Math.min(t,max);else ui.time=Math.min(t,max);
 await paint();if(!ui.playing)return;
 if(t>=max){stop();if(ui.recording&&ui.record?.state==='recording')ui.record.stop();return}
 ui.raf=requestAnimationFrame(tick);
}
function dispose(){
 stop();for(let m of ui.media.values()){if(m.el){m.el.removeAttribute('src');m.el.load()}if(m.url)URL.revokeObjectURL(m.url);try{m.node?.disconnect();m.gain?.disconnect();m.pan?.disconnect();m.eq?.forEach(n=>n.disconnect())}catch(e){}}ui.media.clear();
}
async function exportVideo(){
 stop();ui.source=false;let total=duration();if(!total){toast('Таймлайн пуст');return}
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream){toast('Экспорт не поддерживается браузером');return}
 showModal(modalHead('Экспорт видео')+'<p class="notice">Запись идёт в реальном времени. MP4 доступен при поддержке кодека браузером.</p><label>Размер<select id="pro-export-size"><option value="1080">1080</option><option value="720">720</option></select></label><div class="modal-actions"><button class="btn primary" id="pro-export-start">Начать</button></div>');
 $p('#pro-export-start').onclick=async()=>{
  let size=Number($p('#pro-export-size').value);closeModal();
  let r=timeline().ratio.split(':').map(Number),ratio=r[0]/r[1],out=canvas(ratio>=1?size*ratio:size,ratio>=1?size:size/ratio),stream,rec,chunks=[],cancel=false,done=false;
  try{
   audioInit();await preload();await preparePhotos();await renderFrame(out,0,false);
   stream=out.captureStream(30);if(ui.mix)for(let t of ui.mix.stream.getAudioTracks())stream.addTrack(t);
   let mime=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));if(!mime)throw Error('Нет подходящего кодека');
   rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:12000000});
   showModal(modalHead('Запись видео')+'<progress id="pro-progress" max="100" value="0" style="width:100%"></progress><p class="notice">Оставь вкладку открытой.</p><div class="modal-actions"><button class="btn" id="pro-cancel">Отменить</button></div>',()=>{cancel=true;if(rec.state==='recording')rec.stop()});
   $p('#pro-cancel').onclick=closeModal;
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   rec.onstop=()=>{done=true;ui.prepared=null;pauseMedia();stream.getVideoTracks().forEach(t=>t.stop());if(!cancel){let type=rec.mimeType.split(';')[0],blob=new Blob(chunks,{type});saveBlob(blob,'Lucius-Montage.'+(type.includes('mp4')?'mp4':'webm'));toast('Видео скачано')}closeModal();paint()};
   rec.onerror=()=>{cancel=true;if(rec.state==='recording')rec.stop()};
   rec.start(250);let start=performance.now();
   async function frame(){if(cancel||done)return;let t=Math.min(total,(performance.now()-start)/1000);try{await renderFrame(out,t,true)}catch(e){cancel=true;toast(e.message)}
    let p=$p('#pro-progress');if(p)p.value=100*t/total;if(cancel||t>=total){if(rec.state==='recording')rec.stop();return}requestAnimationFrame(frame)}
   frame();
  }catch(e){ui.prepared=null;pauseMedia();stream?.getVideoTracks().forEach(t=>t.stop());toast(e.message);closeModal()}
 };
}
async function exportWav(){
 stop();let total=duration();if(!total){toast('Таймлайн пуст');return}
 try{
  let rate=44100;if(total>1800)throw Error('Для WAV выбери проект короче 30 минут');
  let off=new OfflineAudioContext(2,Math.ceil(total*rate),rate),cache=new Map();
  for(let {c,local,tr} of allAudioClips()){
   let a=asset(c.asset),blob=state.videos?.[a?.file];if(!blob)continue;
   if(!cache.has(a.file)){try{cache.set(a.file,await off.decodeAudioData(await blob.arrayBuffer()))}catch(e){cache.set(a.file,null)}}
   if(!cache.get(a.file))continue;
   let buf=cache.get(a.file),start=c.start??0,step=.1;
   for(let t=0;t<c.dur;t+=step){let len=Math.min(step,c.dur-t),src=off.createBufferSource(),gain=off.createGain(),pan=off.createStereoPanner?off.createStereoPanner():null;
    let rateNow=speedAt(c,t+len/2),offset=c.src+mapSpeed(c,t);if(offset>=buf.duration)continue;
    src.buffer=buf;src.playbackRate.value=rateNow;gain.gain.value=(c.volume??100)/100*(tr.volume??100)/100*Math.min(1,c.fadeIn?t/c.fadeIn:1,c.fadeOut?(c.dur-t)/c.fadeOut:1);
    let node=src;for(let i=0;i<3;i++){let f=off.createBiquadFilter();f.type=['lowshelf','peaking','highshelf'][i];f.frequency.value=[150,1000,6000][i];f.gain.value=tr.eq?.[i]||0;node.connect(f);node=f}node.connect(gain);if(pan){pan.pan.value=(tr.pan||0)/100;gain.connect(pan);pan.connect(off.destination)}else gain.connect(off.destination);
    src.start(start+t,offset,Math.min(len*rateNow,buf.duration-offset));
   }
  }
  let b=await off.startRendering(),n=b.length,buf=new ArrayBuffer(44+n*4),v=new DataView(buf);
  function str(o,s){for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))}
  str(0,'RIFF');v.setUint32(4,36+n*4,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,rate,true);v.setUint32(28,rate*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,n*4,true);
  let l=b.getChannelData(0),r=b.getChannelData(1);for(let i=0;i<n;i++)for(let ch=0;ch<2;ch++){let x=limit(ch?r[i]:l[i],-1,1);v.setInt16(44+i*4+ch*2,x<0?x*32768:x*32767,true)}
  saveBlob(new Blob([buf],{type:'audio/wav'}),'Lucius-Mix.wav');
 }catch(e){toast('WAV: '+e.message)}
}
function allAudioClips(){
 let out=[];
 function walk(c,start,tr){if(c.kind==='compound'){for(let x of c.children||[])walk(x,start+x.start,tr)}else if(['audio','video'].includes(c.kind))out.push({c:{...c,start},local:0,tr})}
 for(let tr of timeline().tracks)if(trackOn(tr))for(let c of timeline().clips.filter(c=>c.track===tr.id))walk(c,c.start,tr);
 return out;
}
function syncCropBox(){
 let box=$p('#pro-crop-box'),c=$p('#pro-canvas'),v=$p('#pro-photo-view'),d=photoDoc();if(!box||!c||!v||!d)return;
 let r=c.getBoundingClientRect(),p=v.getBoundingClientRect(),crop=d.crop||{x:0,y:0,w:100,h:100};
 Object.assign(box.style,{left:(r.left-p.left+r.width*crop.x/100)+'px',top:(r.top-p.top+r.height*crop.y/100)+'px',width:r.width*crop.w/100+'px',height:r.height*crop.h/100+'px'});
}
function bindCrop(){
 let box=$p('#pro-crop-box');if(!box)return;let drag=null,before;
 box.onpointerdown=e=>{let c=$p('#pro-canvas'),r=c.getBoundingClientRect(),d=photoDoc();before=snapshot();d.crop=d.crop||{x:0,y:0,w:100,h:100};drag={x:e.clientX,y:e.clientY,c:{...d.crop},r,resize:!!e.target.closest('i')};box.setPointerCapture(e.pointerId);e.preventDefault()};
 box.onpointermove=e=>{if(!drag)return;let dx=(e.clientX-drag.x)/drag.r.width*100,dy=(e.clientY-drag.y)/drag.r.height*100,c=drag.c,d=photoDoc();
  d.crop=drag.resize?{x:c.x,y:c.y,w:limit(c.w+dx,1,100-c.x),h:limit(c.h+dy,1,100-c.y)}:{x:limit(c.x+dx,0,100-c.w),y:limit(c.y+dy,0,100-c.h),w:c.w,h:c.h};syncCropBox()};
 box.onpointerup=box.onpointercancel=()=>{if(drag){drag=null;commit(before);show()}};
}
window.addEventListener('resize',syncCropBox);
function bindCanvas(){
 if(isPhotoTab(ui.tab)){
  let el=$p('#pro-canvas');if(!el||ui.tab!=='layers')return;
  let down=null,before=null,last=null,origin=null,layerOrigin=null;
  function pos(e){let r=el.getBoundingClientRect(),x=limit((e.clientX-r.left)/r.width,0,1),y=limit((e.clientY-r.top)/r.height,0,1),d=photoDoc(),turn=(d?.rotation||0)%4;
  for(let i=0;i<turn;i++)[x,y]=[y,1-x];let c=d?.crop||{x:0,y:0,w:100,h:100};return {x:(c.x+x*c.w)/100,y:(c.y+y*c.h)/100}}
  function dab(p){let l=layer();if(!l)return;if(ui.brush==='move'){if(['image','text'].includes(l.kind)&&origin){l.x=limit(layerOrigin.x+(p.x-origin.x)*100,-100,200);l.y=limit(layerOrigin.y+(p.y-origin.y)*100,-100,200);paint()}return}let r=ui.brushSize/1000;
   if(ui.brush==='mask'||ui.brush==='erase'){if(!l.mask)l.mask={base:'show',strokes:[]};l.mask.strokes.push({...p,r,mode:ui.brush})}
   else if(l.kind==='image'){l.strokes=l.strokes||[];l.strokes.push({...p,r,mode:ui.brush,sx:(ui.healX??35)/100,sy:(ui.healY??35)/100,dx:last?p.x-last.x:0,dy:last?p.y-last.y:0})}
   last=p;paint();
  }
  el.onpointerdown=e=>{if(!layer())return;before=snapshot();down=true;last=null;origin=pos(e);let l=layer();layerOrigin={x:l.x??50,y:l.y??50};el.setPointerCapture(e.pointerId);dab(origin);e.preventDefault()};
  el.onpointermove=e=>{if(down)dab(pos(e))};el.onpointerup=el.onpointercancel=()=>{if(down){down=false;commit(before)}};
 }
}
function bindTimeline(){
 let ruler=$p('#pro-ruler'),overview=$p('#pro-overview');
 if(ruler)ruler.onclick=e=>{if(e.target.closest('[data-clip]'))return;stop();ui.source=false;ui.time=limit((e.clientX-ruler.getBoundingClientRect().left)/ui.zoom,0,duration());paint()};
 if(overview)overview.onclick=e=>{stop();let r=overview.getBoundingClientRect();ui.time=limit((e.clientX-r.left)/r.width*Math.max(10,duration()+2),0,duration());ui.source=false;show()};
 $$p('[data-clip]').forEach(el=>{
  el.onpointerdown=e=>{
   if(e.button!==0)return;let c=clip(el.dataset.clip),startX=e.clientX,startY=e.clientY,old=c.start,trackId=c.track,moved=false,preview=old,targetTrack=trackId;
   if(e.shiftKey){ui.multi=ui.multi||new Set();ui.multi.has(c.id)?ui.multi.delete(c.id):ui.multi.add(c.id);ui.clip=c.id;show();return}
   el.setPointerCapture(e.pointerId);
   el.onpointermove=ev=>{let dx=ev.clientX-startX;if(Math.abs(dx)>3||Math.abs(ev.clientY-startY)>4)moved=true;if(!moved)return;preview=Math.max(0,snapTime(old+dx/ui.zoom,trackId,c.id));el.style.left=preview*ui.zoom+'px';let lane=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-track]');if(lane){let tr=timeline().tracks.find(t=>t.id===lane.dataset.track),oldTr=timeline().tracks.find(t=>t.id===trackId);if(tr?.kind===oldTr?.kind)targetTrack=tr.id}};
   el.onpointerup=el.onpointercancel=()=>{stop();ui.source=false;ui.clip=c.id;if(moved){change(()=>{c.start=preview;c.track=targetTrack;ui.time=c.start})}else{ui.multi=new Set([c.id]);ui.time=c.start;show()}};
  };
 });
}
function bind(){
 let r=root();if(!r)return;let scroll=$p('#pro-scroll')?.scrollLeft||0;
 r.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode));
 r.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{stop();ui.tab=b.dataset.tab;ui.source=false;ui.cropMode=false;if((ui.tab==='photo'||ui.tab==='photo-color'||ui.tab==='photo-filters')&&photoDoc()&&!layer()?.grade){let g=photoDoc().layers.slice().reverse().find(x=>x.grade);if(g)ui.layer=g.id}show()});
 r.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{let a=b.dataset.act;if(a.startsWith('book-')||a==='web-export')bookAction(a,b);else action(a,b)});
 r.querySelectorAll('[data-asset]').forEach(b=>b.onclick=()=>{ui.asset=b.dataset.asset;show()});
 r.querySelectorAll('[data-star]').forEach(b=>b.onclick=()=>{let a=asset(b.dataset.id);a.rating=a.rating===Number(b.dataset.star)?0:Number(b.dataset.star);save();show()});
 let files=$p('#pro-files');if(files)files.onchange=async e=>{let added=await importFiles(Array.from(e.target.files));if(isPhotoTab(ui.tab)){if(added.length){let tab=ui.tab;openPhoto(added[0].id);ui.tab=tab;show()}}if(files.isConnected)files.value=''};
 let search=$p('#pro-search');if(search)search.onchange=e=>{ui.search=e.target.value;show()};
 let rating=$p('#pro-rating');if(rating)rating.onchange=e=>{ui.rating=Number(e.target.value);show()};
 let ps=$p('#pro-photo-select');if(ps)ps.onchange=e=>{if(e.target.value){let tab=ui.tab;openPhoto(e.target.value);ui.tab=tab;show()}else{ui.photo=null;show()}};
 r.querySelectorAll('[data-layer]').forEach(b=>b.onclick=()=>{ui.layer=b.dataset.layer;show()});
 r.querySelectorAll('[data-visible]').forEach(b=>b.onclick=()=>change(()=>{let l=photoDoc().layers.find(x=>x.id===b.dataset.visible);l.visible=l.visible===false}));
 r.querySelectorAll('[data-source-id]').forEach(b=>b.onclick=()=>{stop();let n=0;for(let a of sourceItems()){if(a.id===b.dataset.sourceId)break;n+=a.duration}ui.sourceTime=n;ui.markIn=n;ui.markOut=null;show()});
 let seek=$p('#pro-seek');if(seek)seek.oninput=e=>{stop();if(ui.source)ui.sourceTime=Number(e.target.value);else ui.time=Number(e.target.value);paint()};
 let zoom=$p('#pro-zoom');if(zoom)zoom.onchange=e=>{ui.zoom=Number(e.target.value);show()};
 r.querySelectorAll('[data-field]').forEach(el=>{
  let k=el.dataset.field,before=null;
  function apply(){let v=el.type==='number'||el.type==='range'?Number(el.value):el.value,l=layer(),g=currentGrade();
   if(k.startsWith('layer-')&&l){let key=k.slice(6);l[key==='size'||key==='x'||key==='y'||key==='opacity'?key:key]=v}
   else if(k==='brush-mode')ui.brush=v;else if(k==='brush-size')ui.brushSize=v;else if(k==='heal-x')ui.healX=v;else if(k==='heal-y')ui.healY=v;
   else if(k==='speed-a'||k==='speed-b'||k==='speed-c'||k==='trim-delta'){}
   else setField(k,v,true);
   let val=$p('[data-val="'+k+'"]');if(val)val.textContent=String(v);
  }
  el.oninput=()=>{if(!before)before=snapshot();apply();if(!['library','print'].includes(ui.tab))paint()};
  el.onchange=()=>{if(!before)before=snapshot();apply();commit(before);before=null;
   if(['curve-channel','hsl-index','ratio','clip-track','clip-start','clip-dur','title-template'].includes(k))show();else if(ui.tab==='audio'){}else{drawCurve()}
  };
 });
 let ease=$p('#book-caption');if(ease)ease.onchange=e=>change(()=>data().book[ui.bookPage].caption=e.target.value);
 let layout=$p('#book-layout');if(layout)layout.onchange=e=>change(()=>data().book[ui.bookPage].layout=e.target.value);
 bindCompare();bindCurve();bindProWheels();bindTimeline();bindCrop();bindSpeedGraph();bindTransformGraph();
 let kc=$p('#pro-key-channel');if(kc)kc.onchange=bindTransformGraph;
}
function drawCurve(){curveDraw()}
function bindProWheels(){let panel=$p('.pro-panel:has([data-wheel])');if(!panel||!currentGrade())return;let before=null;panel.addEventListener('pointerdown',()=>{before=snapshot()},true);bindWheels(panel,()=>currentGrade(),()=>paint(),()=>{if(before){commit(before);before=null}else save()})}
// Graph editing uses a separate renderer so pointer capture remains stable.
function bindSpeedGraph(){
 let el=$p('#pro-speed-graph'),c=clip(ui.clip);if(!el||!c)return;
 let p=c.speed||[[0,1],[1,1]],drag=-1,before=null;
 function draw(){let ct=ctx(el),w=el.width,h=el.height;ct.fillStyle='#111b20';ct.fillRect(0,0,w,h);ct.strokeStyle='#34444c';
  for(let i=1;i<4;i++){ct.beginPath();ct.moveTo(w*i/4,0);ct.lineTo(w*i/4,h);ct.moveTo(0,h*i/4);ct.lineTo(w,h*i/4);ct.stroke()}
  ct.strokeStyle='#e28498';ct.lineWidth=2;ct.beginPath();p.forEach(([x,y],i)=>i?ct.lineTo(x*w,h*(1-y/4)):ct.moveTo(x*w,h*(1-y/4)));ct.stroke();ct.fillStyle='#e28498';p.forEach(([x,y])=>{ct.beginPath();ct.arc(x*w,h*(1-y/4),4,0,Math.PI*2);ct.fill()})}
 const point=e=>{let r=el.getBoundingClientRect();return [limit((e.clientX-r.left)/r.width,0,1),limit(4*(1-(e.clientY-r.top)/r.height),.1,4)]};
 el.onpointerdown=e=>{let [x,y]=point(e);before=snapshot();drag=p.findIndex(([a,b])=>Math.hypot((a-x)*el.width,(b-y)*el.height/4)<14);if(drag<0&&p.length<8&&x>.001&&x<.999){p.push([x,y]);p.sort((a,b)=>a[0]-b[0]);drag=p.findIndex(v=>v[0]===x)}if(drag>=0){c.speed=p;el.setPointerCapture(e.pointerId);draw()}};
 el.onpointermove=e=>{if(drag<0)return;let [x,y]=point(e);p[drag]=[drag===0?0:drag===p.length-1?1:limit(x,p[drag-1][0]+.001,p[drag+1][0]-.001),y];draw()};
 el.onpointerup=el.onpointercancel=()=>{if(drag<0)return;drag=-1;let a=asset(c.asset);if(a&&a.kind!=='image'&&c.src+mapSpeed(c,c.dur)>a.duration+.01){restore(before);toast('Скорость выходит за пределы исходника');return}commit(before);show()};draw();
}
function bindTransformGraph(){
 let el=$p('#pro-key-graph'),c=clip(ui.clip),key=$p('#pro-key-channel')?.value;if(!el||!c)return;
 let ct=ctx(el),w=el.width,h=el.height,ks=c.keys[key]||[],bounds=key==='scale'?[10,300]:key==='opacity'?[0,100]:key==='rotation'?[-180,180]:[-100,100];
 function draw(){ct.fillStyle='#111b20';ct.fillRect(0,0,w,h);ct.strokeStyle='#34444c';for(let i=1;i<4;i++){ct.beginPath();ct.moveTo(w*i/4,0);ct.lineTo(w*i/4,h);ct.moveTo(0,h*i/4);ct.lineTo(w,h*i/4);ct.stroke()}
  ct.strokeStyle='#e28498';ct.beginPath();for(let x=0;x<=w;x++){let v=valueAt(c,key,x/w*c.dur),y=h*(1-(v-bounds[0])/(bounds[1]-bounds[0]));x?ct.lineTo(x,y):ct.moveTo(x,y)}ct.stroke();ct.fillStyle='#e28498';for(let p of ks){ct.beginPath();ct.arc(p.t/c.dur*w,h*(1-(p.v-bounds[0])/(bounds[1]-bounds[0])),4,0,Math.PI*2);ct.fill()}}
 let drag=-1,before;
 el.onpointerdown=e=>{let r=el.getBoundingClientRect(),t=limit((e.clientX-r.left)/r.width,0,1)*c.dur,v=bounds[0]+(1-limit((e.clientY-r.top)/r.height,0,1))*(bounds[1]-bounds[0]);before=snapshot();drag=ks.findIndex(p=>Math.abs(p.t-t)<c.dur*.06);if(drag<0){ks.push({t,v,ease:ui.ease||'smooth'});drag=ks.length-1}c.keys[key]=ks;el.setPointerCapture(e.pointerId);draw()};
 el.onpointermove=e=>{if(drag<0)return;let r=el.getBoundingClientRect();ks[drag].t=limit((e.clientX-r.left)/r.width,0,1)*c.dur;ks[drag].v=bounds[0]+(1-limit((e.clientY-r.top)/r.height,0,1))*(bounds[1]-bounds[0]);draw()};
 el.onpointerup=el.onpointercancel=()=>{if(drag<0)return;drag=-1;ks.sort((a,b)=>a.t-b.t);commit(before);show()};draw();
}
function speedSlice(c,from,to){
 let old=c.speed||[[0,1],[1,1]],dur=c.dur,a=from/dur,b=to/dur;
 function at(x){for(let i=1;i<old.length;i++)if(x<=old[i][0]){let [p,u]=old[i-1],[q,v]=old[i];return u+(v-u)*(x-p)/Math.max(.00001,q-p)}return old.at(-1)[1]}
 return [[0,at(a)],...old.filter(([x])=>x>a&&x<b).map(([x,v])=>[(x-a)/(b-a),v]),[1,at(b)]];
}
function splitPrecise(c,at){
 let d=at-c.start;if(d<.05||d>c.dur-.05)return;
 let n=copy(c),oldDur=c.dur,left=speedSlice(c,0,d),right=speedSlice(c,d,oldDur),src=c.src+mapSpeed(c,d);
 n.id=id();n.start=at;n.src=src;n.dur=oldDur-d;n.speed=right;
 for(let k of Object.keys(c.keys||{})){let v=valueAt(c,k,d),old=c.keys[k];n.keys[k]=[{t:0,v,ease:'linear'},...old.filter(p=>p.t>d).map(p=>({...p,t:p.t-d}))];c.keys[k]=[...old.filter(p=>p.t<d),{t:d,v,ease:'linear'}]}
 c.dur=d;c.speed=left;timeline().clips.push(n);ui.clip=n.id;
}
function groupSelected(){
 let ids=ui.multi?.size>1?ui.multi:new Set([ui.clip]),t=timeline(),group=t.clips.filter(c=>ids.has(c.id));if(!group.length)return;
 let videoTrack=t.tracks.find(x=>x.kind==='video');if(!videoTrack)return;
 change(()=>{let start=Math.min(...group.map(c=>c.start)),end=Math.max(...group.map(c=>c.start+c.dur)),order=t.tracks.map(x=>x.id);
  let n=newClip(null,start,0,end-start,videoTrack.id);n.kind='compound';n.children=group.slice().sort((a,b)=>order.indexOf(a.track)-order.indexOf(b.track)).map(c=>({...copy(c),start:c.start-start}));
  t.clips=t.clips.filter(c=>!ids.has(c.id));t.clips.push(n);ui.clip=n.id;ui.multi=new Set([n.id])
 });
}
function ungroup(){
 let c=clip(ui.clip),t=timeline();if(c?.kind!=='compound')return;
 change(()=>{t.clips=t.clips.filter(x=>x!==c);for(let child of c.children||[]){let x=copy(child);x.id=id();x.start+=c.start;if(!t.tracks.some(tr=>tr.id===x.track))x.track=c.track;t.clips.push(x)}ui.clip=null});
}
function smartInsertAll(){
 let selected=sourceAt(ui.markIn),defaultOut=selected?selected.start+selected.a.duration:sourceDuration();
 let from=Math.min(ui.markIn,ui.markOut??defaultOut),to=Math.max(ui.markIn,ui.markOut??defaultOut),items=[],n=0;
 for(let a of sourceItems()){let l=Math.max(from,n),r=Math.min(to,n+a.duration);if(r-l>=.05)items.push({a,src:l-n,dur:r-l});n+=a.duration}
 if(!items.length){toast('Отметь диапазон I / O');return}
 change(()=>{let t=ui.time;for(let part of items){let tr=timeline().tracks.find(x=>x.kind===(part.a.kind==='audio'?'audio':'video'));if(!tr)continue;
  let edges=[0,...timeline().clips.filter(c=>c.track===tr.id).flatMap(c=>[c.start,c.start+c.dur])];let at=edges.reduce((a,b)=>Math.abs(a-t)<Math.abs(b-t)?a:b);
  for(let c of timeline().clips)if(c.track===tr.id&&c.start>=at-.001)c.start+=part.dur;
  let c=newClip(part.a,at,part.src,part.dur,tr.id);timeline().clips.push(c);ui.clip=c.id;t=at+part.dur;
 }ui.time=t;ui.source=false;ui.tab='cut'});
}
function transition(){
 let c=clip(ui.clip);if(!c)return;
 let next=timeline().clips.filter(x=>x.track===c.track&&x.id!==c.id&&x.start>=c.start).sort((a,b)=>a.start-b.start)[0];
 if(!next){toast('Нужен следующий клип на дорожке');return}
 change(()=>{let d=Math.min(.75,c.dur/3,next.dur/3);if(next.start>c.start+c.dur+.05){toast('Убери разрыв между клипами');return}
  // Overlap the next clip and fade its opacity over the outgoing image.
  let oldStart=next.start;next.start=c.start+c.dur-d;for(let x of timeline().clips)if(x.track===c.track&&x.id!==c.id&&x.id!==next.id&&x.start>=oldStart+next.dur-.01)x.start=Math.max(0,x.start-d);next.keys=next.keys||{};next.keys.opacity=[{t:0,v:0,ease:'linear'},{t:d,v:100,ease:'smooth'}];ui.clip=next.id;ui.time=next.start;
 });
}
function generator(){
 showModal(modalHead('Генератор')+'<label>Цвет фона<input id="pro-gen-color" type="color" value="#27363f"></label><label>Длительность, сек.<input id="pro-gen-dur" type="number" min=".1" max="120" value="3"></label><div class="modal-actions"><button class="btn primary" id="pro-gen-add">Добавить</button></div>');
 $p('#pro-gen-add').onclick=()=>{let color=$p('#pro-gen-color').value,d=limit(Number($p('#pro-gen-dur').value)||3,.1,120);closeModal();change(()=>{let c=newClip(null,ui.time,0,d);c.kind='generator';c.color=color;timeline().clips.push(c);ui.clip=c.id})};
}
async function fromDarkroom(){
 try{let blob=await renderOutput('image/png'),file=storeImage(await blobData(blob));data().assets.push({id:id(),name:'Фотообработка · '+(state.editor.fileName||'Фото'),kind:'image',file,thumb:file,duration:3,rating:0,tags:[]});save();ui.mode='photo';ui.tab='library';go('pro')}catch(e){toast(e.message)}
}
const originalRender=render,originalGo=go;
navItems.splice(4,0,['pro','Мастерская','layers']);
render=function(){if(page==='pro'){document.querySelector('.topbar .editor-head')?.remove();nav();mount()}else originalRender()};
go=function(p){if(page==='pro'&&p!=='pro'){dispose();ui.source=false}originalGo(p)};
window.addEventListener('keydown',e=>{
 if(page!=='pro'||!document.querySelector('#overlay.hidden')||e.target.closest('input,textarea,select,[contenteditable]'))return;
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();play()}
 else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}
 else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo()}
 else if(['cut','edit','color'].includes(ui.tab)&&e.key.toLowerCase()==='s'&&!e.ctrlKey){let c=clip(ui.clip);if(c){e.preventDefault();change(()=>splitPrecise(c,ui.time))}}
 else if(['cut','edit'].includes(ui.tab)&&e.key.toLowerCase()==='i'){ui.markIn=ui.sourceTime;ui.markOut=null;show()}
 else if(['cut','edit'].includes(ui.tab)&&e.key.toLowerCase()==='o'){ui.markOut=ui.sourceTime;show()}
});
document.addEventListener('click',e=>{if(e.target.closest('#pro-darkroom'))fromDarkroom()});
// Keep calendar attachments in the workshop library when their posts are removed.
window.retainPostMedia=async function(posts){
 let candidates=[];
 for(const p of posts){
  for(const m of p.media||[])if(['image','video'].includes(m.kind))candidates.push({file:m.id,kind:m.kind,name:m.name,thumb:m.thumb});
  if(p.cover&&state.images[p.cover])candidates.push({file:p.cover,kind:'image',name:p.title+' · Обложка',thumb:p.cover});
 }
 if(!candidates.length)return;
 const assets=data().assets;
 for(const c of candidates){
  if(assets.some(a=>a.file===c.file))continue;
  if(c.kind==='image'&&!state.images[c.file]||c.kind==='video'&&!state.videos[c.file])continue;
  let dur=3;
  if(c.kind==='video'){try{dur=await mediaDuration(state.videos[c.file],'video')}catch{}}
  assets.push({id:id(),name:c.name||'Медиа',kind:c.kind,file:c.file,thumb:c.kind==='image'?c.file:(c.thumb||''),duration:dur,rating:0,tags:[]});
 }
};
})();
