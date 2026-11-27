# Article regression corpus / Corpus de régression pour les articles

[English](#english) · [Français](#français)

## English

[Markdown cases](markdown.json) and [HTML cases](html.json) record synthetic inputs, expected source text after cleaning, removed names and the count of protected links. A missing `expected` means the input is preserved. `node --test test/article.test.mjs` checks exact text, line numbers and offsets, and applies the cleaner again to check that the result is stable.

- **Tracking rules** · Campaign tags and click IDs are removed. Amazon and eBay attribution parameters are removed on the matching domains only. Product options, fragments and signed or sign-in URLs are preserved. [Rule sources](../../RULES.md)
- **Markdown syntax** · Links, references, footnotes, tables, and escapes are tested alongside untouched code, front matter, and raw HTML attributes. There is a negative case where removing a parameter would expose punctuation and change a bare link’s destination. [CommonMark](https://spec.commonmark.org/0.31.2/) · [GFM](https://github.github.com/gfm/)
- **HTML and WordPress** · Attribute quoting, entity escapes, multiline markup and scoped links are checked. Gutenberg cases include nested and self-closing blocks and blocks with URLs stored in their comment metadata. [Block markup](https://developer.wordpress.org/block-editor/getting-started/fundamentals/markup-representation-block/)

For a new case, start with a synthetic URL that reproduces the behavior. Include the result you expect and the reason the parameter should be removed or preserved. The report draft in the inspector can supply the hostname, line number and parameter names for a change in its preview.

## Français

[Les cas Markdown](markdown.json) et [les cas HTML](html.json) contiennent les entrées fictives, le texte attendu après nettoyage, les noms retirés et le nombre de liens protégés. Sans champ `expected`, l’entrée doit rester identique. `node --test test/article.test.mjs` vérifie le texte exact, les lignes et les positions, puis relance le nettoyage pour vérifier la stabilité du résultat.

- **Suivi** · Les paramètres de campagne et les identifiants de clic sont retirés. Les paramètres d’affiliation Amazon et eBay le sont sur les domaines prévus. Les options produit, les fragments et les URL signées ou de connexion sont préservés. [Sources des règles](../../RULES.md#français)
- **Syntaxe Markdown** · Liens, références, notes, tableaux et échappements sont testés avec du code, des métadonnées d’en-tête et des attributs HTML à préserver. Un cas vérifie que la ponctuation d’une URL brute ne change pas sa destination après nettoyage. [CommonMark](https://spec.commonmark.org/0.31.2/) · [GFM](https://github.github.com/gfm/)
- **HTML et WordPress** · Les tests couvrent les guillemets, les entités, le balisage multiligne et la portée des liens. Les cas Gutenberg comprennent les blocs imbriqués, les blocs autofermants et les URL stockées dans les métadonnées de commentaires. [Balisage des blocs](https://developer.wordpress.org/block-editor/getting-started/fundamentals/markup-representation-block/)

Pour ajouter un cas, pars d’une URL fictive qui reproduit le comportement. Indique le résultat attendu et pourquoi le paramètre doit être retiré ou conservé. Le brouillon de signalement de l’inspecteur peut fournir le nom d’hôte, la ligne et les noms des paramètres pour un changement de l’aperçu.
