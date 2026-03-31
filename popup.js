const eventsContainer = document.getElementById("events");
const badgeColorInput = document.getElementById("badgeColor");

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeEventForView(event) {
  if (!event || typeof event !== "object") {
    return null;
  }

  if (event.event) {
    return event;
  }

  if (event.kind === "command" || event.command) {
    return event;
  }

  if (event[0] === "event") {
    return {
      kind: "event",
      event: event[1],
      ...(isPlainObject(event[2]) ? event[2] : {}),
      timestamp: event.timestamp
    };
  }

  if (typeof event[0] === "string") {
    return {
      kind: "command",
      command: event[0],
      arg_1: event[1],
      arg_2: event[2],
      timestamp: event.timestamp
    };
  }

  return event;
}

function formatEventJson(event) {
  return JSON.stringify(event, null, 2);
}

function escapeCSVValue(value) {
  const stringValue = String(value ?? "");
  return `"${stringValue.replace(/"/g, '""')}"`;
}

function isTrackedBusinessEvent(event) {
  if (!event || !event.event) {
    return false;
  }

  if (event.event.startsWith("gtm.")) {
    return false;
  }

  const ignoredEvents = new Set(["gtag.js", "page_view"]);
  if (ignoredEvents.has(event.event)) {
    return false;
  }

  return true;
}

function getDisplayEvents(events) {
  return events
    .map(normalizeEventForView)
    .filter(event => event !== null)
    .filter(isTrackedBusinessEvent);
}

function getEventTitle(event, index) {
  if (event.event) {
    return `${index + 1}. ${event.event}`;
  }

  if (event.command === "config") {
    return `${index + 1}. config${event.target ? `: ${event.target}` : ""}`;
  }

  if (event.command === "consent") {
    return `${index + 1}. consent${event.action ? `: ${event.action}` : ""}`;
  }

  if (event.command) {
    return `${index + 1}. ${event.command}`;
  }

  return `${index + 1}. Unnamed Event`;
}

// render all event data
function renderEvents(events) {
  const displayEvents = getDisplayEvents(events);

  eventsContainer.innerHTML = "";

  if (!displayEvents.length) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";
    emptyState.textContent = "No business events captured yet.";
    eventsContainer.appendChild(emptyState);
    return;
  }

  displayEvents.forEach((event, index) => {
    const wrapper = document.createElement("div");
    wrapper.className = "event";

    const title = document.createElement("div");
    title.className = "title";
    title.textContent = getEventTitle(event, index);

    const meta = document.createElement("div");
    meta.className = "event-meta";
    meta.textContent = event.timestamp || "";

    const pre = document.createElement("pre");
    pre.textContent = formatEventJson(event);

    wrapper.appendChild(title);
    wrapper.appendChild(meta);
    wrapper.appendChild(pre);

    eventsContainer.appendChild(wrapper);
  });
}

// load events
function loadEvents() {
  chrome.runtime.sendMessage({ type: "GET_EVENTS" }, (events) => {
    renderEvents(events || []);
  });
}

function loadBadgeColor() {
  chrome.runtime.sendMessage({ type: "GET_BADGE_COLOR" }, (response) => {
    if (!response || typeof response.color !== "string") {
      return;
    }

    badgeColorInput.value = response.color;
  });
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "EVENTS_UPDATED") {
    loadEvents();
  }
});

// convert to CSV
function convertToCSV(events) {
  const trackedEvents = events
    .map(normalizeEventForView)
    .filter(isTrackedBusinessEvent);

  if (!trackedEvents.length) return "";

  const headers = ["event_name", "timestamp", "page_type", "json"];

  const rows = trackedEvents.map(event => {
    const eventName = event.event || event.command || "";
    const timestamp = event.timestamp || "";
    const pageType = event.pagetype || event.page_type || event.pageType || "";
    const json = JSON.stringify(event);

    return [eventName, timestamp, pageType, json]
      .map(escapeCSVValue)
      .join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}

// download CSV
function downloadCSV(csv) {
  if (!csv) return;

  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "gtm-events.csv";
  a.click();
}

// buttons
document.getElementById("refresh").onclick = loadEvents;

document.getElementById("export").onclick = () => {
  chrome.runtime.sendMessage({ type: "GET_EVENTS" }, (events) => {
    const csv = convertToCSV(events || []);
    downloadCSV(csv);
  });
};

document.getElementById("clear").onclick = () => {
  chrome.runtime.sendMessage({ type: "CLEAR_EVENTS" }, () => {
    loadEvents();
  });
};

badgeColorInput.oninput = (event) => {
  const color = event.target.value;
  chrome.runtime.sendMessage({ type: "SET_BADGE_COLOR", color });
};

// initial load
loadEvents();
loadBadgeColor();