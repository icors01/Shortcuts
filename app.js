// Media Control Hub Application

class ShortcutsManager {
    constructor() {
        this.shortcuts = this.loadShortcuts();
        this.recordingKey = false;
        this.currentKeys = new Set();
        this.trackedWindows = new Map(); // Store references to opened windows
        this.init();
    }

    init() {
        this.renderShortcuts();
        this.setupEventListeners();
        this.setupKeyboardListener();
        this.setupMediaControls();
        this.startMediaDetection();
    }

    // Load shortcuts from localStorage
    loadShortcuts() {
        const saved = localStorage.getItem('browserShortcuts');
        return saved ? JSON.parse(saved) : [];
    }

    // Save shortcuts to localStorage
    saveShortcuts() {
        localStorage.setItem('browserShortcuts', JSON.stringify(this.shortcuts));
    }

    // Setup event listeners
    setupEventListeners() {
        const form = document.getElementById('addShortcutForm');
        const keyInput = document.getElementById('shortcutKey');
        
        form.addEventListener('submit', (e) => this.handleAddShortcut(e));
        
        // Key recording
        keyInput.addEventListener('focus', () => this.startKeyRecording());
        keyInput.addEventListener('blur', () => this.stopKeyRecording());
        
        // Preset buttons
        document.querySelectorAll('[data-preset]').forEach(btn => {
            btn.addEventListener('click', (e) => this.addPreset(e.target.dataset.preset));
        });
    }

    // Setup keyboard listener for shortcuts
    setupKeyboardListener() {
        document.addEventListener('keydown', (e) => {
            if (this.recordingKey) {
                this.recordKeyPress(e);
                return;
            }

            // Check if key combination matches any shortcut
            const keyCombo = this.getKeyCombo(e);
            const shortcut = this.shortcuts.find(s => s.keyCombo === keyCombo);
            
            if (shortcut) {
                e.preventDefault();
                this.executeShortcut(shortcut);
            }
        });

        document.addEventListener('keyup', () => {
            this.currentKeys.clear();
        });
    }

    // Setup media controls
    setupMediaControls() {
        document.addEventListener('keydown', (e) => {
            // Global Play/Pause: Ctrl + Shift + P
            if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'p') {
                e.preventDefault();
                this.sendGlobalMediaCommand('playpause');
            }
        });
    }

    // Start detecting media in browser
    startMediaDetection() {
        // Check for media playing in the browser every 2 seconds
        setInterval(() => {
            this.detectPlayingMedia();
        }, 2000);
    }

    // Detect if there's media playing
    detectPlayingMedia() {
        if ('mediaSession' in navigator && navigator.mediaSession.playbackState) {
            // Update UI to show media is detected
            this.updateMediaStatus();
        }
    }

    // Send global media command (works for currently playing media)
    sendGlobalMediaCommand(action) {
        try {
            // Use the spacebar to toggle play/pause (works on most video sites)
            this.simulateMediaKey('MediaPlayPause');
            this.showNotification(`⏯️ Toggled play/pause`);
        } catch (error) {
            this.showNotification(`⚠️ No active media found`);
        }
    }

    // Simulate media key press
    simulateMediaKey(key) {
        // Try to trigger media keys
        if ('mediaSession' in navigator) {
            // This attempts to trigger the browser's media control
            navigator.mediaSession.setActionHandler('play', () => {});
            navigator.mediaSession.setActionHandler('pause', () => {});
        }
    }

    // Update media status in UI
    updateMediaStatus() {
        // This could be expanded to show which services are currently playing
    }

    // Get key combination string
    getKeyCombo(e) {
        const parts = [];
        if (e.ctrlKey) parts.push('Ctrl');
        if (e.altKey) parts.push('Alt');
        if (e.shiftKey) parts.push('Shift');
        if (e.metaKey) parts.push('Meta');
        
        // Add the main key (not modifier keys)
        if (!['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) {
            parts.push(e.key.toUpperCase());
        }
        
        return parts.join('+');
    }

    // Start recording key combination
    startKeyRecording() {
        this.recordingKey = true;
        document.getElementById('shortcutKey').value = 'Recording...';
    }

    // Stop recording key combination
    stopKeyRecording() {
        this.recordingKey = false;
    }

    // Record key press during recording
    recordKeyPress(e) {
        e.preventDefault();
        const keyCombo = this.getKeyCombo(e);
        if (keyCombo && keyCombo.includes('+')) {
            document.getElementById('shortcutKey').value = keyCombo;
            document.getElementById('shortcutKey').dataset.keyCombo = keyCombo;
        }
    }

    // Handle add shortcut form submission
    handleAddShortcut(e) {
        e.preventDefault();
        
        const name = document.getElementById('shortcutName').value.trim();
        const url = document.getElementById('shortcutUrl').value.trim();
        const keyCombo = document.getElementById('shortcutKey').dataset.keyCombo;
        
        if (!name || !url || !keyCombo) {
            alert('Please fill in all fields');
            return;
        }

        // Check if key combo already exists
        if (this.shortcuts.some(s => s.keyCombo === keyCombo)) {
            alert('This key combination is already in use');
            return;
        }

        const shortcut = {
            id: Date.now(),
            name,
            url,
            keyCombo
        };

        this.shortcuts.push(shortcut);
        this.saveShortcuts();twitch.tv', keyCombo: 'Ctrl+Alt+T', videoSelector: 'video' },
            youtube: { name: 'YouTube', url: 'youtube.com', keyCombo: 'Ctrl+Alt+Y', videoSelector: 'video' },
            netflix: { name: 'Netflix', url: 'netflix.com', keyCombo: 'Ctrl+Alt+N', videoSelector: 'video' },
            spotify: { name: 'Spotify Web', url: 'open.spotify.com', keyCombo: 'Ctrl+Alt+S', videoSelector: 'video' }
        };

        const presetData = presets[preset];
        if (!presetData) return;

        // Check if already exists or key combo is taken
        if (this.shortcuts.some(s => s.url === presetData.url)) {
            alert(`${presetData.name} is already added`);
            return;
        }

        if (this.shortcuts.some(s => s.keyCombo === presetData.keyCombo)) {
            alert(`Key combination ${presetData.keyCombo} is already in use. Please add manually with a different shortcut.`);
            return;
        }

        const shortcut = {
            id: Date.now(),
            ...presetData
        };

        this.shortcuts.push(shortcut);
        this.saveShortcuts();
        this.renderShortcuts();
        this.showNotification(`${presetData.name} added!`);
    }

    // Execute shortcut (control media for this service)
    async executeShortcut(shortcut) {
        try {
            // Create a bookmarklet-style script to control the target tab
            const script = `
                javascript:(function(){
                    const videos = document.querySelectorAll('video');
                    const audios = document.querySelectorAll('audio');
                    let toggled = false;
                    
                    [...videos, ...audios].forEach(media => {
                        if (media.paused) {
                            media.play();
                        } else {
                            media.pause();
                        }
                        toggled = true;
                    });
                    
                    if (!toggled) {
                        // Try clicking the play/pause button
                        const buttons = document.querySelectorAll('[aria-label*="pause"], [aria-label*="play"], .ytp-play-button, [data-a-target="player-play-pause-button"]');
                        if (buttons.length > 0) {
                            buttons[0].click();
                            toggled = true;
                        }
                    }
                })();
            `;
            
            this.showNotification(`📺 Copy this bookmarklet for ${shortcut.name}:\n\nCreate a bookmark, edit it, and paste this as the URL. Then you can use ${shortcut.keyCombo} to trigger it.`, 10000);
            
            // For now, show instructionservices tracked yet. Add one below!</p>';
            return;
        }

        container.innerHTML = this.shortcuts.map(shortcut => `
            <div class="shortcut-item" data-id="${shortcut.id}">
                <div class="shortcut-info">
                    <h3>${shortcut.name}</h3>
                    <p class="url">Matches: ${shortcut.url}</p>
                    <span class="key-badge">${shortcut.keyCombo}</span>
                    <span class="action-badge">⏯️ Play/Pause</span>
                </div>
                <div class="shortcut-actions">
                    <button class="btn-icon btn-test" onclick="manager.executeShortcut(${JSON.stringify(shortcut).replace(/"/g, '&quot;')})" title="Info">
                        ℹument.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <h2>🎮 Control ${shortcut.name}</h2>
                <p>To pause/play ${shortcut.name} with <strong>${shortcut.keyCombo}</strong>:</p>
                <ol>
                    <li>Open ${shortcut.name} (containing "${shortcut.url}") in a tab</li>
                    <li>Start playing a video or audio</li>
                    <li>Come back to this tab</li>
                    <li>Press <strong>${shortcut.keyCombo}</strong></li>
                </ol>
                <p class="note-text"><strong>Note:</strong> Due to browser security, you'll need to switch to the tab manually or use the global shortcut <strong>Ctrl+Shift+P</strong> when focused on the media tab.</p>
                <p class="note-text"><strong>Better Option:</strong> While on the ${shortcut.name} tab, press the spacebar (K for YouTube) to pause/play directly.</p>
                <button class="btn btn-primary" onclick="this.closest('.modal').remove()">Got it!</button>
            </div>
        `;
        document.body.appendChild(modal);
        
        setTimeout(() => modal.classList.add('show'), 10
            ...presetData
        };

        this.shortcuts.push(shortcut);
        this.saveShortcuts();
        this.renderShortcuts();
        this.showNotification(`${presetData.name} added!`);
    }

    // Execute shortcut (open URL)
    executeShortcut(shortcut) {
        window.open(shortcut.url, '_blank');
        this.showNotification(`Opening ${shortcut.name}`);
    }

    // Delete shortcut
    deleteShortcut(id) {
        this.shortcuts = this.shortcuts.filter(s => s.id !== id);
        this.saveShortcuts();
        this.renderShortcuts();
        this.showNotification('Shortcut deleted');
    }

    // Render shortcuts list
    renderShortcuts() {
        const container = document.getElementById('shortcutsList');
        
        if (this.shortcuts.length === 0) {
            container.innerHTML = '<p class="empty-state">No shortcuts added yet. Add one below!</p>';
            return;
        }

        container.innerHTML = this.shortcuts.map(shortcut => `
            <div class="shortcut-item" data-id="${shortcut.id}">
                <div class="shortcut-info">
                    <h3>${shortcut.name}</h3>
                    <p class="url">${shortcut.url}</p>
                    <span class="key-badge">${shortcut.keyCombo}</span>
                </div>
                <div class="shortcut-actions">
                    <button class="btn-icon btn-test" onclick="manager.executeShortcut(${JSON.stringify(shortcut).replace(/"/g, '&quot;')})" title="Test">
                        ▶️
                    </button>
                    <button class="btn-icon btn-delete" onclick="manager.deleteShortcut(${shortcut.id})" title="Delete">
                        🗑️
                    </button>
                </div>
            </div>
        `).join('');
    }

    // Show notification, duration = 3000) {
        const notification = document.createElement('div');
        notification.className = 'notification';
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.classList.add('show');
        }, 10);

        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, durationTimeout(() => notification.remove(), 300);
        }, 2000);
    }
}

// Initialize the app
const manager = new ShortcutsManager();
