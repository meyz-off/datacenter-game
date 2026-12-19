# Contexte projet — DataCenter Game

> **👉 À FAIRE PAR LA PROCHAINE IA — MODE WORK/HOMEWORK**
> Utilise le connecteur **Falixnodes** (`falixnodes_f91c`) pour :
> 1. Lister les serveurs et identifier la version web de production.
> 2. Mettre à jour la version web en **v1.6.8**.
> 3. Corriger les failles de sécurité liées à la **console du navigateur**, **uniquement pour la version web**.
>
> Ces outils ne sont pas disponibles en mode Code.

## État actuel

- Dépôt : `meyz-off/datacenter-game`
- Release stable : **v1.6.8**
- [PR #2](https://github.com/meyz-off/datacenter-game/pull/2) : fusionnée (sauvegarde, temps réel, sécurité, desktop)
- [Release v1.6.8](https://github.com/meyz-off/datacenter-game/releases/tag/v1.6.8)

## Version web à déployer

- Archive : `DataCenterGame-Web-1.6.8.zip`
- Le zip contient **uniquement le contenu de `public/`** : `index.html`, `style.css`, `game.js`, `js/`, `manifest.json`, `update.json`, `config.js` web et `build.json`.
- Il ne contient pas les fichiers racine du serveur.

## Serveur de production

- Préserver à la racine : `server.js`, `config.js` (serveur Node), `package.json`, `README.txt`.
- Remplacer le contenu de `public/` par le bundle web v1.6.8.
- Mettre à jour `public/update.json` en v1.6.8.
- `public/config.js` doit garder `API_BASE: ''`.

## Falixnodes / MCP

- Connecteur : `falixnodes_f91c`.
- Ses outils ne sont pas disponibles en mode Code ; ils sont disponibles en mode Homework.
- En mode Homework, lister les serveurs et mettre à jour ce fichier avec leurs IDs et noms.

## Prochaines actions

1. Déployer le bundle web v1.6.8 dans `public/`.
2. Déployer le `update.json` v1.6.8 sur le site.
3. Pour la protection anti-triche, obtenir le code du serveur API et implémenter la validation côté serveur.

## Règles

- Ne pas committer de clés API, tokens ou secrets.
- Ne pas modifier les fichiers racine du serveur sans nécessité.
