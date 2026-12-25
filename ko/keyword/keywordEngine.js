/**
 * ToolLab Niche Keyword Pure Logic Engine
 * Path: /ko/keyword/keywordEngine.js
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ToolLabKeywordEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ACTION_INTENT_TOKENS = Object.freeze([
    '신청',
    '조건',
    '조회',
    '계산',
    '예약',
    '예매',
    '방법',
    '발급',
    '다운로드',
    '바로가기',
    '비교',
    '추천'
  ]);

  var TARGET_ZONE_MIN = 1000;
  var TARGET_ZONE_MAX = 30000;

  var WIDGET_INTENT_TOKENS = Object.freeze([
    '운세',
    '날씨',
    '환율',
    '조회',
    '발급',
    '로그인',
    '계산기',
    '시세'
  ]);

  var SITE_OCCUPANCY_MIN_SEARCH = 5000;
  var SITE_OCCUPANCY_MAX_RATIO = 0.05;
  var MOBILE_FOCUS_THRESHOLD = 0.8;
  var BLOG_TOTAL_CAP = 200;
  var SITE_OCCUPANCY_TOOLTIP = '블로그 글보다 포털 위젯이나 전용 웹사이트가 상단을 점유할 가능성이 높은 키워드입니다';

  var PLATFORM_CONFIGS = Object.freeze({
    naver: Object.freeze({
      id: 'naver',
      label: '네이버 블로그용',
      defaultLength: 1200,
      presets: Object.freeze([1000, 1500, 2500]),
      unit: '공백 제외 자',
      unitShort: '자',
      min: 400,
      max: 6000
    }),
    wp_ko: Object.freeze({
      id: 'wp_ko',
      label: '워드프레스 국문용',
      defaultLength: 1600,
      presets: Object.freeze([1200, 1600, 2500]),
      unit: '공백 제외 자',
      unitShort: '자',
      min: 500,
      max: 8000
    }),
    wp_en: Object.freeze({
      id: 'wp_en',
      label: '워드프레스 영문용',
      defaultLength: 700,
      presets: Object.freeze([500, 700, 1200]),
      unit: 'words',
      unitShort: 'words',
      min: 250,
      max: 4000
    })
  });

  function toNonNegativeInt(value) {
    if (typeof value === 'string' && value.indexOf('<') !== -1) {
      return 5;
    }
    var n = Number(value);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.round(n);
  }

  /**
   * Returns true if the keyword contains an action-intent token.
   */
  function hasActionIntent(keyword) {
    if (typeof keyword !== 'string') return false;
    var text = keyword.trim();
    if (!text) return false;
    for (var i = 0; i < ACTION_INTENT_TOKENS.length; i += 1) {
      if (text.indexOf(ACTION_INTENT_TOKENS[i]) !== -1) {
        return true;
      }
    }
    return false;
  }

  /**
   * Returns true if monthly total search volume falls in the 1,000 ~ 30,000 target zone.
   */
  function isTargetZone(totalSearchCnt) {
    var n = Number(totalSearchCnt);
    return Number.isFinite(n) && n >= TARGET_ZONE_MIN && n <= TARGET_ZONE_MAX;
  }

  /**
   * Pure intent analyzer for widget/portal-occupied keywords and mobile search dominance.
   */
  function analyzeKeywordIntent(item) {
    var src = item || {};
    var keyword = String(src.relKeyword || src.keyword || '').trim();
    var pcSearchCnt = toNonNegativeInt(src.pcSearchCnt);
    var mobileSearchCnt = toNonNegativeInt(src.mobileSearchCnt);
    var totalSearchCnt = src.totalSearchCnt !== undefined
      ? toNonNegativeInt(src.totalSearchCnt)
      : pcSearchCnt + mobileSearchCnt;
    var docCount = toNonNegativeInt(src.docCount);
    var isDocCountCapped = Boolean(src.isDocCountCapped);

    var rawCompetitionRatio = isDocCountCapped
      ? null
      : (src.docCount !== undefined
          ? (totalSearchCnt > 0 ? docCount / totalSearchCnt : Infinity)
          : (typeof src.competitionRatio === 'number' && Number.isFinite(src.competitionRatio)
              ? src.competitionRatio
              : Infinity));

    var isLowCompHighVol = !isDocCountCapped
      && totalSearchCnt >= SITE_OCCUPANCY_MIN_SEARCH
      && rawCompetitionRatio !== null
      && rawCompetitionRatio < SITE_OCCUPANCY_MAX_RATIO;

    var matchedWidgetToken = '';
    if (keyword) {
      for (var i = 0; i < WIDGET_INTENT_TOKENS.length; i += 1) {
        if (keyword.indexOf(WIDGET_INTENT_TOKENS[i]) !== -1) {
          matchedWidgetToken = WIDGET_INTENT_TOKENS[i];
          break;
        }
      }
    }

    var isSiteOccupancyRisk = isLowCompHighVol || Boolean(matchedWidgetToken);
    var mobileShare = totalSearchCnt > 0 ? (mobileSearchCnt / totalSearchCnt) : 0;
    var isMobileFocused = totalSearchCnt > 0 && mobileShare >= MOBILE_FOCUS_THRESHOLD;

    return {
      isSiteOccupancyRisk: isSiteOccupancyRisk,
      isLowCompHighVol: isLowCompHighVol,
      matchedWidgetToken: matchedWidgetToken,
      mobileRatio: Number((mobileShare * 100).toFixed(1)),
      isMobileFocused: isMobileFocused,
      warningTooltip: SITE_OCCUPANCY_TOOLTIP
    };
  }

  /**
   * Normalize a raw keyword record and attach automatic badges.
   */
  function tagKeywordItem(item) {
    var src = item || {};
    var relKeyword = String(src.relKeyword || '').trim();
    var pcSearchCnt = toNonNegativeInt(src.pcSearchCnt);
    var mobileSearchCnt = toNonNegativeInt(src.mobileSearchCnt);
    var totalSearchCnt = src.totalSearchCnt !== undefined
      ? toNonNegativeInt(src.totalSearchCnt)
      : pcSearchCnt + mobileSearchCnt;
    var docCount = toNonNegativeInt(src.docCount);
    var isDocCountCapped = Boolean(src.isDocCountCapped);
    var competitionRatio = isDocCountCapped
      ? null
      : (typeof src.competitionRatio === 'number' && Number.isFinite(src.competitionRatio)
          ? Number(src.competitionRatio.toFixed(2))
          : Number((docCount / Math.max(totalSearchCnt, 1)).toFixed(2)));

    return {
      relKeyword: relKeyword,
      pcSearchCnt: pcSearchCnt,
      mobileSearchCnt: mobileSearchCnt,
      totalSearchCnt: totalSearchCnt,
      compIdx: String(src.compIdx || '-'),
      docCount: docCount,
      isDocCountCapped: isDocCountCapped,
      competitionRatio: competitionRatio,
      badges: {
        actionIntent: hasActionIntent(relKeyword),
        targetZone: isTargetZone(totalSearchCnt)
      }
    };
  }

  /**
   * Sort comparator:
   * 1) Uncapped (< 200 docs) first by competitionRatio ascending (null pushed last)
   * 2) Capped (>= 200 docs) second by totalSearchCnt descending
   */
  function compareKeywords(a, b) {
    var itemA = a || {};
    var itemB = b || {};
    var cappedA = Boolean(itemA.isDocCountCapped);
    var cappedB = Boolean(itemB.isDocCountCapped);
    if (cappedA !== cappedB) {
      return cappedA ? 1 : -1;
    }
    if (cappedA && cappedB) {
      return (Number(itemB.totalSearchCnt) || 0) - (Number(itemA.totalSearchCnt) || 0);
    }
    var ratioA = typeof itemA.competitionRatio === 'number' && Number.isFinite(itemA.competitionRatio)
      ? itemA.competitionRatio
      : Infinity;
    var ratioB = typeof itemB.competitionRatio === 'number' && Number.isFinite(itemB.competitionRatio)
      ? itemB.competitionRatio
      : Infinity;
    if (ratioA !== ratioB) {
      return ratioA - ratioB;
    }
    return (Number(itemB.totalSearchCnt) || 0) - (Number(itemA.totalSearchCnt) || 0);
  }

  /**
   * Parse comma/newline separated blacklist words into normalized unique tokens.
   */
  function parseBlacklist(rawString) {
    if (typeof rawString !== 'string') return [];
    var parts = rawString.split(/[,\n]+/);
    var seen = Object.create(null);
    var tokens = [];
    for (var i = 0; i < parts.length; i += 1) {
      var token = parts[i].trim().toLowerCase();
      if (token && !seen[token]) {
        seen[token] = true;
        tokens.push(token);
      }
    }
    return tokens;
  }

  /**
   * Filter tagged keywords by blacklist tokens and quick filter mode ('all' | 'action' | 'targetZone').
   */
  function filterKeywords(items, options) {
    var list = Array.isArray(items) ? items : [];
    var opts = options || {};
    var blacklistTokens = Array.isArray(opts.blacklistTokens) ? opts.blacklistTokens : [];
    var filterMode = opts.filterMode || 'all';

    return list.filter(function (raw) {
      var item = raw && raw.badges ? raw : tagKeywordItem(raw);
      var lowerKw = item.relKeyword.toLowerCase();

      for (var i = 0; i < blacklistTokens.length; i += 1) {
        if (lowerKw.indexOf(blacklistTokens[i]) !== -1) {
          return false;
        }
      }

      if (filterMode === 'action') {
        return Boolean(item.badges.actionIntent);
      }
      if (filterMode === 'targetZone') {
        return Boolean(item.badges.targetZone);
      }
      return true;
    });
  }

  /**
   * Count characters (excluding whitespace) for Korean platforms, or words for English platform.
   */
  function countContentMetric(text, platform) {
    var str = typeof text === 'string' ? text : '';
    if (platform === 'wp_en') {
      var trimmed = str.trim();
      var words = trimmed ? trimmed.split(/\s+/).length : 0;
      return {
        count: words,
        unit: 'words',
        formatted: words.toLocaleString('en-US') + ' words'
      };
    }
    var charsNoSpace = str.replace(/\s+/g, '').length;
    return {
      count: charsNoSpace,
      unit: '공백 제외 자',
      formatted: '공백 제외 ' + charsNoSpace.toLocaleString('ko-KR') + '자'
    };
  }

  /**
   * Clamp target length input to safe platform bounds.
   */
  function clampTargetLength(value, platform) {
    var cfg = PLATFORM_CONFIGS[platform] || PLATFORM_CONFIGS.naver;
    var num = Number(value);
    if (!Number.isFinite(num)) return cfg.defaultLength;
    return Math.min(cfg.max, Math.max(cfg.min, Math.round(num)));
  }

  var SAMPLE_KEYWORDS = Object.freeze([
    { relKeyword: '청년월세지원 신청방법', pcSearchCnt: 2100, mobileSearchCnt: 9400, totalSearchCnt: 11500, compIdx: '높음', docCount: 3240 },
    { relKeyword: '청년월세지원 조건 조회', pcSearchCnt: 1450, mobileSearchCnt: 6800, totalSearchCnt: 8250, compIdx: '중간', docCount: 2890 },
    { relKeyword: '근로장려금 신청기간 조회', pcSearchCnt: 4200, mobileSearchCnt: 16800, totalSearchCnt: 21000, compIdx: '높음', docCount: 7980 },
    { relKeyword: '소상공인 전기요금 특별지원 신청', pcSearchCnt: 1900, mobileSearchCnt: 6300, totalSearchCnt: 8200, compIdx: '중간', docCount: 3610 },
    { relKeyword: 'ISA 계좌 단점 비교', pcSearchCnt: 2300, mobileSearchCnt: 5100, totalSearchCnt: 7400, compIdx: '높음', docCount: 3850 },
    { relKeyword: 'K패스 카드 추천 비교', pcSearchCnt: 3100, mobileSearchCnt: 12400, totalSearchCnt: 15500, compIdx: '높음', docCount: 9120 },
    { relKeyword: '건강보험료 환급금 조회 방법', pcSearchCnt: 2900, mobileSearchCnt: 11800, totalSearchCnt: 14700, compIdx: '중간', docCount: 9450 },
    { relKeyword: '퇴직금 세금 계산 방법', pcSearchCnt: 1850, mobileSearchCnt: 4950, totalSearchCnt: 6800, compIdx: '중간', docCount: 4620 },
    { relKeyword: '자동차세 연납 신청 바로가기', pcSearchCnt: 1200, mobileSearchCnt: 4300, totalSearchCnt: 5500, compIdx: '낮음', docCount: 3980 },
    { relKeyword: '모바일 신분증 발급 방법', pcSearchCnt: 3400, mobileSearchCnt: 14600, totalSearchCnt: 18000, compIdx: '중간', docCount: 14800 },
    { relKeyword: '전입신고 인터넷 신청', pcSearchCnt: 6100, mobileSearchCnt: 22900, totalSearchCnt: 29000, compIdx: '높음', docCount: 28400 },
    { relKeyword: '소득금액증명원 발급', pcSearchCnt: 8200, mobileSearchCnt: 26800, totalSearchCnt: 35000, compIdx: '높음', docCount: 41200 },
    { relKeyword: '연말정산 환급금 조회', pcSearchCnt: 11200, mobileSearchCnt: 36800, totalSearchCnt: 48000, compIdx: '높음', docCount: 84500 },
    { relKeyword: '전기차 보조금 지역별 조회', pcSearchCnt: 680, mobileSearchCnt: 1720, totalSearchCnt: 2400, compIdx: '낮음', docCount: 1690 },
    { relKeyword: '소액생계비대출 상환 유예 조건', pcSearchCnt: 180, mobileSearchCnt: 640, totalSearchCnt: 820, compIdx: '낮음', docCount: 510 }
  ]);

  return {
    ACTION_INTENT_TOKENS: ACTION_INTENT_TOKENS,
    WIDGET_INTENT_TOKENS: WIDGET_INTENT_TOKENS,
    SITE_OCCUPANCY_TOOLTIP: SITE_OCCUPANCY_TOOLTIP,
    BLOG_TOTAL_CAP: BLOG_TOTAL_CAP,
    TARGET_ZONE_MIN: TARGET_ZONE_MIN,
    TARGET_ZONE_MAX: TARGET_ZONE_MAX,
    PLATFORM_CONFIGS: PLATFORM_CONFIGS,
    hasActionIntent: hasActionIntent,
    isTargetZone: isTargetZone,
    analyzeKeywordIntent: analyzeKeywordIntent,
    tagKeywordItem: tagKeywordItem,
    compareKeywords: compareKeywords,
    parseBlacklist: parseBlacklist,
    filterKeywords: filterKeywords,
    countContentMetric: countContentMetric,
    clampTargetLength: clampTargetLength,
    SAMPLE_KEYWORDS: SAMPLE_KEYWORDS
  };
});
