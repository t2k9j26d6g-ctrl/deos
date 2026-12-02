/* Navigation preferences only. Business collections and view routes are unchanged. */
(function(g){
 'use strict';
 const groups=[...g.document.querySelectorAll('[data-nav-group]')];
 const key='deos-ui:sidebar:'+(g.location.pathname.includes('/deos-test-v527b/')?'test':'prod')+':v1';
 let active='cockpit';
 function save(){try{g.localStorage.setItem(key,JSON.stringify(Object.fromEntries(groups.map(el=>[el.dataset.navGroup,el.open]))));}catch{}}
 let prefs={};try{prefs=JSON.parse(g.localStorage.getItem(key)||'{}')||{};}catch{}
 for(const el of groups){if(typeof prefs[el.dataset.navGroup]==='boolean')el.open=prefs[el.dataset.navGroup];el.addEventListener('toggle',save);}
 function sync(view){
  active=view;const target=view==='priorities'?'actions':view;
  const buttons=[...g.document.querySelectorAll('.nav[data-view]')];
  for(const b of buttons){const selected=b.dataset.view===target;b.classList.toggle('active',selected);if(selected)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
  for(const el of groups){const selected=el.querySelector('.nav[aria-current="page"]');el.classList.toggle('dn-active-group',!!selected);const label=el.querySelector('.dn-current');if(label)label.textContent=selected?(active==='priorities'?'Mes priorités':selected.textContent.trim()):'';if(selected&&!el.open){el.open=true;save();}}
 }
 function actionsBar(view){return `<div class="dn-workspace-switch" role="group" aria-label="Afficher les actions ou les priorités"><button type="button" class="${view==='actions'?'is-active':''}" aria-pressed="${view==='actions'}" onclick="setView('actions')">Toutes les actions</button><button type="button" class="${view==='priorities'?'is-active':''}" aria-pressed="${view==='priorities'}" onclick="setView('priorities')">Mes priorités</button></div>`;}
 g.DeosNavigation=Object.freeze({sync,actionsBar});
 sync('cockpit');
})(window);
