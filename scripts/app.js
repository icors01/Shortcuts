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
            const empty = document.createElement('p');
            empty.className = 'empty-state';
            empty.textContent = 'No shortcuts added yet. Add one below!';
            container.replaceChildren(empty);
            return;
        }

        const rows = this.shortcuts.map(shortcut => {
            const row = document.createElement('div');
            row.className = 'shortcut-item';

            const info = document.createElement('div');
            info.className = 'shortcut-info';
            const name = document.createElement('h3');
            name.textContent = shortcut.name;
            const url = document.createElement('p');
            url.className = 'url';
            url.textContent = shortcut.url;
            const key = document.createElement('kbd');
            key.className = 'key-badge';
            key.textContent = shortcut.keyCombo;
            info.append(name, url, key);

            const actions = document.createElement('div');
            actions.className = 'shortcut-actions';
            const test = document.createElement('button');
            test.type = 'button';
            test.className = 'btn-icon btn-test';
            test.textContent = '▶️';
            test.setAttribute('aria-label', 'Test ' + shortcut.name);
            test.addEventListener('click', () => this.executeShortcut(shortcut));

            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'btn-icon btn-delete';
            remove.textContent = '🗑️';
            remove.setAttribute('aria-label', 'Delete ' + shortcut.name);
            remove.addEventListener('click', () => this.deleteShortcut(shortcut.id));

            actions.append(test, remove);
            row.append(info, actions);
            return row;
        });
        container.replaceChildren(...rows);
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
