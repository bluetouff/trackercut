"use strict";

function installPageHooks({ links = false } = {}) {
  const { cleanText, cleanUrl } = LiensClairsURL;
  let active = true;
  const undo = [];
  const cleanHref = value => active ? cleanUrl(value, document.baseURI) : value;

  function wrapMethod(target, name, wrap) {
    const descriptor = target && Object.getOwnPropertyDescriptor(target, name);
    if (!descriptor || typeof descriptor.value !== "function") return;
    const value = wrap(descriptor.value);
    Object.defineProperty(target, name, { ...descriptor, value });
    undo.push(() => {
      if (Object.getOwnPropertyDescriptor(target, name)?.value === value) {
        Object.defineProperty(target, name, descriptor);
      }
    });
  }

  const setAttribute = Element.prototype.setAttribute;
  if (links) {
    for (const prototype of [HTMLAnchorElement.prototype, HTMLAreaElement.prototype]) {
      const href = Object.getOwnPropertyDescriptor(prototype, "href");
      const setter = function (value) {
        return href.set.call(this, cleanHref(value));
      };
      Object.defineProperty(prototype, "href", { ...href, set: setter });
      undo.push(() => {
        if (Object.getOwnPropertyDescriptor(prototype, "href")?.set === setter) {
          Object.defineProperty(prototype, "href", href);
        }
      });
    }
    wrapMethod(Element.prototype, "setAttribute", original => function (name, value) {
      const isLink = this instanceof HTMLAnchorElement || this instanceof HTMLAreaElement;
      return original.call(this, name, isLink && typeof name === "string" &&
        name.toLowerCase() === "href" ? cleanHref(value) : value);
    });
    wrapMethod(window, "open", original => function (...args) {
      if (args.length) args[0] = cleanHref(args[0]);
      return original.apply(this, args);
    });
  }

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
    return active && arguments.length ? original.call(this, cleanText(value)) : original.apply(this, arguments);
  });
  wrapMethod(clipboard, "write", original => function (items) {
    if (!active || !Array.isArray(items) || !globalThis.ClipboardItem) return original.apply(this, arguments);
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
  return () => {
    active = false;
    undo.reverse().forEach(restore => restore());
  };
}
