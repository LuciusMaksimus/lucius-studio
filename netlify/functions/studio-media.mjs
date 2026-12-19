import {authorized,reply} from '../lib/meta.js';
import {mediaStore,validAsset,validSignature,putPart,checkPart} from '../lib/storage.js';

export default async function(req,context){
 const u=new URL(req.url),a={key:u.searchParams.get('key'),type:u.searchParams.get('type')};
 if(req.method==='GET'||req.method==='HEAD'){
  if(!validSignature(a,u.searchParams.get('exp'),u.searchParams.get('sig')))return new Response('Forbidden',{status:403});
  const data=await mediaStore().get(a.key,{type:'arrayBuffer',consistency:'strong'});
  if(!data)return new Response('Not found',{status:404});
  const bytes=new Uint8Array(data);
  let start=0,end=bytes.length-1,status=200;
  const headers={'Content-Type':a.type,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'};
  if(req.headers.has('range')){
   const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range'));
   if(!m)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes.length}});
   start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),end):end;
   if(start>end||start>=bytes.length)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes.length}});
   status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+bytes.length;
  }
  headers['Content-Length']=String(end-start+1);
  if(req.method==='HEAD')return new Response(null,{status,headers});
  const stream=new ReadableStream({start(c){for(let i=start;i<=end;i+=65536)c.enqueue(bytes.subarray(i,Math.min(i+65536,end+1)));c.close()}});
  return new Response(stream,{status,headers});
 }
 if(req.method!=='POST'||!(context?.deploy?.context==='production'&&context.deploy.published))return reply({error:'Недоступно'},403);
 if(req.headers.get('origin')!==u.origin||!authorized(req))return reply({error:'Нет доступа'},403);
 const i=Number(u.searchParams.get('part')),n=Number(u.searchParams.get('count'));
 const len=req.headers.has('content-length')?Number(req.headers.get('content-length')):null;
 if(!validAsset(a)||!req.body||(len!==null&&!checkPart(a,i,n,len)))return reply({error:'Некорректная часть файла'},400);
 try{
  const reader=req.body.getReader(),chunks=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;
   if(size>2*1024*1024){await reader.cancel();throw Error('Часть слишком большая')}chunks.push(value)}
  if(!checkPart(a,i,n,size)||(len!==null&&size!==len))throw Error('Некорректный размер');
  const data=new Uint8Array(size);let offset=0;for(const c of chunks){data.set(c,offset);offset+=c.length}
  await putPart(a,i,n,data.buffer);return reply({ok:true});
 }catch(e){return reply({error:e.message},400)}
}
export const config={path:'/.netlify/functions/studio-media',rateLimit:{windowLimit:180,windowSize:60,aggregateBy:['ip','domain']}};
