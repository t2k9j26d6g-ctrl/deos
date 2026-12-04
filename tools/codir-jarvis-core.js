/* DEOS–Jarvis D28: pure, deterministic preparation. No remote AI or external writes. */
(function (g) {
  'use strict';
  const list = x => Array.isArray(x) ? x : [];
  const live = x => !x.archived;
  const text = x => String(x ?? '').trim();
  const title = x => text(x.title || x.name || 'Sans titre');
  const uniq = x => [...new Set(list(x).map(String))];
  const hash = value => { let n = 2166136261; for (const c of String(value)) n = Math.imul(n ^ c.charCodeAt(0), 16777619); return (n >>> 0).toString(36); };
  function dateOK(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const d = new Date(value + 'T12:00:00Z');
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
  }
  function localDate(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
  function links(item) { return { linkedFolders: uniq(item.linkedFolders || item.linkedFolderIds), linkedProjects: uniq(item.linkedProjects || item.linkedProjectIds) }; }
  function overview(data, day = localDate()) {
    const actions = list(data.actions).filter(live).filter(a => !a.done && !['done','completed','closed','Terminé','Terminée'].includes(a.status));
    const overdue = actions.filter(a => dateOK(a.due) && a.due < day).sort((a,b)=>a.due.localeCompare(b.due));
    const pending = list(data.decisions).filter(live).filter(d => ['review','pending','proposed'].includes(d.status));
    const meetings = [...list(data.agenda), ...list(data.externalCalendarEvents)].filter(live).filter(m => (m.date || String(m.start?.dateTime || m.start?.date || '').slice(0,10)) === day);
    const unnamed = actions.filter(a => !text(a.owner));
    const missingDates = actions.filter(a => !dateOK(a.due));
    const briefing = `Point du ${day}. ${overdue.length} action${overdue.length>1?'s':''} en retard. ${pending.length} décision${pending.length>1?'s':''} à arbitrer. ${meetings.length} rendez-vous présent${meetings.length>1?'s':''} dans DEOS aujourd’hui. ` +
      overdue.slice(0,3).map(a => `${title(a)}, échéance ${a.due}, responsable ${text(a.owner) || 'à définir'}.`).join(' ') +
      (pending.length ? ` À décider : ${pending.slice(0,3).map(title).join(', ')}.` : '');
    return { actions, overdue, pending, meetings, unnamed, missingDates, briefing, day };
  }
  function candidates(data, day) {
    const o = overview(data, day);
    return [
      ...o.pending.map(item => ({ key:'decisions:'+item.id, type:'decisions', id:item.id, title:title(item), question:text(item.problem) || 'Quel arbitrage est attendu ?', reason:'Décision à prendre', ...links(item) })),
      ...o.overdue.map(item => ({ key:'actions:'+item.id, type:'actions', id:item.id, title:title(item), question:'Que faut-il décider pour débloquer cette action ?', reason:'Échéance dépassée : '+item.due, ...links(item) })),
      ...list(data.projects).filter(live).filter(item => item.status === 'red').map(item => ({key:'projects:'+item.id,type:'projects',id:item.id,title:title(item),question:text(item.next)||'Quel appui est nécessaire ?',reason:'Projet signalé rouge',linkedProjects:[String(item.id)],linkedFolders:uniq(item.linkedFolders)}))
    ];
  }
  function prepare(data, values, now = new Date()) {
    const meeting = list(data.agenda).find(row => row.id === values.agendaId);
    if (values.agendaId && !meeting) throw Error('Rendez-vous introuvable.');
    if (meeting && list(data.meetingPreparations).some(row => row.agendaId === meeting.id)) throw Error('Ce rendez-vous a déjà une préparation. Ouvre-la depuis Agenda / Réunions.');
    if (meeting) values = {...values, title:meeting.title, date:meeting.date};
    const type = ['CODIR','CSE','CSSCT','Autre'].includes(values.type) ? values.type : 'CODIR';
    const objectives = {CODIR:'Examiner les sujets sélectionnés et tracer les arbitrages.',CSE:'Préparer les réponses et pièces pour les points inscrits à l’ordre du jour.',CSSCT:'Examiner les risques, les mesures de prévention et le suivi des actions.',Autre:'Préparer les sujets, les documents utiles et les suites attendues.'};
    if (!text(values.title) || !dateOK(values.date)) throw Error('Renseigne un titre et une date de réunion valides.');
    const available = candidates(data, localDate(now));
    const selected = uniq(type === 'CODIR' ? values.selected : []).map(key => available.find(c => c.key === key));
    if (selected.some(x=>!x)) throw Error('Un sujet sélectionné a changé. Actualise la préparation.');
    const custom = text(values.custom);
    if (!selected.length && !custom) throw Error('Sélectionne un sujet ou ajoute un sujet libre.');
    const id = values.id || 'jarvis-codir-'+hash(now.toISOString()+'-'+Math.random());
    const agendaId = meeting?.id || 'agenda-'+id;
    const topics = selected.map(c => ({id:c.key, sourceType:c.type, sourceId:c.id, title:c.title, text:c.title, expectedDecision:c.question, question:c.question, reason:c.reason}));
    if(custom) topics.push({id:'custom-'+hash(custom),title:custom,text:custom,question:type === 'CODIR' ? 'Décision attendue à préciser' : 'Éléments à préparer',reason:'Sujet ajouté par la direction'});
    const linkedFolders = uniq(selected.flatMap(c=>c.linkedFolders)), linkedProjects = uniq(selected.flatMap(c=>c.linkedProjects));
    return {
      agenda:meeting || {id:agendaId,title:text(values.title),date:values.date,type,description:'Dossier préparé dans CODIR & Jarvis',linkedFolders,linkedProjects,allDay:true},
      prep:{id,agendaId,kind:'codir-jarvis',status:'À préparer',organizer:text(values.owner),objectiveMain:objectives[type],agendaTopics:topics,linkedFolders,linkedProjects,linkedActions:selected.filter(c=>c.type==='actions').map(c=>c.id),linkedDecisions:selected.filter(c=>c.type==='decisions').map(c=>c.id),jarvis:{meetingType:type,version:1,createdAt:now.toISOString(),notes:'',imported:false}}
    };
  }
  function parseNotes(notes) {
    const result = {decisions:[],actions:[],unclassified:[],warnings:[]};
    const fields = {responsable:'owner','échéance':'due',echeance:'due','revoir le':'reviewDate','décision':'decisionTitle',decision:'decisionTitle'};
    text(notes).split(/\r?\n/).forEach((raw,index) => {
      if(!raw.trim()) return;
      const m = raw.match(/^\s*(d[ée]cision|action)\s*:\s*(.+)$/i);
      if(!m) {result.unclassified.push({line:index+1,text:raw});return;}
      const parts=m[2].split('|'), row={title:parts.shift().trim(),owner:'',due:'',reviewDate:'',decisionTitle:'',source:raw,line:index+1};
      if(!row.title) { result.warnings.push('Ligne '+row.line+' : titre manquant.'); return; }
      for(const part of parts){const pair=part.match(/^\s*([^:]+):\s*(.*)$/); const key=pair && fields[pair[1].trim().toLowerCase()]; if(!key){result.warnings.push('Ligne '+row.line+' : champ non reconnu : '+part.trim());continue;} row[key]=pair[2].trim();}
      for(const key of ['due','reviewDate'])if(row[key]&&!dateOK(row[key]))result.warnings.push('Ligne '+row.line+' : date invalide, format attendu AAAA-MM-JJ.');
      if(!row.owner) result.warnings.push('Ligne '+row.line+' : responsable à définir.');
      if(m[1].toLowerCase()==='action'&&!row.due)result.warnings.push('Ligne '+row.line+' : échéance à définir.');
      result[m[1].toLowerCase()==='action'?'actions':'decisions'].push(row);
    });
    return result;
  }
  function applyNotes(data, prepId, notes, now = new Date()) {
    const copy=JSON.parse(JSON.stringify(data));
    const prep=list(copy.meetingPreparations).find(x=>x.id===prepId&&x.kind==='codir-jarvis');
    if(!prep)throw Error('Réunion introuvable.');
    if(prep.jarvis?.imported)throw Error('Ces notes ont déjà été intégrées. Modifie les décisions et actions existantes.');
    const parsed=parseNotes(notes);
    if(!parsed.decisions.length&&!parsed.actions.length)throw Error('Aucune décision ni action identifiée. Utilise les lignes « Décision : » et « Action : ».');
    if([...parsed.decisions,...parsed.actions].some(r=>[r.due,r.reviewDate].some(d=>d&&!dateOK(d))))throw Error('Corrige les dates invalides avant validation.');
    const decisionTitles=parsed.decisions.map(r=>r.title.toLocaleLowerCase('fr'));
    if(new Set(decisionTitles).size!==decisionTitles.length)throw Error('Deux décisions portent le même titre. Distingue-les avant intégration.');
    for(const n of ['decisions','actions','documents','projects','folders'])copy[n]=list(copy[n]);
    const newDecisions=[];
    for(const r of parsed.decisions){
      const id='jarvis-decision-'+hash(prepId+'\n'+r.line+'\n'+r.source);
      if(copy.decisions.some(x=>x.id===id))throw Error('Décision déjà intégrée.');
      const matches=list(prep.linkedDecisions).map(id=>copy.decisions.find(x=>x.id===id)).filter(d=>d&&title(d).toLocaleLowerCase('fr')===r.title.toLocaleLowerCase('fr'));
      if(matches.length>1)throw Error('Plusieurs décisions existantes portent ce titre. Précise le sujet dans DEOS avant intégration.');
      const existing=matches[0];
      const d=existing || {id,title:r.title,...links(prep),linkedActions:[]};
      if(!existing)copy.decisions.unshift(d);
      Object.assign(d,{decision:r.title,status:'decided',owner:r.owner,date:localDate(now),reviewDate:r.reviewDate,sourceMeetingId:prep.agendaId,sourceNote:r.source});newDecisions.push(d);
    }
    const decisions=[...new Map([...newDecisions,...list(prep.linkedDecisions).map(id=>copy.decisions.find(d=>d.id===id)).filter(Boolean)].map(d=>[d.id,d])).values()];
    const newActions=[];
    for(const r of parsed.actions){
      const related=r.decisionTitle ? decisions.filter(d=>title(d).toLocaleLowerCase('fr')===r.decisionTitle.toLocaleLowerCase('fr')) : [];
      if(r.decisionTitle&&related.length!==1)throw Error('Ligne '+r.line+' : précise un titre de décision unique présent dans cette réunion.');
      const id='jarvis-action-'+hash(prepId+'\n'+r.line+'\n'+r.source);
      if(copy.actions.some(x=>x.id===id))throw Error('Action déjà intégrée.');
      const a={id,title:r.title,owner:r.owner,due:r.due,done:false,level:'orange',...links(prep),linkedDecisions:related.map(d=>d.id),linkedMeetingPreparations:[prepId],sourceMeetingId:prep.agendaId,sourceNote:r.source,createdAt:now.toISOString()};copy.actions.unshift(a);newActions.push(a);
      for(const d of related)d.linkedActions=uniq([...list(d.linkedActions),id]);
    }
    for(const [entity,linkKey] of [['projects','linkedProjects'],['folders','linkedFolders']])for(const item of copy[entity]){
      const ds=newDecisions.filter(d=>list(d[linkKey]).includes(String(item.id))),as=newActions.filter(a=>list(a[linkKey]).includes(String(item.id)));
      if(ds.length)item.linkedDecisions=uniq([...list(item.linkedDecisions),...ds.map(d=>d.id)]);
      if(as.length)item.linkedActions=uniq([...list(item.linkedActions),...as.map(a=>a.id)]);
    }
    const meeting=list(copy.agenda).find(x=>x.id===prep.agendaId);
    const report=['Compte rendu — '+(meeting?.title||'CODIR'), 'Date : '+(meeting?.date||'À préciser'),'','Décisions validées',...newDecisions.map(d=>'- '+title(d)+' — Responsable : '+(d.owner||'À définir')),'','Actions validées',...newActions.map(a=>'- '+title(a)+' — Responsable : '+(a.owner||'À définir')+' — Échéance : '+(a.due||'À définir')),'','Notes conservées intégralement',notes].join('\n');
    const docId='jarvis-report-'+hash(prepId);
    if(copy.documents.some(x=>x.id===docId))throw Error('Un compte rendu existe déjà pour cette réunion.');
    copy.documents.unshift({id:docId,title:'Compte rendu — '+(meeting?.title||'CODIR'),documentType:'document',status:'Brouillon',content:report,...links(prep),linkedDecisions:uniq(decisions.map(d=>d.id)),linkedActions:newActions.map(a=>a.id),linkedMeetingIds:[prep.agendaId],date:localDate(now),createdAt:now.toISOString(),updatedAt:now.toISOString()});
    prep.linkedDecisions=uniq([...list(prep.linkedDecisions),...newDecisions.map(d=>d.id)]);prep.linkedActions=uniq([...list(prep.linkedActions),...newActions.map(a=>a.id)]);prep.linkedDocuments=uniq([...list(prep.linkedDocuments),docId]);prep.finalReportId=docId;prep.status='Compte rendu à finaliser';prep.jarvis={...prep.jarvis,notes,imported:true,importedAt:now.toISOString()};
    if(meeting){meeting.meetingReport=report;meeting.linkedDecisions=prep.linkedDecisions;meeting.linkedActions=prep.linkedActions;}
    return {data:copy,parsed,decisions:newDecisions,actions:newActions,documentId:docId};
  }
  function dossier(data,prep){
    const meeting=list(data.agenda).find(m=>m.id===prep.agendaId);
    const o=overview(data);
    return ['DOSSIER CODIR — '+(meeting?.title||'Réunion'),'Date : '+(meeting?.date||'À préciser'),'Pilote : '+(prep.organizer||'À définir'),'','Ordre du jour proposé',...list(prep.agendaTopics).flatMap((t,i)=>[`${i+1}. ${(t.title||t.text)}`,`   Décision attendue : ${t.question||'À préciser'}`,`   Origine : ${t.reason||'Préparation de réunion'}`]),'','Point de situation au '+o.day,`${o.overdue.length} actions en retard, ${o.pending.length} décisions à prendre.`, '','Notes de réunion',prep.jarvis?.notes||'À renseigner.'].join('\n');
  }
  function challenge(decision){
    return [
      ['Exploitation','Quelle situation terrain est documentée ? Quelles conséquences sur les flux et la capacité ?'],
      ['Finance','Le coût complet et le financement sont-ils connus ? Quelles dépenses sont prioritaires ?'],
      ['RH et prévention','Quels effets sur les équipes, les conditions de travail et les démarches sociales à examiner ?'],
      ['Qualité et service','Quel effet mesurable sur le client et la qualité ? Quelle solution alternative ?'],
      ['Contradiction','Quel est le meilleur argument contre l’option privilégiée ? Quel résultat ferait changer la décision ?']
    ].map(([profile,question])=>({profile,question,answer:text(decision.jarvisArbitration?.answers?.[profile])}));
  }
  g.DeosJarvisCore=Object.freeze({list,title,links,hash,dateOK,localDate,overview,candidates,prepare,parseNotes,applyNotes,dossier,challenge});
})(typeof window==='undefined'?globalThis:window);
