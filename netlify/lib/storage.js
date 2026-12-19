import {S3Client,PutObjectCommand,GetObjectCommand,HeadObjectCommand,DeleteObjectCommand,ListObjectsV2Command,DeleteObjectsCommand} from '@aws-sdk/client-s3';
import {getSignedUrl} from '@aws-sdk/s3-request-presigner';
import {randomUUID} from 'node:crypto';
const types={'image/jpeg':'jpg','video/mp4':'mp4','video/quicktime':'mov'};
export function storageReady(){return Boolean(process.env.MEDIA_BUCKET&&process.env.MEDIA_ACCESS_KEY&&process.env.MEDIA_SECRET_KEY&&process.env.MEDIA_REGION)}
function client(){
 if(!storageReady())throw Error('Не настроено хранилище медиа');
 return new S3Client({region:process.env.MEDIA_REGION,endpoint:process.env.MEDIA_ENDPOINT||undefined,
  forcePathStyle:process.env.MEDIA_PATH_STYLE==='true',
  credentials:{accessKeyId:process.env.MEDIA_ACCESS_KEY,secretAccessKey:process.env.MEDIA_SECRET_KEY}});
}
const bucket=()=>process.env.MEDIA_BUCKET;
export function validAsset(a){return a&&typeof a.key==='string'&&/^lucius\/[a-f0-9-]{36}\.(jpg|mp4|mov)$/.test(a.key)&&Object.hasOwn(types,a.type)&&a.key.endsWith('.'+types[a.type]);}
export async function uploadUrl(type){
 if(!Object.hasOwn(types,type))throw Error('Поддерживаются JPEG, MP4 и MOV');
 const key='lucius/'+randomUUID()+'.'+types[type];
 const url=await getSignedUrl(client(),new PutObjectCommand({Bucket:bucket(),Key:key,ContentType:type}),{expiresIn:900});
 return {key,type,url};
}
export async function inspect(a){
 if(!validAsset(a))throw Error('Некорректный файл');
 const h=await client().send(new HeadObjectCommand({Bucket:bucket(),Key:a.key}));
 const size=Number(h.ContentLength);
 if(h.ContentType!==a.type||size<4||size>(a.type==='image/jpeg'?3000000:100*1024*1024))throw Error('Недопустимый тип или размер файла');
 return {key:a.key,type:a.type};
}
export async function downloadUrl(a){
 if(!validAsset(a))throw Error('Некорректный файл');
 return getSignedUrl(client(),new GetObjectCommand({Bucket:bucket(),Key:a.key}),{expiresIn:21600});
}
export async function removeAsset(a){
 if(validAsset(a))await client().send(new DeleteObjectCommand({Bucket:bucket(),Key:a.key}));
}

// The bucket prefix belongs exclusively to this studio.
export async function purgeStorage(){
 if(!storageReady())return;
 const s=client();let token;
 do{
  const page=await s.send(new ListObjectsV2Command({Bucket:bucket(),Prefix:'lucius/',ContinuationToken:token}));
  const keys=(page.Contents||[]).map(o=>o.Key).filter(k=>k?.startsWith('lucius/'));
  if(keys.length){
   const result=await s.send(new DeleteObjectsCommand({Bucket:bucket(),Delete:{Objects:keys.map(Key=>({Key})),Quiet:true}}));
   if(result.Errors?.length)throw Error('Не удалось удалить временные медиа');
  }
  token=page.IsTruncated?page.NextContinuationToken:undefined;
 }while(token);
}
