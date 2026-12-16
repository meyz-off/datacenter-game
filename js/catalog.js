(function (root) {
  'use strict';
  const DCG = (root.DCG = root.DCG || {});

  const catalog = [
    { id: 'server', name: 'Serveur rack', icon: '🖥️', cost: 1100, power: 2.4, water: 18, capacity: 12, desc: '12 places clients · 2,4 kW · 18 L/mois' },
    { id: 'switch', name: 'Switch 24 ports', icon: '🔀', cost: 500, power: .35, water: 0, desc: 'Relie les équipements du réseau' },
    { id: 'router', name: 'Routeur', icon: '🌐', cost: 700, power: .5, water: 0, desc: 'Passerelle vers Internet' },
    { id: 'cooling', name: 'Climatisation', icon: '❄️', cost: 850, power: 1.6, water: 95, cool: 18, desc: 'Refroidit la salle · 95 L/mois' },
    { id: 'ups', name: 'Onduleur', icon: '🔋', cost: 620, power: .12, water: 0, desc: 'Secours électrique · effet de panne à venir' },
    { id: 'rack', name: 'Armoire rack', icon: '🗄️', cost: 380, power: 0, water: 0, desc: 'Organisation physique · sans bonus chiffré' },
    { id: 'firewall', name: 'Pare-feu', icon: '🛡️', cost: 650, power: .55, water: 0, desc: 'Sécurise les connexions' },
    { id: 'generator', name: 'Groupe électrogène', icon: '⚙️', cost: 1450, power: .2, water: 0, desc: 'Augmente la réserve électrique' },
    { id: 'nas', name: 'NAS de sauvegarde', icon: '💾', cost: 950, power: .45, water: 0, storage: 20, desc: '20 To de stockage réseau · sauvegardes' },
    { id: 'pdu', name: 'PDU intelligent', icon: '🔌', cost: 780, power: .15, water: 0, powerBonus: 5, desc: '+5 kW de distribution électrique' },
    { id: 'chiller', name: 'Groupe froid industriel', icon: '🧊', cost: 1850, power: 2.2, water: 180, cool: 36, desc: 'Refroidissement renforcé · 36 pts · 180 L/mois' },
    { id: 'blade', kind: 'server', name: 'Serveur lame (Blade)', icon: '🗄️', cost: 3200, power: 4.8, water: 30, capacity: 30, desc: 'Serveur haute densité · 30 places · 4,8 kW' },
    { id: 'switch48', kind: 'switch', name: 'Switch cœur 48 ports', icon: '🔀', cost: 1450, power: .8, water: 0, ports: 48, desc: 'Switch haute capacité · 48 ports' },
    { id: 'routerpro', kind: 'router', name: 'Routeur professionnel', icon: '🌐', cost: 1900, power: .9, water: 0, ports: 12, desc: 'Routeur avancé · 12 ports' },
    { id: 'san', kind: 'nas', name: 'Baie de stockage SAN', icon: '🗃️', cost: 2800, power: 1.8, water: 12, storage: 100, desc: 'Stockage centralisé · 100 To' },
    { id: 'loadbalancer', name: 'Répartiteur de charge', icon: '⚖️', cost: 2100, power: .7, water: 0, desc: 'Répartit les requêtes entre les serveurs' },
    { id: 'monitor', name: 'Sonde de supervision', icon: '📡', cost: 650, power: .08, water: 0, desc: 'Surveille température et disponibilité' },
    { id: 'tape', name: 'Librairie de bandes LTO', icon: '📼', cost: 1750, power: .35, water: 0, storage: 60, desc: 'Archivage longue durée · 60 To' },

    { id: 'gpu', kind: 'server', code: 'GPU', category: 'Calcul', name: 'Serveur GPU', icon: '🎮', cost: 6800, power: 7.2, water: 45, capacity: 22, desc: 'Calcul IA et rendu · 22 places · 7,2 kW' },
    { id: 'compute', kind: 'server', code: 'HPC', category: 'Calcul', name: 'Nœud de calcul HPC', icon: '🧮', cost: 5200, power: 6.1, water: 35, capacity: 18, desc: 'Calcul intensif · 18 places · 6,1 kW' },
    { id: 'edge', kind: 'server', code: 'EDG', category: 'Calcul', name: 'Serveur edge', icon: '📦', cost: 1750, power: 1.5, water: 8, capacity: 8, desc: 'Traitement proche des utilisateurs · 8 places' },
    { id: 'storagearray', kind: 'nas', code: 'SSA', category: 'Stockage', name: 'Baie de stockage SSD', icon: '💽', cost: 4900, power: 2.1, water: 16, storage: 180, desc: 'Stockage flash haute performance · 180 To' },
    { id: 'objectstore', kind: 'nas', code: 'OBJ', category: 'Stockage', name: 'Nœud stockage objet', icon: '🗂️', cost: 2600, power: 1.3, water: 10, storage: 120, desc: 'Stockage objet distribué · 120 To' },
    { id: 'backup', kind: 'nas', code: 'BKP', category: 'Stockage', name: 'Appliance de sauvegarde', icon: '🧰', cost: 2200, power: 1.0, water: 8, storage: 80, desc: 'Sauvegardes centralisées · 80 To' },
    { id: 'fc-switch', kind: 'switch', code: 'FC', category: 'Réseau', name: 'Switch Fibre Channel', icon: '🔀', cost: 2400, power: .65, water: 0, ports: 32, desc: 'Réseau SAN Fibre Channel · 32 ports' },
    { id: 'core-router', kind: 'router', code: 'CR', category: 'Réseau', name: 'Routeur de cœur', icon: '🌐', cost: 3900, power: 1.4, water: 0, ports: 24, desc: 'Routage central haute capacité · 24 ports' },
    { id: 'ng-firewall', kind: 'firewall', code: 'NGF', category: 'Réseau', name: 'Pare-feu nouvelle génération', icon: '🛡️', cost: 2900, power: .9, water: 0, ports: 8, desc: 'Inspection avancée du trafic · 8 ports' },
    { id: 'hw-lb', kind: 'loadbalancer', code: 'HWB', category: 'Réseau', name: 'Load balancer matériel', icon: '⚖️', cost: 3200, power: 1.1, water: 0, ports: 8, desc: 'Répartition matérielle des connexions' },
    { id: 'ddos', kind: 'firewall', code: 'DDO', category: 'Réseau', name: 'Protection anti-DDoS', icon: '🚧', cost: 3600, power: 1.2, water: 0, ports: 6, desc: 'Filtrage du trafic malveillant' },
    { id: 'kvm', kind: 'monitor', code: 'KVM', category: 'Supervision', name: 'Switch KVM sur IP', icon: '🖱️', cost: 780, power: .12, water: 0, ports: 16, desc: 'Console distante pour administrer les serveurs' },
    { id: 'console', kind: 'monitor', code: 'CON', category: 'Supervision', name: 'Serveur de console série', icon: '🎛️', cost: 620, power: .08, water: 0, ports: 16, desc: 'Accès console hors bande aux équipements' },
    { id: 'patch-copper', kind: 'patch', code: 'PCU', category: 'Câblage', name: 'Panneau de brassage cuivre', icon: '🧷', cost: 180, power: 0, water: 0, ports: 24, desc: 'Organisation de 24 liaisons Ethernet' },
    { id: 'patch-fiber', kind: 'patch', code: 'PFO', category: 'Câblage', name: 'Panneau de brassage fibre', icon: '🧵', cost: 340, power: 0, water: 0, ports: 24, desc: 'Organisation des liaisons optiques' },
    { id: 'transceiver', kind: 'networkmodule', code: 'SFP', category: 'Réseau', name: 'Châssis optique SFP', icon: '✨', cost: 950, power: .18, water: 0, ports: 12, desc: 'Interfaces optiques pour liaisons fibre' },
    { id: 'pdu3p', kind: 'pdu', code: 'P3P', category: 'Énergie', name: 'PDU triphasée mesurée', icon: '🔌', cost: 1350, power: .2, water: 0, powerBonus: 12, desc: 'Distribution triphasée · +12 kW disponibles' },
    { id: 'ats', kind: 'power', code: 'ATS', category: 'Énergie', name: 'Inverseur de source ATS', icon: '🔁', cost: 1650, power: .15, water: 0, powerBonus: 4, desc: 'Bascule entre deux sources électriques · +4 kW' },
    { id: 'upsmod', kind: 'ups', code: 'UMD', category: 'Énergie', name: 'Onduleur modulaire', icon: '🔋', cost: 2850, power: .28, water: 0, desc: 'Onduleur évolutif pour salle informatique' },
    { id: 'battery', kind: 'power', code: 'BAT', category: 'Énergie', name: 'Armoire batteries', icon: '🔋', cost: 1950, power: .05, water: 0, desc: 'Réserve énergétique associée à un onduleur' },
    { id: 'crah', kind: 'cooling', code: 'CRH', category: 'Refroidissement', name: 'Unité CRAH', icon: '🌬️', cost: 3100, power: 2.8, water: 0, cool: 28, desc: 'Traitement d’air avec eau glacée · 28 pts' },
    { id: 'inrow', kind: 'cooling', code: 'INR', category: 'Refroidissement', name: 'Refroidissement In-Row', icon: '❄️', cost: 2750, power: 2.0, water: 25, cool: 25, desc: 'Refroidissement entre les rangées · 25 pts' },
    { id: 'liquid', kind: 'cooling', code: 'LQD', category: 'Refroidissement', name: 'Unité de refroidissement liquide', icon: '💧', cost: 4200, power: 2.4, water: 55, cool: 42, desc: 'Boucle liquide directe · 42 pts de refroidissement' },
    { id: 'cdu', kind: 'cooling', code: 'CDU', category: 'Refroidissement', name: 'Coolant Distribution Unit (CDU)', icon: '🧊', cost: 3600, power: 1.7, water: 35, cool: 34, desc: 'Distribue le liquide de refroidissement · 34 pts' },
    { id: 'leak', kind: 'monitor', code: 'LEK', category: 'Supervision', name: 'Détection de fuite d’eau', icon: '🚨', cost: 420, power: .03, water: 0, desc: 'Détecte les fuites dans les planchers techniques' }
  ];

  const categoryDefaults = { server: 'Calcul', switch: 'Réseau', router: 'Réseau', cooling: 'Refroidissement', ups: 'Énergie', rack: 'Infrastructure', firewall: 'Réseau', generator: 'Énergie', nas: 'Stockage', pdu: 'Énergie', chiller: 'Refroidissement', loadbalancer: 'Réseau', monitor: 'Supervision', tape: 'Stockage' };
  catalog.forEach((c) => { if (!c.category) c.category = categoryDefaults[c.kind || c.id] || 'Infrastructure'; });

  const wikiEntries = [
    { kind: 'server', icon: '🖥️', name: 'Serveur rack', code: 'SRV', real: 'Un serveur est un ordinateur conçu pour fonctionner en continu. Il exécute les applications, héberge les sites web, les bases de données ou les serveurs de jeux et répond aux demandes des utilisateurs.', game: 'Chaque serveur fournit 12 places clients. Il consomme 2,4 kW et 18 L/mois. Il doit être relié au switch, puis le réseau doit atteindre le routeur pour que ses places soient disponibles.' },
    { kind: 'switch', icon: '🔀', name: 'Switch 24 ports', code: 'SWT', real: 'Un switch Ethernet relie les équipements d’un réseau local. Il transmet les données vers le bon port en fonction des adresses réseau apprises.', game: 'C’est le point central du câblage. Il dispose de 24 ports et relie les serveurs/NAS au routeur ou au pare-feu. Sans switch, les serveurs ne peuvent pas être connectés.' },
    { kind: 'router', icon: '🌐', name: 'Routeur', code: 'RTR', real: 'Un routeur fait communiquer des réseaux différents. Dans un datacenter, il permet notamment de relier le réseau interne aux réseaux externes et à Internet.', game: 'Il représente la sortie vers Internet. Il possède 4 ports. Pour être considéré en ligne, un serveur doit atteindre un switch relié au routeur, directement ou via un pare-feu.' },
    { kind: 'cooling', icon: '❄️', name: 'Climatisation', code: 'CLM', real: 'La climatisation de précision régule la température et l’humidité dans les salles informatiques. Elle évacue la chaleur produite par les serveurs.', game: 'Ajoute 18 points de refroidissement. Ces points font baisser la température estimée de la salle. Elle consomme 1,6 kW et 95 L d’eau par mois.' },
    { kind: 'ups', icon: '🔋', name: 'Onduleur', code: 'UPS', real: 'Un onduleur fournit temporairement de l’électricité grâce à ses batteries lorsqu’une coupure survient. Il protège aussi les équipements contre certaines variations électriques.', game: 'Dans cette version, les coupures de courant ne sont pas encore simulées : l’onduleur n’apporte donc pas encore de bonus de secours. Il consomme 0,12 kW. Sa fonction de secours pourra être activée dans une future mécanique de panne.' },
    { kind: 'rack', icon: '🗄️', name: 'Armoire rack', code: 'RCK', real: 'Une armoire rack standardisée accueille les serveurs, switches, panneaux de brassage et autres équipements. Elle facilite leur fixation, leur organisation et la circulation de l’air.', game: 'Chaque armoire rack ajoute 6 emplacements à la salle pour installer davantage de machines. Elle occupe elle-même un emplacement.' },
    { kind: 'firewall', icon: '🛡️', name: 'Pare-feu', code: 'FWL', real: 'Un pare-feu applique des règles de sécurité au trafic réseau. Il autorise ou bloque des communications selon leur origine, leur destination et les règles configurées.', game: 'Il peut être placé entre le switch et le routeur. Le réseau reste fonctionnel avec le chemin serveur → switch → pare-feu → routeur. Il dispose de 4 ports.' },
    { kind: 'generator', icon: '⚙️', name: 'Groupe électrogène', code: 'GEN', real: 'Un groupe électrogène produit de l’électricité, généralement avec un moteur et un alternateur, pour prendre le relais lors d’une coupure prolongée du réseau électrique.', game: 'Il augmente de 7 kW la puissance électrique disponible dans le jeu. Il consomme 0,2 kW dans le calcul simplifié. Le carburant et les démarrages de secours ne sont pas encore simulés.' },
    { kind: 'nas', icon: '💾', name: 'NAS de sauvegarde', code: 'NAS', real: 'Un NAS (Network Attached Storage) est un système de stockage relié au réseau. Il centralise les fichiers et peut héberger des sauvegardes accessibles à plusieurs machines.', game: 'Ajoute 20 To à la capacité de stockage affichée. Il consomme 0,45 kW et doit être relié au switch. Le jeu ne simule pas encore la restauration automatique des sauvegardes.' },
    { kind: 'pdu', icon: '🔌', name: 'PDU intelligent', code: 'PDU', real: 'Une PDU (Power Distribution Unit) distribue l’électricité aux équipements d’une baie. Les modèles intelligents peuvent mesurer la consommation et parfois commander les prises à distance.', game: 'Ajoute 5 kW à la puissance disponible et consomme 0,15 kW. La mesure détaillée prise par prise n’est pas encore simulée.' },
    { kind: 'chiller', icon: '🧊', name: 'Groupe froid industriel', code: 'CHL', real: 'Un groupe froid (chiller) refroidit un liquide qui circule ensuite vers des échangeurs ou des systèmes de refroidissement. Il est utilisé dans les installations de grande taille.', game: 'Ajoute 36 points de refroidissement, davantage que la climatisation standard. Il consomme 2,2 kW et 180 L d’eau par mois.' },
    { kind: 'server', icon: '🗄️', name: 'Serveur lame (Blade)', code: 'BLD', real: 'Un serveur lame est un serveur compact installé dans un châssis partagé avec d’autres lames. Il permet une forte densité de calcul.', game: 'Fournit 30 places clients et consomme 4,8 kW. Il se connecte au switch comme un serveur classique.' },
    { kind: 'switch', icon: '🔀', name: 'Switch cœur 48 ports', code: 'SW48', real: 'Un commutateur de cœur de réseau agrège les connexions et transporte le trafic entre les différents équipements.', game: 'Fonctionne comme un switch classique avec 48 ports théoriques et 0,8 kW de consommation.' },
    { kind: 'router', icon: '🌐', name: 'Routeur professionnel', code: 'RTRP', real: 'Un routeur professionnel assure le routage du trafic avec davantage d’interfaces et de capacités qu’un modèle d’entrée de gamme.', game: 'Remplace un routeur classique dans le réseau et dispose de 12 ports théoriques.' },
    { kind: 'nas', icon: '🗃️', name: 'Baie de stockage SAN', code: 'SAN', real: 'Un SAN est un réseau de stockage dédié qui fournit un accès centralisé à des volumes de données pour les serveurs.', game: 'Ajoute 100 To à la capacité de stockage et se relie au switch.' },
    { kind: 'loadbalancer', icon: '⚖️', name: 'Répartiteur de charge', code: 'LB', real: 'Un répartiteur de charge distribue les requêtes entrantes entre plusieurs serveurs pour améliorer la disponibilité et les performances.', game: 'Équipement d’infrastructure à installer dans la salle. Sa simulation avancée du trafic sera développée ultérieurement.' },
    { kind: 'monitor', icon: '📡', name: 'Sonde de supervision', code: 'MON', real: 'Une sonde de supervision collecte des mesures comme la disponibilité, la température ou la charge des équipements.', game: 'Ajoute un équipement de monitoring à ton infrastructure. Elle consomme très peu d’électricité.' },
    { kind: 'tape', icon: '📼', name: 'Librairie de bandes LTO', code: 'LTO', real: 'Une librairie de bandes LTO automatise le stockage de données sur des cartouches magnétiques pour l’archivage et les sauvegardes.', game: 'Ajoute 60 To de capacité d’archivage et consomme 0,35 kW.' },
    { kind: 'gpu', icon: '🎮', name: 'Serveur GPU', code: 'GPU', real: 'Un serveur GPU intègre plusieurs processeurs graphiques spécialisés pour l’IA, le calcul parallèle et le rendu.', game: 'Fournit 22 places clients. Il consomme 7,2 kW et 45 L/mois.' },
    { kind: 'compute', icon: '🧮', name: 'Nœud de calcul HPC', code: 'HPC', real: 'Un nœud HPC est un serveur optimisé pour les calculs scientifiques et les traitements parallèles.', game: 'Fournit 18 places clients et consomme 6,1 kW.' },
    { kind: 'edge', icon: '📦', name: 'Serveur edge', code: 'EDG', real: 'Un serveur edge traite les données au plus près des utilisateurs ou des objets connectés afin de réduire la latence.', game: 'Fournit 8 places clients avec une consommation de 1,5 kW.' },
    { kind: 'storagearray', icon: '💽', name: 'Baie de stockage SSD', code: 'SSA', real: 'Une baie all-flash regroupe des SSD et fournit un stockage rapide aux applications et bases de données.', game: 'Ajoute 180 To de stockage et consomme 2,1 kW.' },
    { kind: 'objectstore', icon: '🗂️', name: 'Nœud stockage objet', code: 'OBJ', real: 'Le stockage objet conserve les données sous forme d’objets et s’étend facilement sur plusieurs nœuds.', game: 'Ajoute 120 To de stockage.' },
    { kind: 'backup', icon: '🧰', name: 'Appliance de sauvegarde', code: 'BKP', real: 'Une appliance de sauvegarde centralise les copies de données et les politiques de restauration.', game: 'Ajoute 80 To de stockage.' },
    { kind: 'fc-switch', icon: '🔀', name: 'Switch Fibre Channel', code: 'FC', real: 'Un commutateur Fibre Channel relie les serveurs aux baies de stockage dans un réseau SAN dédié.', game: 'Switch réseau spécialisé avec 32 ports.' },
    { kind: 'core-router', icon: '🌐', name: 'Routeur de cœur', code: 'CR', real: 'Le routeur de cœur assure le transit du trafic entre les grands segments du réseau du datacenter.', game: 'Routeur avancé avec 24 ports.' },
    { kind: 'ng-firewall', icon: '🛡️', name: 'Pare-feu nouvelle génération', code: 'NGF', real: 'Un NGFW combine filtrage réseau et inspection plus avancée des flux.', game: 'Équipement de sécurité avec 8 ports.' },
    { kind: 'hw-lb', icon: '⚖️', name: 'Load balancer matériel', code: 'HWB', real: 'Un répartiteur matériel distribue les connexions entre plusieurs serveurs pour répartir la charge.', game: 'Équipement réseau dédié à la répartition des connexions.' },
    { kind: 'ddos', icon: '🚧', name: 'Protection anti-DDoS', code: 'DDO', real: 'Une appliance anti-DDoS détecte et filtre les volumes de trafic anormaux avant qu’ils n’atteignent les services.', game: 'Ajoute une appliance de protection au datacenter.' },
    { kind: 'kvm', icon: '🖱️', name: 'Switch KVM sur IP', code: 'KVM', real: 'Un KVM sur IP permet aux administrateurs d’accéder à la console vidéo, au clavier et à la souris des serveurs à distance.', game: 'Permet de représenter l’administration hors bande.' },
    { kind: 'console', icon: '🎛️', name: 'Serveur de console série', code: 'CON', real: 'Un serveur de console agrège les ports série des équipements pour les administrer même si le réseau principal est indisponible.', game: 'Ajoute 16 accès console dans la simulation.' },
    { kind: 'patch-copper', icon: '🧷', name: 'Panneau de brassage cuivre', code: 'PCU', real: 'Un panneau de brassage termine et organise les câbles Ethernet en baie. Il ne commute pas les paquets.', game: 'Équipement passif de câblage, sans consommation électrique.' },
    { kind: 'patch-fiber', icon: '🧵', name: 'Panneau de brassage fibre', code: 'PFO', real: 'Un panneau optique organise les fibres et facilite les raccordements entre équipements.', game: 'Équipement passif, sans consommation électrique.' },
    { kind: 'transceiver', icon: '✨', name: 'Châssis optique SFP', code: 'SFP', real: 'Les modules SFP et leurs châssis fournissent des interfaces optiques ou cuivre pour les équipements réseau.', game: 'Ajoute des interfaces réseau dans la simulation.' },
    { kind: 'pdu3p', icon: '🔌', name: 'PDU triphasée mesurée', code: 'P3P', real: 'Une PDU triphasée distribue l’alimentation sur plusieurs phases et peut mesurer les charges électriques.', game: 'Ajoute 12 kW de puissance disponible et consomme 0,2 kW.' },
    { kind: 'ats', icon: '🔁', name: 'Inverseur de source ATS', code: 'ATS', real: 'Un ATS transfère automatiquement une charge entre deux sources électriques selon leur disponibilité.', game: 'Ajoute 4 kW à la capacité électrique simulée.' },
    { kind: 'upsmod', icon: '🔋', name: 'Onduleur modulaire', code: 'UMD', real: 'Un onduleur modulaire assemble plusieurs modules de puissance pour adapter la capacité et faciliter la maintenance.', game: 'Onduleur avancé. Les scénarios de coupure ne sont pas encore simulés.' },
    { kind: 'battery', icon: '🔋', name: 'Armoire batteries', code: 'BAT', real: 'Une armoire batteries stocke l’énergie utilisée par les onduleurs pendant une coupure électrique.', game: 'Réserve énergétique représentée dans l’infrastructure, sans mécanique de coupure.' },
    { kind: 'crah', icon: '🌬️', name: 'Unité CRAH', code: 'CRH', real: 'Une unité CRAH fait circuler l’air dans la salle et utilise généralement de l’eau glacée pour évacuer la chaleur.', game: 'Ajoute 28 points de refroidissement.' },
    { kind: 'inrow', icon: '❄️', name: 'Refroidissement In-Row', code: 'INR', real: 'Le refroidissement In-Row place les unités de traitement d’air au plus près des rangées de baies.', game: 'Ajoute 25 points de refroidissement.' },
    { kind: 'liquid', icon: '💧', name: 'Unité de refroidissement liquide', code: 'LQD', real: 'Le refroidissement liquide transporte la chaleur depuis les processeurs ou les racks vers un échangeur.', game: 'Ajoute 42 points de refroidissement et consomme de l’eau simulée.' },
    { kind: 'cdu', icon: '🧊', name: 'Coolant Distribution Unit (CDU)', code: 'CDU', real: 'Une CDU régule et distribue le liquide de refroidissement entre les circuits primaires et secondaires.', game: 'Ajoute 34 points de refroidissement.' },
    { kind: 'leak', icon: '🚨', name: 'Détection de fuite d’eau', code: 'LEK', real: 'Des câbles ou capteurs de fuite détectent la présence d’eau dans les zones sensibles du datacenter.', game: 'Ajoute un capteur de supervision à faible consommation.' }
  ];

  const services = [
    { id: 'web', name: 'Web Starter', price: 18, capacity: 3, need: 1, desc: 'Petit site vitrine · 1 vCPU · 10 Go SSD' },
    { id: 'webpro', name: 'Web Business', price: 39, capacity: 2, need: 1, desc: 'Site professionnel · sauvegardes incluses' },
    { id: 'vps', name: 'VPS Cloud', price: 65, capacity: 2, need: 1, desc: 'Serveur virtuel · ressources garanties' },
    { id: 'game', name: 'Game Server', price: 89, capacity: 2, need: 1, desc: 'Hébergement de serveurs de jeux' },
    { id: 'storage', name: 'Cloud Storage', price: 25, capacity: 4, need: 1, desc: 'Stockage distant et sauvegardes' }
  ];

  const upgrades = [
    { id: 'marketing', name: 'Publicité ciblée', cost: 900, desc: 'Attire davantage de prospects chaque mois.' },
    { id: 'fiber', name: 'Fibre redondante', cost: 1800, desc: 'Améliore la réputation et la capacité commerciale.' },
    { id: 'green', name: 'Refroidissement optimisé', cost: 2200, desc: 'Réduit la consommation d’eau de 25 %.' },
    { id: 'power', name: 'Contrat électrique pro', cost: 1600, desc: 'Réduit le prix du kWh de 15 %.' },
    { id: 'support', name: 'Support 24/7', cost: 1400, desc: 'Améliore la fidélité des clients.' }
  ];

  // Ensure every catalog item has a wiki entry (legacy behavior).
  const wikiNames = new Set(wikiEntries.map((x) => x.name));
  const fmt = (n) => Math.round(n).toLocaleString('fr-FR');
  catalog.forEach((c) => {
    if (!wikiNames.has(c.name)) {
      wikiEntries.push({
        kind: c.kind || c.id,
        icon: c.icon,
        name: c.name,
        code: c.code || c.id.toUpperCase(),
        real: `${c.name} est un équipement utilisé dans les infrastructures informatiques professionnelles. ${c.desc}.`,
        game: `${c.desc}. Coût d'achat : ${fmt(c.cost)} €. Consommation : ${c.power} kW${c.water ? ' et ' + c.water + ' L d’eau par mois' : ''}.`
      });
      wikiNames.add(c.name);
    }
  });

  // Code lisible affiché sur les machines (SRV-001, GPU-004...).
  function equipCode(item) {
    const byCatalog = catalog.find((c) => c.id === (item && item.catalogId))
      || catalog.find((c) => c.name === (item && item.name));
    const fallback = {
      server: 'SRV', switch: 'SWT', router: 'RTR', cooling: 'CLM', ups: 'UPS',
      rack: 'RCK', firewall: 'FWL', generator: 'GEN', nas: 'NAS', pdu: 'PDU',
      chiller: 'CHL', loadbalancer: 'LB', monitor: 'MON', tape: 'LTO'
    };
    const prefix = (byCatalog && byCatalog.code) || fallback[(item && item.kind)] || 'EQP';
    const slot = Number(item && item.slot);
    return `${prefix}-${String((Number.isFinite(slot) ? slot : 0) + 1).padStart(3, '0')}`;
  }

  DCG.catalog = catalog;
  DCG.equipCode = equipCode;
  DCG.wikiEntries = wikiEntries;
  DCG.services = services;
  DCG.upgrades = upgrades;
  DCG.categoryDefaults = categoryDefaults;
})(typeof globalThis !== 'undefined' ? globalThis : window);
