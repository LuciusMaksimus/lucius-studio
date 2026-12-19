import test from 'node:test';
import assert from 'node:assert/strict';
import {configured,authorized,sign,verify,ticket,readTicket} from '../netlify/lib/meta.js';
import {validAsset} from '../netlify/lib/storage.js';
import {validId} from '../netlify/lib/jobs.js';
import {processJob} from '../netlify/lib/worker.js';

test('подписи, ключ и срок действия билета',()=>{
 process.env.STUDIO_ADMIN_KEY='a'.repeat(32);
 assert(authorized(new Request('https://example.test',{headers:{authorization:'Bearer '+process.env.STUDIO_ADMIN_KEY}})));
 assert(!authorized(new Request('https://example.test',{headers:{authorization:'Bearer wrong'}})));
 assert(verify('a',sign('a')));assert(!verify('b',sign('a')));
 const t=ticket('12345');assert.equal(readTicket(t),'12345');assert.equal(readTicket(t+'a'),null);
});
test('проверка путей и типов медиа',()=>{
 const key='lucius/00000000-0000-4000-8000-000000000001.jpg';
 assert(validAsset({key,type:'image/jpeg'}));assert(!validAsset({key,type:'video/mp4'}));
 assert(!validAsset({key:'../secret.jpg',type:'image/jpeg'}));assert(validId('00000000-0000-4000-8000-000000000001'));
});
function fixture(format='photo',fail=false){
 let job={id:'test',format,caption:'test',due:Date.now()-1,status:'queued',children:[],assets:format==='carousel'?[{type:'image/jpeg'},{type:'video/mp4'}]:[{type:'image/jpeg'}]},version=1,publishes=0,removed=0;
 const deps={
  read:async()=>({job:structuredClone(job),etag:String(version)}),
  update:async(id,etag,next)=>{if(etag!==String(version))return false;job=structuredClone(next);version++;return true},
  urlFor:async()=> 'https://storage.example/file',
  remove:async()=>{removed++},
  api:async(path,params,method)=>{
   if(path.endsWith('/media_publish')){publishes++;if(fail)throw Error('timeout');return {id:'987'}}
   if(method==='POST')return {id:'123'};
   return {status_code:'FINISHED'};
  }
 };
 return {deps,get:()=>({job,publishes,removed})};
}
test('фото публикуется один раз, файлы удаляются',async()=>{
 const f=fixture();await processJob('test',f.deps);await processJob('test',f.deps);
 const {job,publishes,removed}=f.get();assert.equal(job.status,'published');assert.equal(publishes,1);assert.equal(removed,1);
});
test('карусель и неоднозначный ответ не публикуются повторно',async()=>{
 const f=fixture('carousel',true);await processJob('test',f.deps);await processJob('test',f.deps);
 const {job,publishes}=f.get();assert.equal(job.children.length,2);assert.equal(job.status,'review');assert.equal(publishes,1);
});
test('будущая публикация не запускается',async()=>{
 const f=fixture();await processJob('test',{...f.deps,read:async()=>({job:{status:'queued',due:Date.now()+60000}})});
 assert.equal(f.get().publishes,0);
});
