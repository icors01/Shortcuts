# Media Control Hub - Installation Guide

A Chrome/Edge browser extension that lets you control streaming services (Twitch, YouTube, SoundCloud, Netflix, Spotify) with global keyboard shortcuts!

## 🚀 Installation Steps

### For Chrome/Edge:

1. **Open Extension Management**
   - Chrome: Go to `chrome://extensions/`
   - Edge: Go to `edge://extensions/`

2. **Enable Developer Mode**
   - Toggle the "Developer mode" switch in the top-right corner

3. **Load the Extension**
   - Click "Load unpacked"
   - Navigate to `C:\Users\Bowser\Downloads\Shortcuts`
   - Select the folder and click "Select Folder"

4. **Done!** The extension is now installed

## 🎮 Default Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| **Alt+1** | Toggle YouTube playback |
| **Alt+2** | Toggle Twitch playback |
| **Alt+Down** | Toggle SoundCloud playback |
| **Unassigned** | Next SoundCloud track |
| **Unassigned** | Previous SoundCloud track |

## ⚙️ Customize Shortcuts

1. Go to `chrome://extensions/shortcuts` (or `edge://extensions/shortcuts`)
2. Find "Media Control Hub"
3. Click the pencil icon next to any shortcut
4. Press your desired key combination
5. Click "OK"

## 💡 How to Use

1. **Open Your Streaming Sites**
   - Open Twitch, YouTube, SoundCloud, Netflix, or Spotify in tabs
   - Start playing videos or music

2. **Use Keyboard Shortcuts**
   - Press your shortcuts from ANY tab
   - No need to switch to the media tab!
   - Works globally across all browser tabs

3. **Click the Extension Icon**
   - See all active media tabs
   - Manual controls for each service
   - View current shortcut mappings

## ✨ Features

- ✅ **True Global Shortcuts** - Works from any tab or window
- ✅ **Multi-Tab Control** - Control multiple streams at once
- ✅ **Smart Detection** - Automatically finds media in tabs
- ✅ **Site-Specific Controls** - Optimized for each platform
- ✅ **Clean UI** - Beautiful popup interface
- ✅ **Notifications** - Visual feedback for actions

## 🎯 Supported Services

- **Twitch** - Full support for streams and VODs
- **YouTube** - Videos, music, and live streams
- **SoundCloud** - Web player tracks and playlists
- **Netflix** - Movies and shows
- **Spotify Web** - Music and podcasts
- **Plus**: Hulu, Disney+, Prime Video, and more!

## 🔧 Troubleshooting

### Shortcuts not working?
1. Make sure the extension is enabled
2. Check if shortcuts conflict with other extensions
3. Try customizing the shortcuts to different keys
4. Refresh the streaming tab

### Media not detected?
1. Start playing the video/audio first
2. Refresh the tab
3. Click the extension icon to see detected tabs

### Icons not showing?
The placeholder icons are temporary. For better icons:
1. Create 16x16, 48x48, and 128x128 PNG images
2. Name them `icon16.png`, `icon48.png`, `icon128.png`
3. Replace the placeholder files in the extension folder
4. Reload the extension

## 📝 Notes

- Extension works entirely in your browser - no data leaves your computer
- No account or login required
- Completely free and open source
- Settings are saved locally in your browser

## 🛠️ Development

This extension uses:
- **Manifest V3** (latest Chrome extension format)
- **Content Scripts** for media detection and control
- **Background Service Worker** for keyboard shortcuts
- **Chrome Commands API** for global shortcuts

## 📄 Files

- `manifest.json` - Extension configuration
- `background.js` - Background service worker
- `content.js` - Injected into streaming sites
- `popup.html` - Extension popup UI
- `popup.js` - Popup functionality
- `popup-styles.css` - Popup styling

---

**Enjoy seamless media control! 🎉**

If you have any issues, make sure all files are in the same directory and reload the extension.
