# Widget horaires Naolib pour iOS

Un script pour [Scriptable](https://scriptable.app) qui affiche les prochains passages du réseau Naolib dans un widget iOS, sur l’écran d’accueil ou l’écran verrouillé.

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
2. Créez un script nommé `Widget horaires Naolib iOS` et copiez-y le contenu de [`NaolibGo.js`](NaolibGo.js).
3. Lancez-le une première fois pour configurer le trajet par défaut, ou utilisez un paramètre de widget pour configurer un autre trajet.
4. Ajoutez un widget Scriptable sur l’écran d’accueil ou l’écran verrouillé et sélectionnez le script `Widget horaires Naolib iOS`.

Pour configurer un widget indépendant, définissez son paramètre sur un nom de profil. Au premier lancement, le script vous proposera de choisir une ligne, une direction et un arrêt. Chaque profil conserve son trajet ; la couleur est également personnalisable par profil.

## Tests et surveillance

Les tests unitaires se lancent avec `mise run test` (Node.js LTS requis). Les tests d’intégration qui interrogent les services Naolib en direct se lancent avec `mise run test-integration`.

GitHub Actions exécute ces vérifications chaque jour à 07:15 UTC et peut aussi être lancé manuellement depuis l’onglet Actions. GitHub peut vous envoyer un e-mail en cas d’échec : activez les notifications Actions dans vos paramètres de notifications GitHub et surveillez ce dépôt. Le workflow doit être activé sur GitHub.

Les tests d’intégration dépendent du site `nantes-mobilite.fr` et nécessitent une connexion Internet ; une indisponibilité temporaire du site peut donc déclencher une alerte.

## Source des données

Les données affichées par le widget (horaires, lignes et arrêts) s’appuient sur le site `nantes-mobilite.fr`. Ce script est non officiel : il dépend de la disponibilité et du format des données fournies par ce site.
