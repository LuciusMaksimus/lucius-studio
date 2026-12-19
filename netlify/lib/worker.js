import {readJob,updateJob,terminal,store} from './jobs.js';
import {downloadUrl,removeAsset} from './storage.js';
import {graph} from './meta.js';
const ig=()=>process.env.META_IG_USER_ID;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function cleanup(job){await Promise.allSettled(job.assets.map(a=>removeAsset(a)))}
export async function processJob(id,dependencies={}){
 const {read=readJob,update=updateJob,api=graph,urlFor=a=>downloadUrl(a,dependencies.origin),remove=removeAsset}=dependencies;
 let r=await read(id);if(!r||terminal(r.job.status)||r.job.due>Date.now())return;
 // A lease prevents concurrent workers. An interrupted publish is never retried automatically.
 let j=r.job;
 if(j.leaseUntil>Date.now())return;
 if(j.status==='publishing'){
  await update(id,r.etag,{...j,status:'review',error:'Проверьте Instagram перед повторной публикацией'});return;
 }
 if(!['queued','processing'].includes(j.status))return;
 j={...j,status:'processing',leaseUntil:Date.now()+180000};
 if(!await update(id,r.etag,j))return;
 r=await read(id);let etag=r.etag;
 const save=async(release=false)=>{if(j.status==='processing'||j.status==='publishing')j.leaseUntil=release?0:Date.now()+180000;if(!await update(id,etag,j))throw Error('Конфликт записи');r=await read(id);etag=r.etag};
 try{
  if(j.format==='carousel'){
   for(let i=j.children.length;i<j.assets.length;i++){
    const a=j.assets[i],url=await urlFor(a);
    const p=a.type==='image/jpeg'?{image_url:url,is_carousel_item:'true'}:{media_type:'VIDEO',video_url:url,is_carousel_item:'true'};
    const c=await api(ig()+'/media',p,'POST');if(!/^\d+$/.test(c.id||''))throw Error('Нет ID контейнера');
    j.children.push(c.id);await save();
   }
   for(const child of j.children){
    const s=await api(child,{fields:'status_code'});
    if(s.status_code==='ERROR'||s.status_code==='EXPIRED')throw Error('Ошибка элемента карусели');
    if(s.status_code!=='FINISHED'){await save(true);return}
   }
   if(!j.container){const c=await api(ig()+'/media',{media_type:'CAROUSEL',children:j.children.join(','),caption:j.caption},'POST');j.container=c.id;await save()}
  }else if(!j.container){
   const a=j.assets[0],url=await urlFor(a);
   let p=a.type==='image/jpeg'?{image_url:url}:{media_type:j.format==='story'?'STORIES':'REELS',video_url:url};
   if(j.format==='story')p={media_type:'STORIES',...(a.type==='image/jpeg'?{image_url:url}:{video_url:url})};
   else p.caption=j.caption;
   const c=await api(ig()+'/media',p,'POST');if(!/^\d+$/.test(c.id||''))throw Error('Нет ID контейнера');
   j.container=c.id;await save();
  }
  const s=await api(j.container,{fields:'status_code'});
  if(s.status_code==='PUBLISHED'){j.status='review';j.error='Контейнер опубликован. Проверьте Instagram';await save();return}
  if(s.status_code==='ERROR'||s.status_code==='EXPIRED')throw Error('Meta не обработала публикацию');
  if(s.status_code!=='FINISHED'){await save(true);return}
  j.status='publishing';await save();
  try{
   const result=await api(ig()+'/media_publish',{creation_id:j.container},'POST');
   if(!result.id)throw Error('Нет подтверждения');
   j.status='published';j.mediaId=result.id;j.leaseUntil=0;await save();await Promise.allSettled(j.assets.map(a=>remove(a)));
  }catch{
   j.status='review';j.error='Результат не подтверждён. Проверьте Instagram перед повтором';j.leaseUntil=0;await save();
  }
 }catch(e){
  // If a publish might have been sent, never retry it automatically.
  j.status=j.status==='publishing'?'review':'failed';j.error=e.message||'Ошибка обработки';j.leaseUntil=0;
  try{await save()}catch{}
 }
}
export async function runDue(origin){
 for await(const page of store().list({paginate:true})){
  for(const item of page.blobs){
   const r=await readJob(item.key);
   if(r&&!terminal(r.job.status)&&r.job.due<=Date.now())await processJob(item.key,{origin});
  }
 }
}
