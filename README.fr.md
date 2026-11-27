# TrackerCut

<img src="extension/icon128.png" width="88" height="88" alt="Icône de TrackerCut">

Extension Chrome et Firefox qui retire les paramètres de suivi des liens. Elle nettoie les URL à l’endroit où elles apparaissent, explique ce qu’elle retire et travaille entièrement dans le navigateur.

[English](README.md) · [Politique de confidentialité](PRIVACY.md) · [Licence MIT](LICENSE)

## Fonctionnement

- **ChatGPT** · Nettoie les liens cliquables, les URL affichées en texte ou dans des blocs de code et les URL copiées depuis une réponse.
- **Sites que tu actives** · Nettoie les liens, les URL seules dans un bloc de code et celles copiées avec les boutons du site. Ce mode s’applique aux assistants IA, réseaux sociaux, boutiques et autres sites.
- **Sur tout le web** · Un mode facultatif qui retire les paramètres de suivi connus avant la navigation, même quand tu colles une adresse dans la barre du navigateur. Il utilise les règles du navigateur et demande ton accord pour l’accès aux sites HTTP et HTTPS.
- **X** · Après activation sur le site, affiche l’adresse complète derrière t.co lorsque X la fournit. L’ouverture conserve les avertissements de X.
- **Inspecter un lien** · Colle une adresse dans le panneau de l’extension. TrackerCut affiche les paramètres qu’il retirerait et l’adresse obtenue, sans ouvrir le lien.

Les règles couvrent les paramètres de campagne et les identifiants de clic courants, dont `utm_source`, `gclid` et `fbclid`. Les règles propres aux boutiques couvrent le `tag` d’Amazon et les paramètres d’eBay Partner Network. Les variantes de produit, les fragments et les autres paramètres sont préservés. TrackerCut conserve l’URL intacte quand il reconnaît un marqueur de signature ou de connexion. [Règles et sources](RULES.md#français)

## Captures

<img src="publication/screenshots/popup-chatgpt-fr.png" width="340" alt="Panneau de TrackerCut dans Chrome avec ChatGPT actif et le mode global désactivé">
<img src="publication/screenshots/popup-inspector-fr.png" width="340" alt="Inspecteur local de TrackerCut avec un lien Amazon nettoyé">

Le panneau est capturé dans Chrome. Les démonstrations ci-dessous utilisent des pages de test.

![TrackerCut nettoie une URL dans une réponse ChatGPT](publication/screenshots/chatgpt-fr.png)

![TrackerCut affiche la destination d’un lien t.co sur X](publication/screenshots/x-fr.png)

## Installer pour un essai local

1. Construis les paquets avec la commande ci-dessous.
2. Sur **Chrome**, ouvre `chrome://extensions`, active **Mode développeur**, puis sélectionne **Charger l’extension non empaquetée**. Choisis `build/chrome`.
3. Sur **Firefox**, ouvre `about:debugging#/runtime/this-firefox`, sélectionne **Charger un module complémentaire temporaire**, puis choisis `build/firefox/manifest.json`. Firefox retire le module temporaire au redémarrage.
4. Recharge les onglets ouverts. Pour X, active le domaine dans le panneau puis recharge la page.

Versions minimales déclarées · Chrome 111 et Firefox 140.

## Construire et tester

Avec Node.js 22 ou ultérieur depuis la racine du dépôt.

```sh
node build.mjs build
node --test test/*.test.mjs
```

La compilation copie les ressources, regroupe des scripts lisibles et génère les règles réseau depuis `tracker-rules.json`. Les icônes sont reproductibles avec `python3 make-icons.py`. Pour préparer les archives, ZIPpe le contenu de chaque dossier de navigateur avec `manifest.json` à la racine.

Le test d’intégration utilise des profils temporaires et des pages interceptées localement. Il écrit du texte de test dans leur presse-papiers. Renseigne les chemins des exécutables `TRACKERCUT_CHROME`, `TRACKERCUT_FIREFOX` et `TRACKERCUT_GECKO`, puis lance `node test/browser.mjs build chrome firefox`. Il faut aussi `zip`. Pour régénérer les captures, indique un dossier existant dans `TRACKERCUT_VISUALS`.

Distribué sous [licence MIT](LICENSE).
