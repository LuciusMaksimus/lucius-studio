import {cleanupOld} from '../lib/storage.js';
export const config={schedule:'17 3 * * *'};
export default async function(req,context){
 if(context?.deploy?.context==='production'&&context.deploy.published)await cleanupOld();
}
