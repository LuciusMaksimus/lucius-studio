// Ключ администратора не записывается в хранилище браузера.
async function studioRequest(key,body){
 if(location.protocol==='file:')throw Error('Для публикации нужен размещённый сайт');
 const r=await fetch('/.netlify/functions/studio-jobs',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(body)});
 let v;try{v=await r.json()}catch{throw Error('Сервис публикации недоступен')}
 if(!r.ok)throw Error(v.error||'Ошибка сервера');return v;
}
function metaKey(){
 return new Promise((resolve,reject)=>{
  const d=document.createElement('dialog');
  d.style.cssText='background:#19252c;color:#e9e9e5;border:1px solid #53636c;border-radius:8px;padding:24px;width:min(380px,92vw)';
  d.innerHTML='<form method="dialog"><h2 style="margin:0 0 12px">Подтвердите доступ</h2><label for="studio-key">Ключ администратора</label><input id="studio-key" type="password" autocomplete="current-password" minlength="32" required style="width:100%;margin:12px 0;padding:10px"><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" type="button" id="key-cancel">Отмена</button><button class="btn primary" type="submit">Продолжить</button></div></form>';
  document.body.append(d);
  let key='';d.querySelector('form').onsubmit=()=>{key=d.querySelector('input').value};
  d.querySelector('#key-cancel').onclick=()=>d.close();
  d.onclose=()=>{d.remove();key?resolve(key):reject(Error('Действие отменено'))};
  d.showModal();d.querySelector('input').focus();
 });
}
async function checkMeta(){
 try{const r=await studioRequest(await metaKey(),{action:'check'});toast('Instagram: @'+(r.username||r.id))}
 catch(e){toast(e.message)}
}
async function photoBlob(id){
 const src=imageSrc(id);if(!src)throw Error('Фото недоступно');
 const img=new Image();img.src=src;await img.decode();
 const c=document.createElement('canvas'),scale=Math.min(1,1440/Math.max(img.width,img.height));
 c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));
 const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
 for(const q of [.9,.78,.65,.5]){
  const b=await new Promise(r=>c.toBlob(r,'image/jpeg',q));if(b&&b.size<=3000000)return b;
 }
 throw Error('Фото слишком большое');
}
function instagramFormat(p){
 if(p.platform!=='Instagram')throw Error('Выберите Instagram');
 const media=p.media||[],n=media.length;
 let f=({'Пост':'photo','Reels':'reel','Видео':'reel','Карусель':'carousel','Stories':'story'})[p.format];
 if(!f||(f==='carousel'?(n<2||n>10):n!==1))throw Error('Проверьте формат и количество файлов');
 if(f==='photo'&&media[0].kind!=='image'||f==='reel'&&media[0].kind!=='video')throw Error('Тип файла не соответствует формату');
 return f;
}
async function queueInstagram(p,immediate,onPending){
 const format=instagramFormat(p),due=immediate?Date.now():new Date(p.date+'T'+p.time).getTime();
 if(!Number.isFinite(due)||(!immediate&&due<=Date.now()))throw Error('Выберите будущее время');
 if(due>Date.now()+30*86400000)throw Error('Можно запланировать на 30 дней вперёд');
 if(!confirm(immediate?'Отправить публикацию в Instagram сейчас?':'Запланировать публикацию в Instagram на выбранное время?'))return null;
 const key=await metaKey(),assets=[];
 for(const m of p.media){
  let blob,type;
  if(m.kind==='image'){blob=await photoBlob(m.id);type='image/jpeg'}
  else{blob=state.videos?.[m.id];type=blob?.type?.split(';')[0];if(!['video/mp4','video/quicktime'].includes(type))throw Error('Для Instagram загрузите видео MP4 или MOV')}
  if(!blob||blob.size>(type==='image/jpeg'?3000000:16*1024*1024))throw Error('Видео должно быть не больше 16 МБ');
  const u=await studioRequest(key,{action:'upload',type}),part=2*1024*1024,count=Math.ceil(blob.size/part);
  try{
   for(let i=0;i<count;i++){
    const q=new URLSearchParams({key:u.key,type,part:String(i),count:String(count)});
    const response=await fetch('/.netlify/functions/studio-media?'+q,{method:'POST',headers:{Authorization:'Bearer '+key},body:blob.slice(i*part,(i+1)*part)});
    if(!response.ok)throw Error('Не удалось загрузить файл в хранилище');
   }
   await studioRequest(key,{action:'finish-upload',key:u.key,type,count});
   assets.push({key:u.key,type});
  }catch(e){try{await studioRequest(key,{action:'abort-upload',key:u.key,type,count})}catch{}throw e}
 }
 const id=crypto.randomUUID();
 // Save the identifier before sending, so a lost response can be reconciled.
 await onPending(id);
 return studioRequest(key,{action:'enqueue',id,format,caption:p.body||'',due,assets});
}
async function syncInstagram(p,cancel=false){
 const key=await metaKey();
 const r=await studioRequest(key,{action:cancel?'cancel':'status',id:p.metaJobId});
 return r;
}
function applyInstagramStatus(p,r){
 p.metaState=r.status;p.metaError=r.error||'';
 if(r.status==='published'){p.status='published';p.metaMediaId=r.mediaId}
 else if(['cancelled','missing'].includes(r.status)){p.status='draft';delete p.metaJobId}
 else if(['queued','processing','publishing'].includes(r.status))p.status='scheduled';
}

// Cancel and erase server queue records before removing their local references.
async function purgeInstagram(ids,all=false,activeIds=ids){
 if(!all&&!ids.length)return {localOnly:false};
 let available=false;
 if(location.protocol!=='file:'){
  try{
   const r=await fetch('/.netlify/functions/studio-jobs',{method:'GET',cache:'no-store'});
   if(r.ok)available=!!(await r.json()).purgeAvailable;
  }catch{}
 }
 if(!available){
  if(activeIds.length)throw Error('Не удалось проверить серверную очередь. Откройте студию на настроенном сайте Netlify.');
  return {localOnly:true};
 }
 const key=await metaKey();
 const chunks=all?[[]]:Array.from({length:Math.ceil(ids.length/200)},(_,i)=>ids.slice(i*200,i*200+200));
 for(const chunk of chunks){
  const r=await studioRequest(key,{action:'purge',all,ids:chunk});
  if(r.blocked?.length)throw Error('Очередь ещё обрабатывается или файлы не удалены. Повторите позже.');
 }
 return {localOnly:false};
}
