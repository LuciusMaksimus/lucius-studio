import {configured,authorized,reply} from '../lib/meta.js';
import {storageReady,allocate,finishUpload,abortUpload,inspect,removeAsset,purgeStorage} from '../lib/storage.js';
import {validId,store,readJob,updateJob,publicJob,terminal} from '../lib/jobs.js';
export default async function(req,context){
 const production=!!(context?.deploy?.context==='production'&&context.deploy.published);
 const canPurge=production&&(process.env.STUDIO_ADMIN_KEY||'').length>=32;
 if(req.method==='GET')return reply({purgeAvailable:canPurge});
 if(!production)return reply({error:'Публикация доступна только на основном сайте'},403);
 if(req.method!=='POST')return reply({error:'Метод не поддерживается'},405);
 if(!canPurge)return reply({error:'Не настроен ключ администратора'},503);
 if(req.headers.get('origin')!==new URL(req.url).origin||!authorized(req))return reply({error:'Нет доступа'},403);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Ожидается JSON'},415);
 try{
  const raw=await req.text();if(raw.length>30000)return reply({error:'Запрос слишком большой'},413);
  const b=JSON.parse(raw);
  if(b.action!=='purge'&&(!configured()||!storageReady()))return reply({error:'Подключение Instagram ещё не настроено'},503);
  if(b.action==='check'){const {graph}=await import('../lib/meta.js');const a=await graph(process.env.META_IG_USER_ID,{fields:'id,username'});return reply({id:a.id,username:a.username})}
  if(b.action==='upload')return reply(allocate(b.type));
  if(b.action==='finish-upload')return reply(await finishUpload({key:b.key,type:b.type},b.count));
  if(b.action==='abort-upload'){await abortUpload({key:b.key,type:b.type},b.count);return reply({ok:true})}
  if(b.action==='purge'){
   if(b.all!==true&&(!Array.isArray(b.ids)||b.ids.length>200||!b.ids.every(validId)))return reply({error:'Некорректный список'},400);
   const ids=new Set(b.all===true?[]:b.ids), blocked=[];let removed=0;
   if(b.all===true)for await(const page of store().list({paginate:true}))for(const item of page.blobs)if(validId(item.key))ids.add(item.key);
   for(const id of ids){
    const r=await readJob(id);if(!r)continue;
    if(['processing','publishing'].includes(r.job.status)){blocked.push(id);continue}
    // Claim the record before removing it so a worker cannot start it concurrently.
    if(!await updateJob(id,r.etag,{...r.job,status:'deleting'})){blocked.push(id);continue}
    try{await Promise.all(r.job.assets.map(removeAsset));await store().delete(id);removed++}catch{blocked.push(id)}
   }
   if(b.all===true&&!blocked.length){try{await purgeStorage()}catch{blocked.push('media')}}
   return reply({removed,blocked});
  }
  if(!validId(b.id))return reply({error:'Некорректный номер'},400);
  if(b.action==='status'){
   const r=await readJob(b.id);return r?reply(publicJob(r.job)):reply({status:'missing'});
  }
  if(b.action==='cancel'){
   const r=await readJob(b.id);if(!r)return reply({error:'Запись не найдена'},404);
   if(!['queued','failed'].includes(r.job.status))return reply({error:'Публикация уже обрабатывается или завершена'},409);
   const ok=await updateJob(b.id,r.etag,{...r.job,status:'cancelled'});
   if(ok){await Promise.allSettled(r.job.assets.map(removeAsset));return reply({status:'cancelled'})}return reply({error:'Статус изменился'},409);
  }
  if(b.action!=='enqueue')return reply({error:'Неизвестное действие'},400);
  const prior=await readJob(b.id);if(prior)return reply(publicJob(prior.job));
  const now=Date.now(),due=Number(b.due);
  if(!Number.isFinite(due)||due>now+30*86400000||due<now-86400000)return reply({error:'Выберите дату в пределах 30 дней'},400);
  if(typeof b.caption!=='string'||b.caption.length>2200||!['photo','reel','carousel','story'].includes(b.format)||!Array.isArray(b.assets))return reply({error:'Некорректная публикация'},400);
  const n=b.assets.length;
  if((b.format==='carousel'?(n<2||n>10):n!==1))return reply({error:'Проверьте количество файлов'},400);
  const assets=await Promise.all(b.assets.map(inspect));
  if((b.format==='photo'&&assets[0].type!=='image/jpeg')||(b.format==='reel'&&!assets[0].type.startsWith('video/')))return reply({error:'Тип файла не соответствует формату'},400);
  const job={id:b.id,format:b.format,caption:b.caption,assets,due:Math.max(now,due),status:'queued',created:now,children:[]};
  const result=await store().setJSON(b.id,job,{onlyIfNew:true});
  if(!result.modified){const r=await readJob(b.id);return reply(publicJob(r.job))}
  return reply(publicJob(job));
 }catch(e){return reply({error:e.message||'Ошибка сервера'},400)}
}
export const config={path:'/.netlify/functions/studio-jobs',rateLimit:{windowLimit:120,windowSize:60,aggregateBy:['ip','domain']}};
