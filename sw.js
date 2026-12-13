/**
 * ToolLab Utilities Shared Service Worker
 * Path: /sw.js
 *
 * Registered individually per eligible utility scope:
 *   /calc-toolkit, /etf, /rest-area, /market, /party, /ko/keyword,
 *   /ko/tools/<slug>, /tools/<slug>
 * Strictly excludes /noise, /games, and /arcade (which manages its own /arcade/sw.js).
 */
const SW_VERSION = 'v4';

const SHARED_SHELL_ASSETS = [
  '/js/pwa-install-button.js',
];

const TOOL_SHELLS = {
  '/calc-toolkit': {
    key: 'calc-toolkit',
    shellUrl: '/calc-toolkit',
    assets: [
      '/calc-toolkit',
      '/calc-toolkit/salary',
      '/calc-toolkit/severance',
      '/calc-toolkit/hourly',
      '/calc-toolkit/savings',
      '/calc-toolkit/real-estate',
      '/calc-toolkit/manifest.webmanifest',
      '/calc-toolkit/assets/css/style.css?v=3',
      '/calc-toolkit/icons/icon-192.png',
      '/calc-toolkit/icons/icon-512.png',
      '/calc-toolkit/icons/icon-maskable-512.png',
      '/calc-toolkit/icons/icon.svg',
      ...SHARED_SHELL_ASSETS,
    ],
  },
  '/etf': {
    key: 'etf',
    shellUrl: '/etf',
    assets: [
      '/etf',
      '/etf/manifest.webmanifest',
      '/etf/assets/index-y2dxhShM.js',
      '/etf/assets/index-Bdx3GPb3.css',
      '/etf/icons/icon-192.png',
      '/etf/icons/icon-512.png',
      '/etf/icons/icon-maskable-512.png',
      '/etf/icons/icon.svg',
      ...SHARED_SHELL_ASSETS,
    ],
  },
  '/rest-area': {
    key: 'rest-area',
    shellUrl: '/rest-area',
    assets: [
      '/rest-area',
      '/rest-area/manifest.webmanifest',
      '/rest-area/src/utils/restAreaEngine.js?v=4',
      '/rest-area/src/data/rest_areas.json?v=4',
      '/rest-area/icons/icon-192.png',
      '/rest-area/icons/icon-512.png',
      '/rest-area/icons/icon-maskable-512.png',
      '/rest-area/icons/icon.svg',
      ...SHARED_SHELL_ASSETS,
    ],
  },
  '/market': {
    key: 'market',
    shellUrl: '/market',
    assets: [
      '/market',
      '/market/manifest.webmanifest',
      '/market/markets_5day.json',
      '/market/icons/icon-192.png',
      '/market/icons/icon-512.png',
      '/market/icons/icon-maskable-512.png',
      '/market/icons/icon.svg',
      ...SHARED_SHELL_ASSETS,
    ],
  },
  '/party': {
    key: 'party',
    shellUrl: '/party',
    assets: [
      '/party',
      '/party/manifest.webmanifest',
      '/party/style.css?v=3',
      '/party/calculator.js?v=3',
      '/party/exporter.js?v=3',
      '/party/app.js?v=3',
      '/party/icons/icon-192.png',
      '/party/icons/icon-512.png',
      '/party/icons/icon-maskable-512.png',
      '/party/icons/icon.svg',
      ...SHARED_SHELL_ASSETS,
    ],
  },
  '/ko/keyword': {
    key: 'ko-keyword',
    shellUrl: '/ko/keyword',
    assets: [
      '/ko/keyword',
      '/ko/keyword/manifest.webmanifest',
      '/ko/keyword/keywordEngine.js',
      '/ko/keyword/keywordPrompts.js',
      '/ko/keyword/app.js',
      '/ko/keyword/icons/icon-192.png',
      '/ko/keyword/icons/icon-512.png',
      '/ko/keyword/icons/icon-maskable-512.png',
      '/ko/keyword/icons/icon.svg',
      ...SHARED_SHELL_ASSETS,
    ],
  },
};

const MICRO_TOOL_SCRIPTS = {
  'background-remover': '/js/utils/backgroundRemover.js',
  'base64-tool': '/js/utils/base64Tool.js',
  'dday-calculator': '/js/utils/ddayCounter.js',
  'favicon-generator': '/js/utils/faviconGenerator.js',
  'image-compressor': '/js/utils/imageCompressor.js',
  'image-resizer': '/js/utils/imageResizer.js',
  'json-formatter': '/js/utils/jsonFormatter.js',
  'loan-compound-calc': '/js/utils/loanCompoundCalc.js',
  'lorem-generator': '/js/utils/loremGenerator.js',
  'markdown-previewer': '/js/utils/markdownPreviewer.js',
  'percentage-calc': '/js/utils/percentageCalc.js',
  'qr-generator': '/js/utils/qrGenerator.js',
  'regex-tester': '/js/utils/regexTester.js',
  'text-formatter': '/js/utils/textFormatter.js',
  'unit-converter': '/js/utils/unitConverter.js',
  'url-parser': '/js/utils/urlParser.js',
  'word-counter': '/js/utils/wordCounter.js',
};

function resolveToolConfig(scopePath) {
  if (TOOL_SHELLS[scopePath]) {
    return TOOL_SHELLS[scopePath];
  }

  const koMatch = /^\/ko\/tools\/([a-z0-9-]+)$/.exec(scopePath);
  const enMatch = /^\/tools\/([a-z0-9-]+)$/.exec(scopePath);
  const match = koMatch || enMatch;
  if (!match) return null;

  const slug = match[1];
  const utilScript = MICRO_TOOL_SCRIPTS[slug];
  if (!utilScript) return null;

  const isKo = Boolean(koMatch);
  const prefix = isKo ? '/ko/tools' : '/tools';
  const manifestUrl = `${prefix}/manifests/${slug}.webmanifest`;
  const iconBase = `/icons/tools/${slug}`;

  return {
    key: `${isKo ? 'ko-tools' : 'tools'}-${slug}`,
    shellUrl: scopePath,
    assets: [
      scopePath,
      manifestUrl,
      utilScript,
      `${iconBase}/icon-192.png`,
      `${iconBase}/icon-512.png`,
      `${iconBase}/icon-maskable-512.png`,
      `${iconBase}/icon.svg`,
      ...SHARED_SHELL_ASSETS,
    ],
  };
}

function getScopePath() {
  try {
    const pathname = new URL(self.registration.scope).pathname;
    const trimmed = pathname.replace(/\/+$/, '');
    return trimmed || '/';
  } catch {
    return '/';
  }
}

const SCOPE_PATH = getScopePath();
const TOOL_CONFIG = resolveToolConfig(SCOPE_PATH);
const CACHE_PREFIX = TOOL_CONFIG ? `toollab-pwa-${TOOL_CONFIG.key}-` : 'toollab-pwa-generic-';
const CACHE_NAME = `${CACHE_PREFIX}${SW_VERSION}`;

self.addEventListener('install', (event) => {
  if (!TOOL_CONFIG) {
    self.skipWaiting();
    return;
  }

  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          TOOL_CONFIG.assets.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isScopeMatch(pathname, scopePath) {
  return (
    pathname === scopePath ||
    pathname === `${scopePath}.html` ||
    pathname.startsWith(`${scopePath}/`)
  );
}

function isCacheableStaticPath(pathname) {
  if (!TOOL_CONFIG) return false;
  if (isScopeMatch(pathname, SCOPE_PATH)) return true;
  if (pathname.startsWith('/icons/')) return true;
  if (pathname.startsWith('/js/')) return true;
  if (pathname.startsWith('/css/')) return true;
  if (pathname.startsWith('/ko/tools/manifests/')) return true;
  if (pathname.startsWith('/tools/manifests/')) return true;
  if (pathname === '/favicon.svg') return true;
  return false;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!TOOL_CONFIG || request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const { pathname } = url;
  if (
    pathname === '/sw.js' ||
    pathname === '/noise' ||
    pathname.startsWith('/noise/') ||
    pathname === '/arcade' ||
    pathname.startsWith('/arcade/')
  ) {
    return;
  }

  // Navigation requests within this utility scope: Network-first with per-path cached fallback
  if (request.mode === 'navigate') {
    if (!isScopeMatch(pathname, SCOPE_PATH)) return;

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(pathname, copy))
              .catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cachedExact = await caches.match(pathname);
          if (cachedExact) return cachedExact;
          const cachedReq = await caches.match(request);
          if (cachedReq) return cachedReq;
          return caches.match(TOOL_CONFIG.shellUrl);
        })
    );
    return;
  }

  // Same-origin static assets for this utility: Stale-While-Revalidate
  if (!isCacheableStaticPath(pathname)) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const networkPromise = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            cache.put(request, response.clone()).catch(() => undefined);
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkPromise;
    })
  );
});
