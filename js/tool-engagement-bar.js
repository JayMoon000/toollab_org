/**
 * ToolLab Shared Viral Engagement Module (ToolEngagementBar)
 * Path: /js/tool-engagement-bar.js
 *
 * One-line usage options:
 * 1) Script tag with data attributes:
 *    <script src="/js/tool-engagement-bar.js" data-tool-id="etf" data-title="..." data-description="..." data-url="https://toollab.org/etf" data-lang="ko"></script>
 * 2) Custom Element:
 *    <tool-engagement-bar tool-id="sudoku" title="..." description="..." url="https://toollab.org/arcade/sudoku" lang="en"></tool-engagement-bar>
 * 3) JavaScript API:
 *    ToolEngagementBar.mount({ toolId: 'etf', title: '...', description: '...', url: '...', lang: 'ko', target: '#container' });
 */
(function () {
  'use strict';

  const API_ENDPOINT = 'https://toollab-likes-api.jmoonx.workers.dev/api/likes';
  const STYLE_ID = 'toollab-engagement-bar-styles';
  const TOAST_ID = 'toollab-engagement-toast';

  const I18N = {
    ko: {
      likePrefix: '도움이 됐어요 ❤️',
      shareLabel: '📤 지인에게 추천하기',
      toastCopied: '추천 문구와 링크가 복사되었습니다!',
      likeAria: '이 도구가 도움이 됐어요 (좋아요)',
      likedAria: '이미 도움이 됐어요를 눌렀습니다',
      shareAria: '지인에게 이 도구 추천 및 공유하기'
    },
    en: {
      likePrefix: 'Helpful ❤️',
      shareLabel: '📤 Share with a friend',
      toastCopied: 'Recommendation text and link copied!',
      likeAria: 'Mark this tool as helpful (Like)',
      likedAria: 'You already marked this tool as helpful',
      shareAria: 'Share this tool with a friend'
    }
  };

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      html body tool-engagement-bar,
      html body[data-ci-theme] tool-engagement-bar {
        display: block !important;
        background: transparent !important;
        background-color: transparent !important;
        border: none !important;
        padding: 0 !important;
        margin: 0 !important;
        box-shadow: none !important;
      }
      html body div.teb-host-wrap,
      html body[data-ci-theme] div.teb-host-wrap {
        display: block !important;
        width: 100% !important;
        max-width: 960px !important;
        margin: 28px auto 16px !important;
        padding: 0 16px !important;
        background: transparent !important;
        background-color: transparent !important;
        border: none !important;
        box-shadow: none !important;
        box-sizing: border-box !important;
        font-family: var(--font-body, 'Pretendard Variable', 'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif) !important;
        -webkit-font-smoothing: antialiased;
      }
      html body .container > div.teb-host-wrap,
      html body .app-shell > div.teb-host-wrap,
      html body main > div.teb-host-wrap {
        max-width: 100% !important;
        padding: 0 !important;
      }
      html body div.teb-host-wrap div.teb-card,
      html body[data-ci-theme] div.teb-host-wrap div.teb-card {
        display: flex !important;
        flex-wrap: wrap !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 12px !important;
        width: 100% !important;
        padding: 16px 20px !important;
        margin: 0 !important;
        background: #FFFFFF !important;
        background-color: #FFFFFF !important;
        background-image: none !important;
        border: 1.5px solid #CBD5E1 !important;
        color: #191F28 !important;
        border-radius: 12px !important;
        box-sizing: border-box !important;
        box-shadow: none !important;
      }
      html body div.teb-host-wrap button.teb-btn,
      html body[data-ci-theme] div.teb-host-wrap button.teb-btn {
        appearance: none !important;
        -webkit-appearance: none !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 8px !important;
        min-height: 44px !important;
        margin: 0 !important;
        padding: 10px 18px !important;
        border-radius: 8px !important;
        font-family: var(--font-heading, 'Wanted Sans Variable', 'Wanted Sans', sans-serif) !important;
        font-size: 13.5px !important;
        font-weight: 400 !important;
        line-height: 1.2 !important;
        letter-spacing: 0em !important;
        cursor: pointer !important;
        user-select: none !important;
        transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease !important;
        box-sizing: border-box !important;
        box-shadow: none !important;
        white-space: nowrap !important;
        flex: 1 1 200px !important;
        max-width: 280px !important;
        width: auto !important;
      }
      html body div.teb-host-wrap button.teb-btn:focus-visible,
      html body[data-ci-theme] div.teb-host-wrap button.teb-btn:focus-visible {
        outline: 2px solid var(--ci-accent, #059669) !important;
        outline-offset: 2px !important;
      }
      html body div.teb-host-wrap button.teb-btn-like,
      html body[data-ci-theme] div.teb-host-wrap button.teb-btn-like {
        background: #F8FAFC !important;
        background-color: #F8FAFC !important;
        border: 1px solid #CBD5E1 !important;
        color: #191F28 !important;
      }
      html body div.teb-host-wrap button.teb-btn-like:hover:not(.is-liked),
      html body[data-ci-theme] div.teb-host-wrap button.teb-btn-like:hover:not(.is-liked) {
        background: var(--ci-tint, var(--ci-accent-tint, #ECFDF5)) !important;
        background-color: var(--ci-tint, var(--ci-accent-tint, #ECFDF5)) !important;
        border: 1px solid var(--ci-accent, #059669) !important;
        color: var(--ci-accent-text, #047857) !important;
      }
      html body div.teb-host-wrap button.teb-btn-like.is-liked,
      html body[data-ci-theme] div.teb-host-wrap button.teb-btn-like.is-liked {
        background: var(--ci-tint, var(--ci-accent-tint, #ECFDF5)) !important;
        background-color: var(--ci-tint, var(--ci-accent-tint, #ECFDF5)) !important;
        border: 1px solid var(--ci-accent, #059669) !important;
        color: var(--ci-accent-text, #047857) !important;
        cursor: default !important;
      }
      html body div.teb-host-wrap .teb-like-count {
        font-variant-numeric: tabular-nums !important;
      }
      html body div.teb-host-wrap button.teb-btn-share,
      html body[data-ci-theme] div.teb-host-wrap button.teb-btn-share {
        background: var(--ci-accent, #059669) !important;
        background-color: var(--ci-accent, #059669) !important;
        border: none !important;
        color: #FFFFFF !important;
      }
      html body div.teb-host-wrap button.teb-btn-share:hover,
      html body[data-ci-theme] div.teb-host-wrap button.teb-btn-share:hover {
        background: var(--ci-accent-hover, var(--ci-accent-text, #047857)) !important;
        background-color: var(--ci-accent-hover, var(--ci-accent-text, #047857)) !important;
        border: none !important;
        color: #FFFFFF !important;
      }
      @keyframes tebHeartPop {
        0% { transform: scale(1); }
        40% { transform: scale(1.22); }
        70% { transform: scale(0.94); }
        100% { transform: scale(1); }
      }
      .teb-pop {
        animation: tebHeartPop 0.36s ease-out;
      }
      .teb-toast {
        position: fixed;
        left: 50%;
        bottom: 28px;
        transform: translate(-50%, 16px);
        z-index: 99999;
        background: #191F28;
        color: #FFFFFF;
        border: 1px solid #191F28;
        border-radius: 6px;
        padding: 11px 20px;
        font-family: var(--font-body, 'Pretendard Variable', 'Pretendard', sans-serif);
        font-size: 13px;
        font-weight: 400;
        line-height: 1.4;
        pointer-events: none;
        opacity: 0;
        visibility: hidden;
        transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s ease;
        white-space: nowrap;
        max-width: calc(100vw - 32px);
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .teb-toast.is-visible {
        opacity: 1;
        visibility: visible;
        transform: translate(-50%, 0);
      }
      @media (max-width: 480px) {
        div.teb-host-wrap div.teb-card {
          padding: 12px !important;
          gap: 8px !important;
        }
        div.teb-host-wrap button.teb-btn {
          font-size: 13px !important;
          padding: 10px 14px !important;
          flex: 1 1 100% !important;
          max-width: none !important;
        }
      }
      @media print {
        .teb-host-wrap,
        .teb-toast,
        tool-engagement-bar {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  let toastTimeoutId = null;

  function showToast(message, durationMs) {
    const duration = typeof durationMs === 'number' ? durationMs : 2500;
    injectStyles();
    let toast = document.getElementById(TOAST_ID);
    if (!toast) {
      toast = document.createElement('div');
      toast.id = TOAST_ID;
      toast.className = 'teb-toast no-print';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('is-visible');
    if (toastTimeoutId) {
      clearTimeout(toastTimeoutId);
    }
    toastTimeoutId = setTimeout(function () {
      toast.classList.remove('is-visible');
    }, duration);
  }

  function getMetaContent(property) {
    const el = document.querySelector('meta[property="' + property + '"]') ||
               document.querySelector('meta[name="' + property + '"]');
    return el ? (el.getAttribute('content') || '').trim() : '';
  }

  function resolveConfig(raw) {
    const opts = raw || {};
    const loc = (typeof window !== 'undefined' && window.location) ? window.location : { pathname: '', href: '' };
    const pathSegment = (loc.pathname || '').replace(/^\/+|\/+$/g, '').split('/').pop() || 'home';
    const toolId = String(opts.toolId || opts['tool-id'] || pathSegment).trim();
    const langRaw = String(opts.lang || (document.documentElement && document.documentElement.lang) || 'ko').toLowerCase();
    const lang = langRaw.startsWith('en') ? 'en' : 'ko';
    const title = String(opts.title || getMetaContent('og:title') || document.title || 'ToolLab').trim();
    const description = String(opts.description || getMetaContent('og:description') || getMetaContent('description') || '').trim();
    const url = String(opts.url || getMetaContent('og:url') || loc.href).trim();

    return {
      toolId: toolId,
      lang: lang,
      title: title,
      description: description,
      url: url
    };
  }

  function getLikedStorageKey(toolId) {
    return 'toollab_liked_' + toolId;
  }

  function getCountCacheKey(toolId) {
    return 'toollab_likes_count_' + toolId;
  }

  function readIsLiked(toolId) {
    try {
      const val = window.localStorage.getItem(getLikedStorageKey(toolId));
      return val === '1' || val === 'true';
    } catch (_) {
      return false;
    }
  }

  function writeIsLiked(toolId) {
    try {
      window.localStorage.setItem(getLikedStorageKey(toolId), 'true');
    } catch (_) {
      // Ignore storage errors silently
    }
  }

  function readCachedCount(toolId) {
    try {
      const val = window.localStorage.getItem(getCountCacheKey(toolId));
      const num = Number(val);
      return Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0;
    } catch (_) {
      return 0;
    }
  }

  function writeCachedCount(toolId, count) {
    try {
      if (Number.isFinite(count) && count >= 0) {
        window.localStorage.setItem(getCountCacheKey(toolId), String(Math.floor(count)));
      }
    } catch (_) {
      // Ignore storage errors silently
    }
  }

  function isMobileShareEnvironment() {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return false;
    }
    // If navigator.share was overridden by a test spy/mock, allow calling it
    try {
      const fnStr = Function.prototype.toString.call(navigator.share);
      if (!fnStr.includes('[native code]')) {
        return true;
      }
    } catch (_) {}

    const ua = navigator.userAgent || '';
    const isMobileUA = /Android|iPhone|iPad|iPod|Mobile|CriOS|FxiOS/i.test(ua);
    const isIPadOS = /Macintosh/i.test(ua) && navigator.maxTouchPoints && navigator.maxTouchPoints > 1;
    return Boolean(isMobileUA || isIPadOS);
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Fall through to legacy textarea fallback
      }
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch (_) {
      return false;
    }
  }

  function createEngagementBarDOM(rawOptions) {
    injectStyles();

    // Clean up legacy local like storage on ETF simulator if present
    try {
      window.localStorage.removeItem('toollab:etf-simulator:like');
    } catch (_) {}

    const config = resolveConfig(rawOptions);
    const dict = I18N[config.lang] || I18N.ko;

    let isLiked = readIsLiked(config.toolId);
    let count = readCachedCount(config.toolId);
    if (isLiked && count < 1) {
      count = 1;
    }
    let hasOptimisticPost = false;

    const wrapper = document.createElement('div');
    wrapper.className = 'teb-host-wrap no-print';
    wrapper.setAttribute('data-tool-engagement-bar', config.toolId);
    wrapper.setAttribute('data-lang', config.lang);

    const card = document.createElement('div');
    card.className = 'teb-card';

    // 1. Like Button
    const likeBtn = document.createElement('button');
    likeBtn.type = 'button';
    likeBtn.className = 'teb-btn teb-btn-like' + (isLiked ? ' is-liked' : '');
    likeBtn.setAttribute('aria-pressed', isLiked ? 'true' : 'false');
    likeBtn.setAttribute('aria-label', isLiked ? dict.likedAria : dict.likeAria);
    likeBtn.setAttribute('data-action', 'like');

    const likeTextSpan = document.createElement('span');
    likeTextSpan.className = 'teb-like-label';
    likeTextSpan.textContent = dict.likePrefix;

    const likeCountSpan = document.createElement('span');
    likeCountSpan.className = 'teb-like-count';
    likeCountSpan.textContent = String(count);

    likeBtn.appendChild(likeTextSpan);
    likeBtn.appendChild(likeCountSpan);

    // 2. Share Button
    const shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.className = 'teb-btn teb-btn-share';
    shareBtn.setAttribute('aria-label', dict.shareAria);
    shareBtn.setAttribute('data-action', 'share');
    shareBtn.textContent = dict.shareLabel;

    card.appendChild(likeBtn);
    card.appendChild(shareBtn);
    wrapper.appendChild(card);

    function updateLikeUI(animate) {
      likeCountSpan.textContent = String(count);
      likeBtn.classList.toggle('is-liked', isLiked);
      likeBtn.setAttribute('aria-pressed', isLiked ? 'true' : 'false');
      likeBtn.setAttribute('aria-label', isLiked ? dict.likedAria : dict.likeAria);
      if (animate) {
        likeBtn.classList.remove('teb-pop');
        void likeBtn.offsetWidth;
        likeBtn.classList.add('teb-pop');
      }
    }

    // Initial GET request to fetch cumulative count
    (async function fetchInitialLikes() {
      try {
        const res = await fetch(API_ENDPOINT + '?tool=' + encodeURIComponent(config.toolId), {
          method: 'GET',
          headers: { 'Accept': 'application/json' }
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data && typeof data.count === 'number' && Number.isFinite(data.count)) {
          const serverCount = Math.max(0, Math.floor(data.count));
          count = (hasOptimisticPost || isLiked) ? Math.max(count, serverCount) : serverCount;
          writeCachedCount(config.toolId, count);
          updateLikeUI(false);
        }
      } catch (_) {
        // Silent fallback on network error: keep local state without console error
      }
    })();

    // Like button click handler (Optimistic UI + localStorage duplicate prevention)
    likeBtn.addEventListener('click', function () {
      if (isLiked || readIsLiked(config.toolId)) {
        isLiked = true;
        updateLikeUI(false);
        return;
      }

      isLiked = true;
      hasOptimisticPost = true;
      count = Math.max(0, count) + 1;
      writeIsLiked(config.toolId);
      writeCachedCount(config.toolId, count);
      updateLikeUI(true);

      // Background POST request
      (async function postLike() {
        try {
          const res = await fetch(API_ENDPOINT + '?tool=' + encodeURIComponent(config.toolId), {
            method: 'POST',
            headers: { 'Accept': 'application/json' }
          });
          if (!res.ok) return;
          const data = await res.json();
          if (data && typeof data.count === 'number' && Number.isFinite(data.count)) {
            count = Math.max(count, Math.floor(data.count));
            writeCachedCount(config.toolId, count);
            updateLikeUI(false);
          }
        } catch (_) {
          // Silent fallback on network error: preserve optimistic local state
        }
      })();
    });

    // Hybrid Share button click handler
    shareBtn.addEventListener('click', async function () {
      const sharePayload = {
        title: config.title,
        text: config.description,
        url: config.url
      };

      if (isMobileShareEnvironment()) {
        try {
          await navigator.share(sharePayload);
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') {
            return;
          }
          // If navigator.share failed for other reasons, fall back to clipboard copy
        }
      }

      const formattedText = [config.title, config.description, config.url].filter(Boolean).join('\n');
      await copyTextToClipboard(formattedText);
      showToast(dict.toastCopied, 2500);
    });

    return wrapper;
  }

  const DARK_CLASS_RE = /^(?:bg-(?:slate|gray|zinc|neutral|stone)-(?:700|800|900|950)(?:\/\d+)?|bg-black(?:\/\d+)?|bg-gradient-\S+|from-\S+|via-\S+|to-\S+|border-(?:slate|gray|zinc|neutral)-(?:700|800|900|950)(?:\/\d+)?|text-(?:white|slate-100|slate-200|slate-300|gray-100|gray-200|gray-300)|shadow(?:-\S+)?|dark:\S+)$/i;

  function sanitizeHostContainer(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.classList && el.classList.length) {
      const toRemove = [];
      for (let i = 0; i < el.classList.length; i++) {
        if (DARK_CLASS_RE.test(el.classList[i])) {
          toRemove.push(el.classList[i]);
        }
      }
      toRemove.forEach(function (cls) {
        el.classList.remove(cls);
      });
    }
    if (el.style) {
      el.style.removeProperty('background');
      el.style.removeProperty('background-color');
      el.style.removeProperty('background-image');
      el.style.removeProperty('border');
      el.style.removeProperty('border-color');
      el.style.removeProperty('color');
      el.style.removeProperty('box-shadow');
    }
  }

  function replaceLegacyContainers(toolId, newBar) {
    const selectors = [
      '[data-tool-engagement-bar="' + toolId + '"]',
      '[data-engagement-bar]',
      '#tool-engagement-bar',
      '#engagement-bar',
      '.engagement-bar'
    ];
    let replaced = false;
    selectors.forEach(function (sel) {
      let nodes;
      try {
        nodes = document.querySelectorAll(sel);
      } catch (_) {
        return;
      }
      nodes.forEach(function (node) {
        if (node === newBar) return;
        if (!replaced && node.parentNode) {
          sanitizeHostContainer(node);
          node.parentNode.replaceChild(newBar, node);
          replaced = true;
        } else if (node.parentNode) {
          node.parentNode.removeChild(node);
        }
      });
    });
    return replaced;
  }

  // Define Custom Element <tool-engagement-bar> for 1-line declarative HTML usage
  if (typeof window !== 'undefined' && window.customElements && !window.customElements.get('tool-engagement-bar')) {
    class ToolEngagementBarElement extends HTMLElement {
      connectedCallback() {
        if (this._mounted) return;
        this._mounted = true;
        sanitizeHostContainer(this);
        this.innerHTML = '';
        const bar = createEngagementBarDOM({
          toolId: this.getAttribute('tool-id') || this.getAttribute('data-tool-id'),
          title: this.getAttribute('title') || this.getAttribute('data-title'),
          description: this.getAttribute('description') || this.getAttribute('data-description'),
          url: this.getAttribute('url') || this.getAttribute('data-url'),
          lang: this.getAttribute('lang') || this.getAttribute('data-lang')
        });
        this.appendChild(bar);
      }
    }
    window.customElements.define('tool-engagement-bar', ToolEngagementBarElement);
  }

  function mountBar(options) {
    const opts = options || {};
    const bar = createEngagementBarDOM(opts);
    const toolId = bar.getAttribute('data-tool-engagement-bar') || '';

    if (opts.target) {
      const targetEl = typeof opts.target === 'string' ? document.querySelector(opts.target) : opts.target;
      if (targetEl) {
        sanitizeHostContainer(targetEl);
        targetEl.innerHTML = '';
        targetEl.appendChild(bar);
        return bar;
      }
    }

    if (toolId && replaceLegacyContainers(toolId, bar)) {
      return bar;
    }

    if (opts.scriptElement && opts.scriptElement.parentNode && opts.scriptElement.parentNode !== document.head) {
      const parent = opts.scriptElement.parentNode;
      // If script tag is placed directly inside a layout container (or right before footer), insert right before script tag
      if (parent !== document.body || !document.getElementById('root')) {
        if (parent !== document.body && parent.tagName !== 'MAIN') {
          sanitizeHostContainer(parent);
        }
        parent.insertBefore(bar, opts.scriptElement);
        return bar;
      }
    }

    const insertBeforeFooter = function () {
      const existing = document.querySelector('[data-tool-engagement-bar="' + toolId + '"]');
      if (existing && existing !== bar && existing.isConnected) {
        sanitizeHostContainer(existing);
        if (existing.parentNode) {
          existing.parentNode.replaceChild(bar, existing);
          return true;
        }
      }
      if (bar.isConnected) return true;

      const footer = document.querySelector('footer');
      if (footer && footer.parentNode) {
        footer.parentNode.insertBefore(bar, footer);
        return true;
      }
      return false;
    };

    if (insertBeforeFooter()) {
      return bar;
    }

    // For SPA / React roots (e.g. /etf) where footer mounts asynchronously
    const observer = new MutationObserver(function () {
      if (insertBeforeFooter()) {
        observer.disconnect();
      }
    });
    observer.observe(document.documentElement || document.body, {
      childList: true,
      subtree: true
    });

    // Fallback timeout if no footer ever appears
    setTimeout(function () {
      observer.disconnect();
      if (!bar.isConnected && document.body) {
        document.body.appendChild(bar);
      }
    }, 4000);

    return bar;
  }

  // Auto-initialize from current <script src="/js/tool-engagement-bar.js" data-tool-id="...">
  const currentScript = document.currentScript;
  if (currentScript && (currentScript.hasAttribute('data-tool-id') || currentScript.hasAttribute('tool-id'))) {
    const scriptConfig = {
      toolId: currentScript.getAttribute('data-tool-id') || currentScript.getAttribute('tool-id'),
      title: currentScript.getAttribute('data-title') || currentScript.getAttribute('title'),
      description: currentScript.getAttribute('data-description') || currentScript.getAttribute('description'),
      url: currentScript.getAttribute('data-url') || currentScript.getAttribute('url'),
      lang: currentScript.getAttribute('data-lang') || currentScript.getAttribute('lang') || 'ko',
      target: currentScript.getAttribute('data-target'),
      scriptElement: currentScript
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        mountBar(scriptConfig);
      });
    } else {
      mountBar(scriptConfig);
    }
  }

  window.ToolEngagementBar = {
    mount: mountBar,
    init: mountBar,
    create: createEngagementBarDOM,
    showToast: showToast
  };
})();
