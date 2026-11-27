# TrackerCut · Privacy policy / Politique de confidentialité

Version 1.2.1 · November 27, 2026

## English

TrackerCut has no account, telemetry or remote service. It does not collect, transmit or sell data, and it keeps no browsing history or list of inspected URLs.

- **On chatgpt.com and on sites you explicitly enable**, TrackerCut cleans links and certain displayed URLs in the page. When the site writes text or HTML to your clipboard, it cleans links in that write. It does not read your clipboard.
- **Across the web** is off by default. Chrome initializes its rules engine when it loads TrackerCut. If you grant access to all HTTP and HTTPS sites, the browser applies local rules to the URLs of pages you open without sending individual navigation records to TrackerCut. Turning off the mode clears the rules and revokes that broad access. Page-level cleaning needs a separate per-site activation outside ChatGPT.
- **Inspect a link** processes the address you paste in the popup, entirely in memory. It does not load the address.
- **Inspect an article** processes pasted Markdown, plain text or HTML in the extension tab. The tab keeps the original, preview and cleaned text in memory. Copying writes only the text you choose. The optional report draft omits the URL path, values, and fragment, and stays in the tab until you choose to copy it. The local CLI reads the files you specify.
- **On X**, if you enable the site, TrackerCut keeps short-to-full URL pairs in memory using page data and post responses already requested by X. The pairs are discarded when the document closes. TrackerCut does not send requests to t.co. A link you open can still use X’s safety route.

The browser retains site permissions and the navigation rules you enabled. You can turn them off in the popup or manage permissions in the browser. TrackerCut does not create or replace affiliate IDs.

Contact · [Project issues](https://github.com/bluetouff/trackercut/issues).

## Français

TrackerCut fonctionne sans compte, télémétrie ni service distant. Il ne collecte, ne transmet et ne vend aucune donnée. Il ne tient ni historique de navigation ni liste des URL inspectées.

- **Sur chatgpt.com et sur les sites que tu actives**, TrackerCut nettoie les liens et certaines URL visibles. Quand le site écrit du texte ou du HTML dans le presse-papiers, TrackerCut nettoie les liens contenus dans cette écriture. Il ne lit pas le presse-papiers.
- **Sur tout le web** est désactivé par défaut. Chrome initialise le moteur de règles au chargement de TrackerCut. Si tu accordes l’accès à tous les sites HTTP et HTTPS, le navigateur applique les règles locales aux URL des pages ouvertes sans transmettre de relevé de navigation à TrackerCut. La désactivation du mode supprime les règles et révoque cet accès global. Le nettoyage du contenu des pages demande une activation séparée sur chaque site hors ChatGPT.
- **Inspecter un lien** traite l’adresse collée dans le panneau, uniquement en mémoire. L’adresse n’est pas ouverte.
- **Inspecter un article** analyse le Markdown, le texte brut ou le HTML collés dans un onglet de l’extension. Le texte d’origine, l’aperçu et le résultat restent en mémoire. La copie écrit le texte choisi. Le brouillon de signalement omet le chemin, les valeurs et le fragment de l’URL. Il reste dans l’onglet jusqu’à ce que tu choisisses de le copier. La commande locale lit les fichiers que tu lui indiques.
- **Sur X**, si tu actives le site, TrackerCut garde en mémoire les couples d’URL courte et développée, à partir des données de la page et des réponses déjà demandées par X pour les publications. Ces couples sont effacés à la fermeture du document. TrackerCut ne contacte pas t.co. L’ouverture du lien peut toujours suivre le parcours de sécurité de X.

Le navigateur conserve tes autorisations et les règles de navigation activées. Tu peux les désactiver dans le panneau ou gérer les autorisations dans le navigateur. TrackerCut ne crée ni ne remplace de code d’affiliation.

Contact · [Issues du projet](https://github.com/bluetouff/trackercut/issues).
