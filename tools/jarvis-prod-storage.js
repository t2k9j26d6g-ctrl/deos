/* Durable local transaction journal. Remote writes remain owned by native DEOS sync. */
(function(g){
'use strict';
const KEY='deos_jarvis_pending_prod_v1';
const entities=['agenda','meetingPreparations','decisions','actions','documents','projects','folders'];
const clone=x=>JSON.parse(JSON.stringify(x));
function validate(plan){
 if(plan?.schema!==1||!plan.before||!plan.after)throw Error('Journal Jarvis illisible.');
 const names=Object.keys(plan.after);
 if(!names.length||names.some(n=>!entities.includes(n)||!Array.isArray(plan.after[n])||!Array.isArray(plan.before[n])))throw Error('Journal Jarvis invalide.');
 return names;
}
function recover(storage){
 const raw=storage.getItem(KEY);if(!raw)return;
 const plan=JSON.parse(raw),names=validate(plan);
 // Roll back interrupted writes before the application reads any collections.
 for(const n of names)storage.setItem('deos_'+n,JSON.stringify(plan.before[n]));
 storage.removeItem(KEY);
}
function create(api){
 let baseline=null,rawBaseline=null,busy=false;
 const read=()=>{const d=clone(api.read());baseline=d;rawBaseline=Object.fromEntries(entities.map(n=>[n,api.storage.getItem('deos_'+n)]));return d;};
 async function commit(changes){
  if(busy)throw Error('Enregistrement Jarvis déjà en cours.');
  if(!baseline)throw Error('Actualise Jarvis avant enregistrement.');
  const base=clone(baseline),rawBase={...rawBaseline};busy=true;
  const run=async()=>{
   if(api.storage.getItem(KEY))throw Error('Un enregistrement interrompu est à récupérer : recharge DEOS.');
   const names=Object.keys(changes);
   if(!names.length||names.some(n=>!entities.includes(n)||!Array.isArray(changes[n])))throw Error('Collection Jarvis non autorisée.');
   const current=api.read();
   for(const n of names)if(JSON.stringify(current[n])!==JSON.stringify(base[n])||api.storage.getItem('deos_'+n)!==rawBase[n])throw Error('Les données ont changé dans DEOS ou un autre onglet. Actualise Jarvis avant de réessayer.');
   const after=Object.fromEntries(names.map(n=>[n,api.normalize(n,clone(changes[n]))]));
   for(const n of names){const ids=after[n].map(x=>x.id);if(ids.some(id=>!id)||new Set(ids).size!==ids.length)throw Error('Identifiants Jarvis manquants ou en double.');}
   const dirty=names.filter(n=>JSON.stringify(after[n])!==JSON.stringify(current[n]));if(!dirty.length)return;
   const before=Object.fromEntries(dirty.map(n=>[n,clone(current[n])]));
   const plan={schema:1,before,after:Object.fromEntries(dirty.map(n=>[n,after[n]]))};
   api.storage.setItem(KEY,JSON.stringify(plan));
   try{
    for(const n of dirty){const value=JSON.stringify(after[n]);api.storage.setItem('deos_'+n,value);if(api.storage.getItem('deos_'+n)!==value)throw Error('Écriture locale non confirmée.');}
   }catch(error){
    try{for(const n of dirty){if(rawBase[n]===null)api.storage.removeItem('deos_'+n);else api.storage.setItem('deos_'+n,rawBase[n]);}api.storage.removeItem(KEY);}catch{throw Error('Enregistrement interrompu. Garde cet onglet ouvert et recharge DEOS pour récupérer la sauvegarde.');}
    throw error;
   }
   // Collections are durable together before exposing them or scheduling cloud sync.
   api.apply(after,dirty);
   api.storage.removeItem(KEY);
   for(const n of dirty){try{api.persist(n);}catch(error){api.warn('Enregistré sur cet appareil ; synchronisation à vérifier : '+error.message);}}
   baseline=null;rawBaseline=null;
  };
  try{if(g.navigator?.locks?.request)await g.navigator.locks.request('deos-jarvis-prod-write',run);else await run();}finally{busy=false;}
 }
 return Object.freeze({read,commit,isReady:()=>!api.storage.getItem(KEY),open:api.open});
}
const api={KEY,recover,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else{g.DeosJarvisProdStorage=Object.freeze(api);try{recover(g.localStorage);}catch(error){g.DeosJarvisRecoveryError=error;console.error('[Jarvis récupération]',error);}}
})(typeof window==='undefined'?globalThis:window);
