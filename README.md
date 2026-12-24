# Media Control Hub

Media Control Hub is a Manifest V3 browser extension for controlling media across tabs in Chrome, Edge, and Brave. Use the toolbar popup to play or pause a specific tab, skip tracks, toggle shuffle, or put an eligible video into Picture-in-Picture.

## Screenshots

| Media controls | Keyboard shortcuts |
| --- | --- |
| ![Media Control Hub showing playback controls, track navigation, shuffle, and Picture-in-Picture across Kick, SoundCloud, YouTube, and Twitch](docs/screenshots/media-tabs-live.png) | ![Media Control Hub showing the expanded shortcuts list with the SoundCloud Alt+Down binding](docs/screenshots/shortcuts.png) |

## Install or update

1. Clone this repository or download and extract it from GitHub.
2. Open your browser's extensions page. Use `chrome://extensions` in Chrome, `edge://extensions` in Edge, or `brave://extensions` in Brave.
3. Enable **Developer mode**, select **Load unpacked**, and choose the folder that contains `manifest.json`.
4. Pin **Media Control Hub** from the browser's Extensions menu to keep it handy.

If the extension is already loaded, update the files in that same folder, then select **Reload** on its extension card. Refresh any media tabs that were open during the update.

## Use the hub

- **Media tabs** lets you arrange tabs in your preferred order. Drag a row by its handle, or focus the handle and press the Up or Down arrow key. The order is saved in this browser profile and survives extension reloads. Each row shows the tab title, site icon, and playback state, with controls for that exact tab and a separate button to open it.
- **Play and pause** are available on supported players. The extension has built-in site access for YouTube, Twitch, SoundCloud, Spotify Web, Netflix, Hulu, and Disney+.
- **Other sites** can appear when the browser detects audio. Select **Enable** to grant access to that site. For a paused or muted player, open its tab and use **Enable this site** in the popup. Controls depend on whether the extension can reach the player.
- **Previous and next track** appear for SoundCloud and Spotify Web when the player exposes them. **Shuffle** uses the site's own setting and also appears on other enabled sites when the hub can identify their shuffle toggle.
- **Picture-in-Picture** appears on eligible videos. Click the small PiP icon to enter or exit. If the browser requires a click inside the page, the hub opens the tab and offers an in-page button.
- **Shortcuts** starts collapsed. Expand it to see your current assignments and select **Edit shortcuts** to change them.

## Default keyboard shortcuts

| Action | Suggested binding |
| --- | --- |
| Toggle YouTube playback | `Alt+1` |
| Toggle Twitch playback | `Alt+2` |
| Toggle SoundCloud playback | `Alt+Down` |
| Next SoundCloud track | Unassigned |
| Previous SoundCloud track | Unassigned |

Use **Edit shortcuts** to assign Next and Previous SoundCloud track or change any binding. The browser may leave a suggested shortcut unassigned if the keys are already in use. When there are multiple tabs for a service, a shortcut prefers the active tab for that service, then the last remembered tab, then the most recently accessed matching tab.

## Standalone URL launcher

Open `index.html` to create shortcuts that open websites. The launcher saves its shortcuts locally and listens for them while that page has focus. Manage playback and browser-wide bindings through the extension popup.

## Project layout

- `manifest.json` defines the extension, permissions, and browser commands.
- `popup.html`, `styles/popup-styles.css`, and `scripts/popup.js` implement the toolbar UI.
- `scripts/background.js` handles discovery, permissions, and command routing.
- `scripts/content.js` reads player state and runs controls inside media tabs.
- `index.html`, `styles/styles.css`, and `scripts/app.js` implement the URL launcher.
