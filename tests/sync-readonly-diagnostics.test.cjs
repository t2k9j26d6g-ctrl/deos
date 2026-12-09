const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app.js','utf8');
function fn(name){const start=src.indexOf('function '+name+'('),asyncStart=src.slice(start-6,start)==='async '?start-6:start;assert(start>=0,name);return src.slice(asyncStart,src.indexOf('\n}',start)+2);}
(async()=>{
 let reads=0,updates=0,alert='';const folder={id:'f',name:'Dossier',notes:'Locale'},manager={id:'m',name:'Manager',notes:'Locale'};
 const c={window:{},navigator:{onLine:true},deosRemoteRuntime:{temporaryLocal:false,configurationStatus:'ready',workspace:{id:'w'}},deosRemoteAuthService:{isAuthenticated:()=>true},deosRemoteAdapter:{listFolders:async()=>{reads++;return[{clientId:'f',folder:{...folder,notes:'Distante'}}];},listManagers:async()=>{reads++;return[{clientId:'m',manager:{...manager,notes:'Distante'}}];}},directionCanSync:()=>false,state:{folders:[folder],managers:[manager]},withFoldersRemoteTimeout:p=>p,withManagersRemoteTimeout:p=>p,ensureArray:x=>Array.isArray(x)?x:[],canonicalFolderBusinessData:x=>x,canonicalManagerBusinessData:x=>x,alert:x=>alert=x,Date,JSON,Error,Boolean,
 deosFoldersSyncRuntime:{lastAnalysis:{old:true},conflictCount:1},deosManagersSyncRuntime:{lastAnalysis:{old:true},conflictCount:5},
 buildFoldersRemotePreview:(local,rows)=>({remoteCount:rows.length,conflicts:[{clientId:'f',title:'Dossier',local:local[0],remote:rows[0].folder,fields:['notes'],remoteUpdatedAt:'2026-12-09T12:00:00Z'}]}),
 buildManagersRemotePreview:(local,rows)=>({remoteCount:rows.length,conflicts:[{clientId:'m',title:'Manager',local:local[0],remote:rows[0].manager,fields:['notes']}]}),
 refreshFoldersSyncRuntimeState:p=>{updates++;Object.assign(c.deosFoldersSyncRuntime,p);},refreshManagersSyncRuntimeState:p=>{updates++;Object.assign(c.deosManagersSyncRuntime,p);}};
 vm.createContext(c);for(const n of ['remoteDiagnosticsCanRead','readOnlyConflictDiagnostic','linksSyncCanInspectRemote','analyzeFoldersHybridState','analyzeManagersHybridState','showFoldersConflictsFromSettings','showManagersConflictsFromSettings'])vm.runInContext(fn(n),c);
 assert(c.remoteDiagnosticsCanRead());assert(!c.linksSyncCanInspectRemote(),'write-related existing gate stays closed');const original=JSON.stringify(c.state);
 await c.analyzeFoldersHybridState();await c.analyzeManagersHybridState();assert.equal(reads,2);assert.equal(JSON.stringify(c.state),original);assert.equal(c.deosFoldersSyncRuntime.conflictCount,1);assert.equal(c.deosManagersSyncRuntime.conflictCount,5);
 c.showFoldersConflictsFromSettings();assert(alert.includes('Locale')&&alert.includes('Distante')&&alert.includes('2026-12-09T12:00:00Z'));c.showManagersConflictsFromSettings();assert(alert.includes('non fournie')&&alert.includes('Locale')&&alert.includes('Distante'));
 const last=c.deosFoldersSyncRuntime.lastAnalysis,oldUpdates=updates;c.deosRemoteAuthService.isAuthenticated=()=>false;await assert.rejects(c.analyzeFoldersHybridState(),/comparaison n’a pas été effectuée/);assert.equal(c.deosFoldersSyncRuntime.lastAnalysis,last);assert.equal(updates,oldUpdates);assert.equal(reads,2);
 c.deosRemoteAuthService.isAuthenticated=()=>true;c.deosRemoteAdapter.listFolders=async()=>{throw Error('réseau');};await assert.rejects(c.analyzeFoldersHybridState(),/réseau/);assert.equal(c.deosFoldersSyncRuntime.lastAnalysis,last);
 c.window.DeosTest={};assert(!c.remoteDiagnosticsCanRead());
 assert(src.includes('Session ouverte — synchronisation bloquée par le contrôle préalable'));
 console.log('PASS read-only diagnostics: production preflight stays locked, authenticated reads work, both versions visible, absent timestamps explicit, failure preserves prior evidence and data unchanged.');
})().catch(e=>{console.error(e);process.exitCode=1;});
