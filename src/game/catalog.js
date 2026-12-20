// Catalogue complet du jeu : salles, équipements, services, clients, personnel.
// Données pures, sans dépendance au DOM ni à Three.js.

export const GRID = {
  cell: 0.5,          // pas de placement des équipements (m)
  roomStep: 1,        // pas de construction des salles (m)
  wallHeight: 3.2,
  minRoom: 4,
  maxRoom: 16,
  rackUnit: 0.04445,  // 1 U 19 pouces en mètres
  rackInnerWidth: 0.4826
};

export const RATES = {
  electricityPerKwh: 0.19,
  waterPerM3: 3.2,
  rentBase: 420,
  rentPerM2: 3.4,
  rentPerRoom: 130,
  transitBase: 90,
  transitPerMbps: 0.22,
  generatorRefillCost: 380,
  generatorFuelHours: 72,
  hireCost: 1500,
  repairBaseMultiplier: 1,
  sellRefund: 0.4
};

export const ROOM_TYPES = {
  server: {
    key: 'server', name: 'Salle serveurs', icon: '🖥️', costPerM2: 430,
    floorColor: '#1a2433', accent: '#3b82f6', defaultW: 8, defaultD: 6,
    desc: 'Dalles techniques surélevées, allées chaude/froide et câblage structuré.'
  },
  network: {
    key: 'network', name: 'Salle réseau', icon: '🔌', costPerM2: 390,
    floorColor: '#182430', accent: '#22d3ee', defaultW: 6, defaultD: 5,
    desc: 'Local technique pour baies réseau, répartiteurs et arrivées opérateur.'
  },
  power: {
    key: 'power', name: 'Salle électrique', icon: '⚡', costPerM2: 360,
    floorColor: '#2a2418', accent: '#f59e0b', defaultW: 6, defaultD: 5,
    desc: 'Transformateurs, onduleurs, batteries et groupes électrogènes.'
  },
  cooling: {
    key: 'cooling', name: 'Salle de refroidissement', icon: '❄️', costPerM2: 400,
    floorColor: '#15262e', accent: '#38bdf8', defaultW: 6, defaultD: 5,
    desc: 'Centrales de traitement d’air, CDU liquide et collecteurs.'
  },
  office: {
    key: 'office', name: 'Bureau administratif', icon: '💼', costPerM2: 300,
    floorColor: '#252118', accent: '#eab308', defaultW: 6, defaultD: 5,
    desc: 'Espace de gestion d’entreprise : bureaux, écrans et mobilier.'
  },
  storage: {
    key: 'storage', name: 'Salle de stockage', icon: '📦', costPerM2: 260,
    floorColor: '#20222a', accent: '#94a3b8', defaultW: 6, defaultD: 5,
    desc: 'Stockage des pièces détachées, serveurs en réserve et consommables.'
  },
  noc: {
    key: 'noc', name: 'Salle de supervision', icon: '📊', costPerM2: 420,
    floorColor: '#141f2e', accent: '#818cf8', defaultW: 6, defaultD: 5,
    desc: 'Mur d’écrans NOC, pupitres de supervision et monitoring 24/7.'
  }
};

function makePorts(groups) {
  const ports = [];
  for (const [type, count, label] of groups) {
    for (let i = 1; i <= count; i++) {
      ports.push({ id: `${type}-${i}`, type, label: `${label} ${i}` });
    }
  }
  return ports;
}

export const PORT_LABELS = { rj45: 'RJ45', sfp: 'SFP+', wan: 'WAN' };
export const CABLE_TYPES = {
  ethernet: { name: 'Ethernet Cat6A', color: '#38bdf8', glow: '#7dd3fc', radius: 0.013 },
  fiber: { name: 'Fibre optique OM4', color: '#facc15', glow: '#fef08a', radius: 0.0105 },
  wan: { name: 'Liaison WAN opérateur', color: '#fb923c', glow: '#fdba74', radius: 0.015 }
};

const rawCatalog = [
  // ------------------------------------------------------------------ Baies
  {
    id: 'rack_22', name: 'Baie 22U', short: 'Baie 22U', category: 'rack', kind: 'rack',
    price: 520, level: 1, mount: 'floor', w: 0.8, d: 1.05, h: 22 * GRID.rackUnit + 0.16,
    capacityU: 22, powerKw: 0.07, heatRatio: 0.9, durability: null,
    desc: 'Baie 19" compacte à portes avant/arrière, rails de montage et ventilation.'
  },
  {
    id: 'rack_32', name: 'Baie 32U', short: 'Baie 32U', category: 'rack', kind: 'rack',
    price: 690, level: 1, mount: 'floor', w: 0.8, d: 1.05, h: 32 * GRID.rackUnit + 0.16,
    capacityU: 32, powerKw: 0.08, heatRatio: 0.9, durability: null,
    desc: 'Baie 19" intermédiaire pour serveurs et équipements réseau.'
  },
  {
    id: 'rack_42', name: 'Baie 42U', short: 'Baie 42U', category: 'rack', kind: 'rack',
    price: 920, level: 1, mount: 'floor', w: 0.8, d: 1.05, h: 42 * GRID.rackUnit + 0.16,
    capacityU: 42, powerKw: 0.09, heatRatio: 0.9, durability: null,
    desc: 'Baie standard 42U avec montants gradués, toit ventilé et passe-câbles.'
  },
  {
    id: 'rack_47', name: 'Baie 47U', short: 'Baie 47U', category: 'rack', kind: 'rack',
    price: 1250, level: 3, mount: 'floor', w: 0.8, d: 1.1, h: 47 * GRID.rackUnit + 0.16,
    capacityU: 47, powerKw: 0.10, heatRatio: 0.9, durability: null,
    desc: 'Grande baie haute densité pour les infrastructures critiques.'
  },

  // ---------------------------------------------------------------- Serveurs
  {
    id: 'srv_1u', name: 'Serveur 1U Edge E1', short: 'Edge E1 1U', category: 'server', kind: 'server',
    price: 1900, level: 1, mount: 'rack', u: 1, w: 0.4826, d: 0.76, h: 1 * GRID.rackUnit,
    powerKw: 0.32, heatRatio: 1.0, capacity: 12, throughputMbps: 1000, durability: 100,
    specs: { cpu: 'Intel Xeon E-2434 · 4c/8t', ram: '32 Go DDR5 ECC', storage: '2 × 960 Go NVMe RAID1', net: '2 × 1 GbE RJ45' },
    ports: makePorts([['rj45', 2, 'ETH']]), accent: '#38bdf8',
    desc: 'Serveur 1U polyvalent pour hébergement web, DNS et petites applications.'
  },
  {
    id: 'srv_2u', name: 'Serveur 2U Pro P2', short: 'Pro P2 2U', category: 'server', kind: 'server',
    price: 3400, level: 1, mount: 'rack', u: 2, w: 0.4826, d: 0.78, h: 2 * GRID.rackUnit,
    powerKw: 0.56, heatRatio: 1.0, capacity: 26, throughputMbps: 2000, durability: 100,
    specs: { cpu: '2 × Xeon Silver 4410Y · 24c', ram: '128 Go DDR5 ECC', storage: '4 × 1,92 To NVMe RAID10', net: '2 × 10 GbE / 2 × 1 GbE' },
    ports: makePorts([['rj45', 2, 'ETH'], ['sfp', 2, 'SFP']]), accent: '#22d3ee',
    desc: 'Serveur 2U équilibré pour VPS, bases de données et applications métier.'
  },
  {
    id: 'srv_4u', name: 'Serveur 4U Scale S4', short: 'Scale S4 4U', category: 'server', kind: 'server',
    price: 5600, level: 2, mount: 'rack', u: 4, w: 0.4826, d: 0.80, h: 4 * GRID.rackUnit,
    powerKw: 0.82, heatRatio: 1.0, capacity: 44, throughputMbps: 4000, durability: 100,
    specs: { cpu: '2 × EPYC 9354P · 64c', ram: '384 Go DDR5 ECC', storage: '8 × 3,84 To NVMe', net: '2 × 25 GbE SFP28' },
    ports: makePorts([['sfp', 2, 'SFP'], ['rj45', 1, 'IPMI']]), accent: '#a78bfa',
    desc: 'Serveur 4U grande capacité pour virtualisation et charges lourdes.'
  },
  {
    id: 'srv_tower', name: 'Serveur Tour T1', short: 'Tour T1', category: 'server', kind: 'server',
    price: 1350, level: 1, mount: 'floor', powerKw: 0.28, heatRatio: 1.0, capacity: 9, throughputMbps: 1000, durability: 100,
    w: 0.32, d: 0.55, h: 0.62,
    specs: { cpu: 'Ryzen 7 Pro · 8c/16t', ram: '64 Go DDR5', storage: '2 × 2 To SSD', net: '2 × 1 GbE RJ45' },
    ports: makePorts([['rj45', 2, 'LAN']]), accent: '#60a5fa',
    desc: 'Serveur tour économique, installable à même le sol sans baie.'
  },
  {
    id: 'nas_2u', name: 'Stockage 2U NAS N2', short: 'NAS N2 2U', category: 'server', kind: 'server',
    price: 4700, level: 1, mount: 'rack', u: 2, w: 0.4826, d: 0.80, h: 2 * GRID.rackUnit,
    powerKw: 0.44, heatRatio: 1.0, capacity: 18, storageTb: 32, throughputMbps: 2000, durability: 100,
    specs: { cpu: 'Xeon D · 8c', ram: '64 Go ECC', storage: '8 × 4 To HDD + 2 To cache NVMe', net: '2 × 10 GbE SFP+' },
    ports: makePorts([['sfp', 2, 'SFP'], ['rj45', 1, 'MGMT']]), accent: '#34d399',
    desc: 'Serveur de stockage 2U pour sauvegardes, cloud et bases de données.'
  },
  {
    id: 'gpu_4u', name: 'Serveur GPU 4U Tensor G4', short: 'Tensor G4', category: 'server', kind: 'server',
    price: 14200, level: 3, mount: 'rack', u: 4, w: 0.4826, d: 0.84, h: 4 * GRID.rackUnit,
    powerKw: 1.25, heatRatio: 1.3, capacity: 96, throughputMbps: 4000, durability: 100,
    specs: { cpu: 'EPYC 9354 · 32c', ram: '512 Go DDR5', storage: '4 × 3,84 To NVMe', gpu: '4 × GPU 70 Go', net: '2 × 25 GbE SFP28' },
    ports: makePorts([['sfp', 2, 'SFP']]), accent: '#f472b6',
    desc: 'Serveur GPU haute performance pour IA, rendu et calcul. Forte chaleur.'
  },
  {
    id: 'dense_2u', name: 'Haute densité 2U Dense D2', short: 'Dense D2', category: 'server', kind: 'server',
    price: 11200, level: 4, mount: 'rack', u: 2, w: 0.4826, d: 0.82, h: 2 * GRID.rackUnit,
    powerKw: 1.10, heatRatio: 1.25, capacity: 76, throughputMbps: 4000, durability: 100,
    specs: { cpu: '2 × Xeon 6767P · 128c', ram: '768 Go DDR5', storage: '6 × 7,68 To NVMe', net: '2 × 25 GbE SFP28' },
    ports: makePorts([['sfp', 2, 'SFP']]), accent: '#fb7185',
    desc: 'Serveur 2U haute densité : beaucoup de capacité dans peu d’unités.'
  },

  // ------------------------------------------------------------------ Réseau
  {
    id: 'patch_24', name: 'Panneau de brassage 24 ports', short: 'Brassage 24p', category: 'network', kind: 'patch',
    price: 190, level: 1, mount: 'rack', u: 1, w: 0.4826, d: 0.16, h: 1 * GRID.rackUnit,
    powerKw: 0.01, heatRatio: 0.3, durability: 100, throughputMbps: 0,
    ports: makePorts([['rj45', 24, 'P']]), accent: '#94a3b8',
    desc: 'Panneau passif 24 ports RJ45 : organise le câblage et prolonge les liaisons.'
  },
  {
    id: 'sw_8', name: 'Switch 8 ports Ethernet', short: 'Switch 8p', category: 'network', kind: 'switch',
    price: 390, level: 1, mount: 'rack', u: 1, w: 0.4826, d: 0.26, h: 1 * GRID.rackUnit,
    powerKw: 0.04, heatRatio: 0.8, durability: 100, throughputMbps: 4000,
    ports: makePorts([['rj45', 8, 'E']]), accent: '#22d3ee',
    desc: 'Switch L2 8 ports pour interconnecter serveurs et équipements réseau.'
  },
  {
    id: 'sw_24', name: 'Switch 24 ports + 2 SFP', short: 'Switch 24p', category: 'network', kind: 'switch',
    price: 1350, level: 2, mount: 'rack', u: 1, w: 0.4826, d: 0.30, h: 1 * GRID.rackUnit,
    powerKw: 0.07, heatRatio: 0.8, durability: 100, throughputMbps: 12000,
    ports: makePorts([['rj45', 24, 'E'], ['sfp', 2, 'SFP']]), accent: '#06b6d4',
    desc: 'Switch 24 ports cuivre et 2 uplinks fibre pour la distribution d’étage.'
  },
  {
    id: 'sw_core', name: 'Switch cœur 16 SFP+ / 8 RJ45', short: 'Switch cœur', category: 'network', kind: 'switch',
    price: 4900, level: 3, mount: 'rack', u: 1, w: 0.4826, d: 0.42, h: 1 * GRID.rackUnit,
    powerKw: 0.12, heatRatio: 0.85, durability: 100, throughputMbps: 40000,
    ports: makePorts([['sfp', 16, 'SFP'], ['rj45', 8, 'E']]), accent: '#818cf8',
    desc: 'Switch cœur 40 Gbps pour les infrastructures multi-salles.'
  },
  {
    id: 'rt_soho', name: 'Routeur edge 4 LAN / 1 WAN', short: 'Routeur edge', category: 'network', kind: 'router',
    price: 720, level: 1, mount: 'rack', u: 1, w: 0.4826, d: 0.26, h: 1 * GRID.rackUnit,
    powerKw: 0.035, heatRatio: 0.8, durability: 100, throughputMbps: 1000,
    ports: makePorts([['rj45', 4, 'LAN'], ['wan', 1, 'WAN']]), accent: '#f59e0b',
    desc: 'Routeur d’accès : relie le réseau local à l’arrivée fibre de l’opérateur.'
  },
  {
    id: 'rt_pro', name: 'Routeur professionnel 8 LAN / 2 SFP', short: 'Routeur pro', category: 'network', kind: 'router',
    price: 2800, level: 2, mount: 'rack', u: 1, w: 0.4826, d: 0.36, h: 1 * GRID.rackUnit,
    powerKw: 0.065, heatRatio: 0.8, durability: 100, throughputMbps: 5000,
    ports: makePorts([['rj45', 8, 'LAN'], ['sfp', 2, 'SFP'], ['wan', 1, 'WAN']]), accent: '#fbbf24',
    desc: 'Routeur 5 Gbps avec ports fibre pour les contrats professionnels.'
  },
  {
    id: 'fw_edge', name: 'Pare-feu edge 3 LAN / 1 WAN', short: 'Pare-feu edge', category: 'network', kind: 'firewall',
    price: 1900, level: 1, mount: 'rack', u: 1, w: 0.4826, d: 0.30, h: 1 * GRID.rackUnit,
    powerKw: 0.05, heatRatio: 0.8, durability: 100, throughputMbps: 3000,
    ports: makePorts([['rj45', 3, 'LAN'], ['wan', 1, 'WAN']]), accent: '#ef4444',
    desc: 'Pare-feu filtrant : sécurise la périphérie entre l’opérateur et le LAN.'
  },
  {
    id: 'fw_ngfw', name: 'Pare-feu NGFW 6 LAN / 2 SFP', short: 'NGFW', category: 'network', kind: 'firewall',
    price: 5600, level: 3, mount: 'rack', u: 1, w: 0.4826, d: 0.40, h: 1 * GRID.rackUnit,
    powerKw: 0.09, heatRatio: 0.85, durability: 100, throughputMbps: 10000,
    ports: makePorts([['rj45', 6, 'LAN'], ['sfp', 2, 'SFP'], ['wan', 1, 'WAN']]), accent: '#f87171',
    desc: 'Pare-feu nouvelle génération 10 Gbps pour les sites critiques.'
  },

  // --------------------------------------------------------------- Électricité
  {
    id: 'pdu_1u', name: 'PDU rack 1U 7,4 kW', short: 'PDU 1U', category: 'power', kind: 'pdu',
    price: 320, level: 1, mount: 'rack', u: 1, w: 0.4826, d: 0.14, h: 1 * GRID.rackUnit,
    powerKw: 0.02, heatRatio: 0.9, durability: 100, pduKw: 7.4, accent: '#f97316',
    desc: 'PDU rackmounted : alimente les équipements de la baie et ajoute 7,4 kW de circuit.'
  },
  {
    id: 'grid_entry', name: 'Arrivée électrique 10 kW', short: 'Arrivée 10 kW', category: 'power', kind: 'grid',
    price: 1400, level: 2, mount: 'floor', w: 0.8, d: 0.45, h: 1.25,
    powerKw: 0.01, heatRatio: 0.3, durability: 100, supplyKw: 10, accent: '#eab308',
    desc: 'Deuxième raccordement au réseau public : +10 kW de puissance souscrite.'
  },
  {
    id: 'transformer', name: 'Transformateur sec 16 kW', short: 'Transformateur', category: 'power', kind: 'transformer',
    price: 4800, level: 2, mount: 'floor', w: 1.2, d: 0.8, h: 1.6,
    powerKw: 0.04, heatRatio: 1.0, durability: 100, supplyKw: 16, accent: '#facc15',
    desc: 'Transformateur de puissance : +16 kW pour alimenter baies et refroidissement.'
  },
  {
    id: 'ups', name: 'Onduleur UPS 6 kW · 1,2 kWh', short: 'UPS 6 kW', category: 'power', kind: 'ups',
    price: 3200, level: 1, mount: 'floor', w: 0.65, d: 0.85, h: 1.45,
    powerKw: 0.06, heatRatio: 1.0, durability: 100, supplyKw: 4.8, batteryKwh: 1.2, accent: '#a3e635',
    desc: 'Onduleur en ligne : prend le relais lors d’une coupure et lisse la tension.'
  },
  {
    id: 'battery', name: 'Armoire batteries 2,4 kWh', short: 'Batteries', category: 'power', kind: 'battery',
    price: 1900, level: 1, mount: 'floor', w: 0.6, d: 0.8, h: 1.75,
    powerKw: 0.02, heatRatio: 0.6, durability: 100, batteryKwh: 2.4, accent: '#84cc16',
    desc: 'Extension d’autonomie pour les onduleurs : +2,4 kWh stockés.'
  },
  {
    id: 'generator', name: 'Groupe électrogène 18 kW', short: 'Générateur', category: 'power', kind: 'generator',
    price: 8200, level: 2, mount: 'floor', w: 2.1, d: 1.0, h: 1.55,
    powerKw: 0.05, heatRatio: 1.4, durability: 100, supplyKw: 18, accent: '#f97316',
    desc: 'Groupe diesel 18 kW : démarre automatiquement en cas de coupure secteur.'
  },

  // ------------------------------------------------------------- Refroidissement
  {
    id: 'crac_8', name: 'Climatisation de précision 8 kW', short: 'CRAC 8 kW', category: 'cooling', kind: 'crac',
    price: 3400, level: 1, mount: 'floor', w: 1.1, d: 0.78, h: 2.05,
    powerKw: 2.1, heatRatio: 0.12, durability: 100, coolingKw: 8, accent: '#38bdf8',
    desc: 'Unité CRAC soufflant froid en allée froide. Consomme 2,1 kW à pleine charge.'
  },
  {
    id: 'crac_15', name: 'Climatisation de précision 15 kW', short: 'CRAC 15 kW', category: 'cooling', kind: 'crac',
    price: 6400, level: 3, mount: 'floor', w: 1.2, d: 0.82, h: 2.1,
    powerKw: 3.7, heatRatio: 0.12, durability: 100, coolingKw: 15, accent: '#0ea5e9',
    desc: 'Grande capacité 15 kW pour les salles denses en serveurs GPU.'
  },
  {
    id: 'cdu_20', name: 'Refroidissement liquide CDU 20 kW', short: 'CDU liquide', category: 'cooling', kind: 'liquid',
    price: 10400, level: 3, mount: 'floor', w: 0.9, d: 0.85, h: 1.85,
    powerKw: 3.4, heatRatio: 0.1, durability: 100, coolingKw: 20, liquid: true, accent: '#22d3ee',
    desc: 'Distribution de liquide caloporteur 20 kW : idéale pour les serveurs GPU et haute densité.'
  },
  {
    id: 'vent_3', name: 'Ventilation / extraction 3 kW', short: 'Ventilation', category: 'cooling', kind: 'vent',
    price: 900, level: 1, mount: 'floor', w: 0.7, d: 0.45, h: 1.15,
    powerKw: 0.25, heatRatio: 0.2, durability: 100, coolingKw: 3, accent: '#7dd3fc',
    desc: 'Renouvelle l’air de la salle : brasse jusqu’à 3 kW de chaleur supplémentaire.'
  },
  {
    id: 'sensor_temp', name: 'Capteur thermique & humidité', short: 'Capteur', category: 'cooling', kind: 'sensor',
    price: 140, level: 1, mount: 'floor', w: 0.18, d: 0.18, h: 0.55,
    powerKw: 0.004, heatRatio: 0.2, durability: 100, accent: '#a5f3fc',
    desc: 'Capteur connecté : nécessaire à la supervision d’une salle sans climatisation.'
  },

  // ------------------------------------------------------------- Infrastructure
  {
    id: 'wan_uplink', name: 'Arrivée fibre opérateur 1 Gb/s', short: 'Arrivée FAI', category: 'infra', kind: 'wan',
    price: 480, level: 1, mount: 'floor', w: 0.36, d: 0.26, h: 0.72,
    powerKw: 0.015, heatRatio: 0.5, durability: 100, bandwidthMbps: 1000,
    ports: makePorts([['wan', 1, 'WAN']]), accent: '#fb923c',
    desc: 'Boîtier de raccordement opérateur : point d’entrée d’Internet. Se relie au port WAN d’un routeur ou pare-feu.'
  }
];

export const CATALOG = rawCatalog.map((item) => Object.freeze({
  ...item,
  ports: item.ports ? item.ports.map((p) => Object.freeze({ ...p })) : [],
  specs: item.specs ? Object.freeze({ ...item.specs }) : undefined
}));

export const CATALOG_BY_ID = Object.freeze(Object.fromEntries(CATALOG.map((c) => [c.id, c])));

export const CATEGORIES = [
  { id: 'rack', name: 'Baies', icon: '🗄️' },
  { id: 'server', name: 'Serveurs', icon: '🖥️' },
  { id: 'network', name: 'Réseau', icon: '🔌' },
  { id: 'power', name: 'Électricité', icon: '⚡' },
  { id: 'cooling', name: 'Refroidissement', icon: '❄️' },
  { id: 'infra', name: 'Infrastructure', icon: '🌐' }
];

export const SERVICES = {
  web: { id: 'web', name: 'Hébergement web', icon: '🌐', capBase: 2, bandwidth: 40, ratePerCap: 42, duration: [3, 6] },
  vps: { id: 'vps', name: 'VPS', icon: '🧩', capBase: 3, bandwidth: 80, ratePerCap: 58, duration: [3, 8] },
  dedicated: { id: 'dedicated', name: 'Serveur dédié', icon: '🖥️', capBase: 6, bandwidth: 120, ratePerCap: 72, duration: [4, 12] },
  minecraft: { id: 'minecraft', name: 'Hébergement Minecraft', icon: '🎮', capBase: 3, bandwidth: 70, ratePerCap: 64, duration: [3, 8] },
  database: { id: 'database', name: 'Bases de données', icon: '🗃️', capBase: 4, bandwidth: 60, ratePerCap: 76, duration: [4, 12] },
  cloud: { id: 'cloud', name: 'Stockage cloud', icon: '☁️', capBase: 4, bandwidth: 150, ratePerCap: 48, duration: [6, 12] }
};

export const CLIENT_TIERS = [
  {
    id: 'individual', name: 'Particulier', icon: '👤', level: 1, reputation: 0, weight: 34,
    capRange: [1, 3], bandwidthRange: [30, 80], pricePerCap: [42, 68], uptime: 95, duration: [2, 5],
    names: ['Léa Martin', 'Tom Bernard', 'Inès Dubois', 'Hugo Petit', 'Camille Roux', 'Nathan Moreau', 'Chloé Simon']
  },
  {
    id: 'smb', name: 'PME', icon: '🏢', level: 1, reputation: 8, weight: 28,
    capRange: [3, 8], bandwidthRange: [80, 220], pricePerCap: [62, 92], uptime: 97, duration: [3, 7],
    names: ['Atelier Nova', 'Cabinet Lumen', 'Boulangerie du Port', 'Studio Kite', 'Garage Volta', 'Librairie Ozone', 'Clinique Avel']
  },
  {
    id: 'gaming', name: 'Hébergeur de jeux', icon: '🎮', level: 2, reputation: 22, weight: 18,
    capRange: [6, 14], bandwidthRange: [120, 320], pricePerCap: [82, 118], uptime: 98.5, duration: [3, 9],
    names: ['PixelForge Games', 'Nebula MC', 'Arena Cloud', 'Rift Servers', 'Kubiko Play', 'BlockHaven']
  },
  {
    id: 'enterprise', name: 'Entreprise', icon: '🏦', level: 3, reputation: 38, weight: 12,
    capRange: [10, 22], bandwidthRange: [200, 520], pricePerCap: [105, 150], uptime: 99, duration: [6, 12],
    names: ['FinAxis Group', 'MediCore Santé', 'LogiTrans Europe', 'AeroData Systems', 'Banque Riviera', 'Indus+']
  },
  {
    id: 'international', name: 'Entreprise internationale', icon: '🌍', level: 5, reputation: 58, weight: 8,
    capRange: [20, 42], bandwidthRange: [450, 900], pricePerCap: [135, 195], uptime: 99.5, duration: [9, 12],
    names: ['Orbital Cloud Inc.', 'Helios Data Corp.', 'Nordic Compute AB', 'Pacific Edge Ltd.', 'Atlas Streaming SA']
  }
];

export const STAFF_ROLES = {
  technician: { id: 'technician', name: 'Technicien de maintenance', icon: '🧰', salary: 1900, desc: 'Diagnostique et répare automatiquement les équipements en panne.' }
};

export const TECH_NAMES = ['Karim D.', 'Élodie R.', 'Marc T.', 'Sofia L.', 'Yanis B.', 'Nina V.', 'Paul G.', 'Awa S.'];

export const SERVICE_LIST = Object.values(SERVICES);
export const TIER_BY_ID = Object.fromEntries(CLIENT_TIERS.map((t) => [t.id, t]));

export function getCatalogItem(id) {
  return CATALOG_BY_ID[id] || null;
}

export function levelFromXp(xp) {
  const value = Math.max(0, Number(xp) || 0);
  return Math.min(20, Math.floor(Math.sqrt(value / 180)) + 1);
}

export function xpForLevel(level) {
  const l = Math.max(1, Number(level) || 1);
  return (l - 1) * (l - 1) * 180;
}

export function repairCostFor(eq) {
  const c = CATALOG_BY_ID[eq.catalogId];
  if (!c) return 100;
  let base = 130;
  if (c.category === 'server') base = 190 + Math.round((c.price || 0) * 0.035);
  else if (c.category === 'network') base = 95;
  else if (c.category === 'power') base = c.kind === 'ups' || c.kind === 'generator' ? 380 : 160;
  else if (c.category === 'cooling') base = c.kind === 'sensor' ? 40 : 260;
  else if (c.category === 'rack') base = 70;
  return Math.round(base * (1 + (100 - (eq.durability ?? 100)) / 260) * RATES.repairBaseMultiplier);
}
