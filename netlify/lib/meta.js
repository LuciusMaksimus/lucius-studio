import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
export function configured(){
 return Boolean(process.env.META_ACCESS_TOKEN && /^\d+$/.test(process.env.META_IG_USER_ID||'') && (process.env.STUDIO_ADMIN_KEY||'').length>=32);
}
const hash=s=>createHash('sha256').update(s).digest();
export function authorized(req){
 const key=process.env.STUDIO_ADMIN_KEY||'', supplied=req.headers.get('authorization')||'';
 return key.length>=32 && timingSafeEqual(hash(supplied),hash('Bearer '+key));
}
export function sign(value){
 return createHmac('sha256',process.env.STUDIO_ADMIN_KEY).update('lucius-v1:'+value).digest('hex');
}
export function verify(value,sig){
 return typeof sig==='string' && /^[a-f0-9]{64}$/.test(sig) && timingSafeEqual(Buffer.from(sig,'hex'),Buffer.from(sign(value),'hex'));
}
export function ticket(id){
 const value=Buffer.from(JSON.stringify({id,exp:Date.now()+3600000})).toString('base64url');
 return value+'.'+sign(value);
}
export function readTicket(t){
 if(typeof t!=='string')return null;
 const [v,s,...rest]=t.split('.');if(rest.length||!v||!verify(v,s))return null;
 try{const p=JSON.parse(Buffer.from(v,'base64url'));return /^\d+$/.test(p.id)&&p.exp>Date.now()?p.id:null}catch{return null}
}
export async function graph(path,params={},method='GET'){
 const version=process.env.META_GRAPH_VERSION||'v23.0';
 if(!/^v\d+\.\d+$/.test(version))throw Error('Некорректная версия Graph API');
 const url=new URL('https://graph.facebook.com/'+version+'/'+path);
 const data=new URLSearchParams(params);
 if(method==='GET')for(const [k,v] of data)url.searchParams.set(k,v);
 const res=await fetch(url,{method,headers:{Authorization:'Bearer '+process.env.META_ACCESS_TOKEN},...(method==='POST'?{body:data}:{}),signal:AbortSignal.timeout(20000)});
 const json=await res.json();
 if(!res.ok||json.error)throw Error(json.error?.code===190?'Токен Meta истёк или недействителен. Обновите его в Netlify':'Meta отклонила запрос'+(json.error?.code?' (код '+json.error.code+')':''));
 return json;
}
export function reply(obj,status=200){return Response.json(obj,{status,headers:{'Cache-Control':'no-store'}})}
