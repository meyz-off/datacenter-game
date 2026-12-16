const $=id=>document.getElementById(id);
const DCG = window.DCG = window.DCG || {};
const catalog = DCG.catalog;
const wikiEntries = DCG.wikiEntries;
const services = DCG.services;
const upgrades = DCG.upgrades;
let me=null,game=null,authMode='register',selected='server',selectedUid=null,toastTimer,cablePick=null;
let rates={...DCG.engine.DEFAULT_RATES};

function gameNow(){ return new Date(); }
function isChristmasSeason(d=gameNow()){ return d.getMonth()===11 && d.getDate()>=1 && d.getDate()<=29; } // 1-29 déc, désactivé le 30
function isAdventVisible(d=gameNow()){ return d.getMonth()===11 && d.getDate()>=1 && d.getDate()<=25; } // disparaît le 26
function adventYear(d=gameNow()){ return d.getFullYear(); }
const adventRewards=[
  {day:1, money:300, rep:0, label:'Bonus de lancement : +300 €'},
  {day:2, money:0, rep:2, label:'Réputation en cadeau : +2 réputation'},
  {day:3, money:500, rep:0, label:'Prime client : +500 €'},
  {day:4, money:0, rep:0, repair:20, label:'Kit maintenance : 20% de durabilité rendue à toutes les machines'},
  {day:5, money:800, rep:0, label:'Aide fournisseur : +800 €'},
  {day:6, money:0, rep:3, label:'Avis 5 étoiles : +3 réputation'},
  {day:7, money:1200, rep:0, label:'Contrat express : +1 200 €'},
  {day:8, money:0, rep:0, repair:100, label:'Miracle de Noël : toutes les machines réparées à 100%'},
  {day:9, money:1500, rep:0, label:'Subvention énergie : +1 500 €'},
  {day:10,money:0, rep:4, label:'Campagne festive : +4 réputation'},
  {day:11,money:1000, rep:1, label:'Pack promo : +1 000 € et +1 réputation'},
  {day:12,money:2000, rep:0, label:'Gros client signé : +2 000 €'},
  {day:13,money:0, rep:0, repair:35, label:'Visite du technicien du Père Noël : +35% de durabilité'},
  {day:14,money:1800, rep:2, label:'Bonus partenaire : +1 800 € et +2 réputation'},
  {day:15,money:2500, rep:0, label:'Prime de mi-avent : +2 500 €'},
  {day:16,money:0, rep:5, label:'Buzz médiatique : +5 réputation'},
  {day:17,money:2200, rep:0, label:'Contrat cloud : +2 200 €'},
  {day:18,money:0, rep:0, repair:50, label:'Grande maintenance : +50% de durabilité'},
  {day:19,money:3000, rep:0, label:'Paiement annuel anticipé : +3 000 €'},
  {day:20,money:1200, rep:3, label:'Fidélité client : +1 200 € et +3 réputation'},
  {day:21,money:3500, rep:0, label:'Commande entreprise : +3 500 €'},
  {day:22,money:0, rep:6, label:'Récompense communauté : +6 réputation'},
  {day:23,money:4000, rep:2, label:'Veille de fête : +4 000 € et +2 réputation'},
  {day:24,money:5000, rep:5, label:'Cadeau de Noël : +5 000 € et +5 réputation'},
  {day:25,money:7777, rep:7, label:'Super cadeau du 25 : +7 777 € et +7 réputation'}
];
function ensureAdvent(){
  normalizeGame();
  const y=adventYear();
  if(!game.advent || typeof game.advent!=='object' || game.advent.year!==y) game.advent={year:y, claimed:{}};
  if(!game.advent.claimed || typeof game.advent.claimed!=='object') game.advent.claimed={};
  return game.advent;
}
function canClaimAdventDay(day,d=gameNow()){
  if(!isAdventVisible(d)) return false;
  if(d.getMonth()!==11) return false;
  const today=d.getDate();
  return day>=1 && day<=25 && today>=day;
}
function claimAdventDay(day){
  const d=gameNow();
  if(!isAdventVisible(d)) return toast('Le calendrier de l’avent n’est plus disponible.');
  ensureAdvent();
  if(game.advent.claimed[String(day)]) return toast('Jour déjà récupéré.');
  if(!canClaimAdventDay(day,d)) return toast('Ce jour n’est pas encore disponible.');
  const reward=adventRewards.find(r=>r.day===day);
  if(!reward) return;
  if(reward.money) game.money += reward.money;
  if(reward.rep) game.reputation = Math.max(0, Math.min(100, game.reputation + reward.rep));
  if(reward.repair){
    for(const item of game.items){ item.durability = Math.min(100, durability(item) + reward.repair); }
  }
  game.advent.claimed[String(day)] = true;
  persist(); render(); renderAdvent();
  toast(`Jour ${day} récupéré : ${reward.label}`);
}
function claimAllAdvent(){
  const d=gameNow();
  if(!isAdventVisible(d)) return toast('Le calendrier de l’avent n’est plus disponible.');
  ensureAdvent();
  let count=0;
  for(const reward of adventRewards){
    if(canClaimAdventDay(reward.day,d) && !game.advent.claimed[String(reward.day)]){
      if(reward.money) game.money += reward.money;
      if(reward.rep) game.reputation = Math.max(0, Math.min(100, game.reputation + reward.rep));
      if(reward.repair){ for(const item of game.items){ item.durability = Math.min(100, durability(item) + reward.repair); } }
      game.advent.claimed[String(reward.day)] = true;
      count++;
    }
  }
  if(!count) return toast('Aucun jour à récupérer pour le moment.');
  persist(); render(); renderAdvent();
  toast(`${count} cadeau(x) de l’avent récupéré(s) !`);
}

// --- Contrôleur UI : synchronise l'état puis délègue le rendu au module dédié.
let ui;
function syncUI(){ if(!ui)return; ui.sync({game,selected,selectedUid,cablePick,rates}); }
function renderAdvent(){syncUI();return ui.renderAdvent()}
function renderWiki(q=''){syncUI();return ui.renderWiki(q)}
function render(){syncUI();return ui.render()}
function renderCatalog(){syncUI();return ui.renderCatalog()}
function renderRoom(){syncUI();return ui.renderRoom()}
function renderSelection(){syncUI();return ui.renderSelection()}
function renderHealth(){syncUI();return ui.renderHealth()}
function renderNetwork(){syncUI();return ui.renderNetwork()}
function renderBusiness(){syncUI();return ui.renderBusiness()}
function renderFinance(){syncUI();return ui.renderFinance()}
function renderTutorial(){syncUI();return ui.renderTutorial()}

// --- Adaptateurs : le moteur reste pur (paramètres explicites), l'UI garde ses
// --- fonctions historiques sans argument qui lisent l'état global `game`/`rates`.
function fmt(n){return DCG.engine.fmt(n)}
function normalizeSearch(v){return DCG.engine.normalizeSearch(v)}
function uid(){return DCG.engine.uid()}
function durability(i){return DCG.engine.durability(i)}
function isOperational(i){return DCG.engine.isOperational(i)}
function machineStatus(i){return DCG.engine.machineStatus(i)}
function displayStatus(i){return DCG.engine.displayStatus(game,i)}
function equipCode(i){return DCG.engine.equipCode(i)}
function portLimit(i){return DCG.engine.portLimit(i)}
function portUsed(id){return DCG.engine.portUsed(game,id)}
function linked(a,b){return DCG.engine.linked(game,a,b)}
function usedPower(){return DCG.engine.usedPower(game)}
function waterUse(){return DCG.engine.waterUse(game)}
function powerCap(){return DCG.engine.powerCap(game)}
function storageCapacity(){return DCG.engine.storageCapacity(game)}
function maxSlots(){return DCG.engine.maxSlots(game)}
function isConnected(i){return DCG.engine.isConnected(game,i)}
function onlineCapacity(){return DCG.engine.onlineCapacity(game)}
function clientRevenue(){return DCG.engine.clientRevenue(game)}
function expenses(){return DCG.engine.expenses(game,rates)}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2300)}
const API_BASE=DCG.accounts.API_BASE;
async function api(url,body){return DCG.accounts.api(url,body)}
function authUI(mode){authMode=mode;document.querySelectorAll('.auth-tab').forEach(b=>b.classList.toggle('active',b.dataset.auth===mode));$('companyField').classList.toggle('hidden',mode==='login');$('authSubmit').textContent=mode==='login'?'Se connecter':'Créer mon compte';$('password').autocomplete=mode==='login'?'current-password':'new-password';$('authError').textContent=''}
document.querySelectorAll('.auth-tab').forEach(b=>b.onclick=()=>authUI(b.dataset.auth));
$('authForm').onsubmit=async e=>{e.preventDefault();$('authError').textContent='';try{let body={username:$('username').value.trim(),password:$('password').value,company:$('companyName').value.trim()};let d=await api('/api/'+authMode,body);me=d.user;game=d.game;showGame();}catch(err){$('authError').textContent=err.message}};
$('logoutBtn').onclick=async()=>{try{await api('/api/logout',{});}catch{}localStorage.removeItem('dct_token');me=null;game=null;$('gameApp').classList.add('hidden');$('authScreen').classList.remove('hidden')};
async function boot(){try{let d=await api('/api/me');me=d.user;game=d.game;normalizeGame();showGame()}catch{}}
function applySeasonalTheme(){
  const season=isChristmasSeason();
  document.body.classList.toggle('christmas', season);
  const b=$('xmasBanner'); if(b) b.classList.toggle('hidden', !season);
  const nav=document.querySelector('[data-tab="xmas"]'); if(nav) nav.classList.toggle('hidden', !season);
}
function showGame(){$('authScreen').classList.add('hidden');$('gameApp').classList.remove('hidden');$('companyLabel').textContent=game.company;$('userLabel').textContent='@'+me.username;setSaveStatus('ok','Session chargée');applySeasonalTheme();ensureAdvent();render()}
function count(k){return game.items.filter(i=>i.kind===k&&isOperational(i)).length}
function portFree(item){return portUsed(item.id)<portLimit(item)}
function addItem(type,slot){let c=catalog.find(x=>x.id===type);if(game.money<c.cost)return toast('Trésorerie insuffisante.');if(game.items.length>=maxSlots())return toast('Salle pleine. Installe une armoire rack pour ajouter 6 emplacements.');if(game.items.some(i=>i.slot===slot))return;game.money-=c.cost;game.items.push({id:uid(),durability:100,kind:c.kind||c.id,catalogId:c.id,name:c.name,icon:c.icon,cost:c.cost,power:c.power,water:c.water,capacity:c.capacity||0,cool:c.cool||0,storage:c.storage||0,powerBonus:c.powerBonus||0,ports:c.ports||0,slot,code:(c.code||({server:'SRV',switch:'SWT',router:'RTR',cooling:'CLM',ups:'UPS',rack:'RCK',firewall:'FWL',generator:'GEN',nas:'NAS',pdu:'PDU',chiller:'CHL',blade:'BLD',switch48:'SW48',routerpro:'RTRP',san:'SAN',loadbalancer:'LB',monitor:'MON',tape:'LTO'}[c.id]||'EQP'))+'-'+String(slot+1).padStart(3,'0')});selectedUid=null;render();toast(c.name+' installé.')}
function removeItem(id){let it=game.items.find(x=>x.id===id);if(!it)return;game.money+=Math.round(it.cost*.4);game.items=game.items.filter(x=>x.id!==id);game.cables=game.cables.filter(c=>c.a!==id&&c.b!==id);selectedUid=null;persist();render();toast('Équipement revendu : 40 % récupérés.')}
$('wikiSearch').addEventListener('input',e=>renderWiki(e.target.value));
$('catalog').addEventListener('click',e=>{let b=e.target.closest('[data-item]');if(!b)return;selected=b.dataset.item;selectedUid=null;renderCatalog();renderSelection()});
$('room').addEventListener('click',e=>{let empty=e.target.closest('[data-slot]');if(empty){addItem(selected,+empty.dataset.slot);return}let tile=e.target.closest('[data-uid]');if(tile){selectedUid=tile.dataset.uid;let it=game.items.find(x=>x.id===selectedUid);if(it)selected=it.catalogId||catalog.find(c=>c.name===it.name)?.id||it.kind;renderCatalog();renderRoom();renderSelection()}});
$('networkSvg').addEventListener('click',e=>{let node=e.target.closest('[data-netid]');if(node)pickCableNode(node.dataset.netid)});
$('mobileNetworkView').addEventListener('click',e=>{let node=e.target.closest('[data-netid]');if(node)pickCableNode(node.dataset.netid)});
$('networkSvg').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-netid]')){e.preventDefault();pickCableNode(e.target.dataset.netid)}});
function pickCableNode(id){if(!cablePick){cablePick=id;renderNetwork();return toast('Source sélectionnée. Choisis maintenant la destination.')}if(cablePick===id){cablePick=null;renderNetwork();return toast('Sélection annulée.')}let a=cablePick,b=id;cablePick=null;createCable(a,b)}
function createCable(a,b){let A=game.items.find(i=>i.id===a),B=game.items.find(i=>i.id===b);if(!A||!B)return toast('Équipement introuvable.');if(linked(a,b))return toast('Ces équipements sont déjà reliés.');const edge=(x,y)=>((['server','nas'].includes(x.kind)&&y.kind==='switch')||(x.kind==='switch'&&['server','nas','router','firewall','loadbalancer'].includes(y.kind))||(y.kind==='switch'&&['server','nas','router','firewall','loadbalancer'].includes(x.kind))||(x.kind==='firewall'&&['router','loadbalancer'].includes(y.kind))||(y.kind==='firewall'&&['router','loadbalancer'].includes(x.kind))||(x.kind==='loadbalancer'&&y.kind==='router')||(y.kind==='loadbalancer'&&x.kind==='router'));if(!edge(A,B)){renderNetwork();return toast('Liaison incompatible : relie les serveurs au switch, puis les switches au routeur (pare-feu ou répartiteur facultatif).')}game.cables.push({id:uid(),a,b});persist();render();toast(`Câble posé : ${A.code||equipCode(A)} ↔ ${B.code||equipCode(B)}`)}
function autoCable(){const switches=game.items.filter(i=>i.kind==='switch'&&isOperational(i)),routers=game.items.filter(i=>i.kind==='router'&&isOperational(i)),firewalls=game.items.filter(i=>i.kind==='firewall'&&isOperational(i)),servers=game.items.filter(i=>['server','nas'].includes(i.kind)&&isOperational(i));if(!switches.length||!routers.length)return toast('Installe au moins un switch et un routeur opérationnels.');let made=0;const add=(a,b)=>{if(a&&b&&!linked(a.id,b.id)){game.cables.push({id:uid(),a:a.id,b:b.id});made++}};
 // Chaque serveur/stockage rejoint le switch ayant le moins de liaisons.
 for(const endpoint of servers){const target=switches.slice().sort((a,b)=>portUsed(a.id)-portUsed(b.id))[0];add(endpoint,target)}
 // Tous les switches sont raccordés à une passerelle, avec pare-feu facultatif.
 const firewall=firewalls[0];for(const sw of switches){if(firewall){add(sw,firewall);add(firewall,routers[0])}else add(sw,routers[0])}
 persist();render();toast(made?`${made} liaison(s) ajoutée(s) automatiquement.`:'Le réseau est déjà câblé.');}

function diagnose(){let issues=[],servers=game.items.filter(i=>i.kind==='server'),switches=game.items.filter(i=>i.kind==='switch'),routers=game.items.filter(i=>i.kind==='router');if(!servers.length)issues.push('Aucun serveur installé.');if(!switches.length)issues.push('Aucun switch installé.');if(!routers.length)issues.push('Aucun routeur installé.');for(let s of servers)if(!isConnected(s))issues.push(`${s.code||equipCode(s)} (${s.name}) n’atteint pas le routeur.`);for(let nas of game.items.filter(i=>i.kind==='nas'))if(!switches.some(sw=>linked(nas.id,sw.id)))issues.push(`${nas.code||equipCode(nas)} n’est pas relié au switch.`);if(usedPower()>powerCap())issues.push('La consommation dépasse la puissance disponible.');toast(issues.length?'Diagnostic : '+issues.slice(0,2).join(' '):'Diagnostic OK : réseau opérationnel. Les limites théoriques de ports sont indicatives.');}
function removeCable(id){game.cables=game.cables.filter(c=>c.id!==id);persist();render();toast('Câble retiré.')}
$('connectBtn').onclick=()=>{let a=$('from').value,b=$('to').value;if(!a||!b||a===b)return toast('Choisis deux équipements différents.');createCable(a,b)};$('autoCableBtn').onclick=autoCable;$('diagnoseBtn').onclick=diagnose;
function enableOffer(id){if(!game.offers.includes(id)){game.offers.push(id);persist();render();toast('Offre publiée sur ton catalogue.')}}function buyUpgrade(id){let u=upgrades.find(x=>x.id===id);if(game.upgrades.includes(id))return;if(game.money<u.cost)return toast('Fonds insuffisants.');game.money-=u.cost;game.upgrades.push(id);if(id==='fiber')game.reputation=Math.min(100,game.reputation+5);persist();render();toast('Amélioration achetée.')}
function hireTechnician(){if(game.technician)return toast('Un technicien est déjà employé.');if(game.money<1500)return toast('Fonds insuffisants : recrutement à 1 500 €.');game.money-=1500;game.technician=true;persist();render();toast('Technicien recruté ! Il réparera toutes les machines à chaque clôture du mois.')}
function repairAllNow(){
  const broken=game.items.filter(i=>durability(i)<100);
  if(!broken.length) return toast('Toutes les machines sont déjà à 100 %.');
  const cost=broken.reduce((sum,i)=>{const d=durability(i); if(d<=0) return sum+260; if(d<=35) return sum+140; if(d<=70) return sum+70; return sum+30;},0);
  if(game.money<cost) return toast(`Réparation impossible : ${fmt(cost)} € nécessaires.`);
  game.money-=cost;
  for(const item of broken) item.durability=100;
  persist(); render(); toast(`Maintenance effectuée : ${broken.length} machine(s) réparée(s) pour ${fmt(cost)} €.`);
}
function normalizeGame(){ game = DCG.engine.normalizeGame(game); }
function randomEvent(){
  const roll=Math.random();
  if(roll<0.18){
    const bonus=200+Math.floor(Math.random()*700);
    return {money:bonus, reputation:1, text:`Contrat bonus : +${fmt(bonus)} €`};
  }
  if(roll<0.30){
    const loss=120+Math.floor(Math.random()*500);
    return {money:-loss, reputation:-1, text:`Incident électrique : -${fmt(loss)} €`};
  }
  if(roll<0.40){
    return {money:0, reputation:2, text:'Audit réussi : +2 réputation'};
  }
  if(roll<0.48 && game.clients.length>0){
    const lost=game.clients.splice(Math.floor(Math.random()*game.clients.length),1)[0];
    return {money:0, reputation:-2, text:`Un client est parti (${lost?.name||'client'})`};
  }
  if(roll<0.56){
    const bonus=80+Math.floor(Math.random()*260);
    return {money:bonus, reputation:0, text:`Optimisation énergie : +${fmt(bonus)} € économisés`};
  }
  return {money:0,reputation:0,text:'Mois stable, aucun incident majeur.'};
}
function closeMonth(){
  normalizeGame();
  let cap=onlineCapacity(),ex=expenses(),rev=clientRevenue(),net=rev-ex.total;
  const event=randomEvent();
  net += event.money;
  game.month++; game.money+=net;
  game.reputation=Math.max(0,Math.min(100,game.reputation + (event.reputation||0)));
  let valid=game.items.filter(i=>i.kind==='server'&&isConnected(i)).length>0&&usedPower()<=powerCap();
  let prospects=game.offers.length?Math.max(1,Math.floor(game.reputation/22) + (game.upgrades.includes('marketing')?1:0)):0;
  let room=Math.max(0,cap-game.clients.length);
  let signed=valid?Math.min(room,prospects):0;
  const names=['Atelier Pixel','Studio North','BlueFox Games','Maison Lumen','Orion Conseil','PixelCraft','Nova Média','CloudWorks','HexaSoft','DataForge','NeoCloud','LumaWeb'];
  for(let n=0;n<signed;n++){
    let available=services.filter(s=>game.offers.includes(s.id));
    if(!available.length) break;
    let offer=available[Math.floor(Math.random()*available.length)];
    game.clients.push({id:uid(),name:names[Math.floor(Math.random()*names.length)]+' '+(game.clients.length+1),offer:offer.id,price:offer.price,since:game.month});
  }
  if(!valid&&game.offers.length)game.reputation=Math.max(0,game.reputation-3);
  else if(signed)game.reputation=Math.min(100,game.reputation+Math.min(3,signed));
  if(net<0)game.reputation=Math.max(0,game.reputation-1);
  if(usedPower()>powerCap()){ game.reputation=Math.max(0,game.reputation-2); }
  let failed=[];for(let item of game.items){if(durability(item)>0){const wear = 2+Math.floor(Math.random()*4) + (usedPower()>powerCap()?2:0); item.durability=Math.max(0,durability(item)-wear); if(item.durability===0)failed.push(item.code||equipCode(item));}}
  let repaired=0;if(game.technician){for(let item of game.items){if(durability(item)<100){item.durability=100;repaired++;}}}
  const events=[event.text];
  if(failed.length) events.push(`${failed.length} panne(s): ${failed.slice(0,2).join(', ')}${failed.length>2?'…':''}`);
  if(game.technician) events.push(`${repaired} machine(s) remises à 100%`);
  if(!valid && game.offers.length) events.push('Service instable: réputation impactée');
  game.lastLedger={revenue:rev,electricity:ex.electricity,water:ex.water,maintenance:ex.maintenance,net,events};
  game.history.push({month:game.month,revenue:rev,costs:ex.total,net,events});
  if(game.history.length>60) game.history=game.history.slice(-60);
  persist();render();
  toast(`Mois ${game.month} : ${signed} nouveau(x) client(s) · ${event.text} · ${net>=0?'+':''}${fmt(net)} €`);
}
$('nextCycle').onclick=closeMonth;
const repairBtn=$('repairAllBtn'); if(repairBtn) repairBtn.onclick=repairAllNow;
let saveTimer=null,saveInFlight=false,saveAgain=false,lastSavedAt=null;
function setSaveStatus(state,msg){
  const el=$('saveStatus'); if(!el) return;
  el.className='save-pill '+state;
  if(state==='saving'){ el.textContent='⏳ Sauvegarde…'; }
  else if(state==='error'){ el.textContent='⚠️ Sauvegarde échouée'; el.title=msg||'Erreur de sauvegarde'; }
  else { const t=lastSavedAt?new Date(lastSavedAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):''; el.textContent='☁️ Sauvegardé'+(t?' '+t:''); el.title=msg||'Dernière sauvegarde OK'; }
}
async function persist(immediate=false){
  clearTimeout(saveTimer);
  const run=async()=>{if(saveInFlight){saveAgain=true;return}saveInFlight=true;setSaveStatus('saving');try{lastSavedAt=await DCG.state.saveGame(api,game); setSaveStatus('ok');}catch(e){setSaveStatus('error',e.message); toast('Erreur de sauvegarde : '+e.message)}finally{saveInFlight=false;if(saveAgain){saveAgain=false;persist(true)}}};
  if(immediate) return run();
  saveTimer=setTimeout(run,350);
}
window.addEventListener('beforeunload',()=>{try{ if(game&&me){ const token=localStorage.getItem('dct_token'); const payload=JSON.stringify({game}); /* best effort */ if(navigator.sendBeacon && token){ /* sendBeacon can't set auth header reliably; fallback fetch keepalive */ } fetch(`${API_BASE}/api/save`,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:payload,keepalive:true}).catch(()=>{}); }}catch{} });
async function ranking(){
  try{
    let [d, stats] = await Promise.all([api('/api/leaderboard'), api('/api/stats').catch(()=>null)]);
    if(stats && $('serverStats')){
      $('serverStats').innerHTML = `<div class="detail-row"><span>Joueurs sur le serveur</span><b>${stats.players ?? '?'}</b></div><div class="detail-row"><span>Meilleur score</span><b>${fmt(stats.topScore||0)} €</b></div><div class="detail-row"><span>Version serveur</span><b>${stats.version||'4.0.0'}</b></div>`;
    }
    $('leaderboard').innerHTML='<div class="rank-row head"><b>Rang</b><b>Entreprise</b><b>Rép / Mois</b><b>Valeur estimée</b></div>'+d.ranking.map((r,n)=>`<div class="rank-row ${r.username===me.username?'is-me':''}"><b class="rank-num">#${n+1}</b><div><b>${r.company||'Entreprise'}</b><small>@${r.username}${r.username===me.username?' · toi':''}</small></div><b>${r.reputation}/100 <small style="display:inline;color:var(--muted)">· M${r.month||0}</small></b><b>${fmt(r.score)} €</b></div>`).join('');
    if(!d.ranking.length)$('leaderboard').innerHTML='<p class="muted">Pas encore d’entreprise classée. Lance ta première partie !</p>';
  }catch(e){toast(e.message)}
}
$('refreshRanking').onclick=ranking;
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab,.panel').forEach(x=>x.classList.remove('active'));b.classList.add('active');$(b.dataset.tab).classList.add('active');if(b.dataset.tab==='ranking')ranking();else if(b.dataset.tab==='wiki')renderWiki($('wikiSearch').value);else if(b.dataset.tab==='xmas')renderAdvent();else if(b.dataset.tab==='tutorial')renderTutorial();else render()});

ui = DCG.createUI({
  data: { catalog, wikiEntries, services, upgrades },
  toast, normalizeGame, applySeasonalTheme, ensureAdvent,
  isAdventVisible, isChristmasSeason, gameNow, adventRewards,
  canClaimAdventDay, claimAdventDay, claimAllAdvent
});
boot();
