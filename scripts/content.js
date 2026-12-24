(() => {
  if (globalThis.mediaControlHubInstalled) return;
  globalThis.mediaControlHubInstalled = true;
  const documentKey = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');

  function matchesService(domain) {
    if (typeof domain !== 'string') return false;
    const host = window.location.hostname.replace(/\.$/, '');
    return host === domain || host.endsWith('.' + domain);
  }

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    const validHost = request.builtIn
      ? matchesService(request.domain)
      : window.location.hostname === request.domain;
    if (!validHost || window.location.protocol !== request.protocol) {
      sendResponse({ success: false, hasMedia: false });
      return;
    }

    if (request.action === 'toggleMedia') {
      toggleMedia(request.builtIn).then(sendResponse, () => sendResponse({ success: false }));
      return true;
    }

    if (request.action === 'togglePiP') {
      if (request.documentKey !== documentKey) {
        sendResponse({ success: false });
        return;
      }
      togglePictureInPicture().then(sendResponse, () => sendResponse({ success: false }));
      return true;
    }

    if (request.action === 'nextTrack' || request.action === 'previousTrack' ||
        request.action === 'toggleShuffle') {
      const { previous, next, shuffle } = getTrackButtons();
      const button = { nextTrack: next, previousTrack: previous, toggleShuffle: shuffle }[request.action];
      if (!isUsableButton(button)) {
        sendResponse({ success: false });
        return;
      }
      button.click();
      sendResponse({ success: true });
    } else if (request.action === 'checkMedia') {
      sendResponse(checkMedia());
    }
  });

  async function toggleMedia(builtIn) {
    if (builtIn && clickPlayPauseButton()) return { success: true };

    const media = [...document.querySelectorAll('video, audio')]
      .find(element => !element.paused && !element.ended)
      ?? document.querySelector('video, audio');
    if (!media) return { success: false };

    if (media.paused || media.ended) {
      await media.play();
    } else {
      media.pause();
    }
    return { success: true };
  }

  function pictureInPictureVideo() {
    if (!document.pictureInPictureEnabled) return null;
    if (document.pictureInPictureElement) return document.pictureInPictureElement;

    return Array.from(document.querySelectorAll('video'))
      .filter(video => !video.disablePictureInPicture && video.readyState > 0 &&
        video.videoWidth > 0 && typeof video.requestPictureInPicture === 'function')
      .sort((a, b) => Number(a.paused || a.ended) - Number(b.paused || b.ended) ||
        b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] ?? null;
  }

  let pipPrompt;

  function offerPictureInPicture(video) {
    if (pipPrompt?.isConnected) return;
    const host = document.createElement('div');
    pipPrompt = host;
    const shadow = host.attachShadow({ mode: 'closed' });
    const panel = document.createElement('div');
    const style = document.createElement('style');
    style.textContent = `
      :host { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; }
      div { display: flex; align-items: center; gap: 8px; padding: 8px;
        border: 1px solid #564265; border-radius: 8px; background: #201c26; }
      button { cursor: pointer; border: 1px solid transparent; border-radius: 5px; padding: 8px;
        background: #e2cdfd; color: #1e1129; font: 600 13px system-ui, sans-serif; }
      button + button { color: #f4eff8; background: transparent; }
      button:focus-visible { outline: 2px solid #e2cdfd; outline-offset: 2px; }
    `;
    const open = document.createElement('button');
    open.type = 'button';
    open.textContent = 'Open Picture-in-Picture';
    open.addEventListener('click', async () => {
      try {
        const video = pictureInPictureVideo();
        if (!video) throw new Error('Video unavailable');
        if (!document.pictureInPictureElement) await video.requestPictureInPicture();
        host.remove();
      } catch {
        open.textContent = 'Picture-in-Picture unavailable';
        open.disabled = true;
      }
    });
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.textContent = 'Dismiss';
    dismiss.addEventListener('click', () => host.remove());
    panel.append(open, dismiss);
    shadow.append(style, panel);
    document.documentElement.append(host);
    const bounds = video.getBoundingClientRect();
    if (bounds.right > 0 && bounds.left < innerWidth && bounds.bottom > 0 && bounds.top < innerHeight) {
      host.style.position = 'fixed';
      host.style.right = Math.max(12, innerWidth - bounds.right + 12) + 'px';
      host.style.top = Math.max(12, Math.min(innerHeight - host.offsetHeight - 12, bounds.top + 12)) + 'px';
      host.style.bottom = 'auto';
    }
  }

  async function togglePictureInPicture() {
    const video = pictureInPictureVideo();
    if (!video) return { success: false };

    const opening = !document.pictureInPictureElement;
    try {
      if (!opening) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
      pipPrompt?.remove();
      return { success: true };
    } catch (error) {
      if (Boolean(document.pictureInPictureElement) === opening) return { success: true };
      if (error.name === 'NotAllowedError' && opening) {
        offerPictureInPicture(video);
        return { success: true, needsActivation: true };
      }
      return { success: false };
    }
  }

  function checkMedia() {
    const mediaElements = [...document.querySelectorAll('video, audio')];
    const siteControls = detectSiteControls();
    const label = siteControls?.getAttribute('aria-label') || siteControls?.title || '';
    const labelState = /pause/i.test(label) ? true : /\bplay\b/i.test(label) ? false : null;
    const isPlaying = mediaElements.length
      ? mediaElements.some(media => !media.paused && !media.ended)
      : labelState;
    const { previous, next, shuffle } = getTrackButtons();
    return {
      hasMedia: mediaElements.length > 0 || Boolean(siteControls),
      isPlaying,
      pictureInPictureKey: pictureInPictureVideo() ? documentKey : null,
      inPiP: Boolean(document.pictureInPictureElement),
      hasPrevious: Boolean(previous),
      hasNext: Boolean(next),
      canPrevious: isUsableButton(previous),
      canNext: isUsableButton(next),
      hasShuffle: Boolean(shuffle),
      canShuffle: isUsableButton(shuffle),
      isShuffled: shuffleState(shuffle)
    };
  }

  function isUsableButton(button) {
    return Boolean(button && !button.disabled && button.getAttribute('aria-disabled') !== 'true');
  }

  function getSpotifyPlaybackButton() {
    return document.querySelector('button[data-testid="control-button-playpause"]');
  }

  function findLabeledShuffle() {
    if (!document.querySelector('audio, video')) return null;

    // A site-wide shuffle button can start a playlist or reorder unrelated items.
    // Prefer an explicit toggle state and a single, unambiguous control.
    const candidates = Array.from(document.querySelectorAll(
      'button[aria-pressed], [role="button"][aria-pressed], [role="switch"][aria-checked]'
    )).filter(button => {
      const label = (button.getAttribute('aria-label') || button.title || button.textContent)
        .trim().replace(/:/g, ' ').replace(/\s+/g, ' ');
      return button.getClientRects().length > 0 &&
        /^(?:(?:enable|disable|toggle|turn (?:on|off)) )?(?:smart )?shuffle(?: (?:playback|tracks|on|off))?$/i.test(label);
    });
    return candidates.length === 1 ? candidates[0] : null;
  }

  function shuffleState(button) {
    if (!button) return null;
    const pressed = button.getAttribute('aria-pressed') ?? button.getAttribute('aria-checked');
    if (pressed === 'true' || pressed === 'false') return pressed === 'true';
    if (matchesService('soundcloud.com') && button.classList.contains('shuffleControl')) {
      return button.classList.contains('m-shuffling');
    }
    const label = button.getAttribute('aria-label') || button.title || '';
    if (/^(?:disable|turn off) (?:smart )?shuffle|shuffle:? on$/i.test(label)) return true;
    if (/^(?:enable|turn on) (?:smart )?shuffle|shuffle:? off$/i.test(label)) return false;
    return null;
  }

  function getTrackButtons() {
    if (matchesService('soundcloud.com')) {
      return {
        previous: getSoundCloudPreviousButton(),
        next: getSoundCloudNextButton(),
        shuffle: document.querySelector('button.shuffleControl')
          ?? document.querySelector('.playControls button[aria-label^="Shuffle" i]')
      };
    }
    if (matchesService('open.spotify.com')) {
      return {
        previous: document.querySelector('button[data-testid="control-button-skip-back"]'),
        next: document.querySelector('button[data-testid="control-button-skip-forward"]'),
        shuffle: document.querySelector('button[data-testid="control-button-shuffle"]')
          ?? findLabeledShuffle()
      };
    }
    return { shuffle: findLabeledShuffle() };
  }

  // Detect site-specific controls
  function detectSiteControls() {

    // YouTube
    if (matchesService('youtube.com')) {
      return document.querySelector('.ytp-play-button') || document.querySelector('video');
    }

    // Twitch
    if (matchesService('twitch.tv')) {
      return document.querySelector('[data-a-target="player-play-pause-button"]') || document.querySelector('video');
    }

    // SoundCloud
    if (matchesService('soundcloud.com')) {
      return getSoundCloudPlayButton() || document.querySelector('audio');
    }

    if (matchesService('open.spotify.com')) return getSpotifyPlaybackButton();
    return null;
  }

  // Click play/pause button for sites that don't expose media elements directly
  function clickPlayPauseButton() {
    let button = null;

    // YouTube
    if (matchesService('youtube.com')) {
      button = document.querySelector('.ytp-play-button');
    }

    // Twitch
    else if (matchesService('twitch.tv')) {
      button = document.querySelector('[data-a-target="player-play-pause-button"]');
      if (!button) button = document.querySelector('button[aria-label="Pause"]');
      if (!button) button = document.querySelector('button[aria-label="Play"]');
    }

    // SoundCloud
    else if (matchesService('soundcloud.com')) {
      button = getSoundCloudPlayButton();
    } else if (matchesService('open.spotify.com')) {
      button = getSpotifyPlaybackButton();
    }

    // Generic play/pause button search
    if (!button) {
      const selectors = [
        'button[aria-label="pause" i]',
        'button[aria-label="play" i]',
        'button[title="play" i]',
        'button[title="pause" i]',
        '.play-button',
        '.pause-button',
        '[role="button"][aria-label="play" i]',
        '[role="button"][aria-label="pause" i]'
      ];

      for (const selector of selectors) {
        button = document.querySelector(selector);
        if (button) break;
      }
    }

    if (isUsableButton(button)) {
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

  function isEditableTarget(target) {
    if (!target || !target.closest) return false;
    return !!target.closest('input, textarea, select, [contenteditable="true"]');
  }

  const pageListeners = new AbortController();

  function hasExtensionContext() {
    if (globalThis.chrome?.runtime?.id) return true;
    pageListeners.abort();
    return false;
  }

  if (matchesService('soundcloud.com')) {
    document.addEventListener('keydown', (event) => {
      if (!hasExtensionContext() || isEditableTarget(event.target)) return;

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
    }, { capture: true, signal: pageListeners.signal });
  }

  // Capture play and pause events directly, including media added by SPA navigation.
  if (['youtube.com', 'twitch.tv', 'soundcloud.com'].some(matchesService)) {
    const options = { capture: true, passive: true, signal: pageListeners.signal };
    let lastUserInputTime = 0;
    let notifyTimeout;

    function recordUserInput() {
      if (hasExtensionContext()) lastUserInputTime = Date.now();
    }

    async function notifyInteraction() {
      if (!hasExtensionContext()) return;
      try {
        await chrome.runtime.sendMessage({ action: 'mediaInteracted' });
      } catch (error) {
        // A reload can invalidate the context between the check and the call.
        if (error.message?.includes('Extension context invalidated')) {
          pageListeners.abort();
        } else if (hasExtensionContext()) {
          console.debug('Could not report media interaction', error);
        }
      }
    }

    function onPlaybackEvent(event) {
      if (!hasExtensionContext() || !(event.target instanceof HTMLMediaElement) ||
          Date.now() - lastUserInputTime >= 3000) return;
      clearTimeout(notifyTimeout);
      notifyTimeout = setTimeout(notifyInteraction, 200);
    }

    document.addEventListener('pointerdown', recordUserInput, options);
    document.addEventListener('keydown', recordUserInput, options);
    document.addEventListener('play', onPlaybackEvent, options);
    document.addEventListener('pause', onPlaybackEvent, options);
  }
})();
