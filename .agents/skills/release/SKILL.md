---
name: release
description: Préparer ou publier une release NaolibGO, choisir entre patch, minor et major et aligner la version npm et le tag GitHub.
---

# Release NaolibGO

Depuis la racine du dépôt :

1. Sur `main`, vérifier les changements à publier et lire la version dans `package.json`. Confirmer le type et la version cible avec l’utilisateur **avant** de modifier les fichiers. Types de release :

   | Type | Nouvelle version | Exemple | Commande |
   | --- | --- | --- | --- |
   | `patch` (corrective) | Incrémenter le troisième nombre | `1.2.3` → `1.2.4` | `npm version patch --no-git-tag-version` |
   | `minor` (mineure) | Incrémenter le deuxième nombre et remettre le patch à zéro | `1.2.3` → `1.3.0` | `npm version minor --no-git-tag-version` |
   | `major` (majeure) | Incrémenter le premier nombre et remettre mineure et patch à zéro | `1.2.3` → `2.0.0` | `npm version major --no-git-tag-version` |

2. Vérifier que le tag cible `vX.Y.Z` est libre en local et sur `origin`. Exécuter uniquement la commande du type confirmé. Vérifier dans le diff que `package.json` et `package-lock.json` portent tous deux la version cible.
3. Lancer `mise run lint` et `mise run test`. Après succès, commiter le changement de version et les changements prévus. Sur ce commit, créer le tag annoté avec la même version : `git tag -a vX.Y.Z -m 'NaolibGO vX.Y.Z'` (remplacer `X.Y.Z` par la version confirmée).
4. Une fois la publication autorisée, lancer `git push --atomic origin main refs/tags/vX.Y.Z`. Le tag déclenche [le workflow Release](../../../.github/workflows/release.yml) ; ne pas publier sur le registre npm.
5. Attendre la réussite du workflow puis vérifier avec `gh release view vX.Y.Z --json url,isDraft,assets` que la release est publiée et contient `NaolibGo.js` et `NaolibGo.scriptable`.
