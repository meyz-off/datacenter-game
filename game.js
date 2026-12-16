const $=id=>document.getElementById(id);
const catalog=[
{id:'server',name:'Serveur rack',icon:'🖥️',cost:1100,power:2.4,water:18,capacity:12,desc:'12 places clients · 2,4 kW · 18 L/mois'},
{id:'switch',name:'Switch 24 ports',icon:'🔀',cost:500,power:.35,water:0,desc:'Relie les équipements du réseau'},
{id:'router',name:'Routeur',icon:'🌐',cost:700,power:.5,water:0,desc:'Passerelle vers Internet'},
{id:'cooling',name:'Climatisation',icon:'❄️',cost:850,power:1.6,water:95,cool:18,desc:'Refroidit la salle · 95 L/mois'},
{id:'ups',name:'Onduleur',icon:'🔋',cost:620,power:.12,water:0,desc:'Secours électrique · effet de panne à venir'},
{id:'rack',name:'Armoire rack',icon:'🗄️',cost:380,power:0,water:0,desc:'Organisation physique · sans bonus chiffré'},
{id:'firewall',name:'Pare-feu',icon:'🛡️',cost:650,power:.55,water:0,desc:'Sécurise les connexions'},
{id:'generator',name:'Groupe électrogène',icon:'⚙️',cost:1450,power:.2,water:0,desc:'Augmente la réserve électrique'},
{id:'nas',name:'NAS de sauvegarde',icon:'💾',cost:950,power:.45,water:0,storage:20,desc:'20 To de stockage réseau · sauvegardes'},
{id:'pdu',name:'PDU intelligent',icon:'🔌',cost:780,power:.15,water:0,powerBonus:5,desc:'+5 kW de distribution électrique'},
{id:'chiller',name:'Groupe froid industriel',icon:'🧊',cost:1850,power:2.2,water:180,cool:36,desc:'Refroidissement renforcé · 36 pts · 180 L/mois'},
{id:'blade',kind:'server',name:'Serveur lame (Blade)',icon:'🗄️',cost:3200,power:4.8,water:30,capacity:30,desc:'Serveur haute densité · 30 places · 4,8 kW'},
{id:'switch48',kind:'switch',name:'Switch cœur 48 ports',icon:'🔀',cost:1450,power:.8,water:0,ports:48,desc:'Switch haute capacité · 48 ports'},
{id:'routerpro',kind:'router',name:'Routeur professionnel',icon:'🌐',cost:1900,power:.9,water:0,ports:12,desc:'Routeur avancé · 12 ports'},
{id:'san',kind:'nas',name:'Baie de stockage SAN',icon:'🗃️',cost:2800,power:1.8,water:12,storage:100,desc:'Stockage centralisé · 100 To'},
{id:'loadbalancer',name:'Répartiteur de charge',icon:'⚖️',cost:2100,power:.7,water:0,desc:'Répartit les requêtes entre les serveurs'},
{id:'monitor',name:'Sonde de supervision',icon:'📡',cost:650,power:.08,water:0,desc:'Surveille température et disponibilité'},
{id:'tape',name:'Librairie de bandes LTO',icon:'📼',cost:1750,power:.35,water:0,storage:60,desc:'Archivage longue durée · 60 To'}

,{id:'gpu',kind:'server',code:'GPU',category:'Calcul',name:'Serveur GPU',icon:'🎮',cost:6800,power:7.2,water:45,capacity:22,desc:'Calcul IA et rendu · 22 places · 7,2 kW'}
,{id:'compute',kind:'server',code:'HPC',category:'Calcul',name:'Nœud de calcul HPC',icon:'🧮',cost:5200,power:6.1,water:35,capacity:18,desc:'Calcul intensif · 18 places · 6,1 kW'}
,{id:'edge',kind:'server',code:'EDG',category:'Calcul',name:'Serveur edge',icon:'📦',cost:1750,power:1.5,water:8,capacity:8,desc:'Traitement proche des utilisateurs · 8 places'}
,{id:'storagearray',kind:'nas',code:'SSA',category:'Stockage',name:'Baie de stockage SSD',icon:'💽',cost:4900,power:2.1,water:16,storage:180,desc:'Stockage flash haute performance · 180 To'}
,{id:'objectstore',kind:'nas',code:'OBJ',category:'Stockage',name:'Nœud stockage objet',icon:'🗂️',cost:2600,power:1.3,water:10,storage:120,desc:'Stockage objet distribué · 120 To'}
,{id:'backup',kind:'nas',code:'BKP',category:'Stockage',name:'Appliance de sauvegarde',icon:'🧰',cost:2200,power:1.0,water:8,storage:80,desc:'Sauvegardes centralisées · 80 To'}
,{id:'fc-switch',kind:'switch',code:'FC',category:'Réseau',name:'Switch Fibre Channel',icon:'🔀',cost:2400,power:.65,water:0,ports:32,desc:'Réseau SAN Fibre Channel · 32 ports'}
,{id:'core-router',kind:'router',code:'CR',category:'Réseau',name:'Routeur de cœur',icon:'🌐',cost:3900,power:1.4,water:0,ports:24,desc:'Routage central haute capacité · 24 ports'}
,{id:'ng-firewall',kind:'firewall',code:'NGF',category:'Réseau',name:'Pare-feu nouvelle génération',icon:'🛡️',cost:2900,power:.9,water:0,ports:8,desc:'Inspection avancée du trafic · 8 ports'}
,{id:'hw-lb',kind:'loadbalancer',code:'HWB',category:'Réseau',name:'Load balancer matériel',icon:'⚖️',cost:3200,power:1.1,water:0,ports:8,desc:'Répartition matérielle des connexions'}
,{id:'ddos',kind:'firewall',code:'DDO',category:'Réseau',name:'Protection anti-DDoS',icon:'🚧',cost:3600,power:1.2,water:0,ports:6,desc:'Filtrage du trafic malveillant'}
,{id:'kvm',kind:'monitor',code:'KVM',category:'Supervision',name:'Switch KVM sur IP',icon:'🖱️',cost:780,power:.12,water:0,ports:16,desc:'Console distante pour administrer les serveurs'}
,{id:'console',kind:'monitor',code:'CON',category:'Supervision',name:'Serveur de console série',icon:'🎛️',cost:620,power:.08,water:0,ports:16,desc:'Accès console hors bande aux équipements'}
,{id:'patch-copper',kind:'patch',code:'PCU',category:'Câblage',name:'Panneau de brassage cuivre',icon:'🧷',cost:180,power:0,water:0,ports:24,desc:'Organisation de 24 liaisons Ethernet'}
,{id:'patch-fiber',kind:'patch',code:'PFO',category:'Câblage',name:'Panneau de brassage fibre',icon:'🧵',cost:340,power:0,water:0,ports:24,desc:'Organisation des liaisons optiques'}
,{id:'transceiver',kind:'networkmodule',code:'SFP',category:'Réseau',name:'Châssis optique SFP',icon:'✨',cost:950,power:.18,water:0,ports:12,desc:'Interfaces optiques pour liaisons fibre'}
,{id:'pdu3p',kind:'pdu',code:'P3P',category:'Énergie',name:'PDU triphasée mesurée',icon:'🔌',cost:1350,power:.2,water:0,powerBonus:12,desc:'Distribution triphasée · +12 kW disponibles'}
,{id:'ats',kind:'power',code:'ATS',category:'Énergie',name:'Inverseur de source ATS',icon:'🔁',cost:1650,power:.15,water:0,powerBonus:4,desc:'Bascule entre deux sources électriques · +4 kW'}
,{id:'upsmod',kind:'ups',code:'UMD',category:'Énergie',name:'Onduleur modulaire',icon:'🔋',cost:2850,power:.28,water:0,desc:'Onduleur évolutif pour salle informatique'}
,{id:'battery',kind:'power',code:'BAT',category:'Énergie',name:'Armoire batteries',icon:'🔋',cost:1950,power:.05,water:0,desc:'Réserve énergétique associée à un onduleur'}
,{id:'crah',kind:'cooling',code:'CRH',category:'Refroidissement',name:'Unité CRAH',icon:'🌬️',cost:3100,power:2.8,water:0,cool:28,desc:'Traitement d’air avec eau glacée · 28 pts'}
,{id:'inrow',kind:'cooling',code:'INR',category:'Refroidissement',name:'Refroidissement In-Row',icon:'❄️',cost:2750,power:2.0,water:25,cool:25,desc:'Refroidissement entre les rangées · 25 pts'}
,{id:'liquid',kind:'cooling',code:'LQD',category:'Refroidissement',name:'Unité de refroidissement liquide',icon:'💧',cost:4200,power:2.4,water:55,cool:42,desc:'Boucle liquide directe · 42 pts de refroidissement'}
,{id:'cdu',kind:'cooling',code:'CDU',category:'Refroidissement',name:'Coolant Distribution Unit (CDU)',icon:'🧊',cost:3600,power:1.7,water:35,cool:34,desc:'Distribue le liquide de refroidissement · 34 pts'}
,{id:'leak',kind:'monitor',code:'LEK',category:'Supervision',name:'Détection de fuite d’eau',icon:'🚨',cost:420,power:.03,water:0,desc:'Détecte les fuites dans les planchers techniques'}
  ];
const categoryDefaults={server:'Calcul',switch:'Réseau',router:'Réseau',cooling:'Refroidissement',ups:'Énergie',rack:'Infrastructure',firewall:'Réseau',generator:'Énergie',nas:'Stockage',pdu:'Énergie',chiller:'Refroidissement',loadbalancer:'Réseau',monitor:'Supervision',tape:'Stockage'};
catalog.forEach((c)=>{if(!c.category)c.category=categoryDefaults[c.kind||c.id]||'Infrastructure';});
const wikiEntries=[
{kind:'server',icon:'🖥️',name:'Serveur rack',code:'SRV',real:'Un serveur est un ordinateur conçu pour fonctionner en continu. Il exécute les applications, héberge les sites web, les bases de données ou les serveurs de jeux et répond aux demandes des utilisateurs.',game:'Chaque serveur fournit 12 places clients. Il consomme 2,4 kW et 18 L/mois. Il doit être relié au switch, puis le réseau doit atteindre le routeur pour que ses places soient disponibles.'},
{kind:'switch',icon:'🔀',name:'Switch 24 ports',code:'SWT',real:'Un switch Ethernet relie les équipements d’un réseau local. Il transmet les données vers le bon port en fonction des adresses réseau apprises.',game:'C’est le point central du câblage. Il dispose de 24 ports et relie les serveurs/NAS au routeur ou au pare-feu. Sans switch, les serveurs ne peuvent pas être connectés.'},
{kind:'router',icon:'🌐',name:'Routeur',code:'RTR',real:'Un routeur fait communiquer des réseaux différents. Dans un datacenter, il permet notamment de relier le réseau interne aux réseaux externes et à Internet.',game:'Il représente la sortie vers Internet. Il possède 4 ports. Pour être considéré en ligne, un serveur doit atteindre un switch relié au routeur, directement ou via un pare-feu.'},
{kind:'cooling',icon:'❄️',name:'Climatisation',code:'CLM',real:'La climatisation de précision régule la température et l’humidité dans les salles informatiques. Elle évacue la chaleur produite par les serveurs.',game:'Ajoute 18 points de refroidissement. Ces points font baisser la température estimée de la salle. Elle consomme 1,6 kW et 95 L d’eau par mois.'},
{kind:'ups',icon:'🔋',name:'Onduleur',code:'UPS',real:'Un onduleur fournit temporairement de l’électricité grâce à ses batteries lorsqu’une coupure survient. Il protège aussi les équipements contre certaines variations électriques.',game:'Dans cette version, les coupures de courant ne sont pas encore simulées : l’onduleur n’apporte donc pas encore de bonus de secours. Il consomme 0,12 kW. Sa fonction de secours pourra être activée dans une future mécanique de panne.'},
{kind:'rack',icon:'🗄️',name:'Armoire rack',code:'RCK',real:'Une armoire rack standardisée accueille les serveurs, switches, panneaux de brassage et autres équipements. Elle facilite leur fixation, leur organisation et la circulation de l’air.',game:'Chaque armoire rack ajoute 6 emplacements à la salle pour installer davantage de machines. Elle occupe elle-même un emplacement.'},
{kind:'firewall',icon:'🛡️',name:'Pare-feu',code:'FWL',real:'Un pare-feu applique des règles de sécurité au trafic réseau. Il autorise ou bloque des communications selon leur origine, leur destination et les règles configurées.',game:'Il peut être placé entre le switch et le routeur. Le réseau reste fonctionnel avec le chemin serveur → switch → pare-feu → routeur. Il dispose de 4 ports.'},
{kind:'generator',icon:'⚙️',name:'Groupe électrogène',code:'GEN',real:'Un groupe électrogène produit de l’électricité, généralement avec un moteur et un alternateur, pour prendre le relais lors d’une coupure prolongée du réseau électrique.',game:'Il augmente de 7 kW la puissance électrique disponible dans le jeu. Il consomme 0,2 kW dans le calcul simplifié. Le carburant et les démarrages de secours ne sont pas encore simulés.'},
{kind:'nas',icon:'💾',name:'NAS de sauvegarde',code:'NAS',real:'Un NAS (Network Attached Storage) est un système de stockage relié au réseau. Il centralise les fichiers et peut héberger des sauvegardes accessibles à plusieurs machines.',game:'Ajoute 20 To à la capacité de stockage affichée. Il consomme 0,45 kW et doit être relié au switch. Le jeu ne simule pas encore la restauration automatique des sauvegardes.'},
{kind:'pdu',icon:'🔌',name:'PDU intelligent',code:'PDU',real:'Une PDU (Power Distribution Unit) distribue l’électricité aux équipements d’une baie. Les modèles intelligents peuvent mesurer la consommation et parfois commander les prises à distance.',game:'Ajoute 5 kW à la puissance disponible et consomme 0,15 kW. La mesure détaillée prise par prise n’est pas encore simulée.'},
{kind:'chiller',icon:'🧊',name:'Groupe froid industriel',code:'CHL',real:'Un groupe froid (chiller) refroidit un liquide qui circule ensuite vers des échangeurs ou des systèmes de refroidissement. Il est utilisé dans les installations de grande taille.',game:'Ajoute 36 points de refroidissement, davantage que la climatisation standard. Il consomme 2,2 kW et 180 L d’eau par mois.'},
{kind:'server',icon:'🗄️',name:'Serveur lame (Blade)',code:'BLD',real:'Un serveur lame est un serveur compact installé dans un châssis partagé avec d’autres lames. Il permet une forte densité de calcul.',game:'Fournit 30 places clients et consomme 4,8 kW. Il se connecte au switch comme un serveur classique.'},
{kind:'switch',icon:'🔀',name:'Switch cœur 48 ports',code:'SW48',real:'Un commutateur de cœur de réseau agrège les connexions et transporte le trafic entre les différents équipements.',game:'Fonctionne comme un switch classique avec 48 ports théoriques et 0,8 kW de consommation.'},
{kind:'router',icon:'🌐',name:'Routeur professionnel',code:'RTRP',real:'Un routeur professionnel assure le routage du trafic avec davantage d’interfaces et de capacités qu’un modèle d’entrée de gamme.',game:'Remplace un routeur classique dans le réseau et dispose de 12 ports théoriques.'},
{kind:'nas',icon:'🗃️',name:'Baie de stockage SAN',code:'SAN',real:'Un SAN est un réseau de stockage dédié qui fournit un accès centralisé à des volumes de données pour les serveurs.',game:'Ajoute 100 To à la capacité de stockage et se relie au switch.'},
{kind:'loadbalancer',icon:'⚖️',name:'Répartiteur de charge',code:'LB',real:'Un répartiteur de charge distribue les requêtes entrantes entre plusieurs serveurs pour améliorer la disponibilité et les performances.',game:'Équipement d’infrastructure à installer dans la salle. Sa simulation avancée du trafic sera développée ultérieurement.'},
{kind:'monitor',icon:'📡',name:'Sonde de supervision',code:'MON',real:'Une sonde de supervision collecte des mesures comme la disponibilité, la température ou la charge des équipements.',game:'Ajoute un équipement de monitoring à ton infrastructure. Elle consomme très peu d’électricité.'},
{kind:'tape',icon:'📼',name:'Librairie de bandes LTO',code:'LTO',real:'Une librairie de bandes LTO automatise le stockage de données sur des cartouches magnétiques pour l’archivage et les sauvegardes.',game:'Ajoute 60 To de capacité d’archivage et consomme 0,35 kW.'},
{kind:'gpu',icon:'🎮',name:'Serveur GPU',code:'GPU',real:'Un serveur GPU intègre plusieurs processeurs graphiques spécialisés pour l’IA, le calcul parallèle et le rendu.',game:'Fournit 22 places clients. Il consomme 7,2 kW et 45 L/mois.'},
{kind:'compute',icon:'🧮',name:'Nœud de calcul HPC',code:'HPC',real:'Un nœud HPC est un serveur optimisé pour les calculs scientifiques et les traitements parallèles.',game:'Fournit 18 places clients et consomme 6,1 kW.'},
{kind:'edge',icon:'📦',name:'Serveur edge',code:'EDG',real:'Un serveur edge traite les données au plus près des utilisateurs ou des objets connectés afin de réduire la latence.',game:'Fournit 8 places clients avec une consommation de 1,5 kW.'},
{kind:'storagearray',icon:'💽',name:'Baie de stockage SSD',code:'SSA',real:'Une baie all-flash regroupe des SSD et fournit un stockage rapide aux applications et bases de données.',game:'Ajoute 180 To de stockage et consomme 2,1 kW.'},
{kind:'objectstore',icon:'🗂️',name:'Nœud stockage objet',code:'OBJ',real:'Le stockage objet conserve les données sous forme d’objets et s’étend facilement sur plusieurs nœuds.',game:'Ajoute 120 To de stockage.'},
{kind:'backup',icon:'🧰',name:'Appliance de sauvegarde',code:'BKP',real:'Une appliance de sauvegarde centralise les copies de données et les politiques de restauration.',game:'Ajoute 80 To de stockage.'},
{kind:'fc-switch',icon:'🔀',name:'Switch Fibre Channel',code:'FC',real:'Un commutateur Fibre Channel relie les serveurs aux baies de stockage dans un réseau SAN dédié.',game:'Switch réseau spécialisé avec 32 ports.'},
{kind:'core-router',icon:'🌐',name:'Routeur de cœur',code:'CR',real:'Le routeur de cœur assure le transit du trafic entre les grands segments du réseau du datacenter.',game:'Routeur avancé avec 24 ports.'},
{kind:'ng-firewall',icon:'🛡️',name:'Pare-feu nouvelle génération',code:'NGF',real:'Un NGFW combine filtrage réseau et inspection plus avancée des flux.',game:'Équipement de sécurité avec 8 ports.'},
{kind:'hw-lb',icon:'⚖️',name:'Load balancer matériel',code:'HWB',real:'Un répartiteur matériel distribue les connexions entre plusieurs serveurs pour répartir la charge.',game:'Équipement réseau dédié à la répartition des connexions.'},
{kind:'ddos',icon:'🚧',name:'Protection anti-DDoS',code:'DDO',real:'Une appliance anti-DDoS détecte et filtre les volumes de trafic anormaux avant qu’ils n’atteignent les services.',game:'Ajoute une appliance de protection au datacenter.'},
{kind:'kvm',icon:'🖱️',name:'Switch KVM sur IP',code:'KVM',real:'Un KVM sur IP permet aux administrateurs d’accéder à la console vidéo, au clavier et à la souris des serveurs à distance.',game:'Permet de représenter l’administration hors bande.'},
{kind:'console',icon:'🎛️',name:'Serveur de console série',code:'CON',real:'Un serveur de console agrège les ports série des équipements pour les administrer même si le réseau principal est indisponible.',game:'Ajoute 16 accès console dans la simulation.'},
{kind:'patch-copper',icon:'🧷',name:'Panneau de brassage cuivre',code:'PCU',real:'Un panneau de brassage termine et organise les câbles Ethernet en baie. Il ne commute pas les paquets.',game:'Équipement passif de câblage, sans consommation électrique.'},
{kind:'patch-fiber',icon:'🧵',name:'Panneau de brassage fibre',code:'PFO',real:'Un panneau optique organise les fibres et facilite les raccordements entre équipements.',game:'Équipement passif, sans consommation électrique.'},
{kind:'transceiver',icon:'✨',name:'Châssis optique SFP',code:'SFP',real:'Les modules SFP et leurs châssis fournissent des interfaces optiques ou cuivre pour les équipements réseau.',game:'Ajoute des interfaces réseau dans la simulation.'},
{kind:'pdu3p',icon:'🔌',name:'PDU triphasée mesurée',code:'P3P',real:'Une PDU triphasée distribue l’alimentation sur plusieurs phases et peut mesurer les charges électriques.',game:'Ajoute 12 kW de puissance disponible et consomme 0,2 kW.'},
{kind:'ats',icon:'🔁',name:'Inverseur de source ATS',code:'ATS',real:'Un ATS transfère automatiquement une charge entre deux sources électriques selon leur disponibilité.',game:'Ajoute 4 kW à la capacité électrique simulée.'},
{kind:'upsmod',icon:'🔋',name:'Onduleur modulaire',code:'UMD',real:'Un onduleur modulaire assemble plusieurs modules de puissance pour adapter la capacité et faciliter la maintenance.',game:'Onduleur avancé. Les scénarios de coupure ne sont pas encore simulés.'},
{kind:'battery',icon:'🔋',name:'Armoire batteries',code:'BAT',real:'Une armoire batteries stocke l’énergie utilisée par les onduleurs pendant une coupure électrique.',game:'Réserve énergétique représentée dans l’infrastructure, sans mécanique de coupure.'},
{kind:'crah',icon:'🌬️',name:'Unité CRAH',code:'CRH',real:'Une unité CRAH fait circuler l’air dans la salle et utilise généralement de l’eau glacée pour évacuer la chaleur.',game:'Ajoute 28 points de refroidissement.'},
{kind:'inrow',icon:'❄️',name:'Refroidissement In-Row',code:'INR',real:'Le refroidissement In-Row place les unités de traitement d’air au plus près des rangées de baies.',game:'Ajoute 25 points de refroidissement.'},
{kind:'liquid',icon:'💧',name:'Unité de refroidissement liquide',code:'LQD',real:'Le refroidissement liquide transporte la chaleur depuis les processeurs ou les racks vers un échangeur.',game:'Ajoute 42 points de refroidissement et consomme de l’eau simulée.'},
{kind:'cdu',icon:'🧊',name:'Coolant Distribution Unit (CDU)',code:'CDU',real:'Une CDU régule et distribue le liquide de refroidissement entre les circuits primaires et secondaires.',game:'Ajoute 34 points de refroidissement.'},
{kind:'leak',icon:'🚨',name:'Détection de fuite d’eau',code:'LEK',real:'Des câbles ou capteurs de fuite détectent la présence d’eau dans les zones sensibles du datacenter.',game:'Ajoute un capteur de supervision à faible consommation.'}

];

const services=[
{id:'web',name:'Web Starter',price:18,capacity:3,need:1,desc:'Petit site vitrine · 1 vCPU · 10 Go SSD'},
{id:'webpro',name:'Web Business',price:39,capacity:2,need:1,desc:'Site professionnel · sauvegardes incluses'},
{id:'vps',name:'VPS Cloud',price:65,capacity:2,need:1,desc:'Serveur virtuel · ressources garanties'},
{id:'game',name:'Game Server',price:89,capacity:2,need:1,desc:'Hébergement de serveurs de jeux'},
{id:'storage',name:'Cloud Storage',price:25,capacity:4,need:1,desc:'Stockage distant et sauvegardes'}
];
const upgrades=[
{id:'marketing',name:'Publicité ciblée',cost:900,desc:'Attire davantage de prospects chaque mois.'},
{id:'fiber',name:'Fibre redondante',cost:1800,desc:'Améliore la réputation et la capacité commerciale.'},
{id:'green',name:'Refroidissement optimisé',cost:2200,desc:'Réduit la consommation d’eau de 25 %.'},
{id:'power',name:'Contrat électrique pro',cost:1600,desc:'Réduit le prix du kWh de 15 %.'},
{id:'support',name:'Support 24/7',cost:1400,desc:'Améliore la fidélité des clients.'}
];
const wikiNames=new Set(wikiEntries.map(x=>x.name));
catalog.forEach(c=>{if(!wikiNames.has(c.name)){wikiEntries.push({kind:c.kind||c.id,icon:c.icon,name:c.name,code:c.code||c.id.toUpperCase(),real:`${c.name} est un équipement utilisé dans les infrastructures informatiques professionnelles. ${c.desc}.`,game:`${c.desc}. Coût d'achat : ${fmt(c.cost)} €. Consommation : ${c.power} kW${c.water?' et '+c.water+' L d’eau par mois':''}.`});wikiNames.add(c.name);}});
let me=null,game=null,authMode='register',selected='server',selectedUid=null,toastTimer,cablePick=null;
let rates={electricity:.19,water:.004,maintenance:35};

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

function fmt(n){return Math.round(n).toLocaleString('fr-FR')}
function normalizeSearch(value){return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr-FR').trim()}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2300)}
const API_BASE=String(window.DCT_CONFIG?.API_BASE||'').replace(/\/$/,'');
async function api(url,body){let headers={};if(body)headers['Content-Type']='application/json';let token=localStorage.getItem('dct_token');if(token)headers.Authorization='Bearer '+token;let r;try{r=await fetch(`${API_BASE}${url}`,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined})}catch(e){throw Error('Serveur inaccessible. Vérifie que l’API HTTP est démarrée et accessible. Détail : '+e.message)}let d;try{d=await r.json()}catch{throw Error('Réponse API invalide (HTTP '+r.status+')')}if(!r.ok)throw Error(d.error||'Erreur HTTP '+r.status);if(d.token)localStorage.setItem('dct_token',d.token);return d}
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
function durability(i){let n=Number(i.durability);return Number.isFinite(n)?Math.max(0,Math.min(100,n)):100}
function machineStatus(i){let d=durability(i);if(d<=0)return 'En panne';if(d<=35)return 'Endommagé';if(d<=70)return 'Usé';return 'Opérationnel'}
function isOperational(i){return durability(i)>0}
function displayStatus(i){if(!isOperational(i))return 'En panne';let health=machineStatus(i);if(health!=='Opérationnel')return health;if(i.kind==='server'&&!isConnected(i))return 'Hors ligne';if(i.kind==='nas'&&!game.items.some(sw=>sw.kind==='switch'&&isOperational(sw)&&linked(i.id,sw.id)))return 'Hors ligne';return health}
function uid(){return Math.random().toString(36).slice(2,10)}
function equipCode(item){let p=catalog.find(c=>c.id===item.catalogId)?.code||catalog.find(c=>c.name===item.name)?.code||({server:'SRV',switch:'SWT',router:'RTR',cooling:'CLM',ups:'UPS',rack:'RCK',firewall:'FWL',generator:'GEN',nas:'NAS',pdu:'PDU',chiller:'CHL',loadbalancer:'LB',monitor:'MON',tape:'LTO'}[item.kind]||'EQP');return `${p}-${String((item.slot??0)+1).padStart(3,'0')}`}
function portLimit(item){return Number(item.ports)|| (item.kind==='switch'?24:item.kind==='router'?4:item.kind==='firewall'?4:item.kind==='server'||item.kind==='nas'?2:1)}
function portUsed(id){return game.cables.filter(c=>c.a===id||c.b===id).length}
function portFree(item){return portUsed(item.id)<portLimit(item)}
function usedPower(){return game.items.filter(isOperational).reduce((s,i)=>s+i.power,0)}
function waterUse(){let raw=game.items.filter(isOperational).reduce((s,i)=>s+i.water,0);return Math.round(raw*(game.upgrades.includes('green')?.75:1))}
function powerCap(){return 12+game.items.filter(isOperational).reduce((s,i)=>s+(Number(i.powerBonus)||0),0)+count('generator')*7}
function storageCapacity(){return game.items.filter(isOperational).reduce((s,i)=>s+(Number(i.storage)||0),0)}
function isConnected(server){
 if(!isOperational(server))return false;
 const routers=game.items.filter(i=>i.kind==='router'&&isOperational(i));
 if(!routers.length)return false;
 const allowed=new Set(['server','nas','switch','firewall','loadbalancer','router']);
 const seen=new Set([server.id]),queue=[server.id];
 while(queue.length){const current=queue.shift();if(routers.some(r=>r.id===current))return true;
  for(const cable of game.cables){const next=cable.a===current?cable.b:cable.b===current?cable.a:null;if(!next||seen.has(next))continue;
   const item=game.items.find(i=>i.id===next);if(!item||!isOperational(item)||!allowed.has(item.kind))continue;
   if(item.kind==='server'&&item.id!==server.id)continue;
   seen.add(next);queue.push(next);
  }
 }
 return false;
}
function linked(a,b){return game.cables.some(c=>(c.a===a&&c.b===b)||(c.a===b&&c.b===a))}
function onlineCapacity(){return game.items.filter(i=>i.kind==='server'&&isConnected(i)).reduce((s,i)=>s+i.capacity,0)}
function clientRevenue(){return game.clients.reduce((s,c)=>s+c.price,0)}
function expenses(){let electricity=usedPower()*rates.electricity*(game.upgrades.includes('power')?.85:1),water=waterUse()*rates.water,maintenance=count('server')*rates.maintenance+(game.technician?220:0);return {electricity,water,maintenance,total:electricity+water+maintenance}}
function maxSlots(){return 24+game.items.filter(i=>i.kind==='rack').length*6}
function addItem(type,slot){let c=catalog.find(x=>x.id===type);if(game.money<c.cost)return toast('Trésorerie insuffisante.');if(game.items.length>=maxSlots())return toast('Salle pleine. Installe une armoire rack pour ajouter 6 emplacements.');if(game.items.some(i=>i.slot===slot))return;game.money-=c.cost;game.items.push({id:uid(),durability:100,kind:c.kind||c.id,catalogId:c.id,name:c.name,icon:c.icon,cost:c.cost,power:c.power,water:c.water,capacity:c.capacity||0,cool:c.cool||0,storage:c.storage||0,powerBonus:c.powerBonus||0,ports:c.ports||0,slot,code:(c.code||({server:'SRV',switch:'SWT',router:'RTR',cooling:'CLM',ups:'UPS',rack:'RCK',firewall:'FWL',generator:'GEN',nas:'NAS',pdu:'PDU',chiller:'CHL',blade:'BLD',switch48:'SW48',routerpro:'RTRP',san:'SAN',loadbalancer:'LB',monitor:'MON',tape:'LTO'}[c.id]||'EQP'))+'-'+String(slot+1).padStart(3,'0')});selectedUid=null;render();toast(c.name+' installé.')}
function removeItem(id){let it=game.items.find(x=>x.id===id);if(!it)return;game.money+=Math.round(it.cost*.4);game.items=game.items.filter(x=>x.id!==id);game.cables=game.cables.filter(c=>c.a!==id&&c.b!==id);selectedUid=null;persist();render();toast('Équipement revendu : 40 % récupérés.')}
function renderWiki(query=''){let q=normalizeSearch(query);let entries=wikiEntries.filter(x=>normalizeSearch(x.name+' '+x.real+' '+x.game+' '+x.code).includes(q));$('wikiCount').textContent=entries.length+' / '+wikiEntries.length+' machines';$('wikiGrid').innerHTML=entries.length?entries.map(x=>`<article class="wiki-card"><div class="wiki-card-head"><div class="wiki-icon">${x.icon}</div><div><h3>${x.name}</h3><code>${x.code}</code></div></div><p><b>Dans la réalité</b><br>${x.real}</p><p><b>Dans le jeu</b><br>${x.game}</p></article>`).join(''):'<div class="wiki-empty">Aucune machine trouvée. Essaie un autre mot.</div>'}
$('wikiSearch').addEventListener('input',e=>renderWiki(e.target.value));
function render(){ normalizeGame(); $('companyLabel').textContent=game.company;$('money').textContent=fmt(game.money)+' €';$('clients').textContent=game.clients.length;$('clientCap').textContent='Capacité : '+onlineCapacity()+' places';$('power').textContent=usedPower().toFixed(1)+' kW';$('water').textContent=fmt(waterUse())+' L/mois';let ex=expenses();$('powerBill').textContent='Facture : '+fmt(ex.electricity)+' € / mois';$('waterBill').textContent='Facture : '+fmt(ex.water)+' € / mois';$('rep').textContent=game.reputation+'/100';$('uptime').textContent='Disponibilité : '+(game.items.some(i=>i.kind==='server'&&isConnected(i))? '99,9':'95,0')+' %';$('cashflow').textContent='Net estimé : '+fmt(clientRevenue()-ex.total)+' € / mois';
applySeasonalTheme();
let active=document.querySelector('.panel.active')?.id||'build';if(active==='build'){renderCatalog();renderRoom();renderSelection();renderHealth()}else if(active==='network')renderNetwork();else if(active==='business')renderBusiness();else if(active==='finance')renderFinance();else if(active==='xmas')renderAdvent();else if(active==='wiki')renderWiki($('wikiSearch').value);}
function renderCatalog(){
 const fresh=catalog.filter(c=>c.isNew).length;
 $('catalogCount').textContent=`${catalog.length} équipements · ${fresh} nouveautés`;
 $('catalog').innerHTML=catalog.map(c=>`<button type="button" class="item-btn ${selected===c.id?'selected':''}" data-item="${c.id}" aria-pressed="${selected===c.id}"><span class="item-top"><span class="item-icon">${c.icon}</span><b>${c.name}</b></span><span class="item-desc">${c.desc}</span><span class="item-bottom"><strong>${fmt(c.cost)} €</strong><small>${c.category}</small></span></button>`).join('');
}
$('catalog').addEventListener('click',e=>{let b=e.target.closest('[data-item]');if(!b)return;selected=b.dataset.item;selectedUid=null;renderCatalog();renderSelection()});
function renderRoom(){
 const slots=Math.max(maxSlots(),...game.items.map(i=>(Number(i.slot)||0)+1),24);
 const bySlot=new Map(game.items.map(i=>[Number(i.slot),i]));
 $('roomCount').textContent=game.items.length+' / '+slots+' emplacements';
 const machineName=catalog.find(c=>c.id===selected)?.name||'machine';
 $('room').innerHTML=Array.from({length:slots},(_,n)=>{
  const i=bySlot.get(n);
  if(!i)return `<button type="button" class="tile empty" data-slot="${n}" aria-label="Installer ${machineName} à l’emplacement ${n+1}"><span>＋</span><small>Emplacement ${n+1}</small></button>`;
  const st=displayStatus(i),cls=st==='En panne'?'failed':st==='Endommagé'?'damaged':st==='Usé'?'worn':st==='Hors ligne'?'offline':'online';
  return `<button type="button" class="tile ${selectedUid===i.id?'chosen':''}" data-uid="${i.id}" title="${i.name||'Machine'}"><i class="status-dot ${cls}"></i><span class="emoji">${i.icon||'🖥️'}</span><b>${i.name||'Machine'}</b><small>${i.code||equipCode(i)}</small><small>${st} · ${durability(i)} %</small></button>`;
 }).join('');
}
$('room').addEventListener('click',e=>{let empty=e.target.closest('[data-slot]');if(empty){addItem(selected,+empty.dataset.slot);return}let tile=e.target.closest('[data-uid]');if(tile){selectedUid=tile.dataset.uid;let it=game.items.find(x=>x.id===selectedUid);if(it)selected=it.catalogId||catalog.find(c=>c.name===it.name)?.id||it.kind;renderCatalog();renderRoom();renderSelection()}});
function renderSelection(){let it=game.items.find(i=>i.id===selectedUid);if(!it){let c=catalog.find(x=>x.id===selected)||catalog[0];$('selection').innerHTML=`<div style="font-size:30px">${c.icon}</div><b>${c.name}</b><p class="muted">${c.desc}</p><div class="detail-row"><span>Prix</span><b>${fmt(c.cost)} €</b></div><p class="muted">Sélectionne cet équipement puis une case vide.</p>`;return}$('selection').innerHTML=`<div style="font-size:30px">${it.icon}</div><b>${it.name}</b><div class="detail-row"><span>Code équipement</span><b>${it.code||equipCode(it)}</b></div><div class="detail-row"><span>État</span><b>${displayStatus(it)}</b></div><div class="detail-row"><span>Durabilité</span><b>${durability(it)} %</b></div><div class="detail-row"><span>Ports utilisés (indicatif)</span><b>${portUsed(it.id)} / ${portLimit(it)}</b></div><p class="muted tiny">Le jeu ne bloque plus les connexions lorsque cette limite est dépassée.</p><div class="detail-row"><span>Consommation</span><b>${it.power} kW</b></div><div class="detail-row"><span>Eau</span><b>${it.water} L/mois</b></div>${it.storage?`<div class="detail-row"><span>Stockage</span><b>${it.storage} To</b></div>`:''}${it.powerBonus?`<div class="detail-row"><span>Puissance ajoutée</span><b>+${it.powerBonus} kW</b></div>`:''}<button class="mini-btn" onclick="removeItem('${it.id}')">Revendre (+${fmt(it.cost*.4)} €)</button>`}
function renderHealth(){let cooling=game.items.filter(isOperational).reduce((s,i)=>s+i.cool,0),temp=Math.max(19,24+usedPower()*.8-cooling*.32);$('roomHealth').innerHTML=`<div class="detail-row"><span>Technicien de maintenance</span><b>${game.technician?'Employé':'Non recruté'}</b></div><div class="detail-row"><span>Coût mensuel</span><b>${game.technician?'220 €':'—'}</b></div>${game.technician?'<p class="muted tiny">À chaque clôture du mois, le technicien remet immédiatement toutes les machines à 100 % de durabilité.</p>':'<p class="muted tiny">Recrute un technicien pour remettre toutes les machines à 100 % à chaque clôture du mois.</p><button class="mini-btn" onclick="hireTechnician()">Recruter · 1 500 €</button>'}<div class="detail-row"><span>Machines en panne</span><b>${game.items.filter(i=>durability(i)<=0).length}</b></div><div class="detail-row"><span>Machines endommagées / usées</span><b>${game.items.filter(i=>durability(i)>0&&durability(i)<=70).length}</b></div><div class="detail-row"><span>Serveurs en ligne</span><b>${game.items.filter(i=>i.kind==='server'&&isConnected(i)).length}/${game.items.filter(i=>i.kind==='server').length}</b></div><div class="detail-row"><span>Capacité client</span><b>${onlineCapacity()}</b></div><div class="detail-row"><span>Température estimée</span><b>${temp.toFixed(1)} °C</b></div><div class="detail-row"><span>Refroidissement</span><b>${cooling} pts</b></div><div class="detail-row"><span>Puissance disponible</span><b>${powerCap()} kW</b></div><div class="detail-row"><span>Stockage NAS</span><b>${storageCapacity()} To</b></div>`}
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
 const esc=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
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
 $('cableList').innerHTML=game.cables.length?game.cables.map(c=>{let a=game.items.find(i=>i.id===c.a),b=game.items.find(i=>i.id===c.b);return `<div class="cable"><span>${esc(a?.code||'?')} ${esc(a?.icon||'')} ↔ ${esc(b?.code||'?')} ${esc(b?.icon||'')}</span><button onclick="removeCable('${c.id}')">Retirer</button></div>`}).join(''):'<p class="muted tiny">Aucun câble posé.</p>';
 const connected=game.items.filter(i=>i.kind==='server'&&isConnected(i)).length;
 $('networkStatus').innerHTML=`<b>${devices.length} équipement(s) réseau</b> · ${game.cables.length} liaison(s) · ${connected}/${game.items.filter(i=>i.kind==='server').length} serveur(s) en ligne${excluded?` · ${excluded} équipement(s) hors réseau non représenté(s)`:''}.`;
 $('cablePickStatus').textContent=cablePick?`Source sélectionnée : ${game.items.find(i=>i.id===cablePick)?.code||'équipement'}. Sélectionne la destination.`:'Sélectionne deux équipements sur le schéma ou utilise les listes pour créer une liaison.';
}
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
function renderBusiness(){$('services').innerHTML=services.map(s=>{let on=game.offers.includes(s.id);return `<div class="service"><div class="service-head"><span>${s.name}</span><span class="price">${s.price} €/mois</span></div><p>${s.desc}<br>Capacité : ${s.capacity} clients · ${s.need} serveur min.</p><button ${on?'disabled':''} onclick="enableOffer('${s.id}')">${on?'Offre publiée':'Publier l’offre'}</button></div>`}).join('');$('acquisition').innerHTML=`<p class="muted">Tes offres publiées attirent des prospects à chaque clôture de mois. La qualité réseau, la capacité disponible et ta réputation déterminent les signatures.</p><div class="detail-row"><span>Offres actives</span><b>${game.offers.length}</b></div><div class="detail-row"><span>Prospects estimés / mois</span><b>${game.offers.length?Math.max(1,Math.floor(game.reputation/22)):0}</b></div><div class="detail-row"><span>Places restantes</span><b>${Math.max(0,onlineCapacity()-game.clients.length)}</b></div>`;$('upgrades').innerHTML=upgrades.map(u=>{let on=game.upgrades.includes(u.id);return `<div class="upgrade"><div class="service-head"><span>${u.name}</span><span class="price">${fmt(u.cost)} €</span></div><p>${u.desc}</p><button ${on?'disabled':''} onclick="buyUpgrade('${u.id}')">${on?'Acheté':'Acheter'}</button></div>`}).join('');$('clientList').innerHTML=`<div class="client-row"><b>Client</b><b>Offre</b><b>Mensuel</b><b>Ancienneté</b></div>`+(game.clients.length?game.clients.map(c=>`<div class="client-row"><b>${c.name}</b><span>${services.find(s=>s.id===c.offer)?.name||c.offer}</span><b>${c.price} €</b><span>${game.month-c.since} mois</span></div>`).join(''):'<p class="muted">Aucun client pour le moment. Publie une offre et vérifie ton réseau !</p>')}
function enableOffer(id){if(!game.offers.includes(id)){game.offers.push(id);persist();render();toast('Offre publiée sur ton catalogue.')}}function buyUpgrade(id){let u=upgrades.find(x=>x.id===id);if(game.upgrades.includes(id))return;if(game.money<u.cost)return toast('Fonds insuffisants.');game.money-=u.cost;game.upgrades.push(id);if(id==='fiber')game.reputation=Math.min(100,game.reputation+5);persist();render();toast('Amélioration achetée.')}
function renderFinance(){
  let ex=expenses();
  $('utilityRates').innerHTML=`<div class="detail-row"><span>Électricité</span><b>${rates.electricity.toFixed(3)} €/kWh</b></div><div class="detail-row"><span>Eau industrielle</span><b>${rates.water.toFixed(3)} €/L</b></div><div class="detail-row"><span>Maintenance / serveur</span><b>${rates.maintenance} €/mois</b></div><div class="detail-row"><span>Technicien</span><b>${game.technician?'220 €/mois':'non recruté'}</b></div><p class="muted tiny">Tarifs de simulation fixes. La consommation est calculée selon tes équipements installés.</p>`;
  let last=game.lastLedger||{};
  const events = Array.isArray(last.events)?last.events:[];
  $('ledger').innerHTML=`<div class="detail-row"><span>Revenus clients</span><b class="ledger-good">+${fmt(last.revenue||clientRevenue())} €</b></div><div class="detail-row"><span>Électricité</span><b class="ledger-bad">−${fmt(last.electricity??ex.electricity)} €</b></div><div class="detail-row"><span>Eau de refroidissement</span><b class="ledger-bad">−${fmt(last.water??ex.water)} €</b></div><div class="detail-row"><span>Maintenance</span><b class="ledger-bad">−${fmt(last.maintenance??ex.maintenance)} €</b></div><div class="detail-row"><span>Résultat du mois</span><b>${fmt(last.net??(clientRevenue()-ex.total))} €</b></div>${events.length?`<div class="event-box"><b>Événements du mois</b>${events.map(e=>`<div class="event-line">• ${esc(e)}</div>`).join('')}</div>`:''}`;
  $('history').innerHTML=game.history.length?game.history.slice().reverse().map(h=>`<div class="history-row"><div><b>Mois ${h.month}</b> · revenus ${fmt(h.revenue)} € · charges ${fmt(h.costs)} € · net <b class="${h.net>=0?'ledger-good':'ledger-bad'}">${h.net>=0?'+':''}${fmt(h.net)} €</b></div>${(h.events&&h.events.length)?`<small>${esc(h.events[0])}${h.events.length>1?' · +'+(h.events.length-1)+' autre(s)':''}</small>`:''}</div>`).join(''):'<p class="muted">Aucun mois clôturé.</p>';
}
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
function normalizeGame(){
  if(!game||typeof game!=='object') game={};
  const defs={company:'Mon entreprise',money:6500,reputation:48,month:0,items:[],cables:[],offers:[],upgrades:[],clients:[],history:[],lastLedger:null,technician:false,version:4,advent:{year:adventYear(),claimed:{}}};
  for(const k in defs){ if(game[k]===undefined) game[k]=JSON.parse(JSON.stringify(defs[k])); }
  if(!Array.isArray(game.items)) game.items=[]; if(!Array.isArray(game.cables)) game.cables=[]; if(!Array.isArray(game.offers)) game.offers=[]; if(!Array.isArray(game.upgrades)) game.upgrades=[]; if(!Array.isArray(game.clients)) game.clients=[]; if(!Array.isArray(game.history)) game.history=[];
  game.items=game.items.map(i=>({...i,durability:Number.isFinite(Number(i.durability))?Math.max(0,Math.min(100,Number(i.durability))):100}));
  if(!game.advent || typeof game.advent!=='object') game.advent={year:adventYear(),claimed:{}};
  if(game.advent.year!==adventYear()) game.advent={year:adventYear(),claimed:{}};
  if(!game.advent.claimed || typeof game.advent.claimed!=='object') game.advent.claimed={};
  game.version=4;
}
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
  const run=async()=>{if(saveInFlight){saveAgain=true;return}saveInFlight=true;setSaveStatus('saving');try{const r=await api('/api/save',{game}); lastSavedAt=r.savedAt||Date.now(); setSaveStatus('ok');}catch(e){setSaveStatus('error',e.message); toast('Erreur de sauvegarde : '+e.message)}finally{saveInFlight=false;if(saveAgain){saveAgain=false;persist(true)}}};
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
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab,.panel').forEach(x=>x.classList.remove('active'));b.classList.add('active');$(b.dataset.tab).classList.add('active');if(b.dataset.tab==='ranking')ranking();else if(b.dataset.tab==='wiki')renderWiki($('wikiSearch').value);else if(b.dataset.tab==='xmas')renderAdvent();else render()});
boot();
