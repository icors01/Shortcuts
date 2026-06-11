// Background service worker for Media Control Hub

// Listen for keyboard commands
chrome.commands.onCommand.addListener((command) => {
  console.log(`Command received: ${command}`);
  // Toggle specific service
  const serviceMap = {
    'toggle-youtube': 'youtube.com',
    'toggle-twitch': 'twitch.tv',
    'toggle-soundcloud': 'soundcloud.com'
  };
  
  const domain = serviceMap[command];
  if (domain) {
    console.log(`Toggling service: ${domain}`);
    toggleMediaForService(domain);
  }
});

// Toggle media for a specific service
async function toggleMediaForService(domain) {
  try {
    console.log(`Looking for tabs matching: ${domain}`);
    const tabs = await chrome.tabs.query({});
    const matchingTabs = tabs.filter(tab => tab.url && tab.url.includes(domain));
    
    console.log(`Found ${matchingTabs.length} matching tabs`);
    
    if (matchingTabs.length === 0) {
      showNotification(`No ${domain} tabs open`, 'warning');
      return;
    }
    
    let toggledCount = 0;
    for (const tab of matchingTabs) {
      try {
        console.log(`Sending message to tab ${tab.id}: ${tab.title}`);
        const response = await sendToggleMessage(tab.id);
        console.log(`Response from tab ${tab.id}:`, response);
        if (response && response.success) {
          toggledCount++;
        }
      } catch (error) {
        console.log(`Could not toggle tab ${tab.id}:`, error);
      }
    }
    
    if (toggledCount > 0) {
      showNotification(`Toggled ${domain} ✓`, 'success');
    } else {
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
    getActiveMediaTabs().then(sendResponse);
    return true;
  } else if (request.action === 'toggleService') {
    toggleMediaForService(request.domain).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }
});

// Get tabs with active media
async function getActiveMediaTabs() {
  const tabs = await chrome.tabs.query({});
  const mediaTabs = [];
  
  for (const tab of tabs) {
    try {
      const response = await chrome.tabs.sendMessage(tab.id, { action: 'checkMedia' });
      if (response && response.hasMedia) {
        mediaTabs.push({
          id: tab.id,
          title: tab.title,
          url: tab.url,
          isPlaying: response.isPlaying
        });
      }
    } catch (error) {
      // Tab doesn't have content script
      continue;
    }
  }
  
  return mediaTabs;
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
