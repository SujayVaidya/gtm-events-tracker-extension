// inject script into page context
const script = document.createElement("script");
script.src = chrome.runtime.getURL("inject.js");
script.onload = function () {
  this.remove();
};
(document.head || document.documentElement).appendChild(script);

// listen to events from page
window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  if (!event.data) return;

  if (event.data.type === "GTM_EVENT") {
    chrome.runtime.sendMessage({
      type: "GTM_EVENT",
      payload: event.data.payload
    });
  }
});