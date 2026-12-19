import test from 'node:test';
import assert from 'node:assert/strict';
import {allocate,validAsset,checkPart,putPart,finishUpload,inspect,abortUpload,mediaSignature,validSignature,PART} from '../netlify/lib/storage.js';
process.env.STUDIO_ADMIN_KEY='test-secret-'.repeat(4);
function memory(){
 const m=new Map();
 return {m,
  async set(k,data,{metadata}){m.set(k,{data:data.slice(0),metadata})},
  async getWithMetadata(k){return m.get(k)||null},
  async getMetadata(k){return m.has(k)?{metadata:m.get(k).metadata}:null},
  async delete(k){m.delete(k)}
 };
}
test('загрузка собирает части и проверяет формат',async()=>{
 const s=memory(),a=allocate('image/jpeg');
 assert(validAsset(a));assert(!validAsset({...a,type:'video/mp4'}));
 assert(checkPart(a,0,1,100));assert(!checkPart(a,0,1,PART+1));
 await putPart(a,0,1,Uint8Array.from([255,216,255,1,2,3,4,5,6,7,8,9]).buffer,s);
 await finishUpload(a,1,s);assert.deepEqual(await inspect(a,s),a);
 assert.equal(s.m.size,1);assert(s.m.has(a.key));
});
test('недостающие части и поддельный формат отклоняются',async()=>{
 const s=memory(),a=allocate('video/mp4');
 await assert.rejects(finishUpload(a,2,s));
 await putPart(a,0,1,new Uint8Array(20).buffer,s);
 await assert.rejects(finishUpload(a,1,s));await abortUpload(a,1,s);assert.equal(s.m.size,0);
});
test('временная ссылка требует подписи и срока',()=>{
 const a=allocate('video/mp4'),exp=Date.now()+60000,sig=mediaSignature(a.key,exp);
 assert(validSignature(a,exp,sig));assert(!validSignature(a,exp,'a'.repeat(64)));
 assert(!validSignature(a,exp,sig,exp+1));assert(!validSignature({...a,key:'../x'},exp,sig));
});
test('проверка и удаление нескольких файлов используют один объект хранилища',async()=>{
 const {inspectAssets,removeAssets}=await import('../netlify/lib/storage.js');
 const s=memory(),assets=[allocate('image/jpeg'),allocate('video/mp4')];
 for(const a of assets)await s.set(a.key,new ArrayBuffer(12),{metadata:{type:a.type,size:12}});
 assert.deepEqual(await inspectAssets(assets,s),assets);
 await removeAssets(assets,s);assert.equal(s.m.size,0);
});
