# Widget horaires Naolib pour iOS

Un script pour [Scriptable](https://scriptable.app) qui affiche les prochains passages du réseau Naolib dans un widget iOS, sur l’écran d’accueil ou l’écran verrouillé. **iOS 17 minimum** est requis.

## Fonctionnalités

- Récupère les prochains passages pour une ligne, un arrêt et une destination choisis.
- Affiche les horaires en temps réel et les horaires prévisionnels, signalés par `*`.
- Permet de configurer plusieurs widgets indépendamment grâce à un paramètre de widget (profil).
- Propose plusieurs couleurs de fond ou une couleur personnalisée, ainsi que des libellés raccourcis pour les widgets circulaires de l’écran verrouillé.
- Permet d’ouvrir le script en touchant le widget pour consulter les horaires ou modifier ses réglages ; le suivi en direct de la ligne est aussi proposé via Bus Tracker.
- Signale les données indisponibles ou trop anciennes directement dans le widget.

Le trajet par défaut est **C6 · Couchant → Hermeland**. Les réglages sont conservés localement dans le trousseau de Scriptable.

## Installation

1. Installez [Scriptable](https://scriptable.app) sur votre iPhone ou iPad.
2. Dans Scriptable, créez un script nommé `Widget horaires Naolib iOS`, puis copiez-y le contenu du [dernier script publié](https://github.com/edikabe/naolib-go/releases/latest/download/NaolibGo.js) (ou ouvrez [`NaolibGo.js`](NaolibGo.js) dans le dépôt GitHub).
3. Lancez-le une première fois pour configurer le trajet par défaut, ou utilisez un paramètre de widget pour configurer un autre trajet.
4. Ajoutez un widget Scriptable sur l’écran d’accueil ou l’écran verrouillé et sélectionnez le script `Widget horaires Naolib iOS`.

Pour configurer un widget indépendant, définissez son paramètre sur un nom de profil. Au premier lancement, le script vous proposera de choisir une ligne, une direction et un arrêt. Chaque profil conserve son trajet ; la couleur est également personnalisable par profil.

## Tests et surveillance

Après `npm ci` (Node.js LTS requis), lancez le lint avec `mise run lint`, les tests unitaires avec `mise run test` et les tests d’intégration avec `mise run test-integration`.

GitHub Actions exécute ces vérifications automatiquement chaque jour ; elles peuvent aussi être lancées manuellement depuis l’onglet Actions. Pour publier une version, poussez un tag au format `v*` (par exemple `v1.1.0`) : le workflow vérifie le lint et les tests unitaires, puis crée une GitHub Release avec `NaolibGo.js` en pièce jointe.

Les tests d’intégration dépendent du site `nantes-mobilite.fr` et nécessitent une connexion Internet ; une indisponibilité temporaire du site peut donc déclencher une alerte.

## Source des données

Les données affichées par le widget (horaires, lignes et arrêts) s’appuient sur le site `nantes-mobilite.fr`. Ce script est non officiel : il dépend de la disponibilité et du format des données fournies par ce site.
