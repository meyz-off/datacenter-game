# DataCenter Game

Jeu de gestion de datacenter jouable sur le **web**, sur **Android** (APK WebView) et sur **desktop** (Windows/Linux via Electron). Les comptes, sauvegardes et le classement restent centralisés sur l’API du site : `https://datacenter-game.falix.org`.

- Site : https://datacenter-game.falix.org
- Dépôt : https://github.com/meyz-off/datacenter-game
- Releases : https://github.com/meyz-off/datacenter-game/releases
- Bêta publique lancée le 16 décembre 2026 à 15 h (heure de France)

## Fonctionnalités

- Interface en français, navigation par onglets (Datacenter, Réseau visuel, Clients & services, Finances, Classement, Tutoriel, Mises à jour, Wiki).
- Tutoriel en 6 étapes, accessible via l’onglet « Tutoriel ».
- Compte, sauvegardes et classement centralisés sur l’API du site.
- Mêmes 43 équipements, mêmes fonctionnalités que les versions précédentes.

## Architecture du client

Le même jeu est utilisé partout. Les fichiers à la racine sont la source de vérité ; ils sont copiés dans `desktop/public/` et dans les `assets/` de l’APK.

| Fichier | Rôle |
| --- | --- |
| `index.html` | Structure de l’interface, ordre de chargement des scripts |
| `style.css` | Styles, thème Noël, calendrier de l’avent |
| `config.js` | Configuration `DCT_CONFIG.API_BASE` pour l’APK et le desktop |
| `game.js` | Contrôleur : comptes, événements, sauvegarde, actions joueur |
| `js/catalog.js` | 43 équipements, Wiki, offres et améliorations |
| `js/network.js` | Câblage, ports, connectivité jusqu’au routeur, capacité en ligne |
| `js/economy.js` | Électricité, eau, puissance, stockage, factures, revenus |
| `js/realtime.js` | Temps réel IRL, mois calendaire, paye 100 % / 50 % hors-ligne (max 24 h) |
| `js/state.js` | Durabilité, normalisation et migration des sauvegardes |
| `js/accounts.js` | API distante, jeton de session, base d’URL configurable |
| `js/utils.js` | Formatage, recherche, identifiants |
| `js/engine.js` | Agrégateur de compatibilité (`DCG.engine.*`) |
| `js/ui.js` | Rendu de l’interface (DOM), séparé de la logique de jeu |

Ordre de chargement : `config.js` → `utils` → `catalog` → `state` → `network` → `economy` → `realtime` → `engine` → `accounts` → `ui` → `game.js`.

## Configuration `API_BASE`

`API_BASE` est la base d’URL utilisée par toutes les requêtes `/api/...` :

- **Web** : `''` (même origine que le site). Le bundle généré par `npm run build` contient cette valeur.
- **APK et desktop** : `https://datacenter-game.falix.org` (voir `config.js` et `desktop/public/config.js`).
- **Développement** : `npm start` sert une API locale intégrée et génère automatiquement `API_BASE: ''`. Pour tester l’API de production depuis le serveur local : `DCT_API_BASE=https://datacenter-game.falix.org npm start`.

La valeur est lue dans `js/accounts.js` via `window.DCT_CONFIG.API_BASE`. Aucune clé ni secret n’est embarqué dans le client.

## Développement local

Node.js 18 ou plus récent, aucune dépendance à installer à la racine.

```bash
npm ci            # installe les dépendances depuis package-lock.json
npm start         # http://localhost:8080 + API locale de développement
npm test          # tests unitaires ciblés (node:test)
npm run check     # vérifie modules, sécurité Electron et workflow
npm run build     # génère dist/web (bundle web reproductible)
```

Le serveur de développement stocke les comptes de test dans `.dev-data.json` (ignoré par Git). Il ne remplace pas l’API de production : il sert uniquement à développer l’interface.

Pour le desktop :

```bash
npm --prefix desktop ci
npm --prefix desktop start
npm --prefix desktop run dist   # construit les binaires dans desktop/dist/
```

## Tests

Les tests couvrent : consommation électrique, consommation d’eau, capacité client, connectivité et ports, durabilité/états des machines, migration des anciennes sauvegardes. Ils utilisent les vrais modules du jeu chargés dans Node, sans dépendance externe.

Un contrôle de non-régression supplémentaire a comparé les 10 fonctions de rendu sur 6 écrans (60 rendus) entre l’ancien `game.js` et la version modulaire : aucun HTML modifié. Il a aussi mis en évidence un bug préexistant (`esc` non défini dans `renderFinance` quand un événement mensuel était affiché), désormais corrigé dans `js/ui.js`.

## Compatibilité et sauvegardes

- Les anciennes sauvegardes restent chargeables : `js/state.js` remplit les champs absents, remplace les tableaux invalides, borne la durabilité entre 0 et 100 et réinitialise le calendrier de l’avent lors d’un changement d’année. Les champs inconnus sont conservés.
- Les **43 équipements**, les marchés, les événements mensuels et le classement sont inchangés.
- Web, APK et desktop partagent les mêmes fichiers de jeu. Seule la configuration `API_BASE` diffère.

## Sécurité Electron

- `webSecurity` est activé (plus de `webSecurity: false`).
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- Aucune navigation externe arbitraire : seuls `github.com/meyz-off/datacenter-game` et `datacenter-game.falix.org` peuvent être ouverts, via le navigateur du système. Les appels API et les fichiers locaux continuent de fonctionner (CORS côté serveur).

## Builds et releases

Deux workflows sont disponibles :

- `.github/workflows/build-desktop.yml` : vérification continue sur `master` (tests, contrôles statiques, bundle Web et builds desktop).
- `.github/workflows/publish-release.yml` : pipeline de publication multiplateforme déclenché depuis **Actions → Build and publish multiplatform release → Run workflow**.

Le pipeline de release :
1. vérifie que le tag demandé correspond exactement à `desktop/package.json` ;
2. exécute `npm test`, `npm run check` et `npm run build` ;
3. génère l'archive Web ;
4. synchronise le client partagé puis construit Windows (installateur et version portable) et Linux (AppImage et archive tar.gz) ;
5. prépare et compile l'APK Android ;
6. publie tous les fichiers dans une seule GitHub Release, uniquement si chaque plateforme a produit ses artefacts.

### Fichiers joints à chaque release

| Plateforme | Fichiers |
| --- | --- |
| Android | `DataCenterGame.apk` |
| Windows | Installateur `.exe` et version portable `.exe` |
| Linux | `.AppImage` et `.tar.gz` |
| Web | `DataCenterGame-Web-<version>.zip` |

### Signature Android obligatoire

Pour permettre les mises à jour par-dessus une installation existante, l'APK doit être signé avec **le même keystore que les versions déjà distribuées**. Le workflow refuse de produire une release si les secrets de signature sont absents.

Dans GitHub → Settings → Secrets and variables → Actions, configurer :

- `ANDROID_KEYSTORE_BASE64` : contenu Base64 du fichier keystore existant ;
- `ANDROID_KEYSTORE_PASSWORD` ;
- `ANDROID_KEY_ALIAS` ;
- `ANDROID_KEY_PASSWORD`.

Ne jamais publier le keystore ni ses mots de passe dans le dépôt. Si le keystore historique est perdu, ne pas en générer un nouveau pour une mise à jour : les utilisateurs devront désinstaller l'ancienne application, avec le risque de perdre les données locales.

La version applicative est définie dans `desktop/package.json`. Le tag de release doit être identique, avec ou sans le préfixe `v` (ex. version `1.6.0` → tag `v1.6.0`). Le code de version Android est calculé automatiquement à partir de cette version.

Les binaires et archives générés ne sont pas versionnés dans Git (`.gitignore`). Le workflow ne modifie pas les données de jeu des utilisateurs.

Après publication réussie de la Release, déployer également le fichier `update.json` sur l'hébergement de production (`datacenter-game.falix.org`) pour que les applications Android et desktop détectent la nouvelle version. Ne pas déployer ce manifeste avant que les fichiers de la Release soient disponibles.

## Mise à jour automatique

Le client détecte la version cible via `update.json` (servi avec le site) :

- **Web** : bannière « Mise à jour disponible » avec bouton vers la release GitHub.
- **Android** : le bridge natif (`window.dcgUpdater`) récupère le manifeste, propose une confirmation, télécharge le paquet avec `DownloadManager`, puis ouvre l’installateur système (`ACTION_VIEW` sur l’APK).
- **Windows / Linux** : Electron expose le même pont via `preload.js` ; la confirmation, le téléchargement et l’ouverture de l’installateur (Setup exe / AppImage) se font dans le processus principal, sans désactiver `webSecurity` ni `contextIsolation`.

## Installer sur Android

1. Si tu avais la toute première version signée « debug », désinstalle-la d’abord. Les versions 1.1 et suivantes ont la même signature : la mise à jour directe fonctionne.
2. Ouvre `DataCenterGame.apk` sur le téléphone et autorise les sources inconnues pour l’application utilisée.
3. Si Play Protect affiche une vérification, ouvre Play Store → profil → Play Protect → Paramètres, désactive temporairement « Vérifier les applications inconnues », installe, puis réactive.

Cette vérification vient de Google/Android pour tout APK installé hors Play Store ; elle ne peut pas être supprimée depuis l’APK lui-même.

## Temps réel IRL (v1.6.0)

Mois calendaire en temps réel, suppression de « Clôturer le mois », gains et factures calculés chaque heure au prorata du mois réel, paye à 100 % lorsque la page est visible et à 50 % lorsqu’elle est fermée ou en arrière-plan (plafonné à 24 h), anti-farming (détection de recul d’horloge et de mise en veille) et un événement aléatoire par mois IRL.
