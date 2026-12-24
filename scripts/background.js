const SERVICES = {
  'youtube.com': 'YouTube',
  'twitch.tv': 'Twitch',
  'soundcloud.com': 'SoundCloud',
  'netflix.com': 'Netflix',
  'open.spotify.com': 'Spotify',
  'hulu.com': 'Hulu',
  'disneyplus.com': 'Disney+'
};

const inspections = new Map();

const COMMANDS = {
  'toggle-youtube': ['youtube.com', 'toggleMedia'],
  'toggle-twitch': ['twitch.tv', 'toggleMedia'],
  'toggle-soundcloud': ['soundcloud.com', 'toggleMedia'],
  'soundcloud-next': ['soundcloud.com', 'nextTrack'],
  'soundcloud-prev': ['soundcloud.com', 'previousTrack']
};

function serviceFromUrl(url) {
  try {
    const { hostname, protocol } = new URL(url);
    if (protocol !== 'https:' && protocol !== 'http:') return null;
    const host = hostname.replace(/\.$/, '');
    return Object.keys(SERVICES).find(domain =>
      host === domain || host.endsWith('.' + domain)
    ) ?? null;
  } catch {
    return null;
  }
}

function siteFromUrl(url) {
  try {
    const { hostname, protocol } = new URL(url);
    if (protocol !== 'https:' && protocol !== 'http:') return null;
    return { domain: hostname, pattern: protocol + '//' + hostname + '/*' };
  } catch {
    return null;
  }
}

async function getSiteOption() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab || tab.audible || serviceFromUrl(tab.url)) return null;
  const site = siteFromUrl(tab.url);
  if (!site || await chrome.permissions.contains({ origins: [site.pattern] })) return null;
  return site;
}

function rememberTab(domain, tabId) {
  return chrome.storage.session.set({ ['lastTab:' + domain]: tabId });
}

async function rememberSupportedTab(tab) {
  const domain = serviceFromUrl(tab.url);
  if (domain && Number.isInteger(tab.id)) await rememberTab(domain, tab.id);
}

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    await rememberSupportedTab(await chrome.tabs.get(tabId));
  } catch (error) {
    console.debug('Could not remember activated tab', error);
  }
});

chrome.tabs.onRemoved.addListener(tabId => inspections.delete(tabId));
chrome.permissions.onRemoved.addListener(() => inspections.clear());

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.audible !== undefined || changeInfo.status === 'loading') {
    inspections.delete(tabId);
  }
  if (tab.active && changeInfo.url) {
    rememberSupportedTab(tab).catch(error => console.debug('Could not remember navigated tab', error));
  }
});

chrome.commands.onCommand.addListener(async command => {
  const binding = COMMANDS[command];
  if (!binding) return;
  const [domain, action] = binding;
  try {
    const result = await controlMedia(domain, action);
    if (!result.success) console.debug(result.message);
  } catch (error) {
    console.debug('Could not run media shortcut', error);
  }
});

async function getMatchingTab(tabId, domain) {
  if (!Number.isInteger(tabId)) return null;
  try {
    const tab = await chrome.tabs.get(tabId);
    const builtIn = serviceFromUrl(tab.url);
    if (builtIn) return builtIn === domain ? tab : null;

    const site = siteFromUrl(tab.url);
    if (site?.domain !== domain) return null;
    const granted = await chrome.permissions.contains({ origins: [site.pattern] });
    return granted ? tab : null;
  } catch {
    return null;
  }
}

async function selectTarget(domain) {
  // Keyboard shortcuts prefer the active service tab, then the remembered tab,
  // then the most recently accessed matching tab.

  const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (serviceFromUrl(activeTab?.url) === domain) {
    const target = await getMatchingTab(activeTab.id, domain);
    if (target) return target;
  }

  const key = 'lastTab:' + domain;
  const stored = await chrome.storage.session.get(key);
  const remembered = await getMatchingTab(stored[key], domain);
  if (remembered) return remembered;

  const tabs = await chrome.tabs.query({});
  return tabs
    .filter(tab => serviceFromUrl(tab.url) === domain && Number.isInteger(tab.id))
    .sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))[0] ?? null;
}

async function sendToKnownTab(tab, domain, action) {
  const tabId = tab.id;
  const builtIn = serviceFromUrl(tab.url) === domain;
  const message = { action, domain, builtIn, protocol: new URL(tab.url).protocol };
  try {
    return await chrome.tabs.sendMessage(tabId, message, { frameId: 0 });
  } catch (error) {
    // Retry only when the first message had no receiver. The player can act before
    // its response channel closes, and retrying then could toggle it twice.
    if (!error.message?.includes('Receiving end does not exist')) throw error;
    // Existing tabs may predate extension installation or reload.
    if (!await getMatchingTab(tabId, domain)) return null;
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['scripts/content.js']
    });
    if (!await getMatchingTab(tabId, domain)) return null;
    return chrome.tabs.sendMessage(tabId, message, { frameId: 0 });
  }
}

async function sendToPlayer(tabId, domain, action) {
  const tab = await getMatchingTab(tabId, domain);
  return tab ? sendToKnownTab(tab, domain, action) : null;
}

async function controlMedia(domain, action, tabId) {
  if (typeof domain !== 'string' || (tabId === undefined && !Object.hasOwn(SERVICES, domain))) {
    return { success: false, message: 'This service is unsupported.' };
  }

  const service = Object.hasOwn(SERVICES, domain) ? SERVICES[domain] : domain;
  const targetId = tabId ?? (await selectTarget(domain))?.id;
  if (!Number.isInteger(targetId)) {
    return { success: false, message: 'The ' + service + ' tab is no longer available.' };
  }

  try {
    inspections.delete(targetId);
    const result = await sendToPlayer(targetId, domain, action);
    if (result?.success) {
      if (action === 'toggleMedia' && Object.hasOwn(SERVICES, domain)) {
        await rememberTab(domain, targetId).catch(error => console.debug('Could not remember target', error));
      }
      return result;
    }
  } catch (error) {
    console.debug('Could not reach media player', error);
  }
  return { success: false, message: 'Could not control the ' + service + ' player.' };
}

async function inspectPlayer(tab, domain, fresh) {
  const now = Date.now();
  const cached = inspections.get(tab.id);
  if (!fresh && cached?.url === tab.url && cached.expiresAt > now) return cached.result;

  let timeout;
  const entry = { url: tab.url, expiresAt: now + 500 };
  entry.result = Promise.race([
    sendToKnownTab(tab, domain, 'checkMedia').catch(() => null),
    new Promise(resolve => { timeout = setTimeout(resolve, 500); })
  ]).then(response => {
    // Missing players are inexpensive to keep out of repeat scans. Navigation
    // and audible changes invalidate the entry, so new players can appear sooner.
    entry.expiresAt = Date.now() + (response?.hasMedia ? 4000 : response ? 8000 : 1000);
    return response;
  }).finally(() => clearTimeout(timeout));
  inspections.set(tab.id, entry);
  return entry.result;
}

async function createMediaRow(tab, granted, fresh = false) {
  const site = siteFromUrl(tab?.url);
  if (!site || !Number.isInteger(tab.id)) return null;

  const builtIn = serviceFromUrl(tab.url);
  const domain = builtIn ?? site.domain;
  const service = builtIn ? SERVICES[builtIn] : domain;
  const canAccess = Boolean(builtIn) || granted.has(site.pattern);
  const page = new URL(tab.url);
  page.username = '';
  page.password = '';
  page.hash = '';
  const row = {
    id: tab.id,
    orderPage: page.href,
    title: tab.title || service,
    domain,
    service,
    iconPage: tab.favIconUrl ? tab.url : null
  };
  const audibleRow = tab.audible ? {
    ...row,
    audibleOnly: true,
    accessPattern: canAccess ? null : site.pattern
  } : null;
  if (!canAccess) return audibleRow;

  const response = await inspectPlayer(tab, domain, fresh);
  if (!response?.hasMedia) return audibleRow;

  return {
    ...row,
    isPlaying: response.isPlaying ?? null,
    pictureInPictureTarget: response.pictureInPictureKey ? {
      domain,
      builtIn: Boolean(builtIn),
      protocol: new URL(tab.url).protocol,
      documentKey: response.pictureInPictureKey
    } : null,
    inPiP: Boolean(response.inPiP),
    hasPrevious: Boolean(response.hasPrevious),
    hasNext: Boolean(response.hasNext),
    canPrevious: Boolean(response.canPrevious),
    canNext: Boolean(response.canNext),
    hasShuffle: Boolean(response.hasShuffle),
    canShuffle: Boolean(response.canShuffle),
    isShuffled: response.isShuffled ?? null
  };
}

async function getActiveMediaTabs() {
  const [tabs, { origins = [] }] = await Promise.all([
    chrome.tabs.query({}),
    chrome.permissions.getAll()
  ]);
  const granted = new Set(origins);
  const rows = await Promise.all(tabs.map(tab => createMediaRow(tab, granted)));
  return rows.filter(Boolean);
}

async function getMediaRow(tabId, domain) {
  const tab = await getMatchingTab(tabId, domain);
  if (!tab) return null;
  const site = siteFromUrl(tab.url);
  return createMediaRow(tab, new Set([site.pattern]), true);
}

async function focusVideoTab(tabId, domain) {
  const target = await getMatchingTab(tabId, domain);
  if (!target) return { success: false, message: 'The video tab is no longer available.' };
  const tab = await chrome.tabs.update(tabId, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
  return { success: true };
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'mediaInteracted' && sender.tab) {
    inspections.delete(sender.tab.id);
    rememberSupportedTab(sender.tab).catch(error => console.debug('Could not remember media interaction', error));
    sendResponse({ ok: true });
    return;
  }

  let result;
  if (request.action === 'getActiveTabs') {
    result = getActiveMediaTabs();
  } else if (request.action === 'getSiteOption') {
    result = getSiteOption();
  } else if (request.action === 'focusVideoTab' && Number.isInteger(request.tabId)) {
    result = focusVideoTab(request.tabId, request.domain);
  } else if (request.action === 'getMediaRow' && Number.isInteger(request.tabId)) {
    result = getMediaRow(request.tabId, request.domain);
  } else if (request.action === 'getPlayerState' && Number.isInteger(request.tabId)) {
    result = sendToPlayer(request.tabId, request.domain, 'checkMedia');
  } else if ((request.action === 'nextTrack' || request.action === 'previousTrack' || request.action === 'toggleShuffle') &&
      Number.isInteger(request.tabId)) {
    result = controlMedia(request.domain, request.action, request.tabId);
  } else if (request.action === 'toggleTab' && Number.isInteger(request.tabId)) {
    result = controlMedia(request.domain, 'toggleMedia', request.tabId);
  } else {
    return;
  }

  result.then(sendResponse).catch(error => {
    console.debug('Media request failed', error);
    sendResponse({ success: false, message: 'Could not complete the media request.' });
  });
  return true;
});
