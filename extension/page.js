"use strict";

(() => {
  const { cleanText, cleanUrl } = LiensClairsURL;
  const cleanHref = value => cleanUrl(value, document.baseURI);

  function wrapMethod(target, name, wrap) {
    const descriptor = target && Object.getOwnPropertyDescriptor(target, name);
    if (!descriptor || typeof descriptor.value !== "function") return;
    Object.defineProperty(target, name, { ...descriptor, value: wrap(descriptor.value) });
  }

  for (const prototype of [HTMLAnchorElement.prototype, HTMLAreaElement.prototype]) {
    const href = Object.getOwnPropertyDescriptor(prototype, "href");
    Object.defineProperty(prototype, "href", {
      ...href,
      set(value) {
        return href.set.call(this, cleanHref(value));
      }
    });
  }

  const setAttribute = Element.prototype.setAttribute;
  wrapMethod(Element.prototype, "setAttribute", original => function (name, value) {
    const isLink = this instanceof HTMLAnchorElement || this instanceof HTMLAreaElement;
    return original.call(this, name, isLink && typeof name === "string" &&
      name.toLowerCase() === "href" ? cleanHref(value) : value);
  });

  wrapMethod(window, "open", original => function (...args) {
    if (args.length) args[0] = cleanHref(args[0]);
    return original.apply(this, args);
  });

  function cleanHTML(html) {
    // Template contents stay inert and are never inserted into the live page.
    const template = document.createElement("template");
    template.innerHTML = html;
    let changed = false;
    for (const link of template.content.querySelectorAll("a[href],area[href]")) {
      const original = link.getAttribute("href");
      const clean = cleanHref(original);
      if (clean === original) continue;
      setAttribute.call(link, "href", clean);
      changed = true;
    }
    const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const clean = cleanText(node.data);
      if (clean === node.data) continue;
      node.data = clean;
      changed = true;
    }
    return changed ? template.innerHTML : html;
  }

  const clipboard = globalThis.Clipboard?.prototype;
  wrapMethod(clipboard, "writeText", original => function (value) {
    return arguments.length ? original.call(this, cleanText(value)) : original.call(this);
  });
  wrapMethod(clipboard, "write", original => function (items) {
    if (!Array.isArray(items) || !globalThis.ClipboardItem) return original.apply(this, arguments);
    let cleanedItems;
    try {
      cleanedItems = items.map(item => {
        if (!(item instanceof ClipboardItem) ||
            !item.types.some(type => type === "text/plain" || type === "text/html")) return item;
        const representations = Object.fromEntries(item.types.map(type => {
          const blob = item.getType(type);
          const sanitizer = type === "text/plain" ? cleanText : type === "text/html" ? cleanHTML : null;
          if (!sanitizer) return [type, blob];
          return [type, blob.then(async value => {
            try {
              const raw = await value.text();
              const clean = sanitizer(raw);
              return raw === clean ? value : new Blob([clean], { type: value.type || type });
            } catch {
              return value;
            }
          })];
        }));
        return new ClipboardItem(representations, { presentationStyle: item.presentationStyle });
      });
    } catch {
      return original.call(this, items);
    }
    // Call synchronously to retain the activation of the native Copy button.
    return original.call(this, cleanedItems);
  });
})();
