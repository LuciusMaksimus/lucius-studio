import {getStore} from '@netlify/blobs';
import {randomUUID} from 'node:crypto';
export const uuid=()=>randomUUID();
export const validId=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);
export const store=()=>getStore('instagram-jobs',{consistency:'strong'});
export async function readJob(id){
 if(!validId(id))return null;
 const r=await store().getWithMetadata(id,{type:'json',consistency:'strong'});
 return r?{job:r.data,etag:r.etag}:null;
}
export async function updateJob(id,etag,job){
 return (await store().setJSON(id,job,{onlyIfMatch:etag})).modified;
}
export function publicJob(j){return {id:j.id,status:j.status,due:j.due,mediaId:j.mediaId||null,error:j.error||null}}
export const terminal=s=>['published','cancelled','failed','review'].includes(s);
