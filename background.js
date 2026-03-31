const EVENTS_STORAGE_KEY = "gtm_events";
const BADGE_COLOR_STORAGE_KEY = "badge_color";
const DEFAULT_BADGE_COLOR = "#d93025";

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toArgumentArray(value) {
  if (Array.isArray(value)) {
    return value;
  }

  if (!isPlainObject(value)) {
    return [];
  }

  const numericKeys = Object.keys(value)
    .filter(key => /^\d+$/.test(key))
    .sort((left, right) => Number(left) - Number(right));

  if (!numericKeys.length) {
    return [];
  }

  return numericKeys.map(key => value[key]);
}

function normalizeCommandEvent(args) {
  const [command, secondArg, thirdArg, ...rest] = args;
  const normalized = {
    kind: "command",
    command
  };

  if (command === "js") {
    normalized.value = secondArg;
  } else if (command === "config") {
    normalized.target = secondArg;

    if (isPlainObject(thirdArg)) {
      normalized.params = thirdArg;
    }
  } else if (command === "consent") {
    normalized.action = secondArg;

    if (isPlainObject(thirdArg)) {
      normalized.params = thirdArg;
    }
  } else if (command === "set") {
    if (isPlainObject(secondArg)) {
      normalized.params = secondArg;
    } else {
      normalized.field = secondArg;
      normalized.value = thirdArg;
    }
  } else {
    if (secondArg !== undefined) {
      normalized.arg_1 = secondArg;
    }

    if (thirdArg !== undefined) {
      normalized.arg_2 = thirdArg;
    }
  }

  if (rest.length) {
    normalized.extraArgs = rest;
  }

  return normalized;
}

function normalizeEventForCount(event) {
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

function isTrackedBusinessEvent(event) {
  if (!event || typeof event.event !== "string") {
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

function countBusinessEvents(events) {
  return events
    .map(normalizeEventForCount)
    .filter(isTrackedBusinessEvent)
    .length;
}

async function getStoredEvents() {
  const result = await chrome.storage.local.get(EVENTS_STORAGE_KEY);
  return Array.isArray(result[EVENTS_STORAGE_KEY]) ? result[EVENTS_STORAGE_KEY] : [];
}

async function saveStoredEvents(events) {
  await chrome.storage.local.set({ [EVENTS_STORAGE_KEY]: events });
}

async function getBadgeColor() {
  const result = await chrome.storage.local.get(BADGE_COLOR_STORAGE_KEY);
  return typeof result[BADGE_COLOR_STORAGE_KEY] === "string"
    ? result[BADGE_COLOR_STORAGE_KEY]
    : DEFAULT_BADGE_COLOR;
}

async function saveBadgeColor(color) {
  await chrome.storage.local.set({ [BADGE_COLOR_STORAGE_KEY]: color });
}

function getBadgeText(count) {
  if (count <= 0) {
    return "";
  }

  return count > 99 ? "99+" : String(count);
}

async function updateBadgeCount(count) {
  const badgeColor = await getBadgeColor();
  await chrome.action.setBadgeBackgroundColor({ color: badgeColor });
  await chrome.action.setBadgeText({ text: getBadgeText(count) });
}

async function syncBadgeWithStoredEvents() {
  const events = await getStoredEvents();
  await updateBadgeCount(countBusinessEvents(events));
}

// merge all arguments into one clean object
function normalizeEvent(args) {
  let normalizedArgs = toArgumentArray(args);

  // gtag pushes often arrive as a single nested array/arguments payload.
  // Unwrap one level so commands like ["event", "purchase", {...}] parse correctly.
  if (normalizedArgs.length === 1) {
    const first = normalizedArgs[0];

    if (Array.isArray(first)) {
      normalizedArgs = first;
    } else if (isPlainObject(first)) {
      const nested = toArgumentArray(first);
      if (nested.length) {
        normalizedArgs = nested;
      }
    }
  }

  if (!normalizedArgs.length) {
    return {};
  }

  if (normalizedArgs.length === 1 && isPlainObject(normalizedArgs[0])) {
    return {
      kind: "event",
      ...normalizedArgs[0]
    };
  }

  if (normalizedArgs[0] === "event") {
    return {
      kind: "event",
      event: normalizedArgs[1],
      ...(isPlainObject(normalizedArgs[2]) ? normalizedArgs[2] : {}),
      ...(normalizedArgs.length > 3 ? { extraArgs: normalizedArgs.slice(3) } : {})
    };
  }

  if (typeof normalizedArgs[0] === "string") {
    return normalizeCommandEvent(normalizedArgs);
  }

  return normalizedArgs.reduce((merged, item, index) => {
    if (isPlainObject(item)) {
      return { ...merged, ...item };
    }

    merged[`arg_${index}`] = item;
    return merged;
  }, { kind: "unknown" });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "GTM_EVENT") {
    (async () => {
      const normalized = normalizeEvent(msg.payload);

      if (Object.keys(normalized).length > 0) {
        const finalEvent = {
          ...normalized,
          timestamp: new Date().toISOString()
        };

        console.log("Captured Event:", finalEvent); // DEBUG

        const events = await getStoredEvents();
        events.unshift(finalEvent);
        await saveStoredEvents(events);
        await updateBadgeCount(countBusinessEvents(events));
        chrome.runtime.sendMessage({ type: "EVENTS_UPDATED" });
      }

      sendResponse({ success: true });
    })();

    return true;
  }

  if (msg.type === "GET_EVENTS") {
    (async () => {
      const events = await getStoredEvents();
      sendResponse(events);
    })();

    return true;
  }

  if (msg.type === "CLEAR_EVENTS") {
    (async () => {
      await saveStoredEvents([]);
      await updateBadgeCount(0);
      sendResponse({ success: true });
    })();

    return true;
  }

  if (msg.type === "GET_BADGE_COLOR") {
    (async () => {
      const color = await getBadgeColor();
      sendResponse({ color });
    })();

    return true;
  }

  if (msg.type === "SET_BADGE_COLOR") {
    (async () => {
      if (typeof msg.color === "string") {
        await saveBadgeColor(msg.color);
        await syncBadgeWithStoredEvents();
      }

      sendResponse({ success: true });
    })();

    return true;
  }
});

chrome.runtime.onInstalled.addListener(() => {
  syncBadgeWithStoredEvents();
});

chrome.runtime.onStartup.addListener(() => {
  syncBadgeWithStoredEvents();
});

syncBadgeWithStoredEvents();