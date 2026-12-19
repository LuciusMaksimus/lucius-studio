import {configured,sign} from '../lib/meta.js';
import {storageReady} from '../lib/storage.js';
export const config={schedule:'* * * * *'};
export default async function(req,context){
 if(!(context?.deploy?.context==='production'&&context.deploy.published)||!configured()||!storageReady()||!context?.site?.url)return;
 const origin=new URL(context.site.url);
 if(origin.protocol!=='https:')return;
 const stamp=String(Date.now());
 await fetch(new URL('/.netlify/functions/publish-background',origin),{
  method:'POST',headers:{'X-Studio-Stamp':stamp,'X-Studio-Signature':sign('worker:'+stamp)},
  signal:AbortSignal.timeout(8000)
 });
}
