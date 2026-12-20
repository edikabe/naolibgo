# NaolibGO — les prochains passages Naolib à mon arrêt sur iPhone

[![Installer NaolibGO sur iPhone](https://img.shields.io/badge/Installer%20NaolibGO-sur%20iPhone-103d32?style=for-the-badge)](https://edikabe.github.io/naolibgo/)

Un script pour [Scriptable](https://scriptable.app) qui affiche les prochains passages du réseau Naolib dans un widget iOS, sur l’écran d’accueil ou l’écran verrouillé. **iOS 17 minimum** est requis.

<p align="center">
  <img src="docs/horaires.svg" width="45%" alt="Grand widget NaolibGO avec les prochains passages du C6 et une alerte trafic">
  <img src="docs/profils.svg" width="45%" alt="Trois widgets indépendants avec les thèmes Pêche, Prune et Océan">
  <br>
  <em>Maquettes du grand widget et de plusieurs profils sur l’écran d’accueil. Horaires fictifs.</em>
</p>

## Fonctionnalités

- Récupère les prochains passages pour une ligne, un arrêt et une destination choisis.
- Affiche les horaires en temps réel et les horaires prévisionnels, signalés par `*`, ainsi qu’un avertissement si une perturbation concerne la ligne.
- Permet de configurer plusieurs widgets indépendamment grâce à un paramètre de widget (profil).
- Propose plusieurs couleurs de fond ou une couleur personnalisée, ainsi que des libellés raccourcis pour les widgets circulaires de l’écran verrouillé.
- Permet d’ouvrir le script en touchant le widget pour consulter les horaires ou modifier ses réglages ; le menu donne aussi accès aux perturbations de la ligne, et le suivi en direct est proposé via Bus Tracker.
- Signale les données indisponibles ou trop anciennes directement dans le widget.

Le paramètre du widget est obligatoire, même pour un seul widget. Il identifie le profil : aucun trajet n’est présélectionné. Les réglages sont conservés localement dans le trousseau de Scriptable.

## Installation

La [page d’installation pour iPhone](https://edikabe.github.io/naolibgo/) guide le téléchargement et l’import.

1. Installez [Scriptable](https://scriptable.app) sur votre iPhone ou iPad.
2. Dans Safari, téléchargez `NaolibGo.scriptable` depuis les pièces jointes d’une [version publiée](https://github.com/edikabe/naolibgo/releases). Si aucune version n’est disponible, générez `build/NaolibGo.scriptable` sur votre ordinateur ([instructions](#préparer-le-fichier-à-partager)) et transférez-le sur votre iPhone.
3. Dans **Fichiers → Téléchargements**, maintenez le doigt sur le fichier, choisissez **Partager → Scriptable** et confirmez l’import. Si Safari affiche du texte, maintenez le doigt sur le lien de téléchargement et choisissez **Télécharger le fichier lié**.
4. Ajoutez un widget Scriptable à votre écran d’accueil ou de verrouillage. Dans **Modifier le widget**, choisissez **NaolibGO** et renseignez le champ **Parameter / Paramètre** avec un nom de profil, par exemple `Travail`.
5. Touchez le widget, puis choisissez la ligne, la direction et l’arrêt. Sans profil ou sans trajet enregistré, aucun horaire n’est demandé.

Si vous avez déjà une copie personnalisée de NaolibGO, sauvegardez-la avant de confirmer un remplacement. Pour une installation manuelle, créez un script et copiez-y le contenu de `build/NaolibGo.js` généré ou du fichier joint à la version publiée.

Si vous utilisiez le widget sans paramètre, donnez-lui un nom de profil et sélectionnez à nouveau votre trajet. Les profils déjà nommés gardent leurs réglages. Pour des widgets indépendants, choisissez des noms différents. Chaque profil conserve son trajet et sa couleur. Si le toucher ouvre directement Bus Tracker, ajoutez `|menu` au paramètre (par exemple `Travail|menu`) pour retrouver les réglages sans changer de profil.

## Préparer le fichier à partager

À la racine du dépôt, lancez `mise install` pour installer Node.js LTS, puis `npm ci` pour installer les dépendances. La source du widget est `src/NaolibGo.ts`. Choisissez ensuite la tâche selon le fichier souhaité :

- `mise run transpile` vérifie les types et génère uniquement `build/NaolibGo.js`.
- `mise run package-scriptable` lance d’abord `transpile`, puis crée `build/NaolibGo.scriptable` à partir du JavaScript.

Sans Mise, `npm ci` puis `npm run build` avec Node.js LTS produisent les deux fichiers dans `build/`. Ce dossier est ignoré par Git. Le générateur reprend le code et l’icône du script. Les trajets et préférences personnels restent sur l’appareil.

## Tests et surveillance

Après `npm ci` (Node.js LTS requis), vérifiez les types TypeScript et le formatage/lint avec Biome via `mise run lint`, les tests unitaires avec `mise run test` et les tests d’intégration avec `mise run test-integration`.

GitHub Actions exécute ces vérifications à chaque push et pull request, ainsi que chaque jour ; elles peuvent aussi être lancées manuellement depuis l’onglet Actions. Pour publier une version, poussez un tag au format `v*` (par exemple `v1.1.0`) : le workflow vérifie le lint et les tests unitaires, puis crée une GitHub Release avec `build/NaolibGo.scriptable` et `build/NaolibGo.js` en pièces jointes.

Les tests d’intégration dépendent du site `nantes-mobilite.fr` et nécessitent une connexion Internet ; une indisponibilité temporaire du site peut donc déclencher une alerte.

## Source des données

Les horaires, lignes et arrêts affichés par le widget s’appuient sur `nantes-mobilite.fr`. Le catalogue des lignes et le suivi en direct s’appuient également sur [Bus Tracker](https://bus-tracker.fr). Ce script est non officiel : il dépend de la disponibilité et du format des données fournies par ces services.

## Licence

[Licence MIT](LICENSE) © 2026 Edikabe.
