/**
 * ToolLab Shared PWA Install Button & Service Worker Helper (PWAInstallButton)
 * Path: /js/pwa-install-button.js
 *
 * Eligible utilities: /calc-toolkit, /etf, /rest-area, /market, /party,
 *                     /ko/keyword, /ko/tools/<slug>, /tools/<slug>
 * Strictly excluded:  /noise (educational/demo tool — never mounts or registers SW)
 *
 * Usage:
 *   <script
 *     src="/js/pwa-install-button.js"
 *     data-app-name="고속도로 휴게소 뷰어"
 *     data-sw-scope="/rest-area"
 *     data-target="[data-pwa-install-slot]"
 *     defer
 *   ></script>
 */
(function () {
  'use strict';

  const STYLE_ID = 'toollab-pwa-install-styles';
  const MODAL_ID = 'toollab-pwa-ios-modal';
  const BUTTON_CLASS = 'tl-pwa-install-btn';
  const EXCLUDED_PREFIXES = ['/noise', '/ko/noise'];

  const currentScript = document.currentScript;

  function isExcludedPath(pathname) {
    const raw =
      typeof pathname === 'string'
        ? pathname
        : typeof window !== 'undefined' && window.location
          ? window.location.pathname
          : '';
    const normalized = String(raw || '').toLowerCase();
    return EXCLUDED_PREFIXES.some(function (prefix) {
      return normalized === prefix || normalized.startsWith(prefix + '/');
    });
  }

  // Hard guard: never execute on /noise
  if (isExcludedPath()) {
    return;
  }

  function isStandaloneMode() {
    try {
      if (window.navigator && window.navigator.standalone === true) {
        return true;
      }
      if (typeof window.matchMedia === 'function') {
        if (window.matchMedia('(display-mode: standalone)').matches) {
          return true;
        }
      }
      if (
        typeof document !== 'undefined' &&
        document.referrer &&
        document.referrer.indexOf('android-app://') === 0
      ) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function isIosSafari() {
    try {
      const ua = (navigator && navigator.userAgent) || '';
      const platform = (navigator && navigator.platform) || '';
      const maxTouchPoints = (navigator && navigator.maxTouchPoints) || 0;
      const isIosDevice =
        /iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1);
      if (!isIosDevice) return false;

      const hasSafariToken = /Safari/i.test(ua);
      const isNonSafariOrInApp =
        /CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser|DuckDuckGo|GSA\/|KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(
          ua
        );
      return hasSafariToken && !isNonSafariOrInApp;
    } catch (_) {
      return false;
    }
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      [data-pwa-install-slot] {
        display: contents;
      }
      html body button.${BUTTON_CLASS},
      html body button.pwa-install-btn,
      html body [data-pwa-install-btn],
      html body[data-ci-theme] button.${BUTTON_CLASS},
      html body[data-ci-theme] button.pwa-install-btn,
      html body[data-ci-theme] [data-pwa-install-btn],
      html body #root header button.${BUTTON_CLASS},
      html body #root header button.pwa-install-btn,
      html body #root header [data-pwa-install-btn] {
        appearance: none !important;
        -webkit-appearance: none !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 6px !important;
        height: 32px !important;
        min-height: 32px !important;
        max-height: 32px !important;
        padding: 0 12px !important;
        margin: 0 !important;
        border-radius: 9999px !important;
        border: 1px solid #CBD5E1 !important;
        background: #FFFFFF !important;
        background-color: #FFFFFF !important;
        background-image: none !important;
        color: #191F28 !important;
        font-family: 'Wanted Sans Variable', 'Wanted Sans', 'Pretendard Variable', 'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif !important;
        font-size: 13px !important;
        font-weight: 400 !important;
        line-height: 1 !important;
        letter-spacing: 0em !important;
        white-space: nowrap !important;
        flex-shrink: 0 !important;
        width: auto !important;
        min-width: auto !important;
        cursor: pointer !important;
        user-select: none !important;
        text-decoration: none !important;
        box-shadow: none !important;
        transition: border-color 0.15s ease, background-color 0.15s ease !important;
        -webkit-tap-highlight-color: transparent !important;
        box-sizing: border-box !important;
      }
      html body button.${BUTTON_CLASS}:hover,
      html body button.pwa-install-btn:hover,
      html body [data-pwa-install-btn]:hover,
      html body[data-ci-theme] button.${BUTTON_CLASS}:hover,
      html body[data-ci-theme] button.pwa-install-btn:hover,
      html body[data-ci-theme] [data-pwa-install-btn]:hover,
      html body #root header button.${BUTTON_CLASS}:hover,
      html body #root header button.pwa-install-btn:hover,
      html body #root header [data-pwa-install-btn]:hover {
        border-color: #94A3B8 !important;
        background: #F8FAFC !important;
        background-color: #F8FAFC !important;
        color: #191F28 !important;
      }
      html body button.${BUTTON_CLASS}:focus-visible,
      html body button.pwa-install-btn:focus-visible,
      html body [data-pwa-install-btn]:focus-visible {
        outline: 2px solid var(--ci-accent, #059669) !important;
        outline-offset: 2px !important;
      }
      html body button.${BUTTON_CLASS}[hidden],
      html body button.pwa-install-btn[hidden],
      html body [data-pwa-install-btn][hidden] {
        display: none !important;
      }
      html body .${BUTTON_CLASS} span,
      html body .pwa-install-btn span,
      html body [data-pwa-install-btn] span {
        color: #191F28 !important;
        font-family: inherit !important;
        font-size: 13px !important;
        font-weight: 400 !important;
        line-height: 1 !important;
        letter-spacing: 0em !important;
        white-space: nowrap !important;
      }
      html body .${BUTTON_CLASS}__icon,
      html body .${BUTTON_CLASS} svg,
      html body .pwa-install-btn svg,
      html body [data-pwa-install-btn] svg {
        width: 14px !important;
        height: 14px !important;
        color: #191F28 !important;
        stroke: #191F28 !important;
        flex-shrink: 0 !important;
        display: inline-block !important;
      }

      /* iOS Safari Guide Mini Modal */
      .tl-pwa-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: rgba(25, 31, 40, 0.45);
        font-family: var(--font-body, 'Pretendard Variable', 'Pretendard', sans-serif);
        box-sizing: border-box;
      }
      .tl-pwa-modal-backdrop[hidden] {
        display: none !important;
      }
      .tl-pwa-modal-dialog {
        width: 100%;
        max-width: 360px;
        background: var(--bg-base, #FFFFFF);
        border: 1px solid var(--border-hairline, #E5E7EB);
        border-radius: var(--radius-md, 4px);
        color: var(--text-primary, #191F28);
        overflow: hidden;
      }
      .tl-pwa-modal-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 16px 18px 12px;
        border-bottom: 1px solid var(--border-hairline, #E5E7EB);
        background: var(--bg-subtle, #F9FAFB);
      }
      .tl-pwa-modal-kicker {
        display: inline-flex;
        align-items: center;
        padding: 2px 8px;
        border-radius: var(--radius-sm, 2px);
        background: var(--bg-base, #FFFFFF);
        border: 1px solid var(--border-hairline, #E5E7EB);
        color: var(--ci-accent-text, #047857);
        font-family: var(--font-heading, 'Wanted Sans Variable', sans-serif);
        font-size: 10.5px;
        font-weight: 400;
        margin-bottom: 6px;
      }
      .tl-pwa-modal-title {
        margin: 0;
        font-family: var(--font-heading, 'Wanted Sans Variable', sans-serif);
        font-size: 15.5px;
        font-weight: 400;
        color: var(--text-primary, #191F28);
        letter-spacing: 0em;
        line-height: 1.3;
      }
      .tl-pwa-modal-close {
        appearance: none;
        -webkit-appearance: none;
        border: 1px solid var(--border-hairline, #E5E7EB);
        background: var(--bg-base, #FFFFFF);
        color: var(--text-secondary, #6B7280);
        width: 30px;
        height: 30px;
        border-radius: var(--radius-sm, 2px);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
        line-height: 1;
        cursor: pointer;
        flex-shrink: 0;
        transition: background-color 0.15s ease, color 0.15s ease;
      }
      .tl-pwa-modal-close:hover {
        background: var(--bg-subtle, #F9FAFB);
        color: var(--text-primary, #191F28);
      }
      .tl-pwa-modal-body {
        padding: 16px 18px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .tl-pwa-modal-highlight {
        padding: 12px 14px;
        border-radius: var(--radius-md, 4px);
        background: var(--bg-subtle, #F9FAFB);
        border: 1px solid var(--border-hairline, #E5E7EB);
        font-size: 13px;
        line-height: 1.55;
        color: var(--text-primary, #191F28);
        text-align: center;
        word-break: keep-all;
      }
      .tl-pwa-modal-highlight strong {
        color: var(--ci-accent-text, #047857);
        font-weight: 600;
      }
      .tl-pwa-share-glyph {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 22px;
        height: 22px;
        padding: 0 5px;
        margin: 0 2px;
        border-radius: var(--radius-sm, 2px);
        background: var(--bg-base, #FFFFFF);
        border: 1px solid var(--border-strong, #D1D5DB);
        color: var(--ci-accent-text, #047857);
        font-size: 13px;
        font-weight: 600;
        vertical-align: middle;
      }
      .tl-pwa-steps {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 12.5px;
        color: var(--text-secondary, #6B7280);
      }
      .tl-pwa-steps li {
        display: flex;
        align-items: center;
        gap: 9px;
      }
      .tl-pwa-step-num {
        width: 20px;
        height: 20px;
        border-radius: 9999px;
        background: var(--bg-subtle, #F9FAFB);
        border: 1px solid var(--border-strong, #D1D5DB);
        color: var(--ci-accent-text, #047857);
        font-size: 11px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .tl-pwa-modal-footer {
        padding: 12px 18px 16px;
        border-top: 1px solid var(--border-hairline, #E5E7EB);
        display: flex;
        justify-content: flex-end;
      }
      .tl-pwa-modal-confirm {
        appearance: none;
        -webkit-appearance: none;
        width: 100%;
        padding: 10px 14px;
        border-radius: var(--radius-md, 4px);
        border: 1px solid var(--ci-accent, #0E9F6E);
        background: var(--ci-accent, #0E9F6E);
        color: #FFFFFF;
        font-family: var(--font-heading, 'Wanted Sans Variable', sans-serif);
        font-size: 13px;
        font-weight: 400;
        letter-spacing: 0em;
        cursor: pointer;
        transition: opacity 0.15s ease;
      }
      .tl-pwa-modal-confirm:hover {
        opacity: 0.9;
      }

      @media print {
        .${BUTTON_CLASS},
        .tl-pwa-modal-backdrop {
          display: none !important;
        }
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function createDownloadIconSvg() {
    return (
      '<svg class="' +
      BUTTON_CLASS +
      '__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 3v12"/>' +
      '<path d="m7 10 5 5 5-5"/>' +
      '<path d="M5 20h14"/>' +
      '</svg>'
    );
  }

  function createIosAddIconSvg() {
    return (
      '<svg class="' +
      BUTTON_CLASS +
      '__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="3" width="18" height="18" rx="4"/>' +
      '<path d="M12 8v8"/>' +
      '<path d="M8 12h8"/>' +
      '</svg>'
    );
  }

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Component state
  const I18N = {
    ko: {
      defaultAppName: 'ToolLab 유틸리티',
      installBtn: '앱 설치',
      installAriaSuffix: ' 앱 설치',
      installTitle: '홈 화면에 앱으로 설치',
      iosBtn: '홈 화면 추가',
      iosAriaSuffix: ' 홈 화면 추가 안내',
      iosTitle: 'Safari에서 홈 화면에 추가 방법 보기',
      kicker: 'iOS Safari 홈 화면 추가',
      modalTitleSuffix: ' 앱처럼 설치',
      closeAria: '닫기',
      highlightHtml:
        '하단 공유 아이콘(<span class="tl-pwa-share-glyph" aria-hidden="true">⍗</span>)을 누른 뒤<br/>' +
        '<strong>\'홈 화면에 추가\'</strong>를 선택해 주세요.',
      steps: [
        'Safari 하단 툴바의 공유 아이콘(<strong>⍗</strong>)을 탭하세요.',
        '메뉴에서 <strong>\'홈 화면에 추가\'</strong>를 선택하세요.',
        '우측 상단 <strong>\'추가\'</strong>를 누르면 홈 화면에 설치됩니다.',
      ],
      confirm: '확인',
    },
    en: {
      defaultAppName: 'ToolLab Utility',
      installBtn: 'Install App',
      installAriaSuffix: ' Install App',
      installTitle: 'Install as an app on your home screen',
      iosBtn: 'Add to Home',
      iosAriaSuffix: ' Add to Home Screen guide',
      iosTitle: 'How to add to Home Screen in Safari',
      kicker: 'iOS Safari Add to Home Screen',
      modalTitleSuffix: ' App Install',
      closeAria: 'Close',
      highlightHtml:
        'Tap the Share icon (<span class="tl-pwa-share-glyph" aria-hidden="true">⍗</span>) at the bottom<br/>' +
        'and choose <strong>\'Add to Home Screen\'</strong>.',
      steps: [
        'Tap the Share icon (<strong>⍗</strong>) in Safari\'s bottom toolbar.',
        'Select <strong>\'Add to Home Screen\'</strong> from the menu.',
        'Tap <strong>\'Add\'</strong> in the top right corner to install.',
      ],
      confirm: 'Got it',
    },
  };

  function resolveLang(explicitLang) {
    const candidate = String(
      explicitLang ||
        (typeof document !== 'undefined' && document.documentElement
          ? document.documentElement.lang
          : '') ||
        ''
    )
      .trim()
      .toLowerCase();
    return candidate.indexOf('en') === 0 ? 'en' : 'ko';
  }

  function getStrings() {
    return I18N[state.lang] || I18N.ko;
  }

  const state = {
    lang: 'ko',
    appName: 'ToolLab 유틸리티',
    swUrl: '/sw.js',
    swScope: '',
    targetSelector: '[data-pwa-install-slot]',
    deferredPrompt:
      typeof window !== 'undefined' && window.__toollabDeferredInstallPrompt
        ? window.__toollabDeferredInstallPrompt
        : null,
    standalone: isStandaloneMode(),
    installed: false,
    iosSafari: isIosSafari(),
    buttonEl: null,
    modalEl: null,
    observer: null,
    swRegistered: false,
    listenersBound: false,
  };

  function resolveInitialConfig(options) {
    const opts = options || {};
    const attr = function (name) {
      return currentScript ? currentScript.getAttribute(name) || '' : '';
    };
    state.lang = resolveLang(opts.lang || attr('data-lang'));
    const strings = getStrings();
    state.appName = String(
      opts.appName || attr('data-app-name') || strings.defaultAppName
    ).trim();
    state.swUrl = String(opts.swUrl || attr('data-sw-url') || '/sw.js').trim();
    state.swScope = String(opts.swScope || attr('data-sw-scope') || '').trim();
    state.targetSelector = String(
      opts.target || attr('data-target') || '[data-pwa-install-slot]'
    ).trim();
  }

  function getActiveMode() {
    if (state.standalone || state.installed) return 'hidden';
    if (state.deferredPrompt) return 'chromium';
    if (state.iosSafari) return 'ios';
    return 'hidden';
  }

  function ensureModal() {
    if (state.modalEl && document.body.contains(state.modalEl)) {
      return state.modalEl;
    }

    const existing = document.getElementById(MODAL_ID);
    if (existing) {
      state.modalEl = existing;
      return existing;
    }

    const backdrop = document.createElement('div');
    backdrop.id = MODAL_ID;
    backdrop.className = 'tl-pwa-modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'tl-pwa-ios-modal-title');
    backdrop.hidden = true;

    const strings = getStrings();
    backdrop.innerHTML =
      '<div class="tl-pwa-modal-dialog">' +
      '  <div class="tl-pwa-modal-header">' +
      '    <div>' +
      '      <span class="tl-pwa-modal-kicker">' +
      escapeHtml(strings.kicker) +
      '</span>' +
      '      <h2 id="tl-pwa-ios-modal-title" class="tl-pwa-modal-title">' +
      escapeHtml(state.appName) +
      escapeHtml(strings.modalTitleSuffix) +
      '</h2>' +
      '    </div>' +
      '    <button type="button" class="tl-pwa-modal-close" data-pwa-close aria-label="' +
      escapeHtml(strings.closeAria) +
      '">×</button>' +
      '  </div>' +
      '  <div class="tl-pwa-modal-body">' +
      '    <div class="tl-pwa-modal-highlight">' +
      strings.highlightHtml +
      '    </div>' +
      '    <ol class="tl-pwa-steps">' +
      strings.steps
        .map(function (stepHtml, idx) {
          return (
            '      <li><span class="tl-pwa-step-num">' +
            (idx + 1) +
            '</span><span>' +
            stepHtml +
            '</span></li>'
          );
        })
        .join('') +
      '    </ol>' +
      '  </div>' +
      '  <div class="tl-pwa-modal-footer">' +
      '    <button type="button" class="tl-pwa-modal-confirm" data-pwa-close>' +
      escapeHtml(strings.confirm) +
      '</button>' +
      '  </div>' +
      '</div>';

    // Close when clicking outside dialog (on backdrop)
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop || (e.target && e.target.closest('[data-pwa-close]'))) {
        closeIosModal();
      }
    });

    document.body.appendChild(backdrop);
    state.modalEl = backdrop;
    return backdrop;
  }

  function openIosModal() {
    const modal = ensureModal();
    modal.hidden = false;
    const closeBtn = modal.querySelector('.tl-pwa-modal-close');
    if (closeBtn) {
      try {
        closeBtn.focus();
      } catch (_) {}
    }
  }

  function closeIosModal() {
    if (state.modalEl) {
      state.modalEl.hidden = true;
    }
  }

  async function handleButtonClick() {
    const mode = getActiveMode();
    if (mode === 'chromium' && state.deferredPrompt) {
      const promptEvent = state.deferredPrompt;
      state.deferredPrompt = null;
      window.__toollabDeferredInstallPrompt = null;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === 'accepted') {
          state.installed = true;
        }
      } catch (_) {
        // Ignore prompt cancellation/errors cleanly
      }
      syncButtonUI();
      return;
    }

    if (mode === 'ios') {
      openIosModal();
    }
  }

  function createButtonElement() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = BUTTON_CLASS + ' pwa-install-btn no-print';
    btn.setAttribute('data-pwa-install-btn', 'true');
    btn.hidden = true;
    btn.addEventListener('click', handleButtonClick);
    return btn;
  }

  function syncButtonUI() {
    if (!state.buttonEl) return;

    const strings = getStrings();
    const mode = getActiveMode();
    if (mode === 'chromium') {
      state.buttonEl.innerHTML =
        createDownloadIconSvg() + '<span>' + escapeHtml(strings.installBtn) + '</span>';
      state.buttonEl.setAttribute('aria-label', state.appName + strings.installAriaSuffix);
      state.buttonEl.title = strings.installTitle;
      state.buttonEl.hidden = false;
    } else if (mode === 'ios') {
      state.buttonEl.innerHTML =
        createIosAddIconSvg() + '<span>' + escapeHtml(strings.iosBtn) + '</span>';
      state.buttonEl.setAttribute('aria-label', state.appName + strings.iosAriaSuffix);
      state.buttonEl.title = strings.iosTitle;
      state.buttonEl.hidden = false;
    } else {
      state.buttonEl.hidden = true;
    }
  }

  function findMountTarget() {
    if (!state.targetSelector) return null;
    try {
      return document.querySelector(state.targetSelector);
    } catch (_) {
      return null;
    }
  }

  function mountIntoTarget() {
    const target = findMountTarget();
    if (!target) return false;

    if (!state.buttonEl) {
      state.buttonEl = createButtonElement();
    }

    if (state.buttonEl.parentNode !== target) {
      target.appendChild(state.buttonEl);
    }

    syncButtonUI();
    return true;
  }

  function watchForDynamicMount() {
    if (state.observer || typeof MutationObserver !== 'function') return;

    const root = document.body || document.documentElement;
    if (!root) return;

    state.observer = new MutationObserver(function () {
      if (!state.buttonEl || !document.body.contains(state.buttonEl)) {
        mountIntoTarget();
      }
    });

    state.observer.observe(root, { childList: true, subtree: true });
  }

  function registerServiceWorker() {
    if (state.swRegistered) return;
    if (isExcludedPath()) return;
    if (!state.swScope) return;
    if (typeof window === 'undefined' || !window.isSecureContext) return;
    if (!('serviceWorker' in navigator)) return;

    const doRegister = function () {
      if (state.swRegistered) return;
      state.swRegistered = true;
      navigator.serviceWorker
        .register(state.swUrl, {
          scope: state.swScope,
          updateViaCache: 'none',
        })
        .catch(function (err) {
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('[PWAInstallButton] Service Worker registration skipped:', err);
          }
        });
    };

    if (document.readyState === 'complete') {
      doRegister();
    } else {
      window.addEventListener('load', doRegister, { once: true });
    }
  }

  function bindGlobalListeners() {
    if (state.listenersBound) return;
    state.listenersBound = true;
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      state.deferredPrompt = e;
      window.__toollabDeferredInstallPrompt = e;
      syncButtonUI();
    });

    window.addEventListener('appinstalled', function () {
      state.deferredPrompt = null;
      window.__toollabDeferredInstallPrompt = null;
      state.installed = true;
      closeIosModal();
      syncButtonUI();
    });

    if (typeof window.matchMedia === 'function') {
      try {
        const mq = window.matchMedia('(display-mode: standalone)');
        const onDisplayModeChange = function (ev) {
          state.standalone = Boolean(ev && ev.matches) || isStandaloneMode();
          if (state.standalone) {
            closeIosModal();
          }
          syncButtonUI();
        };
        if (typeof mq.addEventListener === 'function') {
          mq.addEventListener('change', onDisplayModeChange);
        } else if (typeof mq.addListener === 'function') {
          mq.addListener(onDisplayModeChange);
        }
      } catch (_) {}
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.modalEl && !state.modalEl.hidden) {
        closeIosModal();
      }
    });
  }

  function init(options) {
    if (isExcludedPath()) return;

    resolveInitialConfig(options);
    injectStyles();
    bindGlobalListeners();
    registerServiceWorker();

    const startMount = function () {
      if (!mountIntoTarget()) {
        watchForDynamicMount();
      } else if (state.targetSelector && state.targetSelector.indexOf('#root') !== -1) {
        // Keep watching SPA mounts (e.g. /etf React header) in case of re-render
        watchForDynamicMount();
      }
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startMount, { once: true });
    } else {
      startMount();
    }
  }

  // Expose public API
  window.PWAInstallButton = {
    mount: init,
    openIosModal: openIosModal,
    closeIosModal: closeIosModal,
    isStandalone: isStandaloneMode,
    isIosSafari: isIosSafari,
    getState: function () {
      return {
        appName: state.appName,
        swScope: state.swScope,
        mode: getActiveMode(),
        standalone: state.standalone,
        installed: state.installed,
        iosSafari: state.iosSafari,
        hasDeferredPrompt: Boolean(state.deferredPrompt),
      };
    },
  };

  init();
})();
