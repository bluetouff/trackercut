# TrackerCut

<img src="extension/icon128.png" width="88" height="88" alt="">

Retire les paramètres de suivi des liens dans Chrome et Firefox. TrackerCut nettoie les liens que tu vois et que tu copies. Son inspecteur te montre ce qu’il retirerait d’une URL. Tout se passe dans ton navigateur.

[English](README.md) · [Captures](#captures) · [Installation locale](#installer-pour-un-essai-local) · [Confidentialité](PRIVACY.md#français) · [Sécurité](SECURITY.md#français)

## Fonctionnement

- **ChatGPT** · Nettoie les liens cliquables, les URL affichées en texte ou dans des blocs de code et les URL copiées depuis une réponse.
- **Autres sites** · Active un assistant IA comme Claude ou DeepSeek, un réseau social ou une boutique depuis le panneau. TrackerCut retire les paramètres reconnus des liens cliquables, des URL seules dans les blocs de code et des URL copiées via les boutons du site.
- **X** · Après activation sur le site, affiche l’adresse complète derrière t.co lorsque X la fournit. L’ouverture conserve les avertissements de X.
- **Inspecter un lien** · Colle une URL dans le panneau pour voir les paramètres que TrackerCut retirerait, à quoi ils servent et l’adresse obtenue. L’inspecteur traite l’URL en mémoire sans l’ouvrir.

Par exemple, TrackerCut retire `utm_source=chatgpt.com` et conserve `lang=en#details`. Il traite aussi des identifiants de clic comme `gclid` et `fbclid`, le `tag` d’affiliation sur les domaines Amazon pris en charge et les paramètres d’eBay Partner Network. Il préserve les variantes de produit et garde les URL intactes lorsqu’il reconnaît un marqueur de signature ou de connexion. [Règles et sources](RULES.md#français)

## Autorisations

**Le nettoyage sur tout le web est désactivé par défaut.** TrackerCut applique le principe du moindre privilège. Nettoyer ChatGPT ou un site que tu as choisi demande moins d’accès que nettoyer l’adresse de chaque page que tu ouvres.

| Mode | Autorisations | Effet |
| --- | --- | --- |
| Par défaut | `chatgpt.com` et `activeTab` | ChatGPT est nettoyé automatiquement. L’ouverture du panneau donne un accès temporaire à l’onglet courant pour identifier le site. |
| Un site | Exécution de scripts et accès au nom d’hôte choisi en HTTP ou HTTPS, sur demande | Nettoie les liens et les copies pris en charge après rechargement du site. Chaque sous-domaine s’active séparément. |
| Sur tout le web | Tous les sites HTTP et HTTPS, sur demande | Le navigateur applique les règles locales à l’adresse de la page principale, y compris aux URL collées dans la barre d’adresse. TrackerCut ne lit le contenu des pages que sur ChatGPT et les sites activés séparément. |

Les deux modes facultatifs se règlent depuis le panneau. Recharge un site après désactivation pour retrouver le contenu d’origine. TrackerCut fonctionne sans compte, télémétrie ni service distant, et ne lit jamais le presse-papiers. [Capture de l’activation d’un site](publication/screenshots/popup-site-fr.png) · [Politique de confidentialité](PRIVACY.md#français)

## Captures

Le panneau Chrome indique l’accès au site courant et l’état du mode global. L’inspecteur ci-dessous retire le code d’affiliation Amazon et conserve la variante du produit.

<img src="publication/screenshots/popup-chatgpt-fr.png" width="320" alt="Panneau de TrackerCut avec le nettoyage actif sur ChatGPT et le mode global désactivé">
<img src="publication/screenshots/popup-inspector-fr.png" width="320" alt="Inspecteur de TrackerCut retirant le tag Amazon et conservant le paramètre th">

Les deux démonstrations tournent avec l’extension sur des pages de test.

![TrackerCut nettoie une URL dans une réponse ChatGPT](publication/screenshots/chatgpt-fr.png)

![TrackerCut affiche la destination d’un lien t.co sur X](publication/screenshots/x-fr.png)

## Installer pour un essai local

1. Construis les paquets avec la commande ci-dessous.
2. Sur **Chrome**, ouvre `chrome://extensions`, active **Mode développeur**, puis sélectionne **Charger l’extension non empaquetée**. Choisis `build/chrome`.
3. Sur **Firefox**, ouvre `about:debugging#/runtime/this-firefox`, sélectionne **Charger un module complémentaire temporaire**, puis choisis `build/firefox/manifest.json`. Firefox retire le module temporaire au redémarrage.
4. Recharge les onglets ChatGPT déjà ouverts. Pour nettoyer un autre site, ouvre le panneau TrackerCut sur ce site, active-le, puis recharge la page.

Versions minimales déclarées · Chrome 111 et Firefox 140.

## Construire et tester

Avec Node.js 22 ou ultérieur depuis la racine du dépôt. TrackerCut n’a aucune dépendance à l’exécution.

```sh
node build.mjs build
node --test test/*.test.mjs
```

La compilation copie les ressources, regroupe des scripts lisibles et génère les règles réseau depuis `tracker-rules.json`. Les icônes sont reproductibles avec `python3 make-icons.py`. Pour préparer les archives, ZIPpe le contenu de chaque dossier de navigateur avec `manifest.json` à la racine.

Le test d’intégration utilise des profils temporaires et des pages interceptées localement. Il écrit du texte de test dans leur presse-papiers. Renseigne les chemins des exécutables `TRACKERCUT_CHROME`, `TRACKERCUT_FIREFOX` et `TRACKERCUT_GECKO`, puis lance `node test/browser.mjs build chrome firefox`. Il faut aussi `zip`. Pour régénérer les captures, indique un dossier existant dans `TRACKERCUT_VISUALS`.

Distribué sous [licence MIT](LICENSE).
