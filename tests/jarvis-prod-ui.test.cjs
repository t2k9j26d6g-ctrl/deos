const {JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb');
const fs=require('node:fs'),assert=require('node:assert/strict');const {plan}=require('./direction.test.cjs');
async function boot(saved){
 const dom=new JSDOM(fs.readFileSync('index.html','utf8'),{url:'https://example.com/deos/',runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window;
 w.indexedDB=new IDBFactory();w.fetch=async()=>({ok:true,json:async()=>[]});w.structuredClone=structuredClone;w.alert=()=>{};w.confirm=()=>true;w.HTMLElement.prototype.scrollIntoView=function(){};w.console={...console,log:()=>{},info:()=>{},warn:()=>{}};
 const source=saved||Object.fromEntries(Object.entries(plan.data).map(([k,v])=>['deos_'+(k==='actionPlans'?'action_plans':k),JSON.stringify(v)]));
 for(const [k,v]of Object.entries(source))w.localStorage.setItem(k,v);
 w.localStorage.setItem('deos_settings',JSON.stringify({remoteSync:{enabled:false}}));w.DEOS_REMOTE_CONFIG={enabled:false};
 for(const f of ['tools/grouped-navigation.js','tools/codir-transform.js','tools/codir-project-assignments.js','tools/direction-plan.js','tools/direction-release.js','tools/safeguard.js','supabase-client.js','remote-adapter.js','tools/jarvis-prod-storage.js','tools/codir-jarvis-core.js','tools/comdir-med.js','tools/codir-jarvis.js','app.js'])w.eval(fs.readFileSync(f,'utf8'));
 await new Promise(r=>setTimeout(r,600));return dom;
}
(async()=>{let dom=await boot(),w=dom.window;
 const until=async(test)=>{for(let i=0;i<100&&!test();i++)await new Promise(r=>setTimeout(r,10));assert(test(),w.document.getElementById('jNotice')?.textContent);};
 const fill=(id,v)=>{w.document.getElementById(id).value=v;};const click=k=>{const el=w.document.querySelector('[data-jarvis="'+k+'"]');assert(el,k);el.click();};const page=()=>w.document.getElementById('app').textContent;
 try{
 assert(!w.DeosTest);assert(!fs.readFileSync('index.html','utf8').includes('codir-test-runtime'));assert(w.DeosCodirBridge);assert(w.document.getElementById('brandVersion').textContent.includes('D31-PROD'));
 const originalProjects=w.localStorage.getItem('deos_projects'),scheduled=[];w.scheduleMultiDeviceWriteSync=n=>scheduled.push(n);
 w.setView('codirJarvis');assert(page().includes('sur cet appareil'));assert(!page().includes('Version TEST'));assert(!w.document.querySelector('[data-jarvis="prepare-copy"]'));
 fill('jTitle','Réunion de test');fill('jDate','2026-12-03');fill('jCustom','Sujet de test synthétique');click('create');await until(()=>page().includes('Préparation enregistrée'));
 let snapshot=w.DeosCodirBridge.read();assert.equal(snapshot.meetingPreparations.filter(x=>x.kind==='codir-jarvis').length,1);const initialCount=snapshot.actions.length;
 click('follow');fill('jNotes','Action : Action synthétique | Responsable : Pilote | Échéance : 2026-12-10\nDécision : Décision synthétique | Responsable : Pilote');click('save-notes');await until(()=>page().includes('Notes enregistrées'));
 click('preview');click('integrate');await until(()=>page().includes('Valide les éléments'));assert.equal(w.DeosCodirBridge.read().actions.length,initialCount);
 w.document.getElementById('jApprove').checked=true;click('integrate');await until(()=>page().includes('Notes intégrées'));
 snapshot=w.DeosCodirBridge.read();assert(snapshot.actions.some(x=>x.title==='Action synthétique'));assert(snapshot.decisions.some(x=>x.title==='Décision synthétique'));assert(snapshot.documents.some(x=>x.id.startsWith('jarvis-report-')));for(const n of ['actions','decisions','documents'])assert(scheduled.includes(n),'native sync '+n);
 assert.equal(w.localStorage.getItem('deos_projects'),originalProjects);assert.equal(w.localStorage.getItem(w.DeosJarvisProdStorage.KEY),null);
 const backup=w.eval('buildBackupPayload()');assert(JSON.stringify(backup).includes('Action synthétique'));assert(JSON.stringify(backup).includes('codir-jarvis'));
 const saved=Object.fromEntries(Object.keys(w.localStorage).filter(k=>k.startsWith('deos_')).map(k=>[k,w.localStorage.getItem(k)]));
 w.document.querySelector('[data-tab="arbitrate"]').click();fill('ja-title','Arbitrage synthétique');fill('ja-problem','Choix à effectuer');click('save-arbitration');await until(()=>page().includes('Arbitrage préparé'));fill('ja-chosen','Essai');click('decide');await until(()=>page().includes('Coche la validation'));w.document.getElementById('jaApprove').checked=true;click('decide');await until(()=>page().includes('Décision validée'));
 await w.DeosSafeguard.flush();w.close();dom=await boot(saved);w=dom.window;w.setView('codirJarvis');w.document.querySelector('[data-tab="follow"]').click();assert(page().includes('Notes intégrées'));const reloaded=w.DeosCodirBridge.read();assert(reloaded.actions.some(x=>x.title==='Action synthétique'));assert.equal(reloaded.meetingPreparations.filter(x=>x.kind==='codir-jarvis').length,1);
 console.log('PASS Jarvis PROD UI: real app without TEST runtime, creation, notes, approval, linked native actions/decisions/documents, native sync scheduling, backup and reload.');
 }finally{w.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
