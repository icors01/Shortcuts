// Media Control Hub Application

class ShortcutsManager {
    constructor() {
        this.shortcuts = this.loadShortcuts();
        this.recordingKey = false;
        this.currentKeys = new Set();
        this.init();
    }

    init() {
        this.renderShortcuts();
        this.setupEventListeners();
        this.setupKeyboardListener();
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
        const keyStates = {};
        
        document.addEventListener('keydown', (e) => {
            // Track all key presses
            keyStates[e.code] = true;
            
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

        document.addEventListener('keyup', (e) => {
            keyStates[e.code] = false;
        });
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
        this.saveShortcuts();
        this.renderShortcuts();
        this.showNotification(`${name} added!`);
        document.getElementById('addShortcutForm').reset();
        document.getElementById('shortcutKey').value = '';
    }

    // Add preset shortcut
    addPreset(preset) {
        const presets = {
            twitch: { name: 'Twitch', url: 'twitch.tv', keyCombo: 'Ctrl+Alt+T' },
            youtube: { name: 'YouTube', url: 'youtube.com', keyCombo: 'Ctrl+Alt+Y' },
            netflix: { name: 'Netflix', url: 'netflix.com', keyCombo: 'Ctrl+Alt+N' },
            spotify: { name: 'Spotify Web', url: 'open.spotify.com', keyCombo: 'Ctrl+Alt+S' }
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

    // Execute shortcut (open URL)
    executeShortcut(shortcut) {
        let url = shortcut.url;
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            url = 'https://' + url;
        }
        window.open(url, '_blank');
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

    // Show notification
    showNotification(message, duration = 3000) {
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
        }, duration);
    }
}

// Initialize the app
const manager = new ShortcutsManager();
