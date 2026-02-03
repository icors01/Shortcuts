# Browser Shortcuts Manager

A local web application that allows you to create and use custom keyboard shortcuts to open and control your favorite streaming services like Twitch, YouTube, Netflix, and more.

## Features

- 🎮 **Custom Keyboard Shortcuts**: Create personalized shortcuts to open any website
- 🚀 **Quick Presets**: One-click addition of popular services (Twitch, YouTube, Netflix, Spotify)
- ⏯️ **Media Controls**: Global keyboard shortcuts to control media playback
- 💾 **Persistent Storage**: Your shortcuts are saved locally in your browser
- 🎨 **Beautiful UI**: Modern, responsive design that works on any device

## Project Structure

```
📁 Shortcuts/
├── 📄 index.html              # Main application page
├── 📄 popup.html              # Browser extension popup
├── 📄 manifest.json           # Extension configuration
├── 📁 scripts/
│   ├── app.js                 # Main application logic
│   ├── background.js          # Background service worker
│   ├── content.js             # Content script for injecting into web pages
│   └── popup.js               # Popup script
├── 📁 styles/
│   ├── styles.css             # Main application styles
│   └── popup-styles.css       # Popup styles
├── 📁 images/
│   └── BG1.png               # Logo and extension icon
├── 📁 docs/
│   └── INSTALLATION.md        # Installation instructions
└── 📄 README.md               # This file

```

## How to Use

1. **Open the App**: Double-click `index.html` to open it in your browser
2. **Add Shortcuts**: 
   - Use quick preset buttons for popular services, or
   - Manually add custom shortcuts by filling in the form
3. **Record Key Combinations**: Click the shortcut input field and press your desired key combination
4. **Use Your Shortcuts**: Keep the page open in a tab and press your shortcuts anywhere to open the URLs

## Keyboard Shortcuts

### Custom Shortcuts
- Configure any key combination (e.g., Ctrl+Alt+T for Twitch)
- Shortcuts work when the page is open in any tab

### Global Media Controls
- **Ctrl + Shift + P**: Play/Pause media
- **Ctrl + Shift + >**: Next track
- **Ctrl + Shift + <**: Previous track

## Default Presets

- **Twitch**: Ctrl+Alt+T
- **YouTube**: Ctrl+Alt+Y
- **Netflix**: Ctrl+Alt+N
- **Spotify Web**: Ctrl+Alt+S

## Technical Details

- Pure HTML, CSS, and JavaScript (no dependencies)
- Uses localStorage for persistent data storage
- Works completely offline once opened
- No server or installation required
- Organized file structure for better maintainability:
  - `scripts/` - All JavaScript functionality
  - `styles/` - CSS stylesheets
  - `images/` - Image assets (icons and logos)
  - `docs/` - Documentation files
- Firefox
- Safari
- Opera

## Limitations

- Shortcuts only work when the application page is open in your browser
- Media controls work for the current browser tab
- Cannot control applications outside the browser

Enjoy your streamlined browsing experience! 🎉
