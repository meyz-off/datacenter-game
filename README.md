# DataCenter Simulator 3D

Simulation et gestion de datacenter en 3D, jouable dans le navigateur, installable en **PWA** et packagée pour **Android (APK/AAB)**. Construisez vos salles, installez et câblez vos baies, serveurs, switchs, UPS, CRAC et groupe électrogène, signez des contrats clients, gérez l’électricité, le refroidissement, les pannes, le personnel et la trésorerie — le tout dans une scène 3D interactive (Three.js / WebGL).

## Téléchargements (versions installables)

Les builds sont produits automatiquement par GitHub Actions (onglet **Actions** → dernier workflow → *Artifacts*) :

| Version | Fichier | Installation |
| --- | --- | --- |
| **Android (APK debug)** | `DataCenterSimulator3D-*-debug.apk` | Transférez sur le téléphone puis installez (autoriser les sources inconnues). |
| **Android (APK release)** | `DataCenterSimulator3D-*-release.apk` | APK release signé, installable directement. |
| **Android (AAB)** | `DataCenterSimulator3D-*-release.aab` | Pour Google Play Console (signature Play App Signing). |
| **Web / PWA** | `datacenter-simulator-3d-web-*.zip` | Décompressez et servez le dossier avec `node server/index.js`, ou hébergez `dist/` sur n’importe quel hébergement statique HTTPS. |
| **Windows / Linux / macOS** | `DataCenterSimulator3D-*-win-x64.exe`, `*-linux-x64.AppImage`, `*-linux-amd64.deb`, `*-mac-arm64.dmg`, `*-mac-arm64.zip` | Installateurs desktop autonomes (Electron), voir plus bas. |

> Les tags `v*` créent en plus une **GitHub Release** avec tous les fichiers installables attachés.

### Installation de la PWA (ordinateur, Android, iOS)

Une fois le jeu servi en HTTPS (ou sur `localhost`) : ouvrez-le dans Chrome / Edge / Safari, puis utilisez **Installer l’application** (ou *Ajouter à l’écran d’accueil* sur mobile). Le service worker met l’application en cache pour un fonctionnement hors-ligne ; les sauvegardes restent dans le stockage local de l’appareil.

## Lancer en local

Prérequis : **Node.js ≥ 22.12** (testé avec Node 24).

```bash
npm install
npm run dev          # serveur de développement Vite → http://localhost:5173
```

Build de production + serveur Node (API REST + sauvegarde SQLite) :

```bash
npm run build
npm start            # http://localhost:8787 (données dans ./data)
```

Variables du serveur : `PORT` (défaut `8787`), `HOST` (défaut `0.0.0.0`), `DATA_DIR` (défaut `./data`).

### Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement Vite avec proxy `/api` → `http://localhost:8787`. |
| `npm run build` | Build de production dans `dist/` (base relative, PWA incluse). |
| `npm run preview` | Prévisualisation du build Vite. |
| `npm start` | Serveur Node : fichiers statiques `dist/` + API `/api/save` + SQLite (`data/datacenter.sqlite`). |
| `npm test` | Tests unitaires du moteur de simulation (29 tests). |
| `npm run check` | Vérification statique (syntaxe, imports/exports, cohérence HTML/CSS). |
| `npm run cap:sync` | Build + synchronisation des assets web vers le projet Android Capacitor. |
| `npm run desktop:start` | Ouvre le jeu dans l'application desktop Electron (après `npm ci --prefix desktop`). |
| `npm run desktop:dist` | Construit l'installateur desktop pour le système courant (dossier `desktop/release/`). |

## Jouer

- **Caméra** : glisser pour tourner, molette / pincer pour zoomer, clic droit ou deux doigts pour déplacer ; boutons HUD *Ensemble*, *Dessus*, *Sélection*.
- **Construire** : onglet *Salles* (dimensions, type, coût au m²), onglet *Boutique* (achat → aperçu 3D fantôme au sol ou dans la première baie libre).
  - `R` ou bouton *Pivoter* pour tourner l’aperçu, clic dans la scène ou *Placer* / `Entrée` pour valider, `Échap` / *Annuler* pour annuler.
- **Câbler** : bouton *🔗 Câbler* (inspecteur, onglet Réseau ou HUD) puis cliquez les ports directement dans la scène (marqueurs cyan) ou dans les listes de l’assistant (source → port → cible → port). Types : Ethernet Cat6A, fibre, alimentation, WAN.
- **Gérer** : inspecteur d’équipement (état, specs, alimentation, réparation, rotation, démontage/revendre), élévation de baie 42U cliquable U par U, onglets Électricité (UPS, batteries, groupe électrogène, coupure simulée), Refroidissement, Clients & contrats (SLA, offres), Personnel (techniciens), Finance (journal, historique).
- **Sauvegarde** : automatique toutes les 15 s et après chaque action importante, en `localStorage` et sur le backend (`/api/save`) s’il est joignable. Export / import JSON dans *Paramètres*, réinitialisation de la partie.

## Équilibre & architecture

- `src/game/` — simulation pure, sans DOM, testée sous Node :
  - `catalog.js` : catalogue (salles, équipements, ports, câbles, clients, tarifs, niveaux) ;
  - `state.js` : état initial, actions (construction, placement, câblage, personnel, contrats), normalisation/sauvegarde ;
  - `engine.js` : métriques (énergie, thermique, réseau, finance, SLA), tick de simulation, pannes, usure, réparation ;
  - `index.js` : exports publics.
- `src/three/` — rendu 3D :
  - `scene.js` : `SceneManager` (caméra orbitale, construction, placement fantôme, marqueurs de ports, qualité graphique low/medium/high/ultra, boucle de rendu) ;
  - `world.js`, `models-it.js`, `models-facility.js`, `models.js`, `kit.js` : sol, salles, câbles, modèles 3D par catégorie (baies, serveurs, réseau, électricité, refroidissement), LED/pannes animées, étiquettes CSS2D.
- `src/ui/` — vues HTML (`views.js`), mise à jour DOM (`dom.js`), formatage (`format.js`).
- `src/main.js` — contrôleur : délégation d’actions `data-action`, changements `data-change`, boucle de simulation, câblage, placement, sauvegarde, PWA.
- `server/index.js` — serveur HTTP Node : API REST (`/api/health`, `GET/POST/DELETE /api/save`), stockage SQLite `node:sqlite` (repli fichier JSON), service de `dist/`.
- `public/` — manifest PWA, service worker, icônes.
- `android/` — projet natif Capacitor 9 (Android minSdk 26, Java 21).
- `tests/` — tests `node:test` du catalogue, de l’état, du moteur et des sauvegardes.
- `scripts/check.js` — vérification statique.
- `.github/workflows/` — CI de build et de publication des artefacts.

### API de sauvegarde

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/health` | `{ ok, service, storage: "sqlite"\|"file", time }` |
| `GET` | `/api/save` | `{ ok, save, savedAt }` ou `{ ok, save: null }` |
| `POST`/`PUT` | `/api/save` | Enregistre une sauvegarde (JSON `{ version, app, state }`, validée : salles + équipements). |
| `DELETE` | `/api/save` | Supprime la sauvegarde distante. |

## Android

Le projet Capacitor est déjà généré dans `android/` (`applicationId` : `com.novahost.datacentersim3d`).

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug        # android/app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease      # android/app/build/outputs/apk/release/app-release.apk
./gradlew bundleRelease        # android/app/build/outputs/bundle/release/app-release.aab
```

Prérequis : **JDK 21** et **Android SDK (plateforme 37, outils de build)**.

**Signature** : `android/app/build.gradle` utilise par défaut la clé de développement du dépôt `android/keystore/datacenter-dev.keystore` (mot de passe `datacentersim3d`, alias `datacenter`) pour que chaque APK release soit installable directement. Pour une publication Play Store, définissez les variables d’environnement (ou secrets GitHub) `ANDROID_KEYSTORE_PATH` (fichier décodé depuis `ANDROID_KEYSTORE_BASE64`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` : elles ont priorité.

> Dans l’application Android, le backend distant est en général absent : le jeu utilise le stockage local de l’app (les sauvegardes persistent entre les lancements). L’interface reste entièrement fonctionnelle sans réseau.

## Desktop (Windows, Linux, macOS)

L'application desktop est une coquille **Electron** (`desktop/main.cjs`) qui embarque le build web (`dist/`, copié dans `desktop/web/` par `npm run desktop:prepare`) et le sert depuis un petit serveur HTTP local (aucun accès réseau externe requis). Le jeu fonctionne donc hors-ligne avec le stockage local de l'app.

```bash
npm ci
npm ci --prefix desktop
npm run desktop:start          # lance l'application Electron
npm run desktop:dist           # produit l'installateur pour le système courant dans desktop/release/
```

| Système | Cible | Fichier produit |
| --- | --- | --- |
| Windows | NSIS (x64) | `DataCenterSimulator3D-0.1.0-win-x64.exe` |
| Linux | AppImage / deb (x64) | `DataCenterSimulator3D-0.1.0-linux-x64.AppImage`, `...-linux-amd64.deb` |
| macOS | DMG / zip (arm64) | `DataCenterSimulator3D-0.1.0-mac-arm64.dmg`, `...-mac-arm64.zip` |

> Les installateurs desktop ne sont pas signés (pas de certificat de code Windows/Apple) : Windows SmartScreen peut demander « Informations complémentaires → Exécuter quand même », et macOS un clic droit → « Ouvrir » au premier lancement.

## Intégration continue (GitHub Actions)

- `build.yml` : à chaque push / PR / lancement manuel → tests + vérification + build web (zip portable + PWA), puis build Android (APK debug, APK release signé, AAB) ; artefacts téléchargeables depuis le résumé du run. Sur un tag `v*`, une Release GitHub est créée avec tous les fichiers.
- `desktop.yml` : construit les installateurs desktop Electron pour Windows (NSIS `.exe`), Linux (`.AppImage`, `.deb`) et macOS (`.dmg`, `.zip`), publiés en artefacts (et en Release sur tag `v*`).

## Licence

Projet privé de démonstration — aucun licence open source explicite n’est accordée.
