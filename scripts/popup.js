const mediaList = document.getElementById('mediaTabsList');
const mediaMessage = document.getElementById('mediaMessage');
const siteButton = document.getElementById('enableSite');
const siteMessage = document.getElementById('siteMessage');
const shortcutList = document.getElementById('shortcutList');
const shortcutMessage = document.getElementById('shortcutMessage');

const rows = new Map();
let revision = 0;
let refreshing = false;

function element(tag, className, label) {
  const node = document.createElement(tag);
  node.className = className;
  if (label !== undefined) node.textContent = label;
  return node;
}

function setMessage(node, message) {
  if (node.textContent !== message) node.textContent = message;
  node.hidden = !message;
}

function playerStateChanged(state, expected) {
  return Boolean(state && expected && state[expected.property] === expected.value);
}

async function waitForPlayerState(tab, expected) {
  if (!expected) return false;
  let expired = false;
  const attempts = async () => {
    for (const pause of [100, 200, 300]) {
      await new Promise(resolve => setTimeout(resolve, pause));
      if (expired) return false;
      try {
        const state = await chrome.runtime.sendMessage({
          action: 'getPlayerState',
          domain: tab.domain,
          tabId: tab.id
        });
        if (playerStateChanged(state, expected)) return true;
      } catch {
        // A player can briefly lose its message channel while reloading.
      }
    }
    return false;
  };

  let timeout;
  try {
    return await Promise.race([
      attempts(),
      new Promise(resolve => { timeout = setTimeout(() => resolve(false), 900); })
    ]);
  } finally {
    expired = true;
    clearTimeout(timeout);
  }
}

function createRow(tab) {
  const item = element('li', 'media-tab');
  const icon = element('div', 'tab-icon');
  icon.setAttribute('aria-hidden', 'true');
  const initial = element('span', 'tab-icon-initial');
  const favicon = element('img', 'tab-favicon');
  favicon.alt = '';
  favicon.addEventListener('load', () => { icon.dataset.loaded = 'true'; });
  favicon.addEventListener('error', () => { delete icon.dataset.loaded; });
  const info = element('div', 'tab-info');
  const title = element('p', 'tab-title');
  const details = element('p', 'tab-details');
  const service = element('span', 'tab-service');
  const status = element('span', 'tab-status');
  const actions = element('div', 'tab-actions');
  const transport = element('div', 'tab-transport');
  const utilities = element('div', 'tab-utilities');
  const previous = element('button', 'previous-button');
  const playback = element('button', 'playback-button');
  const next = element('button', 'next-button');
  const shuffle = element('button', 'shuffle-button');
  const enable = element('button', 'row-enable', 'Enable');
  const pip = element('button', 'pip-button');
  pip.hidden = true;
  const open = element('button', 'open-button', '↗');
  const feedback = element('p', 'tab-feedback');
  feedback.setAttribute('role', 'status');
  feedback.hidden = true;
  previous.type = playback.type = next.type = shuffle.type = pip.type = open.type = enable.type = 'button';

  const row = { item, icon, initial, favicon, title, service, status, previous, playback, next, shuffle, pip, open, enable, feedback, tab, pending: false, actionRevision: 0 };

  function clearFeedback() {
    row.unconfirmed = null;
    feedback.classList.remove('unconfirmed');
    setMessage(feedback, '');
  }

  async function reportUnconfirmed(target, expected, message) {
    const observed = await waitForPlayerState(target, expected);
    if (observed || row.tab.domain !== target.domain || playerStateChanged(row.tab, expected)) return;
    row.unconfirmed = expected;
    feedback.classList.add('unconfirmed');
    setMessage(feedback, message);
  }

  async function sendPlayerAction(button, action, failureLabel, property) {
    if (row.pending) return;
    const target = row.tab;
    const currentState = target[property];
    const expected = typeof currentState === 'boolean' ? { property, value: !currentState } : null;
    row.pending = true;
    row.actionRevision++;
    button.setAttribute('aria-disabled', 'true');
    clearFeedback();

    try {
      const result = await chrome.runtime.sendMessage({
        action,
        domain: target.domain,
        tabId: target.id
      });
      if (!result?.success) await reportUnconfirmed(target, expected, failureLabel);
    } catch {
      await reportUnconfirmed(target, expected, failureLabel);
    } finally {
      row.pending = false;
      button.removeAttribute('aria-disabled');
      refreshMediaRow(row, expected, action === 'previousTrack' || action === 'nextTrack');
    }
  }

  playback.addEventListener('click', () =>
    sendPlayerAction(playback, 'toggleTab', 'Could not confirm the playback change.', 'isPlaying'));
  previous.addEventListener('click', () =>
    sendPlayerAction(previous, 'previousTrack', 'Could not confirm the previous track.'));
  next.addEventListener('click', () =>
    sendPlayerAction(next, 'nextTrack', 'Could not confirm the next track.'));
  shuffle.addEventListener('click', () =>
    sendPlayerAction(shuffle, 'toggleShuffle', 'Could not confirm the shuffle change.', 'isShuffled'));
  enable.addEventListener('click', () => requestSiteAccess(row.tab.accessPattern, enable, feedback));
  pip.addEventListener('click', async () => {
    const target = row.tab;
    const { id, domain, pictureInPictureTarget } = target;
    const expected = { property: 'inPiP', value: !target.inPiP };
    if (row.pending || !pictureInPictureTarget) return;

    row.pending = true;
    row.actionRevision++;
    pip.setAttribute('aria-disabled', 'true');
    clearFeedback();
    try {
      // Send from the click handler so Chromium can pass the popup's user activation.
      const result = await chrome.tabs.sendMessage(id, {
        action: 'togglePiP',
        ...pictureInPictureTarget
      }, { frameId: 0 });
      if (result?.needsActivation) {
        const focused = await chrome.runtime.sendMessage({ action: 'focusVideoTab', domain, tabId: id });
        setMessage(feedback, focused?.success
          ? 'Select Open Picture-in-Picture in the video tab.'
          : focused?.message || 'Could not open the video tab.');
      } else if (!result?.success) {
        await reportUnconfirmed(target, expected, 'Could not confirm the Picture-in-Picture change.');
      }
    } catch {
      await reportUnconfirmed(target, expected, 'Could not confirm the Picture-in-Picture change.');
    } finally {
      row.pending = false;
      pip.removeAttribute('aria-disabled');
      refreshMediaRow(row, expected);
    }
  });

  open.addEventListener('click', async () => {
    try {
      const opened = await chrome.tabs.update(row.tab.id, { active: true });
      await chrome.windows.update(opened.windowId, { focused: true });
    } catch {
      setMessage(feedback, 'Could not open this tab.');
    }
  });

  details.append(service, status);
  info.append(title, details);
  transport.append(previous, playback, next, shuffle);
  utilities.append(pip, open);
  actions.append(transport, enable, utilities);
  icon.append(initial, favicon);
  item.append(icon, info, actions, feedback);
  return row;
}

function updateRow(row, tab) {
  if (row.tab.domain !== tab.domain || playerStateChanged(tab, row.unconfirmed)) {
    row.unconfirmed = null;
    row.feedback.classList.remove('unconfirmed');
    setMessage(row.feedback, '');
  }
  row.tab = tab;
  row.initial.textContent = tab.service.slice(0, 1).toUpperCase();
  if (row.iconPage !== tab.iconPage) {
    row.iconPage = tab.iconPage;
    delete row.icon.dataset.loaded;
    if (tab.iconPage) {
      const url = new URL(chrome.runtime.getURL('/_favicon/'));
      url.searchParams.set('pageUrl', tab.iconPage);
      url.searchParams.set('size', '32');
      row.favicon.src = url.href;
    } else {
      row.favicon.removeAttribute('src');
    }
  }
  row.title.textContent = tab.title;
  row.title.title = tab.title;
  let state = tab.isPlaying === true ? 'Playing' : tab.isPlaying === false ? 'Paused' : 'State unavailable';
  if (tab.audibleOnly) state = tab.accessPattern ? 'Audio detected' : 'Player unavailable';
  row.service.textContent = tab.service;
  row.status.textContent = state;
  const action = tab.isPlaying === true ? 'Pause' : tab.isPlaying === false ? 'Play' : 'Play / Pause';
  row.item.dataset.playback = tab.isPlaying === true || tab.audibleOnly ? 'playing' : tab.isPlaying === false ? 'paused' : 'unknown';
  row.playback.title = action;
  row.playback.hidden = Boolean(tab.audibleOnly);
  row.enable.hidden = !tab.accessPattern;
  row.enable.title = 'Enable controls on ' + tab.domain;
  row.enable.setAttribute('aria-label', row.enable.title);
  row.previous.hidden = !tab.hasPrevious;
  row.previous.disabled = !tab.canPrevious;
  row.previous.title = 'Previous track';
  row.previous.setAttribute('aria-label', 'Previous track on ' + tab.title);
  row.next.hidden = !tab.hasNext;
  row.next.disabled = !tab.canNext;
  row.next.title = 'Next track';
  row.next.setAttribute('aria-label', 'Next track on ' + tab.title);
  row.shuffle.hidden = !tab.hasShuffle;
  row.shuffle.disabled = !tab.canShuffle;
  row.shuffle.title = tab.isShuffled === true ? 'Shuffle on'
    : tab.isShuffled === false ? 'Shuffle off' : 'Toggle shuffle';
  if (typeof tab.isShuffled === 'boolean') {
    row.shuffle.setAttribute('aria-pressed', String(tab.isShuffled));
  } else {
    row.shuffle.removeAttribute('aria-pressed');
  }
  row.shuffle.setAttribute('aria-label', 'Shuffle ' + tab.title);
  row.open.title = 'Open tab';
  const pipLabel = tab.inPiP ? 'Close Picture-in-Picture' : 'Open Picture-in-Picture';
  row.pip.hidden = !tab.pictureInPictureTarget;
  row.pip.title = pipLabel;
  row.pip.setAttribute('aria-pressed', String(Boolean(tab.inPiP)));
  row.pip.setAttribute('aria-label', pipLabel + ' for ' + tab.title);
  row.playback.setAttribute('aria-label', action + ' ' + tab.title);
  row.open.setAttribute('aria-label', 'Open tab for ' + tab.title);
}

function sortMediaRows() {
  if (mediaList.matches(':hover') || mediaList.contains(document.activeElement)) return;

  // Keep the current order within each group and move only rows that need to move.
  const items = Array.from(mediaList.children);
  const isPlaying = item => item.dataset.playback === 'playing';
  const sorted = items.filter(isPlaying).concat(items.filter(item => !isPlaying(item)));
  for (const [index, item] of sorted.entries()) {
    const current = mediaList.children[index];
    if (current !== item) mediaList.insertBefore(item, current);
  }
}

mediaList.addEventListener('pointerleave', sortMediaRows);
mediaList.addEventListener('focusout', () => queueMicrotask(sortMediaRows));

async function refreshMediaRow(row, expected, trackChanged = false) {
  const { id, domain } = row.tab;
  const actionRevision = row.actionRevision;
  const isCurrent = () => rows.get(id) === row && row.actionRevision === actionRevision && row.tab.domain === domain;
  const update = async () => {
    const tab = await chrome.runtime.sendMessage({ action: 'getMediaRow', tabId: id, domain });
    if (!isCurrent() || tab?.id !== id || tab.domain !== domain) return null;
    updateRow(row, tab);
    sortMediaRows();
    return tab;
  };

  try {
    const tab = await update();
    if (tab && (trackChanged || (expected && !playerStateChanged(tab, expected)))) {
      await new Promise(resolve => setTimeout(resolve, 220));
      if (isCurrent()) await update();
    }
  } catch {
    // Leave the current row visible until the next discovery scan.
  }
}

async function refreshMediaTabs() {
  if (refreshing) return;
  refreshing = true;
  const requestRevision = revision;
  const rowRevisions = new Map([...rows]
    .filter(([, row]) => !row.pending)
    .map(([id, row]) => [id, row.actionRevision]));
  try {
    const tabs = await chrome.runtime.sendMessage({ action: 'getActiveTabs' });
    if (requestRevision !== revision) return;
    if (!Array.isArray(tabs)) throw new Error('Media tabs unavailable');

    const seen = new Set();
    for (const tab of tabs) {
      seen.add(tab.id);
      let row = rows.get(tab.id);
      if (!row) {
        row = createRow(tab);
        rows.set(tab.id, row);
        mediaList.append(row.item);
      } else if (row.pending || rowRevisions.get(tab.id) !== row.actionRevision) {
        continue;
      }
      updateRow(row, tab);
    }
    for (const [id, row] of rows) {
      if (!seen.has(id) && !row.pending && rowRevisions.get(id) === row.actionRevision) {
        row.item.remove();
        rows.delete(id);
      }
    }
    sortMediaRows();
    setMessage(mediaMessage, rows.size ? '' : 'Start playback in a browser tab to see it here.');
  } catch {
    setMessage(mediaMessage, 'Could not refresh media tabs.');
  } finally {
    refreshing = false;
    if (requestRevision !== revision) refreshMediaTabs();
  }
}

async function requestSiteAccess(pattern, button, message) {
  if (!pattern) return;
  button.disabled = true;
  try {
    const granted = await chrome.permissions.request({ origins: [pattern] });
    if (!granted) {
      setMessage(message, 'Site access was not granted.');
      return;
    }
    button.hidden = true;
    setMessage(message, '');
    revision++;
    refreshMediaTabs();
  } catch {
    setMessage(message, 'Could not enable controls for this site.');
  } finally {
    button.disabled = false;
  }
}

async function setupSiteAccess() {
  try {
    const site = await chrome.runtime.sendMessage({ action: 'getSiteOption' });
    if (!site?.pattern) return;

    siteButton.hidden = false;
    siteButton.title = 'Enable media controls on ' + site.domain;
    siteButton.setAttribute('aria-label', siteButton.title);
    siteButton.addEventListener('click', () => requestSiteAccess(site.pattern, siteButton, siteMessage));
  } catch {
    setMessage(siteMessage, 'Could not check access to this site.');
  }
}

async function loadShortcuts() {
  try {
    const commands = await chrome.commands.getAll();
    const entries = commands.filter(command => command.description);
    for (const command of entries) {
      const row = element('div', 'shortcut-row');
      const label = element('dt', 'shortcut-label', command.description);
      const value = element('dd', 'shortcut-value');
      value.append(element(command.shortcut ? 'kbd' : 'span', 'key', command.shortcut || 'Unassigned'));
      row.append(label, value);
      shortcutList.append(row);
    }
    if (!entries.length) setMessage(shortcutMessage, 'No extension shortcuts available.');
  } catch {
    setMessage(shortcutMessage, 'Could not load shortcut assignments.');
  }
}

document.getElementById('customizeShortcuts').addEventListener('click', async () => {
  const page = navigator.userAgent.includes('Edg/') ? 'edge' : 'chrome';
  try {
    await chrome.tabs.create({ url: page + '://extensions/shortcuts' });
  } catch {
    setMessage(shortcutMessage, 'Could not open shortcut settings.');
  }
});

chrome.permissions.onRemoved.addListener(() => {
  for (const row of rows.values()) {
    row.tab.pictureInPictureTarget = null;
    row.pip.hidden = true;
  }
  revision++;
  refreshMediaTabs();
});

refreshMediaTabs();
setupSiteAccess();
loadShortcuts();
setInterval(refreshMediaTabs, 5000);
