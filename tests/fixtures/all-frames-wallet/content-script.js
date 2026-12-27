// Injects a page provider the way UniSat's public extension source does.
const container = document.head || document.documentElement;
const script = document.createElement("script");
script.src = chrome.runtime.getURL("page-provider.js");
container.insertBefore(script, container.children[0]);
script.remove();
