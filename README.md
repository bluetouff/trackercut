# Liens clairs

Extension Firefox et Chrome qui retire les paramètres de suivi des URL. Interface en français et en anglais.

- **ChatGPT** · nettoyage automatique des liens, des URL écrites dans les réponses, y compris en bloc de code, et des URL à la copie.
- **Autres sites** · ouvre Liens clairs dans la barre d’outils et sélectionne **Activer sur ce site**. Le navigateur demande l’accès au domaine courant. Tu peux le révoquer depuis le même bouton.
- **X** · après activation et rechargement, l’extension affiche l’adresse complète quand X la fournit dans la page ou dans les données des publications. Le clic conserve le parcours de sécurité de X. Le texte de l’adresse complète est sélectionnable.

Le nettoyage retire les paramètres de campagne et identifiants de clic connus, dont `utm_source`, `gclid` et `fbclid`. Les autres paramètres restent dans leur forme d’origine. Les adresses qui portent un marqueur de signature reconnu sont ignorées. Les destinations que X ne fournit pas restent abrégées. Les liens générés dans un cadre tiers, les redirections gérées par des serveurs et l’adresse saisie dans la barre du navigateur sont hors du périmètre.

Tout est traité dans le navigateur. [Politique de confidentialité](PRIVACY.md).

## Installation locale

1. Décompresse l’archive de ton navigateur, ou construis les dossiers `build/chrome` et `build/firefox` depuis les sources.
2. Sur **Chrome**, ouvre `chrome://extensions`, active **Mode développeur** puis sélectionne **Charger l’extension non empaquetée**. Choisis le dossier qui contient `manifest.json`.
3. Sur **Firefox**, ouvre `about:debugging#/runtime/this-firefox`, sélectionne **Charger un module complémentaire temporaire**, puis choisis le fichier ZIP Firefox ou son `manifest.json`. Firefox retire le module temporaire au redémarrage.
4. Recharge les onglets ouverts. Pour X, active l’extension dans la barre d’outils puis recharge la page.

Versions minimales déclarées · Chrome 111 et Firefox 140.

## Compilation et tests

Avec Node.js 22 ou ultérieur, depuis la racine des sources.

```sh
node build.mjs build
node --test test/*.test.mjs
```

La compilation copie les ressources et concatène les scripts lisibles. Les deux dossiers produits ont leur propre manifeste. Pour une archive de soumission, ZIPpe leur contenu avec `manifest.json` à la racine. Les icônes sont fournies, et `python3 make-icons.py` les régénère.

Le test navigateur charge les extensions dans des profils isolés, avec des pages et des réponses de test interceptées localement. Indique les chemins des binaires natifs avec `LIENS_CHROME`, `LIENS_FIREFOX` et `LIENS_GECKO`, puis exécute `node test/browser.mjs build chrome firefox`. Il faut aussi `zip`. Les tests emploient des données d’exemple et peuvent écrire leurs résultats dans le presse-papiers du profil de test.

## Licence

[MIT](LICENSE).
