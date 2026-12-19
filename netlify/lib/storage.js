import {getStore} from '@netlify/blobs';
import {randomUUID} from 'node:crypto';
import {sign,verify} from './meta.js';

export const types={'image/jpeg':'jpg','video/mp4':'mp4','video/quicktime':'mov'};
export const PART=2*1024*1024, MAX_VIDEO=16*1024*1024;
const uuidPattern='[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}';
const assetPattern=new RegExp('^lucius/('+uuidPattern+')\\.(jpg|mp4|mov)$');
export const validAsset=a=>!!(a&&typeof a.key==='string'&&assetPattern.test(a.key)&&Object.hasOwn(types,a.type)&&a.key.endsWith('.'+types[a.type]));
export const limit=type=>type==='image/jpeg'?3000000:MAX_VIDEO;
export const mediaStore=()=>getStore('studio-media-v2',{consistency:'strong'});
export const storageReady=()=>true;
export function allocate(type){
 if(!Object.hasOwn(types,type))throw Error('Неподдерживаемый тип файла');
 return {key:'lucius/'+randomUUID()+'.'+types[type],type};
}
function partKey(a,i){return 'parts/'+a.key.slice(7).split('.')[0]+'/'+i}
export function checkPart(a,i,n,size){
 return validAsset(a)&&Number.isInteger(i)&&Number.isInteger(n)&&n>=1&&n<=Math.ceil(limit(a.type)/PART)&&i>=0&&i<n&&size>0&&size<=PART;
}
export async function putPart(a,i,n,data,s=mediaStore()){
 if(!checkPart(a,i,n,data.byteLength))throw Error('Некорректная часть файла');
 await s.set(partKey(a,i),data,{metadata:{created:Date.now(),type:a.type,count:n}});
}
export async function abortUpload(a,n,s=mediaStore()){
 if(!validAsset(a)||!Number.isInteger(n)||n<1||n>8)throw Error('Некорректная загрузка');
 await Promise.all(Array.from({length:n},(_,i)=>s.delete(partKey(a,i))));
}
export async function finishUpload(a,n,s=mediaStore()){
 if(!validAsset(a)||!Number.isInteger(n)||n<1||n>Math.ceil(limit(a.type)/PART))throw Error('Некорректная загрузка');
 const parts=[];let size=0;
 for(let i=0;i<n;i++){
  const p=await s.getWithMetadata(partKey(a,i),{type:'arrayBuffer',consistency:'strong'});
  if(!p||p.metadata.type!==a.type||p.metadata.count!==n)throw Error('Часть файла отсутствует');
  size+=p.data.byteLength;if(size>limit(a.type))throw Error('Файл слишком большой');parts.push(new Uint8Array(p.data));
 }
 const data=new Uint8Array(size);let offset=0;for(const p of parts){data.set(p,offset);offset+=p.length}
 const jpeg=data[0]===255&&data[1]===216&&data[2]===255;
 const video=size>=12&&String.fromCharCode(...data.slice(4,8))==='ftyp';
 if(size<12||(a.type==='image/jpeg'?!jpeg:!video))throw Error('Содержимое файла не соответствует формату');
 await s.set(a.key,data.buffer,{metadata:{type:a.type,size,created:Date.now()}});
 await abortUpload(a,n,s);return a;
}
export async function inspect(a,s=mediaStore()){
 if(!validAsset(a))throw Error('Некорректный файл');
 const m=await s.getMetadata(a.key,{consistency:'strong'});
 if(!m||m.metadata.type!==a.type||m.metadata.size>limit(a.type))throw Error('Файл недоступен');
 return a;
}
export function mediaSignature(key,exp){return sign('media:'+key+':'+exp)}
export function validSignature(a,exp,sig,now=Date.now()){
 return validAsset(a)&&/^\d{13}$/.test(String(exp))&&Number(exp)>now&&Number(exp)<=now+21660000&&verify('media:'+a.key+':'+exp,sig);
}
export async function downloadUrl(a,origin){
 if(!validAsset(a)||!origin||new URL(origin).protocol!=='https:')throw Error('Нет адреса хранилища');
 const exp=Date.now()+21600000;
 const u=new URL('/.netlify/functions/studio-media',origin);
 for(const [k,v] of Object.entries({key:a.key,type:a.type,exp:String(exp),sig:mediaSignature(a.key,exp)}))u.searchParams.set(k,v);
 return u.href;
}
export async function removeAsset(a,s=mediaStore()){if(validAsset(a))await s.delete(a.key)}
export async function purgeStorage(s=mediaStore()){
 for await(const page of s.list({paginate:true}))for(const item of page.blobs)
  if(item.key.startsWith('lucius/')||item.key.startsWith('parts/'))await s.delete(item.key);
}
export async function cleanupOld(s=mediaStore(),now=Date.now()){
 for await(const page of s.list({paginate:true}))for(const item of page.blobs){
  if(!item.key.startsWith('lucius/')&&!item.key.startsWith('parts/'))continue;
  const m=await s.getMetadata(item.key,{consistency:'strong'});
  const ttl=item.key.startsWith('parts/')?86400000:32*86400000;
  if(m?.metadata?.created&&now-m.metadata.created>ttl)await s.delete(item.key);
 }
}

// Array callbacks also receive an index. Keep it away from the store argument.
export async function inspectAssets(assets,s=mediaStore()){
 return Promise.all(assets.map(a=>inspect(a,s)));
}
export async function removeAssets(assets,s=mediaStore()){
 return Promise.all(assets.map(a=>removeAsset(a,s)));
}
