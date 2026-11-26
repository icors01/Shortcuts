// Background service worker for Media Control Hub

// Persist the last-interacted tab per service in session storage so it survives
// service worker suspension (MV3 workers are killed after ~30 s of inactivity).
const TRACKED_DOMAINS = ['youtube.com', 'twitch.tv', 'soundcloud.com'];

function getTrackedDomainFromUrl(url = '') {
  return TRACKED_DOMAINS.find(domain => url.includes(domain)) || null;
}

async function getLastTabId(domain) {
  const key = `lastTab:${domain}`;
  const result = await chrome.storage.session.get(key);
  return result[key] ?? null;
}
function setLastTabId(domain, tabId) {
  const key = `lastTab:${domain}`;
  return chrome.storage.session.set({ [key]: tabId });
}

async function getCurrentActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tabs[0] || null;
}

// Clear stored ID for any service whose last tab was just closed
chrome.tabs.onRemoved.addListener(async (tabId) => {
  for (const domain of TRACKED_DOMAINS) {
    const stored = await getLastTabId(domain);
    if (tabId === stored) await setLastTabId(domain, null);
  }
});

// When the user activates a tracked tab, that tab becomes the active shortcut target.
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    const domain = getTrackedDomainFromUrl(tab.url || '');
    if (domain) {
      await setLastTabId(domain, tabId);
    }
  } catch (error) {
    console.log('Could not read activated tab:', error);
  }
});

// Keep the active target updated when the active tab navigates within a tracked site.
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (!tab.active || !changeInfo.url) return;
  const domain = getTrackedDomainFromUrl(changeInfo.url);
  if (domain) {
    await setLastTabId(domain, tabId);
  }
});

// Listen for keyboard commands
chrome.commands.onCommand.addListener(async (command) => {
  console.log(`Command received: ${command}`);
  // Toggle specific service
  const serviceMap = {
    'toggle-youtube': 'youtube.com',
    'toggle-twitch': 'twitch.tv',
    'toggle-soundcloud': 'soundcloud.com'
  };

  const soundcloudActions = {
    'soundcloud-next': 'soundcloudNext',
    'soundcloud-prev': 'soundcloudPrev'
  };

  if (soundcloudActions[command]) {
    await runCommandOnDomain('soundcloud.com', soundcloudActions[command]);
    return;
  }
  
  const domain = serviceMap[command];
  if (domain) {
    await runCommandOnDomain(domain, 'toggleMedia');
  }
});

async function runCommandOnDomain(domain, action) {
  console.log(`Running ${action} for ${domain}`);
  const activeTab = await getCurrentActiveTab();
  if (activeTab && activeTab.id && activeTab.url && activeTab.url.includes(domain)) {
    await setLastTabId(domain, activeTab.id);
    await sendCommandMessage(activeTab.id, action, domain);
    return;
  }

  const storedTabId = await getLastTabId(domain);
  if (storedTabId !== null) {
    await sendCommandMessage(storedTabId, action, domain);
  } else {
    showNotification(`No active ${domain} tab selected`, 'warning');
  }
}

// Toggle media for a single known tab (last-interacted)
async function toggleMediaForTab(tabId, domain) {
  try {
    // Verify the tab still exists and still matches the command domain.
    const tab = await chrome.tabs.get(tabId);
    if (!tab.url || !tab.url.includes(domain)) {
      // Tab navigated away; clear target and wait for the user to select a tab again.
      await setLastTabId(domain, null);
      showNotification(`No active ${domain} tab selected`, 'warning');
      return;
    }
    const response = await sendToggleMessage(tabId);
    if (!response || !response.success) {
      showNotification(`Couldn't control ${domain}`, 'error');
    }
  } catch (error) {
    console.log(`Tab ${tabId} no longer available:`, error);
    await setLastTabId(domain, null);
    showNotification(`No active ${domain} tab selected`, 'warning');
  }
}

async function sendCommandMessage(tabId, action, domain) {
  if (action === 'toggleMedia') {
    return sendToggleMessage(tabId);
  }

  try {
    return await chrome.tabs.sendMessage(tabId, { action });
  } catch (err) {
    console.log(`SendMessage failed for tab ${tabId}, injecting content script`, err);
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['scripts/content.js']
      });
      return await chrome.tabs.sendMessage(tabId, { action });
    } catch (injectErr) {
      console.log(`Injection failed for tab ${tabId}`, injectErr);
      showNotification(`Couldn't control ${domain}`, 'error');
      throw injectErr;
    }
  }
}

// Toggle media for a specific service - targets the most recently active matching tab
async function toggleMediaForService(domain) {
  try {
    const tabs = await chrome.tabs.query({});
    const matchingTabs = tabs
      .filter(tab => tab.url && tab.url.includes(domain))
      .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));

    if (matchingTabs.length === 0) {
      showNotification(`No ${domain} tabs open`, 'warning');
      return;
    }

    // Target only the most recently active tab, and store it so the shortcut
    // remembers it for all subsequent presses.
    const targetTab = matchingTabs[0];
    await setLastTabId(domain, targetTab.id);

    const response = await sendToggleMessage(targetTab.id);
    if (!response || !response.success) {
      showNotification(`Couldn't control ${domain}`, 'error');
    }
  } catch (error) {
    console.error('Error toggling media:', error);
    showNotification(`Error: ${error.message}`, 'error');
  }
}

// Try sending toggle; if content script missing, inject then retry
async function sendToggleMessage(tabId) {
  try {
    return await chrome.tabs.sendMessage(tabId, { action: 'toggleMedia' });
  } catch (err) {
    console.log(`SendMessage failed for tab ${tabId}, injecting content script`, err);
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['scripts/content.js']
      });
      return await chrome.tabs.sendMessage(tabId, { action: 'toggleMedia' });
    } catch (injectErr) {
      console.log(`Injection failed for tab ${tabId}`, injectErr);
      throw injectErr;
    }
  }
}

// Show notification
function showNotification(message, type = 'info') {
  // User requested no popup notifications; log to console instead
  console.log(`Notification (${type}): ${message}`);
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getActiveTabs') {
    getActiveMediaTabs()
      .then(sendResponse)
      .catch((error) => {
        console.log('Error getting active tabs:', error);
        sendResponse([]);
      });
    return true;
  } else if (request.action === 'toggleService') {
    toggleMediaForService(request.domain).then(() => {
      sendResponse({ success: true });
    });
    return true;
  } else if (request.action === 'mediaInteracted' && sender.tab && sender.tab.url) {
    // Content script reports that the user played/paused media in this tab
    const domain = TRACKED_DOMAINS.find(d => sender.tab.url.includes(d));
    if (domain) setLastTabId(domain, sender.tab.id);
    sendResponse({ ok: true });
  }
});

// Get tabs with active media
async function getActiveMediaTabs() {
  const tabs = await chrome.tabs.query({});
  const tabChecks = tabs.map(async (tab) => {
    if (!tab.id) return null;
    try {
      // Some tabs can stall message delivery; cap wait time so popup never hangs.
      const response = await Promise.race([
        chrome.tabs.sendMessage(tab.id, { action: 'checkMedia' }),
        new Promise((resolve) => setTimeout(() => resolve(null), 500))
      ]);

      if (response && response.hasMedia) {
        return {
          id: tab.id,
          title: tab.title,
          url: tab.url,
          isPlaying: response.isPlaying
        };
      }
    } catch (error) {
      // Tab doesn't have content script or is inaccessible.
      return null;
    }
    return null;
  });

  const results = await Promise.all(tabChecks);
  return results.filter(Boolean);
}

// Initialize
chrome.runtime.onInstalled.addListener(() => {
  console.log('Media Control Hub installed!');
});

// Inject content scripts into all matching tabs on extension load/update
chrome.runtime.onStartup.addListener(injectContentScriptsIntoAllTabs);

// Also inject when extension is updated
chrome.runtime.onInstalled.addListener(() => {
  injectContentScriptsIntoAllTabs();
});

// Inject content script into all matching tabs
async function injectContentScriptsIntoAllTabs() {
  const tabs = await chrome.tabs.query({});
  const domains = ['youtube.com', 'twitch.tv', 'netflix.com', 'open.spotify.com', 'soundcloud.com', 'hulu.com', 'disneyplus.com'];
  
  for (const tab of tabs) {
    if (tab.url) {
      // Check if tab matches any streaming domain
      const isStreamingTab = domains.some(domain => tab.url.includes(domain));
      
      if (isStreamingTab) {
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['scripts/content.js']
          });
          console.log(`Injected content script into tab ${tab.id}: ${tab.title}`);
        } catch (error) {
          console.log(`Could not inject into tab ${tab.id}:`, error);
        }
      }
    }
  }
}
