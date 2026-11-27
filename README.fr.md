# TrackerCut

<img src="extension/icon128.png" width="88" height="88" alt="">

Retire les paramètres de suivi des liens que tu lis et partages dans Chrome et Firefox. TrackerCut nettoie les URL des réponses de ChatGPT à l’écran et à la copie. Son inspecteur te montre quels paramètres il retirerait d’une URL et pourquoi.

[English](README.md) · [Inspecteur d’article](#vérifier-un-article-avant-publication) · [Autorisations](#autorisations) · [Comparatif](#comparatif) · [Captures](#captures) · [Installation locale](#installer-pour-un-essai-local) · [Confidentialité](PRIVACY.md#français) · [Sécurité](SECURITY.md#français)

## Fonctionnement

- **Copie une source propre depuis ChatGPT.** TrackerCut retire `utm_source=chatgpt.com` des liens cliquables et des URL affichées en texte ou en bloc de code. Il nettoie aussi les URL issues des boutons de copie compatibles, en texte simple ou avec mise en forme, même si tu ne les ouvres jamais.
- **Choisis les sites où il intervient.** Active le nettoyage depuis le panneau puis recharge la page. Sur des sites comme Claude ou DeepSeek, il traite les paramètres reconnus dans les liens, les URL seules en bloc de code et les copies effectuées via les boutons pris en charge.
- **Vérifie ce qui est retiré.** Colle une adresse dans l’inspecteur sans l’ouvrir. Sur un lien Amazon, il identifie `tag` comme paramètre d’affiliation et affiche l’URL nettoyée en conservant `th=1`.
- **Relis un article entier.** Ouvre **Inspecter un article** depuis le panneau et colle du Markdown, du texte brut ou du HTML issu d’un CMS comme WordPress. Consulte les changements avant de copier le résultat.
- **Vois où mène un lien sur X.** Active TrackerCut sur X pour voir l’adresse complète quand les données de la page la contiennent. Le clic passe toujours par `t.co` et conserve les avertissements de X. [Service de liens de X](https://help.x.com/en/using-x/url-shortener)

Les règles couvrent aussi les identifiants de clic comme `gclid` et `fbclid` et les paramètres d’eBay Partner Network. TrackerCut conserve les paramètres fonctionnels et les fragments. Il garde les URL intactes lorsqu’il reconnaît un marqueur de signature ou de connexion. [Règles et sources](RULES.md#français)

## Autorisations

**Le nettoyage sur tout le web est désactivé par défaut.** TrackerCut applique le principe du moindre privilège. Nettoyer ChatGPT ou un site que tu as choisi demande moins d’accès que nettoyer l’adresse de chaque page que tu ouvres.

| Mode | Autorisations | Effet |
| --- | --- | --- |
| Par défaut | `chatgpt.com` et `activeTab` | ChatGPT est nettoyé automatiquement. L’ouverture du panneau donne un accès temporaire à l’onglet courant pour identifier le site. |
| Un site | Exécution de scripts et accès au nom d’hôte choisi en HTTP ou HTTPS, sur demande | Nettoie les liens et les copies pris en charge après rechargement du site. Chaque sous-domaine s’active séparément. |
| Sur tout le web | Tous les sites HTTP et HTTPS, sur demande | Le navigateur applique les règles locales à l’adresse de la page principale, y compris aux URL collées dans la barre d’adresse. TrackerCut ne lit le contenu des pages que sur ChatGPT et les sites activés séparément. |

Chrome initialise le moteur de règles à l’installation avec `declarativeNetRequestWithHostAccess`. À l’activation de **Sur tout le web**, TrackerCut demande l’accès à tous les sites HTTP et HTTPS et installe les règles de navigation. La désactivation supprime ces règles et révoque cet accès.

Les deux modes facultatifs se règlent depuis le panneau. Recharge un site après désactivation pour retrouver le contenu d’origine. TrackerCut fonctionne sans compte, télémétrie ni service distant, et ne lit jamais le presse-papiers. [Capture de l’activation d’un site](publication/screenshots/popup-site-fr.png) · [Politique de confidentialité](PRIVACY.md#français)

## Comparatif

| Outil | Ce qu’il couvre |
| --- | --- |
| Copie de lien nettoyé intégrée à Firefox | Une commande du navigateur pour copier une URL sans paramètres de suivi connus. TrackerCut nettoie aussi les URL au milieu du texte d’une réponse lorsque la copie est prise en charge. [Mozilla](https://support.mozilla.org/en-US/kb/enhanced-tracking-protection-firefox-desktop) |
| ClearURLs | Nettoie les URL à la navigation, contourne certaines redirections de suivi et traite des listes d’URL. Sa fiche Firefox indique un accès à tous les sites dès l’installation. TrackerCut démarre sur ChatGPT et propose l’accès site par site. [Firefox Add-ons](https://addons.mozilla.org/en-GB/firefox/addon/clearurls/) |
| ChatGPT Copy Cleaner | Nettoie le texte copié depuis ChatGPT et peut retirer les marqueurs de citation. TrackerCut nettoie aussi les URL affichées à l’écran, y compris dans les blocs de code. [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/chatgpt-copy-cleaner/) |
| Clean Links | Explique les paramètres de l’URL de la page courante. L’inspecteur de TrackerCut accepte toute URL HTTP(S) que tu colles, sans l’ouvrir. [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/clean-links/ijpgpoenffiefnbcbkhgpoejcgallgfg) |
| Twitter Link Deobfuscator | Remplace les liens raccourcis de X par des liens directs. TrackerCut affiche l’adresse et conserve le passage par `t.co` au clic. [README du projet](https://github.com/theAlinP/twitter-link-deobfuscator) |

Le tableau compare les fonctionnalités documentées. Pour comparer la vitesse et la couverture des règles, il faudrait tester ces outils sur les mêmes liens.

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

## Vérifier un article avant publication

- **Markdown ou texte brut.** Traite les destinations HTTP(S) des liens et des images, les références, les liens automatiques et les URL visibles dans le texte. Le code, les métadonnées d’en-tête et le HTML brut restent tels quels. Une URL est préservée si la réécriture change la façon dont Markdown reconnaît sa destination.
- **HTML.** Traite les valeurs HTTP(S) de l’attribut `href` des liens et des zones d’image cliquables. Le balisage, les scripts, les ressources intégrées et les commentaires restent tels quels. Sur WordPress, utilise l’**Éditeur de code** et choisis **HTML** dans TrackerCut. Lorsqu’un bloc stocke une URL dans ses métadonnées, ses liens sont préservés pour garder les deux représentations cohérentes. [Balisage des blocs WordPress](https://developer.wordpress.org/block-editor/getting-started/fundamentals/markup-representation-block/)

L’inspecteur préserve les URL relatives et les liens signés ou de connexion qu’il reconnaît. Les deux formats acceptent jusqu’à 250 000 caractères par document. [Corpus de régression](test/corpus/README.md#français)

[Markdown dans Firefox](publication/screenshots/article-markdown-firefox-fr.png) · [HTML WordPress dans Chrome](publication/screenshots/article-html-chrome-fr.png)

**Préparer un signalement** ouvre un brouillon modifiable avec le nom d’hôte, le numéro de ligne et les noms des paramètres retirés pour le cas choisi. Le chemin, les valeurs et le fragment restent dans l’article. Le brouillon est préparé localement. [Politique de confidentialité](PRIVACY.md#français)

La commande locale utilise le même moteur sur des fichiers UTF-8. Après compilation, utilise le fichier CLI autonome avec Node.js 22 ou ultérieur.

```sh
node build/trackercut-cli.mjs --check --lang fr article.md
node build/trackercut-cli.mjs --diff --lang fr article.md
node build/trackercut-cli.mjs --diff --lang fr article.html
```

`--check` affiche les lignes concernées et les noms des paramètres retirés. `--diff` montre l’URL d’origine et l’URL proposée pour chaque changement, avec le numéro de ligne. L’aperçu omet le texte autour et les liens protégés. Les fichiers sont ouverts en lecture seule. Le CLI détecte le HTML avec `.html` et `.htm`. Pour un export HTML avec une autre extension, utilise `--format html`. Codes de sortie · `0` sans modification proposée, `1` avec des modifications, `2` en cas d’erreur.

## Construire et tester

Avec Node.js 22 ou ultérieur depuis la racine du dépôt. Les paquets navigateur et le CLI autonome embarquent leurs dépendances.

```sh
npm ci --ignore-scripts
node build.mjs build
node --test test/*.test.mjs
```

La compilation copie les ressources, intègre les parseurs Markdown et HTML dans leurs versions verrouillées et génère les règles réseau depuis `tracker-rules.json`. Les icônes sont reproductibles avec `python3 make-icons.py`. Pour préparer les archives, ZIPpe le contenu de chaque dossier de navigateur avec `manifest.json` à la racine.

Le test d’intégration utilise des profils temporaires et des pages interceptées localement. Il écrit du texte de test dans leur presse-papiers. Renseigne les chemins des exécutables `TRACKERCUT_CHROME`, `TRACKERCUT_FIREFOX` et `TRACKERCUT_GECKO`, puis lance `node test/browser.mjs build chrome firefox`. Il faut aussi `zip`. Pour régénérer les captures, indique un dossier existant dans `TRACKERCUT_VISUALS`.

Distribué sous [licence MIT](LICENSE).
