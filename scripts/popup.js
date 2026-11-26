// Popup script for Media Control Hub

document.addEventListener('DOMContentLoaded', () => {
  loadActiveMediaTabs();
  setupEventListeners();
});

const SHORTCUTS_PAGE_BY_BROWSER = {
  edge: 'edge://extensions/shortcuts',
  default: 'chrome://extensions/shortcuts'
};

// Load active media tabs
async function loadActiveMediaTabs() {
  const listContainer = document.getElementById('mediaTabsList');
  
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getActiveTabs' });
    
    if (!response || response.length === 0) {
      listContainer.innerHTML = '<p class="empty-state">No media tabs detected. Open Twitch, YouTube, SoundCloud, Netflix, or Spotify!</p>';
      return;
    }
    
    listContainer.innerHTML = response.map(tab => {
      const domain = new URL(tab.url).hostname;
      const icon = getServiceIcon(domain);
      const status = tab.isPlaying ? '▶️ Playing' : '⏸️ Paused';
      
      return `
        <div class="media-tab-item" data-tab-id="${tab.id}" title="Switch to this tab">
          <div class="tab-info">
            <span class="tab-icon">${icon}</span>
            <div class="tab-details">
              <div class="tab-title">${truncateText(tab.title, 40)}</div>
              <div class="tab-domain">${domain}</div>
            </div>
          </div>
          <span class="tab-status">${status}</span>
        </div>
      `;
    }).join('');

    // Attach click listeners to switch to the selected tab
    listContainer.querySelectorAll('.media-tab-item[data-tab-id]').forEach(item => {
      item.addEventListener('click', () => {
        const tabId = parseInt(item.dataset.tabId, 10);
        chrome.tabs.update(tabId, { active: true });
        chrome.tabs.get(tabId, (tab) => {
          if (tab) chrome.windows.update(tab.windowId, { focused: true });
        });
      });
    });
  } catch (error) {
    console.error('Error loading media tabs:', error);
    listContainer.innerHTML = '<p class="error-state">Error loading media tabs</p>';
  }
}

// Get service icon based on domain
function getServiceIcon(domain) {
  if (domain.includes('twitch')) return '🟣';
  if (domain.includes('youtube')) return '🔴';
  if (domain.includes('soundcloud')) return '🟠';
  return '🎵';
}

// Truncate text
function truncateText(text, maxLength) {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

// Setup event listeners
function setupEventListeners() {
  // Quick action buttons
  document.querySelectorAll('.action-buttons .btn').forEach(button => {
    button.addEventListener('click', async (e) => {
      const service = e.target.dataset.service;
      try {
        await chrome.runtime.sendMessage({ 
          action: 'toggleService', 
          domain: service 
        });
        
        // Show feedback
        e.target.textContent = '✓ Toggled!';
        setTimeout(() => {
          e.target.textContent = `Control ${e.target.dataset.service}`;
        }, 1500);
        
        // Refresh media tabs list
        setTimeout(loadActiveMediaTabs, 500);
      } catch (error) {
        console.error('Error toggling service:', error);
        e.target.textContent = '✗ Error';
        setTimeout(() => {
          e.target.textContent = `Control ${e.target.dataset.service}`;
        }, 1500);
      }
    });
  });
  
  // Customize shortcuts button
  const customizeBtn = document.getElementById('customizeShortcuts');
  if (customizeBtn) {
    customizeBtn.addEventListener('click', () => {
      chrome.tabs.create({ url: getShortcutsPageUrl() });
    });
  }
  
  // Refresh media tabs every 3 seconds
  setInterval(loadActiveMediaTabs, 3000);
}

function getShortcutsPageUrl() {
  const userAgent = navigator.userAgent.toLowerCase();
  return userAgent.includes('edg/')
    ? SHORTCUTS_PAGE_BY_BROWSER.edge
    : SHORTCUTS_PAGE_BY_BROWSER.default;
}
