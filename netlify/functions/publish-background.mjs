import {configured,verify} from '../lib/meta.js';
import {storageReady} from '../lib/storage.js';
import {runDue} from '../lib/worker.js';
export const config={background:true};
export default async function(req,context){
 if(req.method!=='POST'||!configured()||!storageReady()||!(context?.deploy?.context==='production'&&context.deploy.published))return;
 const stamp=req.headers.get('x-studio-stamp')||'';
 if(!/^\d{13}$/.test(stamp)||Math.abs(Date.now()-Number(stamp))>60000||!verify('worker:'+stamp,req.headers.get('x-studio-signature')))return;
 await runDue(context?.site?.url);
}
