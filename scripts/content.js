// Content script injected into streaming sites

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'toggleMedia') {
    const result = toggleMedia();
    sendResponse(result);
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

  // Use the site player control first when the page manages playback state internally.
  if (hostname.includes('youtube.com') && clickPlayPauseButton()) {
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

// Log when content script is injected
console.log('Media Control Hub content script loaded on:', window.location.hostname);
