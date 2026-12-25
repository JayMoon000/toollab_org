/**
 * ToolLab Niche Keyword Proxy Worker
 * Routes:
 *   GET  /api/health
 *   GET  /api/keyword?seedKeyword=...
 *   POST /api/keyword  { "seedKeyword": "..." }
 */

export const REQUIRED_ENV_KEYS = [
  'NAVER_AD_API_KEY',
  'NAVER_AD_SECRET',
  'NAVER_AD_CUSTOMER_ID',
  'NAVER_CLIENT_ID',
  'NAVER_CLIENT_SECRET'
];

const SEARCH_AD_BASE = 'https://api.searchad.naver.com';
const SEARCH_AD_PATH = '/keywordstool';
const BLOG_SEARCH_URL = 'https://naverapihub.apigw.ntruss.com/search/v1/blog';
export const BLOG_TOTAL_CAP = 200;
export const BLOG_DISPLAY_MAX = 20;
const BLOG_DISPLAY_DEFAULT = 1;
const MAX_RELATED_KEYWORDS = 25;
const BLOG_LOOKUP_LIMIT = 18;

/**
 * Check whether an Origin header is allowed for CORS.
 */
export function isAllowedOrigin(origin) {
  if (!origin || typeof origin !== 'string') return false;
  if (origin === 'https://toollab.org' || origin === 'https://www.toollab.org') {
    return true;
  }
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

/**
 * Build CORS headers for the given request Origin.
 */
export function buildCorsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const allowOrigin = isAllowedOrigin(origin) ? origin : 'https://toollab.org';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function jsonResponse(request, status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...buildCorsHeaders(request)
    }
  });
}

/**
 * Normalize Naver Search Ad monthly search count values (e.g., "< 10" -> 5).
 */
export function parseSearchCount(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;
  }
  if (typeof value !== 'string') return 0;
  const trimmed = value.trim();
  if (!trimmed) return 0;
  if (trimmed.includes('<')) {
    return 5;
  }
  const numeric = Number(trimmed.replace(/,/g, ''));
  return Number.isFinite(numeric) && numeric >= 0 ? Math.round(numeric) : 0;
}

/**
 * Compute blog document competition ratio against total monthly searches.
 * Returns null when docCount reaches the NAVER API HUB cap (200+).
 */
export function computeCompetitionRatio(docCount, totalSearchCnt) {
  const docs = Number.isFinite(Number(docCount)) ? Math.max(0, Number(docCount)) : 0;
  if (docs >= BLOG_TOTAL_CAP) {
    return null;
  }
  const searches = Number.isFinite(Number(totalSearchCnt)) ? Math.max(1, Number(totalSearchCnt)) : 1;
  return Number((docs / searches).toFixed(2));
}

/**
 * Sort analyzed keywords:
 * 1) Uncapped (< 200 docs) first by competitionRatio ascending
 * 2) Capped (>= 200 docs) second by totalSearchCnt descending
 */
export function sortAnalyzedKeywords(items) {
  return [...items].sort((a, b) => {
    const cappedA = Boolean(a && a.isDocCountCapped);
    const cappedB = Boolean(b && b.isDocCountCapped);
    if (cappedA !== cappedB) {
      return cappedA ? 1 : -1;
    }
    if (cappedA && cappedB) {
      return (Number(b.totalSearchCnt) || 0) - (Number(a.totalSearchCnt) || 0);
    }
    const ratioA = typeof a.competitionRatio === 'number' && Number.isFinite(a.competitionRatio)
      ? a.competitionRatio
      : Number.POSITIVE_INFINITY;
    const ratioB = typeof b.competitionRatio === 'number' && Number.isFinite(b.competitionRatio)
      ? b.competitionRatio
      : Number.POSITIVE_INFINITY;
    if (ratioA !== ratioB) {
      return ratioA - ratioB;
    }
    return (Number(b.totalSearchCnt) || 0) - (Number(a.totalSearchCnt) || 0);
  });
}

function getMissingEnvKeys(env) {
  const safeEnv = env || {};
  return REQUIRED_ENV_KEYS.filter((key) => {
    const val = safeEnv[key];
    return typeof val !== 'string' || val.trim().length === 0;
  });
}

async function createNaverAdSignature(timestamp, method, path, secretKey) {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secretKey);
  const messageData = encoder.encode(`${timestamp}.${method}.${path}`);
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signatureBuffer = await crypto.subtle.sign('HMAC', cryptoKey, messageData);
  const bytes = new Uint8Array(signatureBuffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function fetchNaverRelatedKeywords(seedKeyword, env) {
  // Naver Search Ad API hintKeywords rejects spaces
  const hintKeyword = seedKeyword.replace(/\s+/g, '');
  const url = `${SEARCH_AD_BASE}${SEARCH_AD_PATH}?hintKeywords=${encodeURIComponent(hintKeyword)}&showDetail=1`;
  const timestamp = String(Date.now());
  const signature = await createNaverAdSignature(timestamp, 'GET', SEARCH_AD_PATH, env.NAVER_AD_SECRET);

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'X-Timestamp': timestamp,
      'X-API-KEY': env.NAVER_AD_API_KEY,
      'X-Customer': String(env.NAVER_AD_CUSTOMER_ID),
      'X-Signature': signature
    }
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    const err = new Error(`Search Ad API responded with ${response.status}`);
    err.code = 'NAVER_AD_API_ERROR';
    err.status = response.status;
    err.detail = errText.slice(0, 300);
    throw err;
  }

  const data = await response.json();
  const rawList = Array.isArray(data && data.keywordList) ? data.keywordList : [];
  return rawList.slice(0, MAX_RELATED_KEYWORDS).map((item) => {
    const pcSearchCnt = parseSearchCount(item.monthlyPcQcCnt);
    const mobileSearchCnt = parseSearchCount(item.monthlyMobileQcCnt);
    const totalSearchCnt = pcSearchCnt + mobileSearchCnt;
    return {
      relKeyword: String(item.relKeyword || '').trim(),
      pcSearchCnt,
      mobileSearchCnt,
      totalSearchCnt,
      compIdx: String(item.compIdx || '-')
    };
  }).filter((item) => item.relKeyword.length > 0);
}

function selectTopForBlogLookup(items, seedKeyword) {
  if (items.length <= BLOG_LOOKUP_LIMIT) return items;
  const normalizedSeed = seedKeyword.replace(/\s+/g, '').toLowerCase();
  const sorted = [...items].sort((a, b) => b.totalSearchCnt - a.totalSearchCnt);
  const picked = sorted.slice(0, BLOG_LOOKUP_LIMIT);
  const seedItem = items.find((it) => it.relKeyword.replace(/\s+/g, '').toLowerCase() === normalizedSeed);
  if (seedItem && !picked.some((it) => it.relKeyword === seedItem.relKeyword)) {
    picked[picked.length - 1] = seedItem;
  }
  return picked;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchBlogDocCount(keyword, env, display = BLOG_DISPLAY_DEFAULT) {
  const safeDisplay = Math.min(
    BLOG_DISPLAY_MAX,
    Math.max(1, Math.round(Number(display) || BLOG_DISPLAY_DEFAULT))
  );
  const url = `${BLOG_SEARCH_URL}?query=${encodeURIComponent(keyword)}&display=${safeDisplay}&format=json`;
  const headers = {
    'X-NCP-APIGW-API-KEY-ID': env.NAVER_CLIENT_ID,
    'X-NCP-APIGW-API-KEY': env.NAVER_CLIENT_SECRET
  };

  let res = await fetch(url, { method: 'GET', headers });
  if (res.status === 429) {
    await delay(250);
    res = await fetch(url, { method: 'GET', headers });
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const summary = errText.replace(/\s+/g, ' ').trim().slice(0, 200);
    console.error(`[NAVER_BLOG_API_ERROR] status=${res.status} keyword="${keyword}" detail="${summary}"`);

    const err = new Error(`NAVER API HUB Blog Search responded with ${res.status}`);
    err.status = res.status;
    err.code = 'NAVER_BLOG_API_ERROR';
    err.detail = summary;
    throw err;
  }

  const data = await res.json();
  const total = Number(data && data.total);
  return Number.isFinite(total) && total >= 0 ? Math.round(total) : 0;
}

async function extractSeedKeyword(request) {
  const url = new URL(request.url);
  if (request.method === 'GET') {
    return (url.searchParams.get('seedKeyword') || '').trim();
  }
  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch (_) {
      return '';
    }
    return typeof (body && body.seedKeyword) === 'string' ? body.seedKeyword.trim() : '';
  }
  return '';
}

export async function handleKeywordRequest(request, env) {
  const missingKeys = getMissingEnvKeys(env);
  if (missingKeys.length > 0) {
    return jsonResponse(request, 503, {
      ok: false,
      error: 'MISSING_API_CREDENTIALS',
      message: '서버에 네이버 API 환경변수가 설정되지 않았습니다.',
      missingKeys
    });
  }

  const seedKeyword = await extractSeedKeyword(request);
  if (!seedKeyword || seedKeyword.length > 50) {
    return jsonResponse(request, 400, {
      ok: false,
      error: 'INVALID_SEED_KEYWORD',
      message: '씨드 키워드를 1자 이상 50자 이하로 입력해 주세요.'
    });
  }

  try {
    const extracted = await fetchNaverRelatedKeywords(seedKeyword, env);
    if (extracted.length === 0) {
      return jsonResponse(request, 200, {
        ok: true,
        seedKeyword,
        extractedCount: 0,
        analyzedCount: 0,
        fetchedAt: new Date().toISOString(),
        keywords: []
      });
    }

    const targets = selectTopForBlogLookup(extracted, seedKeyword);
    const settled = await Promise.allSettled(
      targets.map(async (item) => {
        const docCount = await fetchBlogDocCount(item.relKeyword, env);
        const isDocCountCapped = docCount >= BLOG_TOTAL_CAP;
        return {
          ...item,
          docCount,
          isDocCountCapped,
          competitionRatio: isDocCountCapped
            ? null
            : computeCompetitionRatio(docCount, item.totalSearchCnt)
        };
      })
    );

    const fulfilled = settled
      .filter((r) => r.status === 'fulfilled')
      .map((r) => r.value);

    if (fulfilled.length === 0) {
      const firstErr = settled.find((r) => r.status === 'rejected');
      const reason = firstErr && firstErr.reason;
      const status = (reason && reason.status) || 502;
      const detail = (reason && reason.detail) || '';
      let message = '네이버 블로그 검색 API(NAVER API HUB) 조회에 실패했습니다. Client ID/Secret 및 API 사용 권한을 확인해 주세요.';
      if (status === 401 || status === 403) {
        message = `NAVER API HUB 인증에 실패했습니다 (HTTP ${status}). X-NCP-APIGW-API-KEY-ID / X-NCP-APIGW-API-KEY 값과 Search API 이용 신청 상태를 확인해 주세요.`;
      } else if (status === 429) {
        message = 'NAVER API HUB 호출 한도를 초과했습니다 (HTTP 429). 잠시 후 다시 시도해 주세요.';
      }
      return jsonResponse(request, 502, {
        ok: false,
        error: 'NAVER_BLOG_API_ERROR',
        status,
        detail,
        message
      });
    }

    const sortedKeywords = sortAnalyzedKeywords(fulfilled);

    return jsonResponse(request, 200, {
      ok: true,
      seedKeyword,
      extractedCount: extracted.length,
      analyzedCount: sortedKeywords.length,
      blogTotalCap: BLOG_TOTAL_CAP,
      fetchedAt: new Date().toISOString(),
      keywords: sortedKeywords
    });
  } catch (err) {
    if (err && err.code === 'NAVER_AD_API_ERROR') {
      return jsonResponse(request, 502, {
        ok: false,
        error: 'NAVER_AD_API_ERROR',
        status: err.status || 502,
        message: '네이버 검색광고 API 조회 중 오류가 발생했습니다. API 키·시크릿·고객 ID를 확인해 주세요.'
      });
    }
    return jsonResponse(request, 502, {
      ok: false,
      error: 'UPSTREAM_FETCH_ERROR',
      message: '외부 API 통신 중 예기치 않은 오류가 발생했습니다.'
    });
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: buildCorsHeaders(request)
      });
    }

    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    if (pathname === '/api/health' && request.method === 'GET') {
      const missingKeys = getMissingEnvKeys(env);
      return jsonResponse(request, 200, {
        ok: true,
        service: 'toollab-keyword-api',
        configured: missingKeys.length === 0,
        missingKeys
      });
    }

    if (pathname === '/api/keyword' && (request.method === 'GET' || request.method === 'POST')) {
      return handleKeywordRequest(request, env);
    }

    return jsonResponse(request, 404, {
      ok: false,
      error: 'NOT_FOUND',
      message: '지원하지 않는 경로입니다.'
    });
  }
};
