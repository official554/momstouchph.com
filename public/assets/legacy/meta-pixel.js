'use strict';

(function () {
  const script = document.currentScript;
  if (!script) return;

  const pixelId = script.dataset.pixelId || '';
  const debug = script.dataset.debug === 'true';
  const nonce = script.dataset.nonce || '';
  const consentCookie = 'meta_pixel_consent';
  const allowedEvents = new Set(['PageView', 'CompleteRegistration', 'ViewContent', 'Contact', 'Lead']);
  const publicPaths = new Set(['/', '/login', '/register', '/privacy-policy', '/terms-and-conditions', '/moms-touch-korea-raffle', '/moms-touch-philippines-menu-preview']);
  const excludedPaths = new Set(['/forgot-password', '/reset-password', '/dashboard', '/wallet', '/investments', '/events', '/franchising', '/menu', '/account', '/admin', '/google-onboarding']);
  const sensitiveParam = /(?:token|password|otp|email|phone|address|dob|birth|identity|account|wallet|balance|amount|transaction|withdraw|deposit|e[_-]?wallet|bank|referral)/i;
  let initialized = false;
  let pageKey = '';

  function log(message) {
    if (debug) console.log('[Meta Pixel] ' + message);
  }

  function getCookie(name) {
    const match = document.cookie.split(';').map(value => value.trim()).find(value => value.startsWith(name + '='));
    return match ? decodeURIComponent(match.slice(name.length + 1)) : '';
  }

  function setConsent(value) {
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = consentCookie + '=' + encodeURIComponent(value) + '; Max-Age=' + (365 * 24 * 60 * 60) + '; Path=/; SameSite=Lax' + secure;
    try { localStorage.setItem('meta_pixel_consent', value); } catch (_) {}
  }

  function consent() {
    const cookieValue = getCookie(consentCookie);
    if (cookieValue === 'accepted' || cookieValue === 'declined') return cookieValue;
    try {
      const stored = localStorage.getItem('meta_pixel_consent');
      if (stored === 'accepted' || stored === 'declined') return stored;
    } catch (_) {}
    return '';
  }

  function sensitiveLocation(locationObject) {
    const params = new URLSearchParams(locationObject.search || '');
    for (const name of params.keys()) {
      if (sensitiveParam.test(name)) return true;
    }
    return /\/(?:reset-password|forgot-password)(?:\/|$)/.test(locationObject.pathname)
      || /\/portal\/admin(?:\/|$)/.test(locationObject.pathname)
      || /\/certificates\/.*\/view/.test(locationObject.pathname);
  }

  function eligiblePath(locationObject) {
    if (!pixelId || !locationObject || sensitiveLocation(locationObject) || excludedPaths.has(locationObject.pathname)) {
      log('Tracking excluded on this page');
      return false;
    }
    return publicPaths.has(locationObject.pathname);
  }

  function initialize() {
    if (initialized) return true;
    if (consent() !== 'accepted') {
      log('Marketing consent required');
      return false;
    }
    if (typeof window.fbq === 'function') {
      initialized = true;
      log('Initialized');
      return true;
    }

    const queue = window.fbq = function () {
      queue.callMethod ? queue.callMethod.apply(queue, arguments) : queue.queue.push(arguments);
    };
    window._fbq = queue;
    queue.push = queue;
    queue.loaded = true;
    queue.version = '2.0';
    queue.queue = [];

    const pixelScript = document.createElement('script');
    pixelScript.async = true;
    pixelScript.src = 'https://connect.facebook.net/en_US/fbevents.js';
    if (nonce) pixelScript.nonce = nonce;
    const firstScript = document.getElementsByTagName('script')[0];
    if (firstScript && firstScript.parentNode) firstScript.parentNode.insertBefore(pixelScript, firstScript);
    else document.head.appendChild(pixelScript);

    try {
      window.fbq('init', pixelId);
      initialized = true;
      log('Initialized');
      return true;
    } catch (_) {
      log('Tracking script unavailable');
      return false;
    }
  }

  function track(eventName, parameters) {
    if (!allowedEvents.has(eventName)) return false;
    if (consent() !== 'accepted') {
      log('Marketing consent required');
      return false;
    }
    if (!eligiblePath(location)) return false;
    if (!initialize()) return false;

    try {
      parameters ? window.fbq('track', eventName, parameters) : window.fbq('track', eventName);
      log(eventName + ' triggered');
      return true;
    } catch (_) {
      log('Tracking script unavailable');
      return false;
    }
  }

  function trackPageView() {
    if (!eligiblePath(location)) return false;
    const key = location.pathname + location.search;
    if (pageKey === key) {
      log('Duplicate event prevented');
      return false;
    }
    pageKey = key;
    return track('PageView');
  }

  function trackRegistration() {
    if (!eligiblePath(location)) return false;
    try {
      if (sessionStorage.getItem('meta_pixel_registration_tracked') === '1') {
        log('Duplicate event prevented');
        return false;
      }
    } catch (_) {}
    if (track('CompleteRegistration')) {
      try { sessionStorage.setItem('meta_pixel_registration_tracked', '1'); } catch (_) {}
      return true;
    }
    return false;
  }

  function trackViewContent(name, category) {
    return track('ViewContent', { content_name: name || 'Public Product Information', content_category: category || 'Products' });
  }

  function trackContact() { return track('Contact'); }
  function trackLead() { return track('Lead'); }

  function withdrawal() {
    setConsent('declined');
    document.querySelectorAll('script[src*="connect.facebook.net/en_US/fbevents.js"]').forEach(node => node.remove());
  }

  function createBanner() {
    if (consent() || document.getElementById('meta-pixel-consent')) return;
    const banner = document.createElement('aside');
    banner.id = 'meta-pixel-consent';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Marketing cookie preferences');
    banner.innerHTML =
      '<div class="meta-pixel-consent-card"><strong>Cookie preferences</strong>' +
      '<p>Allow optional marketing cookies to measure campaign performance. Essential site functions are not affected.</p>' +
      '<div class="meta-pixel-consent-actions">' +
      '<button type="button" data-meta-consent="decline">Decline</button>' +
      '<button type="button" data-meta-consent="manage">Manage Preferences</button>' +
      '<button type="button" data-meta-consent="accept" class="meta-pixel-consent-primary">Accept</button>' +
      '</div></div>';
    document.body.appendChild(banner);
  }

  window.MetaPixel = { trackPageView, trackRegistration, trackViewContent, trackContact, trackLead };
  window.MetaPixelConsent = consent();

  document.addEventListener('click', function (event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const consentButton = target.closest('[data-meta-consent]');
    if (consentButton) {
      const choice = consentButton.dataset.metaConsent;
      if (choice === 'accept') {
        setConsent('accepted');
        window.MetaPixelConsent = 'accepted';
        document.getElementById('meta-pixel-consent')?.remove();
        trackPageView();
      } else if (choice === 'decline') {
        withdrawal();
        document.getElementById('meta-pixel-consent')?.remove();
      } else if (choice === 'manage') {
        document.querySelector('.meta-pixel-consent-card')?.classList.add('meta-pixel-consent-managing');
      }
      return;
    }
    const channel = target.closest('a[href]');
    if (channel && (channel.href.startsWith('mailto:') || /(?:messenger|m\.me)/i.test(channel.href))) trackContact();
  });

  window.addEventListener('popstate', function () {
    window.setTimeout(trackPageView, 0);
  });

  if (consent() === 'accepted') {
    trackPageView();
    if (/moms-touch-philippines-menu-preview/.test(location.pathname)) {
      trackViewContent('Philippines Public Menu Preview', 'Products');
    }
  } else {
    createBanner();
  }
})();
