# NaolibGo

## Build

Modifier `src/NaolibGo.ts`. Pour compiler le JS seul ou produire le paquet partageable, suivre [Préparer le fichier à partager](README.md#préparer-le-fichier-à-partager). `NaolibGo.js` et `NaolibGo.scriptable` sont des sorties de build : les joindre aux releases, pas aux commits.

## Release GitHub

1. Confirmer la version `X.Y.Z` avec l’utilisateur. Sur `main`, vérifier les changements à inclure et que le tag `vX.Y.Z` est libre en local et sur `origin`.
2. Aligner `package.json` et `package-lock.json` avec `npm version X.Y.Z --no-git-tag-version`. Exécuter `mise run lint` et `mise run test` ; les tests reconstruisent et vérifient le paquet.
3. Après succès, commiter les changements prévus. Sur ce commit, créer `git tag -a vX.Y.Z -m 'NaolibGo vX.Y.Z'`. Une fois la publication autorisée, lancer `git push --atomic origin main refs/tags/vX.Y.Z`.
4. Le tag déclenche [le workflow Release](.github/workflows/release.yml). Attendre son succès puis vérifier avec `gh release view vX.Y.Z --json url,isDraft,assets` que la release est publiée et contient `NaolibGo.js` et `NaolibGo.scriptable`. Le projet utilise npm pour le build, pas pour la distribution.
