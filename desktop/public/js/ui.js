// Rendu de l'interface : toutes les fonctions qui écrivent dans le DOM.
// Le contrôleur (game.js) fournit les actions et synchronise l'état avant chaque rendu.
(function (root) {
  'use strict';
  const DCG = (root.DCG = root.DCG || {});

  DCG.createUI = function createUI(actions) {
    const $ = (id) => document.getElementById(id);
    const data = actions.data || {};
    const catalog = data.catalog || [];
    const wikiEntries = data.wikiEntries || [];
    const services = data.services || [];
    const upgrades = data.upgrades || [];
    const {
      toast, normalizeGame, applySeasonalTheme, ensureAdvent,
      isAdventVisible, isChristmasSeason, gameNow, adventRewards,
      canClaimAdventDay, claimAdventDay, claimAllAdvent
    } = actions;

    // État partagé, synchronize par game.js avant chaque rendu.
    let game = null, selected = 'server', selectedUid = null, cablePick = null, rates = null;
    function sync(state) {
      game = state.game; selected = state.selected; selectedUid = state.selectedUid;
      cablePick = state.cablePick; rates = state.rates;
    }
    const ui = { sync };

    // Échappement partagé (auparavant local à renderNetwork, ce qui faisait
    // échouer renderFinance dès qu'un événement mensuel était affiché).
    const esc = DCG.engine.esc;

    // Aliases du moteur : le rendu ne connaît pas la logique métier.
    const fmt = (n) => DCG.engine.fmt(n);
    const normalizeSearch = (v) => DCG.engine.normalizeSearch(v);
    const durability = (i) => DCG.engine.durability(i);
    const isOperational = (i) => DCG.engine.isOperational(i);
    const displayStatus = (i) => DCG.engine.displayStatus(game, i);
    const equipCode = (i) => DCG.engine.equipCode(i);
    const portLimit = (i) => DCG.engine.portLimit(i);
    const portUsed = (id) => DCG.engine.portUsed(game, id);
    const linked = (a, c) => DCG.engine.linked(game, a, c);
    const usedPower = () => DCG.engine.usedPower(game);
    const waterUse = () => DCG.engine.waterUse(game);
    const powerCap = () => DCG.engine.powerCap(game);
    const storageCapacity = () => DCG.engine.storageCapacity(game);
    const maxSlots = () => DCG.engine.maxSlots(game);
    const isConnected = (i) => DCG.engine.isConnected(game, i);
    const onlineCapacity = () => DCG.engine.onlineCapacity(game);
    const clientRevenue = () => DCG.engine.clientRevenue(game);
    const expenses = () => DCG.engine.expenses(game, rates);

function renderAdvent(){
  const panel=$('xmasPanel');
  const navBtn=document.querySelector('[data-tab="xmas"]');
  const season=isChristmasSeason();
  const visible=isAdventVisible();
  if(navBtn) navBtn.classList.toggle('hidden', !season);
  document.body.classList.toggle('christmas', season);
  const banner=$('xmasBanner');
  if(banner) banner.classList.toggle('hidden', !season);
  if(!panel) return;
  if(!season){ panel.innerHTML='<p class="muted">Le thème de Noël revient chaque année du 1er au 29 décembre.</p>'; return; }
  ensureAdvent();
  const d=gameNow(); const today=d.getDate(); const year=d.getFullYear();
  const claimedCount=adventRewards.filter(r=>game.advent.claimed[String(r.day)]).length;
  const canClaimCount=adventRewards.filter(r=>canClaimAdventDay(r.day,d) && !game.advent.claimed[String(r.day)]).length;
  panel.innerHTML = `
    <div class="xmas-hero side-card">
      <div>
        <div class="eyebrow">ÉVÉNEMENT SAISONNIER</div>
        <h3 style="margin:6px 0 6px;font-size:22px">🎄 Joyeux Noël sur DataCenter Game</h3>
        <p class="muted">Le thème de Noël est actif du 1er au 29 décembre. Le calendrier de l'avent offre un cadeau par jour du 1er au 25 décembre. Les jours manqués peuvent être récupérés tant que le calendrier est visible (jusqu'au 25 décembre inclus).</p>
      </div>
      <div class="xmas-hero-actions">
        <div class="xmas-stat"><b>${claimedCount}/25</b><span>cadeaux récupérés</span></div>
        <button class="primary" id="claimAllAdventBtn" ${(!visible||canClaimCount===0)?'disabled':''}>🎁 Tout récupérer (${canClaimCount})</button>
      </div>
    </div>
    ${visible ? `
    <div class="side-card" style="margin-top:14px">
      <div class="section-head" style="margin-bottom:10px"><div><h3 style="margin:0">Calendrier de l'avent ${year}</h3><p class="muted">Clique sur un jour disponible pour récupérer son cadeau. Les jours manqués restent récupérables jusqu'au 25 décembre.</p></div><span class="version-pill">1 → 25 décembre</span></div>
      <div class="advent-grid">
        ${adventRewards.map(r=>{
          const claimed=!!game.advent.claimed[String(r.day)];
          const available=canClaimAdventDay(r.day,d);
          const locked=!available && !claimed;
          const missed=available && !claimed && r.day < today;
          const state=claimed?'claimed':available?'available':'locked';
          return `<button class="advent-day ${state}" data-advent="${r.day}" ${(!available||claimed)?'disabled':''}>
            <span class="advent-num">${r.day}</span>
            <span class="advent-icon">${claimed?'🎁':locked?'🔒':'🎄'}</span>
            <span class="advent-label">${r.label}</span>
            <span class="advent-state">${claimed?'Récupéré':locked?'Bientôt':missed?'À récupérer':'Disponible'}</span>
          </button>`;
        }).join('')}
      </div>
    </div>` : `<div class="side-card" style="margin-top:14px"><p class="muted">Le calendrier de l'avent est terminé pour cette année. Rendez-vous du 1er au 25 décembre prochain !</p></div>`}
  `;
  const btn=$('claimAllAdventBtn'); if(btn) btn.onclick=claimAllAdvent;
  panel.querySelectorAll('[data-advent]').forEach(el=>el.addEventListener('click',()=>claimAdventDay(Number(el.dataset.advent))));
}
function renderWiki(query=''){let q=normalizeSearch(query);let entries=wikiEntries.filter(x=>normalizeSearch(x.name+' '+x.real+' '+x.game+' '+x.code).includes(q));$('wikiCount').textContent=entries.length+' / '+wikiEntries.length+' machines';$('wikiGrid').innerHTML=entries.length?entries.map(x=>`<article class="wiki-card"><div class="wiki-card-head"><div class="wiki-icon">${x.icon}</div><div><h3>${x.name}</h3><code>${x.code}</code></div></div><p><b>Dans la réalité</b><br>${x.real}</p><p><b>Dans le jeu</b><br>${x.game}</p></article>`).join(''):'<div class="wiki-empty">Aucune machine trouvée. Essaie un autre mot.</div>'}
function renderIrlClock(){
  const el=$('irlClockStatus'); if(!el||!game) return;
  const nowMs=gameNow().getTime();
  const rt=DCG.realtime.ensureRealtime(game, nowMs);
  const rem=DCG.realtime.msUntilNextHour(game);
  const totalSec=Math.ceil(rem/1000);
  const min=String(Math.floor(totalSec/60)).padStart(2,'0');
  const sec=String(totalSec%60).padStart(2,'0');
  const label=DCG.realtime.calendarMonthLabel(rt.currentMonthKey||nowMs);
  const hidden=(typeof document!=='undefined'&&document.hidden);
  el.textContent=`${hidden?'🌙 50 %':'🟢 100 %'} · ${label} · Bilan dans ${min}:${sec}`;
  el.classList.toggle('is-offline', hidden);
}
function fmtHour(n){ const v=Number(n)||0; return (Math.abs(v)<10?v.toFixed(2):fmt(v)); }
function render(){ normalizeGame(); const nowMs=gameNow().getTime(); const hr=DCG.realtime.hourlyRates(game, rates, nowMs); $('companyLabel').textContent=game.company;$('money').textContent=fmt(game.money)+' €';$('clients').textContent=game.clients.length;$('clientCap').textContent='Capacité : '+onlineCapacity()+' places';$('power').textContent=usedPower().toFixed(1)+' kW';$('water').textContent=fmt(waterUse())+' L/mois';let ex=expenses();$('powerBill').textContent=`Facture : ${fmt(ex.electricity)} €/mois (${fmtHour(hr.electricity)} €/h)`;$('waterBill').textContent=`Facture : ${fmt(ex.water)} €/mois (${fmtHour(hr.water)} €/h)`;$('rep').textContent=game.reputation+'/100';$('uptime').textContent='Disponibilité : '+(game.items.some(i=>i.kind==='server'&&isConnected(i))? '99,9':'95,0')+' %';const netMonth=clientRevenue()-ex.total; const netHour=hr.revenue-hr.expensesTotal; $('cashflow').textContent=`Net : ${netMonth>=0?'+':''}${fmt(netMonth)} €/mois (${netHour>=0?'+':''}${fmtHour(netHour)} €/h)`; renderIrlClock();
applySeasonalTheme();
let active=document.querySelector('.panel.active')?.id||'build';if(active==='build'){renderCatalog();renderRoom();renderSelection();renderHealth()}else if(active==='network')renderNetwork();else if(active==='business')renderBusiness();else if(active==='finance')renderFinance();else if(active==='xmas')renderAdvent();else if(active==='wiki')renderWiki($('wikiSearch').value);}
function renderCatalog(){
 const fresh=catalog.filter(c=>c.isNew).length;
 $('catalogCount').textContent=`${catalog.length} équipements · ${fresh} nouveautés`;
 $('catalog').innerHTML=catalog.map(c=>`<button type="button" class="item-btn ${selected===c.id?'selected':''}" data-item="${c.id}" aria-pressed="${selected===c.id}"><span class="item-top"><span class="item-icon">${c.icon}</span><b>${c.name}</b></span><span class="item-desc">${c.desc}</span><span class="item-bottom"><strong>${fmt(c.cost)} €</strong><small>${c.category}</small></span></button>`).join('');
}
function renderRoom(){
 const slots=Math.max(maxSlots(),...game.items.map(i=>(Number(i.slot)||0)+1),24);
 const bySlot=new Map(game.items.map(i=>[Number(i.slot),i]));
 $('roomCount').textContent=game.items.length+' / '+slots+' emplacements';
 const machineName=catalog.find(c=>c.id===selected)?.name||'machine';
 $('room').innerHTML=Array.from({length:slots},(_,n)=>{
  const i=bySlot.get(n);
  if(!i)return `<button type="button" class="tile empty" data-slot="${n}" aria-label="Installer ${machineName} à l’emplacement ${n+1}"><span>＋</span><small>Emplacement ${n+1}</small></button>`;
  const st=displayStatus(i),cls=st==='En panne'?'failed':st==='Endommagé'?'damaged':st==='Usé'?'worn':st==='Hors ligne'?'offline':'online';
  return `<button type="button" class="tile ${selectedUid===i.id?'chosen':''}" data-uid="${esc(i.id)}" title="${esc(i.name||'Machine')}"><i class="status-dot ${cls}"></i><span class="emoji">${esc(i.icon||'🖥️')}</span><b>${esc(i.name||'Machine')}</b><small>${esc(i.code||equipCode(i))}</small><small>${esc(st)} · ${durability(i)} %</small></button>`;
 }).join('');
}
function renderSelection(){let it=game.items.find(i=>i.id===selectedUid);if(!it){let c=catalog.find(x=>x.id===selected)||catalog[0];$('selection').innerHTML=`<div style="font-size:30px">${c.icon}</div><b>${c.name}</b><p class="muted">${c.desc}</p><div class="detail-row"><span>Prix</span><b>${fmt(c.cost)} €</b></div><p class="muted">Sélectionne cet équipement puis une case vide.</p>`;return}$('selection').innerHTML=`<div style="font-size:30px">${esc(it.icon)}</div><b>${esc(it.name)}</b><div class="detail-row"><span>Code équipement</span><b>${esc(it.code||equipCode(it))}</b></div><div class="detail-row"><span>État</span><b>${displayStatus(it)}</b></div><div class="detail-row"><span>Durabilité</span><b>${durability(it)} %</b></div><div class="detail-row"><span>Ports utilisés (indicatif)</span><b>${portUsed(it.id)} / ${portLimit(it)}</b></div><p class="muted tiny">Le jeu ne bloque plus les connexions lorsque cette limite est dépassée.</p><div class="detail-row"><span>Consommation</span><b>${esc(it.power)} kW</b></div><div class="detail-row"><span>Eau</span><b>${esc(it.water)} L/mois</b></div>${it.storage?`<div class="detail-row"><span>Stockage</span><b>${esc(it.storage)} To</b></div>`:''}${it.powerBonus?`<div class="detail-row"><span>Puissance ajoutée</span><b>+${esc(it.powerBonus)} kW</b></div>`:''}<button type="button" class="mini-btn" data-action="remove-item" data-id="${esc(it.id)}">Revendre (+${fmt(it.cost*.4)} €)</button>`}
function renderHealth(){let cooling=game.items.filter(isOperational).reduce((s,i)=>s+i.cool,0),temp=Math.max(19,24+usedPower()*.8-cooling*.32);$('roomHealth').innerHTML=`<div class="detail-row"><span>Technicien de maintenance</span><b>${game.technician?'Employé':'Non recruté'}</b></div><div class="detail-row"><span>Coût mensuel</span><b>${game.technician?'220 €':'—'}</b></div>${game.technician?'<p class="muted tiny">À chaque changement de mois IRL, le technicien remet automatiquement toutes les machines à 100 % de durabilité.</p>':'<p class="muted tiny">Recrute un technicien pour remettre toutes les machines à 100 % à chaque changement de mois IRL.</p><button type="button" class="mini-btn" data-action="hire-technician">Recruter · 1 500 €</button>'}<div class="detail-row"><span>Machines en panne</span><b>${game.items.filter(i=>durability(i)<=0).length}</b></div><div class="detail-row"><span>Machines endommagées / usées</span><b>${game.items.filter(i=>durability(i)>0&&durability(i)<=70).length}</b></div><div class="detail-row"><span>Serveurs en ligne</span><b>${game.items.filter(i=>i.kind==='server'&&isConnected(i)).length}/${game.items.filter(i=>i.kind==='server').length}</b></div><div class="detail-row"><span>Capacité client</span><b>${onlineCapacity()}</b></div><div class="detail-row"><span>Température estimée</span><b>${temp.toFixed(1)} °C</b></div><div class="detail-row"><span>Refroidissement</span><b>${cooling} pts</b></div><div class="detail-row"><span>Puissance disponible</span><b>${powerCap()} kW</b></div><div class="detail-row"><span>Stockage NAS</span><b>${storageCapacity()} To</b></div>`}
function renderNetwork(){
 const svg=$('networkSvg');
 const networkKinds=new Set(['router','firewall','loadbalancer','switch','server','nas']);
 const devices=game.items.filter(i=>networkKinds.has(i.kind));
 const excluded=game.items.length-devices.length;
 const groups=[
  {id:'router',title:'ACCÈS INTERNET',items:devices.filter(i=>i.kind==='router')},
  {id:'security',title:'SÉCURITÉ & DISTRIBUTION',items:devices.filter(i=>['firewall','loadbalancer'].includes(i.kind))},
  {id:'switch',title:'COMMUTATION',items:devices.filter(i=>i.kind==='switch')},
  {id:'endpoint',title:'SERVEURS & STOCKAGE',items:devices.filter(i=>['server','nas'].includes(i.kind))}
 ];
 const nodeW=226,nodeH=112,gapX=74,gapY=28,marginX=30,marginY=58;
 const maxRows=Math.max(1,...groups.map(g=>g.items.length));
 const width=marginX*2+groups.length*nodeW+(groups.length-1)*gapX;
 const height=marginY*2+maxRows*(nodeH+gapY)-gapY;
 const positions={};
 groups.forEach((g,col)=>g.items.forEach((item,row)=>{
  const offset=(maxRows-g.items.length)*(nodeH+gapY)/2;
  positions[item.id]={x:marginX+col*(nodeW+gapX),y:marginY+offset+row*(nodeH+gapY),w:nodeW,h:nodeH,col,row};
 }));
 svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.setAttribute('width',String(width));svg.setAttribute('height',String(height));
 const wires=game.cables.map(c=>{
  const a=positions[c.a],b=positions[c.b];if(!a||!b)return'';
  const left=a.x<=b.x?a:b,right=a.x<=b.x?b:a;
  const x1=left.x+left.w,y1=left.y+left.h/2,x2=right.x,y2=right.y+right.h/2;
  const mid=(x1+x2)/2,active=isOperational(game.items.find(i=>i.id===c.a))&&isOperational(game.items.find(i=>i.id===c.b));
  return `<path class="net-wire ${active?'is-live':'is-down'}" d="M ${x1} ${y1} H ${mid} V ${y2} H ${x2}"/>`;
 }).join('');
 const headings=groups.map((g,col)=>`<text class="net-column-title" x="${marginX+col*(nodeW+gapX)+nodeW/2}" y="25">${g.title}</text>`).join('');
 const nodes=groups.flatMap(g=>g.items).map(item=>{
  const p=positions[item.id],picked=cablePick===item.id,online=isOperational(item)&&((item.kind==='server'&&isConnected(item))||(item.kind==='nas'&&game.items.some(sw=>sw.kind==='switch'&&isOperational(sw)&&linked(item.id,sw.id)))||(['router','switch','firewall','loadbalancer'].includes(item.kind)&&game.cables.some(c=>(c.a===item.id||c.b===item.id))));
  const status=!isOperational(item)?'EN PANNE':online?'CONNECTÉ':'NON CONNECTÉ';
  const kindLabel={router:'Routeur',firewall:'Pare-feu',loadbalancer:'Répartiteur',switch:'Switch',server:'Serveur',nas:'Stockage'}[item.kind]||item.kind;
  const title=esc(item.name||kindLabel),code=esc(item.code||equipCode(item));
  return `<g class="net-device ${picked?'is-picked':''}" data-netid="${esc(item.id)}" tabindex="0" role="button" aria-label="Sélectionner ${code} ${title}"><rect class="net-device-card" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="13"/><rect class="net-device-accent" x="${p.x}" y="${p.y}" width="5" height="${p.h}" rx="3"/><text class="net-device-icon" x="${p.x+18}" y="${p.y+35}">${esc(item.icon||'🖥️')}</text><text class="net-device-name" x="${p.x+58}" y="${p.y+29}">${title}</text><text class="net-device-code" x="${p.x+58}" y="${p.y+49}">${code} · ${kindLabel}</text><line class="net-device-sep" x1="${p.x+14}" y1="${p.y+67}" x2="${p.x+p.w-14}" y2="${p.y+67}"/><circle class="net-status-dot ${online?'online':'offline'}" cx="${p.x+19}" cy="${p.y+88}" r="4"/><text class="net-device-status" x="${p.x+30}" y="${p.y+92}">${status}</text><text class="net-device-ports" x="${p.x+p.w-14}" y="${p.y+92}" text-anchor="end">${portUsed(item.id)}/${portLimit(item)} ports</text></g>`;
 }).join('');
 svg.innerHTML=`<g class="net-wires">${wires}</g><g class="net-headings">${headings}</g>${nodes}`;
 const mobile=$('mobileNetworkView');
 const mobileGroups=groups.map(g=>{
  const cards=g.items.map(item=>{
   const online=isOperational(item)&&((item.kind==='server'&&isConnected(item))||(item.kind==='nas'&&game.items.some(sw=>sw.kind==='switch'&&isOperational(sw)&&linked(item.id,sw.id)))||(['router','switch','firewall','loadbalancer'].includes(item.kind)&&game.cables.some(c=>c.a===item.id||c.b===item.id)));
   const status=!isOperational(item)?'En panne':online?'Connecté':'Non connecté';
   const picked=cablePick===item.id;
   return `<button type="button" class="mobile-net-device ${picked?'is-picked':''}" data-netid="${esc(item.id)}"><span class="mobile-net-icon">${esc(item.icon||'🖥️')}</span><span class="mobile-net-copy"><b>${esc(item.name||'Équipement')}</b><small>${esc(item.code||equipCode(item))} · ${status}</small></span><span class="mobile-net-ports">${portUsed(item.id)}/${portLimit(item)} ports</span></button>`;
  }).join('');
  return g.items.length?`<section class="mobile-net-group"><h3>${g.title}</h3><div class="mobile-net-list">${cards}</div></section>`:'';
 }).join('');
 const mobileLinks=game.cables.map(c=>{const a=game.items.find(i=>i.id===c.a),b=game.items.find(i=>i.id===c.b);return a&&b?`<div class="mobile-net-link"><span>${esc(a.name||a.code||'Équipement')}</span><b>↕</b><span>${esc(b.name||b.code||'Équipement')}</span></div>`:''}).join('');
 mobile.innerHTML=`${mobileGroups||'<p class="muted">Aucun équipement réseau installé.</p>'}<section class="mobile-net-connections"><h3>Liaisons installées · ${game.cables.length}</h3>${mobileLinks||'<p class="muted tiny">Aucun câble installé.</p>'}</section>`;
 $('cableList').innerHTML=game.cables.length?game.cables.map(c=>{let a=game.items.find(i=>i.id===c.a),b=game.items.find(i=>i.id===c.b);return `<div class="cable"><span>${esc(a?.code||'?')} ${esc(a?.icon||'')} ↔ ${esc(b?.code||'?')} ${esc(b?.icon||'')}</span><button type="button" data-action="remove-cable" data-id="${esc(c.id)}">Retirer</button></div>`}).join(''):'<p class="muted tiny">Aucun câble posé.</p>';
 const connected=game.items.filter(i=>i.kind==='server'&&isConnected(i)).length;
 $('networkStatus').innerHTML=`<b>${devices.length} équipement(s) réseau</b> · ${game.cables.length} liaison(s) · ${connected}/${game.items.filter(i=>i.kind==='server').length} serveur(s) en ligne${excluded?` · ${excluded} équipement(s) hors réseau non représenté(s)`:''}.`;
 $('cablePickStatus').textContent=cablePick?`Source sélectionnée : ${game.items.find(i=>i.id===cablePick)?.code||'équipement'}. Sélectionne la destination.`:'Sélectionne deux équipements sur le schéma ou utilise les listes pour créer une liaison.';
}
function renderBusiness(){$('services').innerHTML=services.map(s=>{let on=game.offers.includes(s.id);return `<div class="service"><div class="service-head"><span>${s.name}</span><span class="price">${s.price} €/mois</span></div><p>${s.desc}<br>Capacité : ${s.capacity} clients · ${s.need} serveur min.</p><button type="button" ${on?'disabled':''} data-action="enable-offer" data-id="${esc(s.id)}">${on?'Offre publiée':'Publier l’offre'}</button></div>`}).join('');$('acquisition').innerHTML=`<p class="muted">Tes offres publiées attirent automatiquement des prospects au fil des heures IRL. La qualité réseau, la capacité disponible et ta réputation déterminent les signatures.</p><div class="detail-row"><span>Offres actives</span><b>${game.offers.length}</b></div><div class="detail-row"><span>Prospects estimés / mois</span><b>${game.offers.length?Math.max(1,Math.floor(game.reputation/22)):0}</b></div><div class="detail-row"><span>Places restantes</span><b>${Math.max(0,onlineCapacity()-game.clients.length)}</b></div>`;$('upgrades').innerHTML=upgrades.map(u=>{let on=game.upgrades.includes(u.id);return `<div class="upgrade"><div class="service-head"><span>${u.name}</span><span class="price">${fmt(u.cost)} €</span></div><p>${u.desc}</p><button type="button" ${on?'disabled':''} data-action="buy-upgrade" data-id="${esc(u.id)}">${on?'Acheté':'Acheter'}</button></div>`}).join('');$('clientList').innerHTML=`<div class="client-row"><b>Client</b><b>Offre</b><b>Mensuel</b><b>Ancienneté</b></div>`+(game.clients.length?game.clients.map(c=>`<div class="client-row"><b>${esc(c.name)}</b><span>${esc(services.find(s=>s.id===c.offer)?.name||c.offer)}</span><b>${esc(c.price)} €</b><span>${Math.max(0,(game.month||0)-(Number(c.since)||0))} mois</span></div>`).join(''):'<p class="muted">Aucun client pour le moment. Publie une offre et vérifie ton réseau !</p>')}
function renderFinance(){
  const nowMs=gameNow().getTime();
  const rt=DCG.realtime.ensureRealtime(game, nowMs);
  const hr=DCG.realtime.hourlyRates(game, rates, nowMs);
  const netActive=hr.revenue-hr.expensesTotal;
  const netOffline=hr.revenue*DCG.realtime.OFFLINE_PAY_RATE-hr.expensesTotal;
  const monthLabel=DCG.realtime.calendarMonthLabel(rt.currentMonthKey||nowMs);
  $('utilityRates').innerHTML=`<div class="detail-row"><span>Électricité</span><b>${rates.electricity.toFixed(3)} €/kWh</b></div><div class="detail-row"><span>Eau industrielle</span><b>${rates.water.toFixed(3)} €/L</b></div><div class="detail-row"><span>Maintenance / serveur</span><b>${rates.maintenance} €/mois</b></div><div class="detail-row"><span>Technicien</span><b>${game.technician?'220 €/mois':'non recruté'}</b></div><div class="detail-row"><span>Taux horaire (en jeu 100 %)</span><b>${netActive>=0?'+':''}${fmtHour(netActive)} €/h</b></div><div class="detail-row"><span>Taux hors-ligne (50 %, max 24 h)</span><b>${netOffline>=0?'+':''}${fmtHour(netOffline)} €/h</b></div><p class="muted tiny">Tarifs proratisés sur le mois IRL (${monthLabel} : ${hr.daysInMonth} j / ${hr.hoursInMonth} h). Les versements tombent chaque heure.</p>`;
  let last=game.lastLedger||{};
  const events = Array.isArray(last.events)?last.events:[];
  $('ledger').innerHTML=`<div class="detail-row"><span>Mois IRL en cours</span><b>${monthLabel} (${rt.monthHours} / ${hr.hoursInMonth} h)</b></div><div class="detail-row"><span>Revenus clients cumulés</span><b class="ledger-good">+${fmt(rt.monthRevenue)} €</b></div><div class="detail-row"><span>Électricité cumulée</span><b class="ledger-bad">−${fmt(rt.monthElectricity)} €</b></div><div class="detail-row"><span>Eau cumulée</span><b class="ledger-bad">−${fmt(rt.monthWater)} €</b></div><div class="detail-row"><span>Maintenance cumulée</span><b class="ledger-bad">−${fmt(rt.monthMaintenance)} €</b></div><div class="detail-row"><span>Résultat IRL du mois</span><b>${rt.monthNet>=0?'+':''}${fmt(rt.monthNet)} €</b></div>${events.length?`<div class="event-box"><b>Événements du mois</b>${events.map(e=>`<div class="event-line">• ${esc(e)}</div>`).join('')}</div>`:''}`;
  $('history').innerHTML=game.history.length?game.history.slice().reverse().map(h=>`<div class="history-row"><div><b>${esc(h.label||('Mois '+h.month))}</b> · revenus ${fmt(h.revenue)} € · charges ${fmt(h.costs)} € · net <b class="${h.net>=0?'ledger-good':'ledger-bad'}">${h.net>=0?'+':''}${fmt(h.net)} €</b></div>${(h.events&&h.events.length)?`<small>${esc(h.events[0])}${h.events.length>1?' · +'+(h.events.length-1)+' autre(s)':''}</small>`:''}</div>`).join(''):'<p class="muted">Aucun mois IRL archivé pour le moment.</p>';
}

    function renderTutorial(){
      $('tutorialPanel').innerHTML = `
<div class="side-card"><h3>1 · Compte</h3><p class="muted">Crée un compte ou connecte-toi. Les comptes, les sauvegardes et le classement vivent sur le serveur du jeu.</p></div>
<div class="side-card"><h3>2 · Construction</h3><p class="muted">Ouvre l’onglet Datacenter : choisis des équipements dans le catalogue, puis clique sur une case vide de la salle.</p></div>
<div class="side-card"><h3>3 · Réseau</h3><p class="muted">Relie les serveurs au switch, puis les switches au routeur (pare-feu ou répartiteur facultatif). Utilise « Câblage automatique » ou le bouton « Diagnostiquer le réseau ».</p></div>
<div class="side-card"><h3>4 · Offres & clients</h3><p class="muted">Dans Clients & services, publie des offres ; elles attirent des clients automatiquement au fil des heures IRL.</p></div>
<div class="side-card"><h3>5 · Temps réel IRL</h3><p class="muted">Les revenus et factures suivent le mois calendaire réel et tombent chaque heure : 100 % en jeu, 50 % hors-ligne ou en arrière-plan (plafonné à 24 h).</p></div>
<div class="side-card"><h3>6 · Aide</h3><p class="muted">Le Wiki des machines décrit chaque équipement ; le classement global montre la valeur des entreprises.</p></div>
`;
    }
    return { sync, renderAdvent, renderWiki, render, renderIrlClock, renderCatalog, renderRoom,
      renderSelection, renderHealth, renderNetwork, renderBusiness, renderFinance, renderTutorial };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
