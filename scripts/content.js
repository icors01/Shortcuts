// Content script injected into streaming sites

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'toggleMedia') {
    const result = toggleMedia();
    sendResponse(result);
  } else if (request.action === 'soundcloudNext') {
    sendResponse(triggerSoundCloudButton('next'));
  } else if (request.action === 'soundcloudPrev') {
    sendResponse(triggerSoundCloudButton('prev'));
  } else if (request.action === 'checkMedia') {
    const result = checkMedia();
    sendResponse(result);
  }
  return true;
});

// Toggle media playback
function toggleMedia() {
  const result = { success: false, hasMedia: false };
  const hostname = window.location.hostname;

  // Try the site player button first for all services — it is the most reliable
  // approach and avoids toggling the wrong media element on multi-video pages.
  if (clickPlayPauseButton()) {
    result.hasMedia = true;
    result.success = true;
    return result;
  }
  
  // Try to find and control video/audio elements
  const videos = document.querySelectorAll('video');
  const audios = document.querySelectorAll('audio');
  const mediaElements = [...videos, ...audios];

  if (mediaElements.length > 0) {
    result.hasMedia = true;
    let successCount = 0;
    const playingMedia = mediaElements.filter(media => !media.paused);
    const targetMedia = playingMedia.length > 0
      ? playingMedia
      : mediaElements.filter(media => media.paused).slice(0, 1);

    targetMedia.forEach(media => {
      try {
        if (playingMedia.length > 0) {
          media.pause();
          successCount++;
        } else {
          const playAttempt = media.play();
          if (playAttempt && typeof playAttempt.catch === 'function') {
            playAttempt.catch(err => {
              console.log('Error controlling media:', err);
            });
          }
          successCount++;
        }
      } catch (err) {
        console.log('Error controlling media:', err);
      }
    });

    if (successCount > 0) {
      result.success = true;
      return result;
    }
  }

  // If no media elements or they didn't work, try site-specific controls
  console.log('Trying site-specific controls');
  if (clickPlayPauseButton()) {
    result.hasMedia = true;
    result.success = true;
  }
  
  return result;
}

// Check if page has media
function checkMedia() {
  const mediaElements = [...document.querySelectorAll('video'), ...document.querySelectorAll('audio')];
  
  if (mediaElements.length > 0) {
    const isPlaying = mediaElements.some(media => !media.paused);
    return { hasMedia: true, isPlaying };
  }
  
  // Check for site-specific indicators
  const siteControls = detectSiteControls();
  return { hasMedia: !!siteControls, isPlaying: false };
}

// Detect site-specific controls
function detectSiteControls() {
  const hostname = window.location.hostname;
  
  // YouTube
  if (hostname.includes('youtube.com')) {
    return document.querySelector('.ytp-play-button') || document.querySelector('video');
  }
  
  // Twitch
  if (hostname.includes('twitch.tv')) {
    return document.querySelector('[data-a-target="player-play-pause-button"]') || document.querySelector('video');
  }

  // SoundCloud
  if (hostname.includes('soundcloud.com')) {
    return getSoundCloudPlayButton() || document.querySelector('audio');
  }
  
  return null;
}

// Click play/pause button for sites that don't expose media elements directly
function clickPlayPauseButton() {
  const hostname = window.location.hostname;
  let button = null;
  
  // YouTube
  if (hostname.includes('youtube.com')) {
    button = document.querySelector('.ytp-play-button');
  }
  
  // Twitch
  else if (hostname.includes('twitch.tv')) {
    button = document.querySelector('[data-a-target="player-play-pause-button"]');
    if (!button) button = document.querySelector('button[aria-label="Pause"]');
    if (!button) button = document.querySelector('button[aria-label="Play"]');
  }

  // SoundCloud
  else if (hostname.includes('soundcloud.com')) {
    button = getSoundCloudPlayButton();
  }
  
  // Generic play/pause button search
  if (!button) {
    const selectors = [
      'button[aria-label*="pause" i]',
      'button[aria-label*="play" i]',
      'button[title*="play" i]',
      'button[title*="pause" i]',
      '.play-button',
      '.pause-button',
      '[role="button"][aria-label*="play" i]',
      '[role="button"][aria-label*="pause" i]'
    ];
    
    for (const selector of selectors) {
      button = document.querySelector(selector);
      if (button) break;
    }
  }
  
  if (button) {
    button.click();
    return true;
  }
  
  return false;
}

function getSoundCloudPlayButton() {
  return document.querySelector('button.playControls__play')
    || document.querySelector('button.playControl')
    || document.querySelector('button[aria-label="Pause current"]')
    || document.querySelector('button[aria-label="Play current"]')
    || document.querySelector('button[title="Pause current"]')
    || document.querySelector('button[title="Play current"]');
}

function getSoundCloudNextButton() {
  return document.querySelector('button.skipControl__next')
    || document.querySelector('button[aria-label="Skip to next"]')
    || document.querySelector('button[title="Skip to next"]');
}

function getSoundCloudPreviousButton() {
  return document.querySelector('button.skipControl__previous')
    || document.querySelector('button[aria-label="Skip to previous"]')
    || document.querySelector('button[title="Skip to previous"]');
}

function triggerSoundCloudButton(direction) {
  const button = direction === 'next' ? getSoundCloudNextButton() : getSoundCloudPreviousButton();
  if (button) {
    button.click();
    return { success: true, hasMedia: true };
  }
  return { success: false, hasMedia: true };
}

function isEditableTarget(target) {
  if (!target || !target.closest) return false;
  return !!target.closest('input, textarea, select, [contenteditable="true"]');
}

if (window.location.hostname.includes('soundcloud.com')) {
  document.addEventListener('keydown', (event) => {
    if (isEditableTarget(event.target)) return;

    if (event.key === 'ArrowRight') {
      const nextButton = getSoundCloudNextButton();
      if (nextButton) {
        event.preventDefault();
        event.stopPropagation();
        nextButton.click();
      }
    } else if (event.key === 'ArrowLeft') {
      const previousButton = getSoundCloudPreviousButton();
      if (previousButton) {
        event.preventDefault();
        event.stopPropagation();
        previousButton.click();
      }
    }
  }, true);
}

// Notify the background whenever the user plays or pauses media on a tracked service,
// so each shortcut always targets the last tab that was actually interacted with.
(function trackMediaInteractions() {
  const TRACKED = ['youtube.com', 'twitch.tv', 'soundcloud.com'];
  if (!TRACKED.some(d => window.location.hostname.includes(d))) return;

  // Track the most recent genuine user input on this page.
  // Only media events that fire within 3 s of a real click or keypress are
  // treated as user-initiated, which filters out programmatic play/pause events
  // that sites fire during page load and player initialisation.
  let lastUserInputTime = 0;
  let notifyTimeout = null;

  function recordUserInput() { lastUserInputTime = Date.now(); }
  document.addEventListener('pointerdown', recordUserInput, { capture: true, passive: true });
  document.addEventListener('keydown',     recordUserInput, { capture: true, passive: true });

  function notifyInteraction() {
    clearTimeout(notifyTimeout);
    notifyTimeout = setTimeout(() => {
      chrome.runtime.sendMessage({ action: 'mediaInteracted' }).catch(() => {});
    }, 200);
  }

  function attachListeners(el) {
    if (el._mediaHubTracked) return;
    el._mediaHubTracked = true;
    const handler = () => {
      // Only notify if the user recently clicked or pressed a key on this page
      if (Date.now() - lastUserInputTime < 3000) {
        notifyInteraction();
      }
    };
    el.addEventListener('play',  handler);
    el.addEventListener('pause', handler);
  }

  function scanMediaElements() {
    document.querySelectorAll('video, audio').forEach(attachListeners);
  }

  // Watch for media elements added dynamically (SPAs like YouTube navigate without reload)
  const observer = new MutationObserver(scanMediaElements);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scanMediaElements);
  } else {
    scanMediaElements();
  }
}());

// Log when content script is injected
console.log('Media Control Hub content script loaded on:', window.location.hostname);
