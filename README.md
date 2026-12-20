# DataCenter Game — Empire Hosting

Applications installables du jeu en ligne **https://datacenter-game.falix.org/**.
Ce sont des coques qui ouvrent le jeu : les mises à jour du site apparaissent automatiquement,
et une connexion Internet est nécessaire (comptes et sauvegardes sur le serveur).

## Téléchargement

Dans l'onglet **Releases** :

| Plateforme | Fichier |
|---|---|
| Android | `.apk` (autoriser l'installation d'applications inconnues) |
| Windows | `.exe` |
| macOS | `.dmg` (Apple Silicon et Intel) — non signé : clic droit > Ouvrir au premier lancement |
| Linux | `.AppImage` ou `.deb` |
| iOS | `.ipa` non signé — à installer avec AltStore ou Sideloadly |

Sur iPhone/iPad, le plus simple reste d'ouvrir le site dans Safari puis **Partager > Sur l'écran d'accueil**.

## Publier une version

```bash
git tag v1.7.0
git push origin v1.7.0
```

Le workflow `Applications installables` construit tout et crée la Release. Il peut aussi être lancé à la main (onglet Actions).
