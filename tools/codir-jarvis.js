(function(g){
  'use strict';
  const C=g.DeosJarvisCore;
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let tab='prepare',selected='',arbitration='',preview=null,busy=false;
  const bridge=()=>g.DeosCodirBridge;
  const data=()=>bridge().read();
  const v=id=>g.document.getElementById(id)?.value.trim()||'';
  const opts=(rows,empty='Aucun')=>`<option value="">${empty}</option>`+rows.filter(x=>!x.archived).map(x=>`<option value="${esc(x.id)}">${esc(C.title(x))}</option>`).join('');
  const writeCommands=new Set(['create','save-arbitration','decide','save-notes','save-preparation','integrate']);
  const button=(act,label,extra='')=>`<button type="button" class="secondary" ${writeCommands.has(act)&&bridge()?.isReady?.()===false?'disabled title="Un enregistrement interrompu doit être récupéré avant de continuer."':''} data-jarvis="${act}" onclick="DeosJarvis.command(this)" ${extra}>${label}</button>`;
  function notice(message,error=false){const n=g.document.getElementById('jNotice');if(n){n.textContent=message;n.className=error?'j-notice error':'j-notice';n.scrollIntoView?.({block:'nearest'});}}
  function render(){
    g.DeosJarvisDiagnostic?.("rendu "+tab);
    if(!bridge())return;
    // Only this view is readable before preparation; the bridge still refuses writes.
    g.document.getElementById('app').inert=false;
    const d=data(),o=C.overview(d),sessions=d.meetingPreparations.filter(x=>x.kind==='codir-jarvis');
    if(!sessions.some(x=>x.id===selected))selected=sessions[0]?.id||'';
    const top=`<section class="card j-intro"><div><h2>CODIR & Jarvis</h2><p>Préparer les arbitrages, décider et suivre les engagements dans DEOS.</p></div><p class="muted">Préparation à partir des données chargées dans DEOS. Les préparations et notes de réunion sont conservées sur cet appareil et dans les sauvegardes DEOS. Actions, décisions et documents utilisent la synchronisation DEOS lorsqu’elle est active. L’analyse par IA et les connexions Gmail ne sont pas activées dans ce module.</p></section>`;
    const tabs=`<nav id="jNavigation" class="j-tabs" aria-label="Étapes du CODIR">${[['prepare','Préparer une réunion'],['arbitrate','Arbitrages'],['follow','Notes et décisions'],['brief','Brief Jarvis']].map(([key,label])=>`<button type="button" data-jarvis="tab" onclick="DeosJarvis.selectTab('${key}')" data-tab="${key}" aria-current="${tab===key?'page':'false'}">${label}</button>`).join('')}</nav>`;
    let html='';
    if(tab==='prepare')html=prepareHtml(d,o,sessions);
    if(tab==='arbitrate')html=arbitrationHtml(d);
    if(tab==='follow')html=followHtml(d,sessions);
    if(tab==='brief')html=briefHtml(o);
    g.document.getElementById('app').innerHTML=`<div class="j-workspace">${top}${bridge().isReady?.()===false?`<section class="card j-readonly" role="status"><h3>Enregistrement à récupérer</h3><p>Tu peux consulter les onglets et le briefing. Les enregistrements sont désactivés pour protéger les données.</p><p>Recharge DEOS pour récupérer la sauvegarde de l’enregistrement interrompu. Si le message persiste, conserve cet onglet ouvert et exporte le contrôle des saisies.</p></section>`:''}<details class="j-med-overview"><summary>COMDIR Méditerranée · tableau régional</summary><div id="medReminder">${g.DeosMed?.html()||''}</div></details>${tabs}<section id="jActivePanel" class="j-active-panel" aria-label="${esc({prepare:'Préparer le CODIR',arbitrate:'Arbitrages',follow:'Notes et décisions',brief:'Brief Jarvis'}[tab])}"><p id="jNotice" role="status" aria-live="polite"></p>${html}</section></div>`;
    bindControls();
    if(tab==='arbitrate'&&arbitration){const row=d.decisions.find(x=>x.id===arbitration);if(row){for(const id of ['title','problem','owner','reviewDate']){const el=g.document.getElementById('ja-'+id);if(el)el.value=row[id]||'';}for(const id of ['facts','sources','hypotheses','options','impacts','risks','chosen']){const el=g.document.getElementById('ja-'+id);if(el)el.value=row.jarvisArbitration?.[id]||'';}g.document.getElementById('ja-folder').value=row.linkedFolders?.[0]||'';g.document.getElementById('ja-project').value=row.linkedProjects?.[0]||'';}}
  }
  function sessionSelect(sessions){return `<label>Réunion<select id="jSession" data-j-change="session">${sessions.map(s=>`<option value="${esc(s.id)}" ${s.id===selected?'selected':''}>${esc(C.title(data().agenda.find(a=>a.id===s.agendaId)||{}))} — ${esc(data().agenda.find(a=>a.id===s.agendaId)?.date||'')}</option>`).join('')}</select></label>`;}
  function prepareHtml(d,o,sessions){
    const candidates=C.candidates(d);
    return `<section class="card"><h3>Créer un dossier de réunion</h3><div class="j-grid"><label>Rendez-vous<select id="jAgenda">${opts(d.agenda,'Créer un rendez-vous')}</select></label><label>Type<select id="jType"><option>CODIR</option><option>CSE</option><option>CSSCT</option><option>Autre</option></select></label><label>Titre<input id="jTitle" placeholder="Titre de la réunion" maxlength="250"></label><label>Date<input id="jDate" type="date" value="${C.localDate()}"></label><label>Pilote<input id="jOwner" placeholder="À renseigner" maxlength="200"></label></div><div id="jCodirSuggestions"><h4>Sujets proposés à partir du suivi DEOS</h4><p class="muted">Choisis les sujets utiles. Les questions proposées restent à préciser avant diffusion.</p><div class="j-candidates">${candidates.map(c=>`<label class="j-candidate"><input type="checkbox" name="jCandidate" value="${esc(c.key)}"><span><strong>${esc(c.title)}</strong><small>${esc(c.reason)}</small></span></label>`).join('')||'<p>Aucun arbitrage ni retard détecté dans les données chargées. Tu peux ajouter un sujet libre.</p>'}</div></div><label id="jTopicLabel">Point à préparer<textarea id="jCustom" rows="2" placeholder="Sujet et décision attendue"></textarea></label>${button('create','Créer la préparation')}</section>${sessions.length?`<section class="card"><h3>Dossiers préparés</h3>${sessionSelect(sessions)}${editPreparationHtml(d,sessions.find(s=>s.id===selected)||sessions[0])}<div class="row-actions">${button('export','Télécharger le dossier')}${button('follow','Préparer le compte rendu')}${button('open-meeting','Ouvrir dans Agenda / Réunions')}</div><pre class="j-report">${esc(C.dossier(d,sessions.find(s=>s.id===selected)||sessions[0]))}</pre></section>`:''}`;
  }
  function editPreparationHtml(d, prep){
    const meeting=d.agenda.find(row=>row.id===prep.agendaId);
    if(!meeting)return '';
    const topics=(prep.agendaTopics||[]).map((topic,index)=>`<label>Point ${index+1}<textarea data-j-topic rows="2">${esc(topic.title||topic.text||'')}</textarea></label>`).join('');
    return `<details><summary>Modifier la préparation</summary><label>Titre<input id="jEditTitle" value="${esc(meeting.title)}"></label><label>Date<input id="jEditDate" type="date" value="${esc(meeting.date)}"></label><label>Pilote<input id="jEditOwner" value="${esc(prep.organizer)}"></label>${topics}${button('save-preparation','Enregistrer les modifications')}</details>`;
  }
  async function savePreparation(){
    const d=data(),prep=d.meetingPreparations.find(row=>row.id===selected);
    const title=v('jEditTitle'),date=v('jEditDate');
    const topics=[...g.document.querySelectorAll('[data-j-topic]')].map(field=>field.value.trim());
    if(!prep || !title || !C.dateOK(date) || topics.some(topic=>!topic))throw Error('Renseigne le titre, la date et chaque point de préparation.');
    const next={...prep,organizer:v('jEditOwner'),agendaTopics:prep.agendaTopics.map((topic,index)=>({...topic,title:topics[index],text:topics[index]}))};
    await commit({agenda:d.agenda.map(row=>row.id===prep.agendaId?{...row,title,date}:row),meetingPreparations:d.meetingPreparations.map(row=>row.id===prep.id?next:row)});
    render();notice('Modifications enregistrées.');
  }
  async function openMeeting(){
    const d=data(),prep=d.meetingPreparations.find(row=>row.id===selected);
    if(!prep || !d.agenda.some(row=>row.id===prep.agendaId))throw Error('Rendez-vous introuvable.');
    if(prep.agendaTopics.some(topic=>!topic.title && topic.text)){
      const next={...prep,agendaTopics:prep.agendaTopics.map(topic=>({...topic,title:topic.title||topic.text,expectedDecision:topic.expectedDecision||topic.question||''}))};
      await commit({meetingPreparations:d.meetingPreparations.map(row=>row.id===prep.id?next:row)});
    }
    g.setView('activity');
    g.openMeetingPreparation(prep.agendaId);
  }
  function arbitrationHtml(d){
    const rows=d.decisions.filter(x=>!x.archived&&x.jarvisArbitration);
    const row=d.decisions.find(x=>x.id===arbitration);
    return `<section class="card"><h3>Préparer un arbitrage</h3><p>Faits, hypothèses et options sont renseignés séparément. Les questions ci-dessous aident à examiner les objections ; elles ne constituent pas une analyse automatique par IA.</p><label>Arbitrage<select id="jaSelected" data-j-change="arbitration"><option value="">Nouvel arbitrage</option>${rows.map(r=>`<option value="${esc(r.id)}" ${r.id===arbitration?'selected':''}>${esc(r.title)}${r.status==='decided'?' — décidé':''}</option>`).join('')}</select></label><div class="j-grid"><label>Objet<input id="ja-title" maxlength="250"></label><label>Responsable<input id="ja-owner" maxlength="200"></label><label>Date de revue<input id="ja-reviewDate" type="date"></label></div><label>Question à trancher<textarea id="ja-problem" rows="2"></textarea></label><div class="j-grid"><label>Dossier<select id="ja-folder">${opts(d.folders)}</select></label><label>Projet<select id="ja-project">${opts(d.projects)}</select></label></div><div class="j-grid">${[['facts','Faits établis'],['sources','Documents ou sources des faits'],['hypotheses','Hypothèses à vérifier'],['options','Options, coûts et conditions'],['impacts','Effets attendus et indicateurs'],['risks','Risques et informations manquantes']].map(([id,label])=>`<label>${label}<textarea id="ja-${id}" rows="3"></textarea></label>`).join('')}</div><details class="j-challenge"><summary>Examiner les objections sous cinq angles</summary>${C.challenge(row||{}).map(r=>`<p><strong>${esc(r.profile)}</strong> — ${esc(r.question)}</p>`).join('')}</details><div class="row-actions">${button('save-arbitration','Enregistrer la préparation')}${row?button('open-arbitration','Ouvrir la fiche Décision'):''}</div></section><section class="card"><h3>Décision de la direction</h3><label>Arbitrage retenu<textarea id="ja-chosen" rows="3" placeholder="À remplir après examen des options"></textarea></label><label class="j-check"><input id="jaApprove" type="checkbox">Je valide cette décision et son enregistrement dans DEOS.</label>${button('decide','Valider la décision',row?.status==='decided'?'disabled':'')}<p class="muted">Aucune décision n’est créée par la simple lecture ou préparation du dossier.</p></section>`;
  }
  function followHtml(d,sessions){
    if(!sessions.length)return `<section class="card"><h3>Notes et décisions</h3><p>Crée d’abord un dossier dans « Préparer une réunion ».</p>${button('prepare','Préparer une réunion')}</section>`;
    const s=sessions.find(x=>x.id===selected)||sessions[0];
    return `<section class="card"><h3>Après la réunion</h3>${sessionSelect(sessions)}<p>Conserve tes notes, puis identifie les décisions et actions avec les préfixes ci-dessous. Les lignes libres sont conservées dans le compte rendu, sans interprétation automatique.</p><details><summary>Format de saisie</summary><pre class="j-report">Décision : [arbitrage retenu] | Responsable : [nom] | Revoir le : AAAA-MM-JJ\nAction : [travail convenu] | Responsable : [nom] | Échéance : AAAA-MM-JJ | Décision : [titre exact, facultatif]</pre><p>Retire les champs non convenus. Les responsables et les dates manquants restent à définir.</p></details><label>Notes de la réunion<textarea id="jNotes" rows="10" ${s.jarvis?.imported?'readonly':''}>${esc(s.jarvis?.notes||'')}</textarea></label><div class="row-actions">${button('save-notes','Enregistrer les notes',s.jarvis?.imported?'disabled':'')}${button('preview','Examiner les éléments à intégrer',s.jarvis?.imported?'disabled':'')}${button('export','Télécharger le dossier')}</div>${s.jarvis?.imported?`<p class="j-notice">Notes intégrées. Les décisions et actions restent modifiables dans leurs fiches.</p><div class="row-actions">${(s.linkedDecisions||[]).map(id=>button('open-decision',esc(d.decisions.find(x=>x.id===id)?.title||'Décision'),`data-id="${esc(id)}"`)).join('')}${(s.linkedActions||[]).map(id=>button('open-action',esc(d.actions.find(x=>x.id===id)?.title||'Action'),`data-id="${esc(id)}"`)).join('')}${s.finalReportId?button('open-report','Ouvrir le compte rendu'):''}</div>`:''}<div id="jPreview"></div></section>`;
  }
  function briefHtml(o){
    return `<section class="card"><h3>Brief Jarvis du ${esc(o.day)}</h3><p class="muted">Synthèse déterministe des données DEOS chargées. Les messages Gmail et les rendez-vous non importés ne sont pas consultés.</p><p class="j-brief">${esc(o.briefing)}</p><div class="row-actions">${button('speak','Écouter le briefing',!g.speechSynthesis?'disabled':'')}${button('stop','Arrêter la lecture')}${button('refresh','Actualiser')}</div>${!g.speechSynthesis?'<p>La lecture vocale n’est pas disponible dans ce navigateur.</p>':''}<h4>Points à compléter</h4><p>${o.unnamed.length} action(s) sans responsable, ${o.missingDates.length} sans échéance valide.</p><h4>Actions en retard</h4>${o.overdue.map(a=>`<p>${button('open-action',esc(a.title),`data-id="${esc(a.id)}"`)} — ${esc(a.due)} — ${esc(a.owner||'Responsable à définir')}</p>`).join('')||'<p>Aucune action en retard détectée.</p>'}</section>`;
  }
  async function commit(changes){if(busy)throw Error('Enregistrement en cours.');busy=true;try{await bridge().commit(changes);}finally{busy=false;}}
  async function create(){
    const d=data(),result=C.prepare(d,{agendaId:v('jAgenda'),type:v('jType'),title:v('jTitle'),date:v('jDate'),owner:v('jOwner'),custom:v('jCustom'),selected:[...g.document.querySelectorAll('[name="jCandidate"]:checked')].map(x=>x.value)});
    await commit({agenda:d.agenda.some(row=>row.id===result.agenda.id)?d.agenda:[result.agenda,...d.agenda],meetingPreparations:[result.prep,...d.meetingPreparations]});selected=result.prep.id;render();notice('Préparation enregistrée dans DEOS.');
  }
  async function saveArbitration(decide=false){
    if(decide&&!g.document.getElementById('jaApprove')?.checked)throw Error('Coche la validation de la décision.');
    const d=data(),old=d.decisions.find(x=>x.id===arbitration);
    if(!v('ja-title')||!v('ja-problem'))throw Error('Précise l’objet et la question à trancher.');
    if(v('ja-reviewDate')&&!C.dateOK(v('ja-reviewDate')))throw Error('Date de revue invalide.');
    if(decide&&!v('ja-chosen'))throw Error('Renseigne la décision retenue.');
    if(old?.status==='decided'&&!decide){/* Preserve a previously validated decision while updating its context. */}
    const row={...old,id:old?.id||'jarvis-arbitrage-'+C.hash(new Date().toISOString()+Math.random()),title:v('ja-title'),problem:v('ja-problem'),owner:v('ja-owner'),reviewDate:v('ja-reviewDate'),date:old?.date||C.localDate(),status:decide?'decided':old?.status||'review',decision:decide?v('ja-chosen'):old?.decision||'',context:v('ja-facts'),alternatives:v('ja-options'),impacts:v('ja-impacts'),risks:v('ja-risks'),linkedFolders:v('ja-folder')?[v('ja-folder')]:[],linkedProjects:v('ja-project')?[v('ja-project')]:[],jarvisArbitration:{version:1,updatedAt:new Date().toISOString(),...Object.fromEntries(['facts','sources','hypotheses','options','impacts','risks','chosen'].map(k=>[k,v('ja-'+k)]))}};
    const projects=JSON.parse(JSON.stringify(d.projects)),folders=JSON.parse(JSON.stringify(d.folders));
    for(const [items,key] of [[projects,'linkedProjects'],[folders,'linkedFolders']])for(const x of items){const ids=(x.linkedDecisions||[]).filter(id=>id!==row.id);x.linkedDecisions=C.list(row[key]).includes(x.id)?[...ids,row.id]:ids;}
    await commit({decisions:old?d.decisions.map(x=>x.id===row.id?row:x):[row,...d.decisions],projects,folders});arbitration=row.id;render();notice(decide?'Décision validée et enregistrée.':'Arbitrage préparé, sans décision prise.');
  }
  async function saveNotes(){const d=data(),s=d.meetingPreparations.find(x=>x.id===selected);if(!s||s.jarvis?.imported)throw Error('Cette réunion ne peut plus recevoir de nouvelles notes ici.');const next={...s,jarvis:{...s.jarvis,notes:v('jNotes')}};await commit({meetingPreparations:d.meetingPreparations.map(x=>x.id===s.id?next:x)});notice('Notes enregistrées.');}
  function previewNotes(){
    preview={id:selected,notes:v('jNotes')};const parsed=C.parseNotes(preview.notes);
    const p=g.document.getElementById('jPreview');p.innerHTML=`<h4>À vérifier avant intégration</h4><p>${parsed.decisions.length} décision(s), ${parsed.actions.length} action(s), ${parsed.unclassified.length} ligne(s) conservée(s) comme notes.</p><ul>${[...parsed.decisions.map(x=>'Décision : '+x.title),...parsed.actions.map(x=>'Action : '+x.title+' — '+(x.owner||'Responsable à définir')+' — '+(x.due||'Échéance à définir')),...parsed.warnings].map(x=>`<li>${esc(x)}</li>`).join('')}</ul><label class="j-check"><input id="jApprove" type="checkbox">J’ai vérifié ces éléments et valide leur enregistrement dans DEOS.</label>${button('integrate','Enregistrer décisions et actions',!parsed.decisions.length&&!parsed.actions.length?'disabled':'')}`;
    bindControls(p);
  }
  async function integrate(){
    if(!preview||preview.id!==selected||preview.notes!==v('jNotes'))throw Error('Les notes ont changé. Examine à nouveau les éléments à intégrer.');
    if(!g.document.getElementById('jApprove')?.checked)throw Error('Valide les éléments avant intégration.');
    const result=C.applyNotes(data(),selected,preview.notes);const names=['agenda','meetingPreparations','decisions','actions','documents','projects','folders'];await commit(Object.fromEntries(names.map(n=>[n,result.data[n]])));preview=null;render();notice('Compte rendu brouillon, décisions et actions enregistrés avec leurs liens.');
  }
  function exportDossier(){const d=data(),s=d.meetingPreparations.find(x=>x.id===selected);if(!s)throw Error('Choisis une réunion.');const blob=new Blob([C.dossier(d,s)],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=g.document.createElement('a');a.href=url;a.download='Dossier_CODIR_'+(d.agenda.find(x=>x.id===s.agendaId)?.date||C.localDate())+'.txt';a.click();g.setTimeout(()=>URL.revokeObjectURL(url),2000);}
  const handlers={'prepare-copy':async()=>{await bridge().prepareCopy();render();notice('Copie TEST prête. Les enregistrements sont disponibles.');},create,'save-arbitration':()=>saveArbitration(),'decide':()=>saveArbitration(true),'save-notes':saveNotes,preview:previewNotes,integrate,export:exportDossier,refresh:render,
    prepare:()=>{tab='prepare';render();},follow:()=>{tab='follow';render();},
    speak:()=>{if(!g.speechSynthesis||!g.SpeechSynthesisUtterance)throw Error('Lecture vocale indisponible.');g.speechSynthesis.cancel();const u=new g.SpeechSynthesisUtterance(C.overview(data()).briefing);u.lang='fr-FR';u.onerror=()=>notice('La lecture vocale a été interrompue.',true);g.speechSynthesis.speak(u);},stop:()=>g.speechSynthesis?.cancel(),
    'save-preparation':savePreparation,'open-meeting':openMeeting,'open-arbitration':()=>bridge().open('decisions',arbitration),'open-report':()=>bridge().open('documents',data().meetingPreparations.find(x=>x.id===selected)?.finalReportId)};
  function selectTab(key){g.DeosJarvisDiagnostic?.("onglet "+key);if(!['prepare','arbitrate','follow','brief'].includes(key))return;tab=key;preview=null;render();g.document.getElementById('jNavigation')?.scrollIntoView?.({block:'start',behavior:'smooth'});}
  async function handleClick(el){
    g.DeosJarvisDiagnostic?.("commande "+el?.dataset?.jarvis+" occupé="+busy);
    if(!el||busy||el.disabled)return;const act=el.dataset.jarvis;if(writeCommands.has(act)&&bridge()?.isReady?.()===false){notice('Un enregistrement interrompu doit être récupéré avant de continuer.',true);return;}el.disabled=true;
    try{if(act==='tab'){selectTab(el.dataset.tab);}else if(act==='open-action'||act==='open-decision')bridge().open(act==='open-action'?'actions':'decisions',el.dataset.id);else await handlers[act]?.();}
    catch(e){notice(e.message||String(e),true);}finally{if(el.isConnected)el.disabled=false;}
  }
  function bindControls(root=g.document.querySelector('.j-workspace')){
    root?.querySelectorAll('[data-jarvis]').forEach(el=>{if(!el.dataset.jarvisBound){el.dataset.jarvisBound='1';el.onclick=()=>handleClick(el);}});
    const type = root?.querySelector('#jType');
    const agenda = root?.querySelector('#jAgenda');
    const updatePreparation = () => {
      const meeting = data().agenda.find(row => row.id === agenda.value);
      const title = root.querySelector('#jTitle');
      const date = root.querySelector('#jDate');
      title.readOnly = date.readOnly = Boolean(meeting);
      if (meeting) { title.value = meeting.title; date.value = meeting.date; }
      root.querySelector('#jCodirSuggestions').hidden = type.value !== 'CODIR';
      root.querySelector('#jCustom').placeholder = {
        CODIR:'Sujet et décision attendue',
        CSE:'Point de l’ordre du jour, questions et pièces utiles',
        CSSCT:'Point de l’ordre du jour, risques et suivi de la prévention',
        Autre:'Sujet, objectif et suites attendues'
      }[type.value];
    };
    type?.addEventListener('change', updatePreparation);
    agenda?.addEventListener('change', () => {
      const meeting = data().agenda.find(row => row.id === agenda.value);
      if (meeting) {
        const meetingType = /\bCSSCT\b/i.test(meeting.title) ? 'CSSCT' : /\bCSE\b/i.test(meeting.title) ? 'CSE' : /CODIR|COMDIR/i.test(meeting.title) ? 'CODIR' : 'Autre';
        type.value = meetingType;
      }
      updatePreparation();
    });
    root?.querySelectorAll('[data-j-change]').forEach(el=>{el.addEventListener('change',()=>{if(el.dataset.jChange==='session')selected=el.value;else arbitration=el.value;preview=null;render();});});
  }
  g.DeosJarvis=Object.freeze({render,command:handleClick,selectTab});
})(window);
