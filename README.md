# DataCenter Game — version APK

APK construit à partir du jeu Web : https://datacenter-game.falix.org

## Contenu
- Interface embarquée dans `assets/` : `index.html`, `style.css`, `config.js`, `game.js`, `manifest.json`
- WebView Android avec JavaScript, DOM storage et accès réseau
- Comptes, sauvegardes et classement utilisent l'API du site : `https://datacenter-game.falix.org`
- Permission INTERNET incluse
- Icône d'application générée en plusieurs densités, avec version ronde
- Signé avec un certificat **release** dédié, pas avec la clé debug Android
- Nom de l'application : **DataCenter Game**
- versionCode 7 / versionName 1.5.1
- Interface identifiée comme **Bêta publique** (lancement officiel de la bêta le 16 décembre 2026 à 15h, heure de France)
- minSdk 21, targetSdk 36

## Installer
1. Si tu avais la toute première version signée « debug », désinstalle-la d'abord. Les versions 1.1 à 1.5.1 ont la même signature : la mise à jour directe fonctionne.
2. Ouvre `DataCenterGame.apk` sur le téléphone et autorise les sources inconnues pour l'application utilisée (Fichiers, navigateur, etc.).
3. Si Play Protect affiche encore une vérification, ouvre Play Store → ton profil → Play Protect → Paramètres, désactive temporairement « Vérifier les applications inconnues », installe, puis réactive.

Cette vérification vient de Google/Android pour tout APK installé hors Play Store : elle ne peut pas être supprimée depuis l'APK lui-même.

## Important
L'interface est locale, mais une connexion internet est nécessaire pour créer un compte, sauvegarder et voir le classement. Les polices Google sont chargées depuis le web ; le jeu reste lisible avec les polices système si elles sont indisponibles.
