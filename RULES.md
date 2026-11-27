# TrackerCut rules / Règles de TrackerCut

[Français](#français)

## English

- **Campaign tags** such as `utm_source` and `utm_campaign` describe how a visitor arrived. TrackerCut recognizes known UTM keys, plus click identifiers such as `gclid` and `fbclid`. [Google campaign documentation](https://support.google.com/analytics/answer/10917952)
- **Store tracking** is matched against the destination domain. Amazon’s `tag` attributes a referral to an associate, and eBay’s `campid` and related keys attribute partner traffic. An unrelated website can use `tag` for a completely different purpose, so TrackerCut preserves it there. [Amazon Associates](https://affiliate-program.amazon.com/help/node/topic/G6253GFSARDQENZR) · [eBay Developers](https://developer.ebay.com/api-docs/buy/static/ref-epn-link.html)
- **Functional parameters** such as an eBay product variation (`var`), a language selection, and a page fragment are preserved. Recognized signing and sign-in markers protect the entire address.
- **Web-wide mode** applies to top-level GET navigation. It protects encoded parameter names in case they carry a signature, and leaves other traffic alone. Cleaning within a selected site and the inspector recognize URL-encoded tracking keys.

The rules are shipped with the extension in [tracker-rules.json](tracker-rules.json). X link labels use metadata already provided by X. Unknown destinations and unrelated shorteners remain as supplied. [X Help](https://help.x.com/en/using-x/how-to-post-a-link)

## Français

- **Paramètres de campagne** comme `utm_source` et `utm_campaign` décrivent l’origine d’une visite. TrackerCut reconnaît les clés UTM courantes et certains identifiants de clic, dont `gclid` et `fbclid`. [Documentation Google Analytics](https://support.google.com/analytics/answer/10917952?hl=fr)
- **Suivi des boutiques** · Les règles s’appliquent selon le domaine de destination. Le `tag` d’Amazon attribue une visite à un partenaire, comme le font `campid` et les clés associées chez eBay. Sur un autre site, `tag` peut servir à tout autre chose et reste intact. [Amazon Associates](https://affiliate-program.amazon.com/help/node/topic/G6253GFSARDQENZR) · [eBay Developers](https://developer.ebay.com/api-docs/buy/static/ref-epn-link.html)
- **Paramètres fonctionnels** · La variante d’un article eBay (`var`), la langue et le fragment restent en place. Les marqueurs de signature et de connexion reconnus protègent l’adresse entière.
- **Mode global** · Les règles s’appliquent uniquement à la navigation principale en GET. Les noms de paramètres encodés sont préservés au cas où ils porteraient une signature. Le nettoyage sur les sites activés et l’inspecteur reconnaissent les clés de suivi encodées.

Les règles sont embarquées dans l’extension et viennent de [tracker-rules.json](tracker-rules.json). Sur X, TrackerCut utilise les métadonnées déjà fournies par la page. Les destinations inconnues et les autres raccourcisseurs restent tels quels. [Aide X](https://help.x.com/en/using-x/how-to-post-a-link)
