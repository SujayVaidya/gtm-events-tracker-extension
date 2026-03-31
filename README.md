# SV's GTM Event Tracker Extension

Chrome extension to capture `dataLayer.push(...)` activity, display tracked GTM business events in a popup, and export captured events to CSV.

## Features

- Hooks into `window.dataLayer` from page context and captures push payloads.
- Stores events in extension local storage.
- Shows captured events in the popup (newest first).
- Filters out non-business events (`gtm.*`, `gtag.js`, `page_view`) for display and badge count.
- Exports tracked events to CSV (`event_name`, `timestamp`, `page_type`, `json`).
- Lets you customize extension badge color.
- Supports clearing all stored events.

## Project Structure

- `manifest.json`: Extension configuration (MV3), permissions, scripts.
- `content.js`: Injects script into page and forwards events to extension runtime.
- `inject.js`: Runs in page context, hooks `dataLayer`, serializes payloads safely.
- `background.js`: Normalizes events, stores them, updates badge, handles messages.
- `popup.html`: Popup UI.
- `popup.js`: Popup rendering, filtering, export, actions.

## How It Works

1. `content.js` injects `inject.js` into the active page.
2. `inject.js` wraps `dataLayer.push` and posts captured arguments via `window.postMessage`.
3. `content.js` listens for those messages and sends them to `background.js`.
4. `background.js` normalizes and stores events, then notifies popup listeners.
5. `popup.js` requests events, renders tracked business events, and exports CSV on demand.

## Install (Developer Mode)

1. Open Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this project folder.
5. Open a website that uses GTM/dataLayer and trigger events.
6. Click the extension icon to view captured events.

## Usage

- `Refresh`: Reload popup event list.
- `Export CSV`: Download currently tracked business events.
- `Clear`: Remove all stored events and reset badge count.
- `Badge color`: Change badge background color.

## Permissions

- `storage`: Persist captured events and badge color.
- `activeTab`: Access current tab context for extension interactions.
- `scripting`: Support script execution/injection behavior used by extension flow.

## Notes

- Data is stored locally in Chrome extension storage (`chrome.storage.local`).
- Event capture is broad (`<all_urls>` in manifest), so use this only in trusted testing scenarios.
- CSV export includes serialized event JSON for full payload inspection.

## Future Improvements

- Add event search/filter in popup.
- Add per-domain capture toggle.
- Add max retention limit and auto-pruning.
- Add import/export of raw JSON sessions.
