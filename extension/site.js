"use strict";

const LiensClairsSite = (() => {
  const linkSelector = "a[href],area[href]";
  const eventTypes = ["pointerover", "pointerdown", "focusin", "click", "auxclick", "contextmenu", "dragstart"];

  function cleanLink(link) {
    const href = link.getAttribute("href");
    const cleaned = LiensClairsURL.cleanUrl(href, document.baseURI);
    if (cleaned !== href) link.setAttribute("href", cleaned);
  }

  function watch({ scanText, changeAttributes = [] } = {}) {
    const scan = node => {
      if (node.nodeType === Node.ELEMENT_NODE && node.matches(linkSelector)) cleanLink(node);
      node.querySelectorAll?.(linkSelector).forEach(cleanLink);
      scanText?.(node);
    };
    const processChanges = records => {
      for (const record of records) {
        if (record.type === "attributes") {
          if (record.attributeName === "href" && record.target.matches(linkSelector)) cleanLink(record.target);
          else if (record.attributeName !== "href") scanText?.(record.target);
        } else if (record.type === "characterData") {
          scanText?.(record.target);
        } else {
          for (const node of record.addedNodes) scan(node);
        }
      }
    };
    const observer = new MutationObserver(processChanges);
    observer.observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["href", ...changeAttributes],
      characterData: Boolean(scanText)
    });
    scan(document);

    function beforeLinkAction(event) {
      const link = event.composedPath().find(node => node.matches?.(linkSelector));
      if (!link) return;
      cleanLink(link);
      // Recheck attributes written by page handlers during this interaction.
      queueMicrotask(() => cleanLink(link));
    }

    for (const type of eventTypes) window.addEventListener(type, beforeLinkAction, true);
    return () => {
      observer.disconnect();
      for (const type of eventTypes) window.removeEventListener(type, beforeLinkAction, true);
    };
  }

  return { watch };
})();
