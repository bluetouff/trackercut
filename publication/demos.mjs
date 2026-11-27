import { readFile } from "node:fs/promises";

export async function demoPages() {
  const template = await readFile(new URL("./demo.html", import.meta.url), "utf8");
  const icon = "data:image/png;base64," +
    (await readFile(new URL("../extension/icon128.png", import.meta.url))).toString("base64");
  const original = "https://example.org/report?lang=en&amp;utm_source=chatgpt.com#data";
  const before = original.replace("&amp;utm_source=chatgpt.com", "<mark>&amp;utm_source=chatgpt.com</mark>");
  const chat = {
    BEFORE: before,
    AFTER: `<code id="demo-output">${original}</code>`,
    CONTENT_ATTRIBUTE: 'data-message-author-role="assistant"'
  };
  const x = {
    BEFORE: "<mark>https://t.co/Preview1</mark>",
    AFTER: '<a id="demo-output" href="https://t.co/Preview1" title="https://example.org/report?utm_source=social#data">https://t.co/Preview1</a>',
    CONTENT_ATTRIBUTE: 'data-testid="tweetText"'
  };
  const pages = [
    ["https://chatgpt.com/trackercut-demo-en", "chatgpt-en.png", "https://example.org/report?lang=en#data", {
      ...chat, LANG: "en", TITLE: "Clean links in ChatGPT",
      INTRO: "TrackerCut removes tracking tags from URLs in replies as you read and copy them.",
      BEFORE_LABEL: "Original URL", AFTER_LABEL: "With TrackerCut",
      NOTE: "Demonstration on a test page. The destination, language and fragment stay intact."
    }],
    ["https://chatgpt.com/trackercut-demo-fr", "chatgpt-fr.png", "https://example.org/report?lang=en#data", {
      ...chat, LANG: "fr", TITLE: "Des liens propres dans ChatGPT",
      INTRO: "TrackerCut retire les paramètres de suivi des URL dans la réponse et à la copie.",
      BEFORE_LABEL: "URL d’origine", AFTER_LABEL: "Avec TrackerCut",
      NOTE: "Démonstration sur une page de test. La destination, la langue et le fragment restent intacts."
    }],
    ["https://x.com/trackercut-demo-en", "x-en.png", "https://example.org/report#data", {
      ...x, LANG: "en", TITLE: "See where a link on X goes",
      INTRO: "When X makes the destination available, TrackerCut shows the address behind t.co.",
      BEFORE_LABEL: "Short URL", AFTER_LABEL: "Address shown by TrackerCut",
      NOTE: "Demonstration on a test page. Opening the link keeps X’s safety checks."
    }],
    ["https://x.com/trackercut-demo-fr", "x-fr.png", "https://example.org/report#data", {
      ...x, LANG: "fr", TITLE: "Voir la destination d’un lien sur X",
      INTRO: "Lorsque X fournit la destination, TrackerCut affiche l’adresse derrière t.co.",
      BEFORE_LABEL: "URL abrégée", AFTER_LABEL: "Adresse affichée par TrackerCut",
      NOTE: "Démonstration sur une page de test. L’ouverture du lien conserve les avertissements de X."
    }]
  ];
  return new Map(pages.map(([url, filename, expected, values]) => [url, {
    filename,
    expected,
    html: template.replace(/__([A-Z_]+)__/g, (_, key) => key === "ICON" ? icon : values[key])
  }]));
}
