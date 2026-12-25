/**
 * ToolLab Niche Keyword Explorer & Content Studio App
 * Path: /ko/keyword/app.js
 */
(function () {
  'use strict';

  var Engine = window.ToolLabKeywordEngine;
  var Prompts = window.ToolLabKeywordPrompts;
  if (!Engine || !Prompts) return;

  var DEFAULT_WORKER_ENDPOINT = 'https://toollab-keyword-api.jmoonx.workers.dev/api/keyword';
  var STORAGE_KEYS = {
    blacklist: 'toollab_kw_blacklist_v1',
    geminiKey: 'toollab_kw_gemini_key',
    workerEndpoint: 'toollab_kw_worker_endpoint'
  };

  var now = new Date();
  var state = {
    rawKeywords: [],
    filterMode: 'all',
    blacklistRaw: '',
    isSearching: false,
    isGenerating: false,
    workMode: 'create',
    articleType: 'guide',
    platform: 'naver',
    targetLength: Engine.PLATFORM_CONFIGS.naver.defaultLength,
    refYear: now.getFullYear(),
    refMonth: now.getMonth() + 1,
    workerEndpoint: DEFAULT_WORKER_ENDPOINT,
    geminiKey: '',
    lastSeedKeyword: '',
    selectedBaseKeyword: '',
    selectedSiteOccupancyRisk: false,
    selectedMobileFocused: false,
    activeBypassSuffix: ''
  };

  // DOM Elements
  var el = {
    seedInput: document.getElementById('seedKeywordInput'),
    btnSearch: document.getElementById('btnSearchKeyword'),
    btnSample: document.getElementById('btnLoadSample'),
    btnToggleWorkerConfig: document.getElementById('btnToggleWorkerConfig'),
    workerConfigBox: document.getElementById('workerConfigBox'),
    workerEndpointInput: document.getElementById('workerEndpointInput'),
    btnSaveWorkerEndpoint: document.getElementById('btnSaveWorkerEndpoint'),
    btnResetWorkerEndpoint: document.getElementById('btnResetWorkerEndpoint'),
    blacklistInput: document.getElementById('blacklistInput'),
    btnClearBlacklist: document.getElementById('btnClearBlacklist'),
    filterChips: document.querySelectorAll('.kw-filter-chip'),
    countAll: document.getElementById('countAll'),
    countAction: document.getElementById('countAction'),
    countTargetZone: document.getElementById('countTargetZone'),
    resultSummaryMeta: document.getElementById('resultSummaryMeta'),
    step1Status: document.getElementById('step1Status'),
    keywordTableBody: document.getElementById('keywordTableBody'),

    step2Section: document.getElementById('step2Section'),
    autoIntentNotice: document.getElementById('autoIntentNotice'),
    workModeTabs: document.querySelectorAll('.work-mode-tab'),
    createModePanel: document.getElementById('createModePanel'),
    bypassKeywordPanel: document.getElementById('bypassKeywordPanel'),
    bypassChips: document.querySelectorAll('.kw-bypass-chip'),
    rewriteModePanel: document.getElementById('rewriteModePanel'),
    targetKeywordInput: document.getElementById('targetKeywordInput'),
    experienceMemoInput: document.getElementById('experienceMemoInput'),
    coreFactsInput: document.getElementById('coreFactsInput'),
    draftTextarea: document.getElementById('draftTextarea'),
    draftLengthBadge: document.getElementById('draftLengthBadge'),
    rewriteKeywordInput: document.getElementById('rewriteKeywordInput'),
    articleTypeChips: document.querySelectorAll('.article-type-chip'),
    platformChips: document.querySelectorAll('.platform-chip'),
    targetLengthInput: document.getElementById('targetLengthInput'),
    targetLengthUnit: document.getElementById('targetLengthUnit'),
    lengthPresetsContainer: document.getElementById('lengthPresetsContainer'),
    refDateDisplay: document.getElementById('refDateDisplay'),
    btnToggleDateSettings: document.getElementById('btnToggleDateSettings'),
    dateSettingsDrawer: document.getElementById('dateSettingsDrawer'),
    refYearInput: document.getElementById('refYearInput'),
    refMonthSelect: document.getElementById('refMonthSelect'),
    btnResetRefDate: document.getElementById('btnResetRefDate'),

    btnToggleApiKeyBox: document.getElementById('btnToggleApiKeyBox'),
    apiKeyStatusDot: document.getElementById('apiKeyStatusDot'),
    apiKeyStatusLabel: document.getElementById('apiKeyStatusLabel'),
    apiKeyDrawer: document.getElementById('apiKeyDrawer'),
    geminiKeyInput: document.getElementById('geminiKeyInput'),
    btnToggleKeyVisibility: document.getElementById('btnToggleKeyVisibility'),
    btnSaveGeminiKey: document.getElementById('btnSaveGeminiKey'),
    btnRemoveGeminiKey: document.getElementById('btnRemoveGeminiKey'),
    btnCopyPrompt: document.getElementById('btnCopyPrompt'),
    btnGenerateAi: document.getElementById('btnGenerateAi'),
    btnGenerateAiText: document.getElementById('btnGenerateAiText'),
    promptPreviewDetails: document.getElementById('promptPreviewDetails'),
    promptPreviewText: document.getElementById('promptPreviewText'),
    btnCopyPromptAgain: document.getElementById('btnCopyPromptAgain'),
    resultOutput: document.getElementById('resultOutput'),
    liveOutputCounter: document.getElementById('liveOutputCounter'),
    liveTargetRatio: document.getElementById('liveTargetRatio'),
    btnCopyResult: document.getElementById('btnCopyResult'),
    btnDownloadTxt: document.getElementById('btnDownloadTxt'),
    btnConvertOsmu: document.getElementById('btnConvertOsmu'),

    osmuSection: document.getElementById('osmuSection'),
    osmuStatusText: document.getElementById('osmuStatusText'),
    btnCopyOsmuPrompt: document.getElementById('btnCopyOsmuPrompt'),
    btnCopyOsmuResult: document.getElementById('btnCopyOsmuResult'),
    osmuOutput: document.getElementById('osmuOutput'),
    osmuCharCounter: document.getElementById('osmuCharCounter'),
    osmuPromptPreview: document.getElementById('osmuPromptPreview'),
    toast: document.getElementById('kwToast')
  };

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key) || '';
    } catch (_) {
      return '';
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (_) {
      // Ignore incognito / quota errors
    }
  }

  function safeStorageRemove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (_) {
      // Ignore storage errors
    }
  }

  var toastTimer = null;
  function showToast(msg, isError) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.toggle('border-[#DC2626]', Boolean(isError));
    el.toast.classList.toggle('border-[#2563EB]', !isError);
    el.toast.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove('is-visible');
    }, 2600);
  }

  async function copyClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {}
    }
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch (_) {
      return false;
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ==================== Step 1: Keyword Exploration ====================
  function showStep1Status(type, htmlContent) {
    el.step1Status.classList.remove(
      'hidden',
      'bg-[#FEF2F2]', 'border', 'border-[#FCA5A5]', 'text-[#B91C1C]',
      'bg-[#EFF6FF]', 'border-[#BFDBFE]', 'text-[#1D4ED8]',
      'bg-[#ECFDF5]', 'border-[#A7F3D0]', 'text-[#047857]'
    );
    if (type === 'error') {
      el.step1Status.classList.add('bg-[#FEF2F2]', 'border', 'border-[#FCA5A5]', 'text-[#B91C1C]');
    } else if (type === 'info') {
      el.step1Status.classList.add('bg-[#EFF6FF]', 'border', 'border-[#BFDBFE]', 'text-[#1D4ED8]');
    } else {
      el.step1Status.classList.add('bg-[#ECFDF5]', 'border', 'border-[#A7F3D0]', 'text-[#047857]');
    }
    el.step1Status.innerHTML = htmlContent;
  }

  function hideStep1Status() {
    el.step1Status.classList.add('hidden');
    el.step1Status.innerHTML = '';
  }

  var DOC_COUNT_CAP_TOOLTIP = 'NAVER API HUB 검색 API 정책상 블로그 문서수가 200건을 초과하면 모두 200으로 상한 반환되어 "200건 이상"으로 표기됩니다.';

  function getCompetitionBadgeHtml(ratio, isDocCountCapped, compIdx) {
    if (isDocCountCapped || ratio === null || typeof ratio !== 'number' || !Number.isFinite(ratio)) {
      var safeCompIdx = (compIdx && compIdx !== '-') ? String(compIdx) : '';
      var compLabel = safeCompIdx ? '광고 ' + safeCompIdx : '광고 정보 없음';
      var tooltip = 'NAVER API HUB 정책상 문서수 200건 초과 키워드는 경쟁강도 산출이 불가합니다. 참고 지표(검색광고 경쟁도): ' + (safeCompIdx || '정보 없음');
      return (
        '<div class="inline-flex flex-col items-end gap-0.5" title="' + escapeHtml(tooltip) + '">' +
          '<span class="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1] font-semibold text-xs">측정 불가</span>' +
          '<span class="text-[10px] font-medium text-[#64748B] whitespace-nowrap">' + escapeHtml(compLabel) + '</span>' +
        '</div>'
      );
    }
    if (ratio <= 0.5) {
      return '<span class="inline-flex items-center px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] font-mono font-bold text-xs">' + ratio.toFixed(2) + '</span>';
    }
    if (ratio <= 2.0) {
      return '<span class="inline-flex items-center px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] font-mono font-bold text-xs">' + ratio.toFixed(2) + '</span>';
    }
    return '<span class="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F8FAFC] text-[#475569] border border-[#CBD5E1] font-mono font-semibold text-xs">' + ratio.toFixed(2) + '</span>';
  }

  function renderKeywordTable() {
    var blacklistTokens = Engine.parseBlacklist(state.blacklistRaw);
    el.btnClearBlacklist.classList.toggle('hidden', state.blacklistRaw.trim().length === 0);

    var afterBlacklist = Engine.filterKeywords(state.rawKeywords, {
      blacklistTokens: blacklistTokens,
      filterMode: 'all'
    });
    var actionItems = afterBlacklist.filter(function (it) { return it.badges.actionIntent; });
    var targetZoneItems = afterBlacklist.filter(function (it) { return it.badges.targetZone; });

    el.countAll.textContent = String(afterBlacklist.length);
    el.countAction.textContent = String(actionItems.length);
    el.countTargetZone.textContent = String(targetZoneItems.length);

    var visibleItems = Engine.filterKeywords(state.rawKeywords, {
      blacklistTokens: blacklistTokens,
      filterMode: state.filterMode
    });

    if (state.rawKeywords.length > 0) {
      el.resultSummaryMeta.textContent = '표시 ' + visibleItems.length + '개 / 전체 ' + state.rawKeywords.length + '개';
    } else {
      el.resultSummaryMeta.textContent = '';
    }

    if (state.rawKeywords.length === 0) {
      return;
    }

    if (visibleItems.length === 0) {
      el.keywordTableBody.innerHTML =
        '<tr><td colspan="5" class="py-8 px-4 text-center text-xs text-[#64748B]">' +
        '현재 필터 또는 제외어 조건에 해당하는 키워드가 없습니다. 필터를 변경하거나 제외어를 조정해 보세요.' +
        '</td></tr>';
      return;
    }

    var rowsHtml = visibleItems.map(function (item) {
      var badgesHtml = '';
      if (item.badges.actionIntent) {
        badgesHtml += '<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">행동의지</span>';
      }
      if (item.badges.targetZone) {
        badgesHtml += '<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">공략구간</span>';
      }

      var intent = Engine.analyzeKeywordIntent(item);
      var intentBadges = [];
      if (intent.isSiteOccupancyRisk) {
        intentBadges.push(
          '<span class="kw-badge-warn inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold cursor-help" role="button" tabindex="0" title="' + escapeHtml(intent.warningTooltip) + '" aria-label="사이트 점유 주의: ' + escapeHtml(intent.warningTooltip) + '" data-warn-tip="' + escapeHtml(intent.warningTooltip) + '">사이트 점유 주의</span>'
        );
      }
      if (intent.isMobileFocused) {
        intentBadges.push(
          '<span class="kw-badge-mobile inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold" title="모바일 검색 비중 ' + intent.mobileRatio + '% (80% 이상) — 프롬프트에 2줄 이내 모바일 가독성 지시문 자동 반영">모바일 집중</span>'
        );
      }
      intentBadges = intentBadges.slice(0, 2);

      var compBadgeHtml = getCompetitionBadgeHtml(item.competitionRatio, item.isDocCountCapped, item.compIdx);
      var competitionCellHtml = '';
      if (intentBadges.length === 0) {
        competitionCellHtml = compBadgeHtml;
      } else if (intentBadges.length === 1) {
        competitionCellHtml =
          '<div class="inline-flex items-center justify-end gap-1.5">' +
            compBadgeHtml +
            intentBadges[0] +
          '</div>';
      } else {
        competitionCellHtml =
          '<div class="inline-flex flex-col items-end gap-1">' +
            '<div class="inline-flex items-center justify-end gap-1.5">' +
              compBadgeHtml +
              intentBadges[0] +
            '</div>' +
            '<div class="inline-flex items-center justify-end">' +
              intentBadges[1] +
            '</div>' +
          '</div>';
      }

      var docCountCellHtml = item.isDocCountCapped
        ? '<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1] text-[11px] font-semibold cursor-help" title="' + escapeHtml(DOC_COUNT_CAP_TOOLTIP) + '">200건 이상</span>'
        : item.docCount.toLocaleString('ko-KR');

      return (
        '<tr class="hover:bg-[#F8FAFC] transition-colors">' +
          '<td class="py-3 px-4">' +
            '<div class="font-bold text-[#191F28]">' + escapeHtml(item.relKeyword) + '</div>' +
            (badgesHtml ? '<div class="flex flex-wrap gap-1 mt-1">' + badgesHtml + '</div>' : '') +
          '</td>' +
          '<td class="py-3 px-3 text-right whitespace-nowrap">' +
            '<div class="font-mono font-bold text-[#191F28]">' + item.totalSearchCnt.toLocaleString('ko-KR') + '</div>' +
            '<div class="font-mono text-[11px] text-[#64748B]">PC ' + item.pcSearchCnt.toLocaleString('ko-KR') + ' / MO ' + item.mobileSearchCnt.toLocaleString('ko-KR') + '</div>' +
          '</td>' +
          '<td class="py-3 px-3 text-right font-mono text-[#475569] whitespace-nowrap">' +
            docCountCellHtml +
          '</td>' +
          '<td class="py-3 px-3 text-right whitespace-nowrap">' +
            competitionCellHtml +
          '</td>' +
          '<td class="py-3 px-4 text-right whitespace-nowrap">' +
            '<button type="button" class="btn-pick-keyword px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#2563EB] hover:text-white border border-[#BFDBFE] text-[#1D4ED8] text-xs transition-colors cursor-pointer" data-keyword="' + escapeHtml(item.relKeyword) + '" data-action-intent="' + (item.badges.actionIntent ? '1' : '0') + '" data-site-risk="' + (intent.isSiteOccupancyRisk ? '1' : '0') + '" data-mobile-focused="' + (intent.isMobileFocused ? '1' : '0') + '">' +
              '이 키워드로 글쓰기 →' +
            '</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    el.keywordTableBody.innerHTML = rowsHtml;
  }

  function sortKeywordsSafe(list) {
    if (typeof Engine.compareKeywords === 'function') {
      return list.sort(Engine.compareKeywords);
    }
    return list.sort(function (a, b) {
      var cappedA = Boolean(a && a.isDocCountCapped);
      var cappedB = Boolean(b && b.isDocCountCapped);
      if (cappedA !== cappedB) return cappedA ? 1 : -1;
      if (cappedA && cappedB) return (Number(b.totalSearchCnt) || 0) - (Number(a.totalSearchCnt) || 0);
      var ra = typeof a.competitionRatio === 'number' && Number.isFinite(a.competitionRatio) ? a.competitionRatio : Infinity;
      var rb = typeof b.competitionRatio === 'number' && Number.isFinite(b.competitionRatio) ? b.competitionRatio : Infinity;
      if (ra !== rb) return ra - rb;
      return (Number(b.totalSearchCnt) || 0) - (Number(a.totalSearchCnt) || 0);
    });
  }

  function applySampleKeywords() {
    state.rawKeywords = sortKeywordsSafe(Engine.SAMPLE_KEYWORDS.map(Engine.tagKeywordItem));
    state.lastSeedKeyword = '생활·재테크 지원금 (샘플)';
    showStep1Status('info', '<strong>샘플 데이터 체험 모드:</strong> 실제 API 연동 전 UI·뱃지·원고 생성 워크플로우를 바로 체험할 수 있는 예시 데이터(15개)를 불러왔습니다.');
    renderKeywordTable();
  }

  function friendlySearchError(err) {
    var code = err && err.code;
    var http = err && err.httpStatus;
    var up = err && err.upstreamStatus;
    if (code === 'MISSING_API_CREDENTIALS' || http === 503) {
      return '서버에 네이버 API 키가 아직 설정되지 않았습니다. 관리자가 설정을 마치면 이용할 수 있습니다.';
    }
    if (code === 'INVALID_SEED_KEYWORD' || http === 400) {
      return '씨드 키워드는 1자 이상 50자 이하로 입력해 주세요.';
    }
    if (http === 429 || up === 429) {
      return '네이버 API 호출 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.';
    }
    if (code === 'NAVER_AD_API_ERROR' || code === 'NAVER_BLOG_API_ERROR') {
      return '네이버 API 응답에 문제가 있습니다. 잠시 후 다시 시도해 주세요.';
    }
    if (http) {
      return '서버 응답 오류가 발생했습니다 (코드 ' + http + '). 잠시 후 다시 시도해 주세요.';
    }
    return '서버에 연결할 수 없습니다. 인터넷 연결을 확인하거나 잠시 후 다시 시도해 주세요.';
  }

  async function searchKeywords() {
    if (state.isSearching) return;
    var seed = el.seedInput.value.trim();
    if (!seed) {
      showToast('씨드 키워드를 입력해 주세요.', true);
      el.seedInput.focus();
      return;
    }

    state.isSearching = true;
    el.btnSearch.disabled = true;
    el.btnSearch.textContent = '조회 중...';
    showStep1Status('info', '네이버 검색광고 연관 키워드와 블로그 발행 문서수를 병렬 조회하고 있습니다...');

    try {
      var endpoint = state.workerEndpoint || DEFAULT_WORKER_ENDPOINT;
      var url = endpoint + (endpoint.indexOf('?') === -1 ? '?' : '&') + 'seedKeyword=' + encodeURIComponent(seed);
      var res = await fetch(url, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });

      var data = await res.json().catch(function () { return null; });
      if (!res.ok || !data || !data.ok) {
        var apiErr = new Error('API_FAIL');
        apiErr.httpStatus = res.status;
        apiErr.code = data && data.error;
        apiErr.upstreamStatus = data && data.status;
        throw apiErr;
      }

      var tagged = sortKeywordsSafe((data.keywords || []).map(Engine.tagKeywordItem));

      state.rawKeywords = tagged;
      state.lastSeedKeyword = data.seedKeyword || seed;

      if (tagged.length === 0) {
        showStep1Status('info', '조회된 연관 키워드가 없습니다. 더 포괄적인 단어로 다시 검색해 보세요.');
      } else {
        hideStep1Status();
      }
      renderKeywordTable();
    } catch (err) {
      var errMsg = friendlySearchError(err);
      showStep1Status(
        'error',
        '<strong>키워드 조회에 실패했습니다.</strong> ' + escapeHtml(errMsg) +
        '<div class="mt-2 flex flex-wrap items-center gap-2">' +
          '<span class="text-[#991B1B]">대신 샘플 데이터로 전체 기능을 먼저 체험해 보실 수 있습니다.</span>' +
          '<button type="button" id="btnFallbackSample" class="px-2.5 py-1 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer">샘플 데이터로 체험하기</button>' +
        '</div>'
      );
      var fallbackBtn = document.getElementById('btnFallbackSample');
      if (fallbackBtn) {
        fallbackBtn.addEventListener('click', applySampleKeywords);
      }
    } finally {
      state.isSearching = false;
      el.btnSearch.disabled = false;
      el.btnSearch.textContent = '조회하기';
    }
  }

  // ==================== Step 2: Settings ====================
  function setWorkMode(mode) {
    state.workMode = mode === 'rewrite' ? 'rewrite' : 'create';
    el.workModeTabs.forEach(function (tab) {
      var active = tab.getAttribute('data-mode') === state.workMode;
      tab.className = active
        ? 'work-mode-tab py-2.5 px-3 rounded-lg text-xs sm:text-sm bg-[#2563EB] text-white transition-all cursor-pointer'
        : 'work-mode-tab py-2.5 px-3 rounded-lg text-xs sm:text-sm text-[#475569] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] transition-all cursor-pointer';
    });
    el.createModePanel.classList.toggle('hidden', state.workMode !== 'create');
    el.rewriteModePanel.classList.toggle('hidden', state.workMode !== 'rewrite');
  }

  function setArticleType(type, fromAutoIntent) {
    state.articleType = type;
    el.articleTypeChips.forEach(function (chip) {
      var active = chip.getAttribute('data-type') === type;
      chip.className = active
        ? 'article-type-chip px-3.5 py-2 rounded-xl text-xs bg-[#2563EB] border border-[#2563EB] text-white transition-colors cursor-pointer'
        : 'article-type-chip px-3.5 py-2 rounded-xl text-xs bg-[#F8FAFC] border border-[#CBD5E1] text-[#191F28] hover:border-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer';
    });
    el.autoIntentNotice.classList.toggle('hidden', !fromAutoIntent);
  }

  function renderLengthPresets() {
    var cfg = Engine.PLATFORM_CONFIGS[state.platform] || Engine.PLATFORM_CONFIGS.naver;
    el.lengthPresetsContainer.innerHTML = cfg.presets.map(function (val) {
      var active = Number(state.targetLength) === val;
      var cls = active
        ? 'length-preset-chip px-2.5 py-1 rounded-lg text-xs bg-[#2563EB] border border-[#2563EB] text-white cursor-pointer transition-colors'
        : 'length-preset-chip px-2.5 py-1 rounded-lg text-xs bg-white border border-[#CBD5E1] text-[#191F28] hover:border-[#2563EB] hover:text-[#1D4ED8] cursor-pointer transition-colors';
      return '<button type="button" class="' + cls + '" data-length="' + val + '">' + val.toLocaleString() + ' ' + cfg.unitShort + '</button>';
    }).join('');
  }

  function setPlatform(platform, keepCustomLength) {
    var cfg = Engine.PLATFORM_CONFIGS[platform] || Engine.PLATFORM_CONFIGS.naver;
    state.platform = cfg.id;
    el.platformChips.forEach(function (chip) {
      var active = chip.getAttribute('data-platform') === cfg.id;
      chip.className = active
        ? 'platform-chip py-2 px-2 rounded-lg text-[11px] sm:text-xs bg-[#2563EB] text-white transition-colors cursor-pointer'
        : 'platform-chip py-2 px-2 rounded-lg text-[11px] sm:text-xs text-[#475569] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer';
    });

    el.targetLengthInput.min = String(cfg.min);
    el.targetLengthInput.max = String(cfg.max);
    el.targetLengthInput.step = cfg.id === 'wp_en' ? '50' : '100';
    el.targetLengthUnit.textContent = cfg.unit;

    if (!keepCustomLength) {
      state.targetLength = cfg.defaultLength;
      el.targetLengthInput.value = String(cfg.defaultLength);
    } else {
      state.targetLength = Engine.clampTargetLength(el.targetLengthInput.value, cfg.id);
      el.targetLengthInput.value = String(state.targetLength);
    }
    renderLengthPresets();
    updateOutputCounter();
  }

  function updateRefDateUI() {
    var mStr = state.refMonth < 10 ? '0' + state.refMonth : String(state.refMonth);
    el.refDateDisplay.textContent = state.refYear + '년 ' + mStr + '월';
    el.refYearInput.value = String(state.refYear);
    el.refMonthSelect.value = String(state.refMonth);
  }

  function syncBypassPanelUI() {
    if (!el.bypassKeywordPanel) return;
    el.bypassKeywordPanel.classList.toggle('hidden', !state.selectedSiteOccupancyRisk);
    if (!el.bypassChips) return;
    el.bypassChips.forEach(function (chip) {
      var suffix = chip.getAttribute('data-bypass-suffix') || '';
      var isActive = Boolean(state.activeBypassSuffix && state.activeBypassSuffix === suffix);
      chip.classList.toggle('is-active', isActive);
      chip.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function refreshOpenPromptPreview() {
    if (!el.promptPreviewDetails || !el.promptPreviewDetails.open) return;
    var params = collectArticleParams();
    if (params.workMode === 'create' && !params.targetKeyword) return;
    if (params.workMode === 'rewrite' && !params.draftText) return;
    el.promptPreviewText.textContent = Prompts.buildArticlePrompt(params);
  }

  // ==================== Step 3: Prompt Assembly, BYOK & OSMU ====================
  function updateApiKeyUI() {
    var hasKey = Boolean(state.geminiKey && state.geminiKey.trim().length > 0);
    el.apiKeyStatusDot.className = hasKey
      ? 'w-2 h-2 rounded-full bg-[#2563EB]'
      : 'w-2 h-2 rounded-full bg-[#94A3B8]';
    el.apiKeyStatusLabel.textContent = hasKey ? 'Gemini API 키 저장됨' : 'Gemini API 키 설정 (선택)';
    el.geminiKeyInput.value = state.geminiKey;
  }

  function collectArticleParams() {
    var keyword = state.workMode === 'create'
      ? el.targetKeywordInput.value.trim()
      : el.rewriteKeywordInput.value.trim();

    return {
      workMode: state.workMode,
      articleType: state.articleType,
      platform: state.platform,
      targetKeyword: keyword,
      experienceMemo: el.experienceMemoInput.value.trim(),
      coreFacts: state.workMode === 'create' && el.coreFactsInput ? el.coreFactsInput.value.trim() : '',
      isMobileFocused: state.workMode === 'create' ? Boolean(state.selectedMobileFocused) : false,
      draftText: el.draftTextarea.value.trim(),
      targetLength: Engine.clampTargetLength(el.targetLengthInput.value, state.platform),
      refYear: state.refYear,
      refMonth: state.refMonth
    };
  }

  function showStep2Warning(msg, focusEl) {
    var box = document.getElementById('step2Warning');
    if (box) {
      box.textContent = msg;
      box.classList.remove('hidden');
    }
    el.step2Section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (focusEl) {
      setTimeout(function () { focusEl.focus(); }, 350);
    }
    showToast(msg, true);
  }

  function hideStep2Warning() {
    var box = document.getElementById('step2Warning');
    if (box) box.classList.add('hidden');
  }

  function validateArticleInput(params) {
    if (params.workMode === 'create' && !params.targetKeyword) {
      showStep2Warning('타깃 키워드를 입력해 주세요. 1단계 표에서 선택하거나 직접 입력할 수 있습니다.', el.targetKeywordInput);
      return false;
    }
    if (params.workMode === 'rewrite' && !params.draftText) {
      showStep2Warning('다듬을 기존 초안이 비어 있습니다. 초안을 붙여넣은 뒤 다시 실행해 주세요.', el.draftTextarea);
      return false;
    }
    hideStep2Warning();
    return true;
  }

  function updateOutputCounter() {
    var text = el.resultOutput.value || '';
    var metric = Engine.countContentMetric(text, state.platform);
    el.liveOutputCounter.textContent = metric.formatted;
    var target = Math.max(1, Number(state.targetLength) || 1);
    var pct = Math.round((metric.count / target) * 100);
    el.liveTargetRatio.textContent = '목표 대비 ' + pct + '%';
  }

  function updateOsmuCounter() {
    var text = el.osmuOutput.value || '';
    el.osmuCharCounter.textContent = '전체 ' + text.length.toLocaleString('ko-KR') + '자 (공백 포함)';
  }

  function stripCodeFence(text) {
    var t = String(text || '').trim();
    var m = t.match(/^```[a-zA-Z0-9_-]*[ \t]*\r?\n([\s\S]*?)\r?\n?```$/);
    return m ? m[1].trim() : t;
  }

  function geminiErrorMessage(status, apiMsg) {
    if (status === 400 || status === 403) {
      if (/api key|API_KEY|permission|denied/i.test(apiMsg || '') || status === 403) {
        return 'Gemini API 키가 올바르지 않거나 권한이 없습니다. 키를 다시 확인해 주세요.';
      }
      return '요청이 거부되었습니다. API 키 또는 입력 내용을 확인해 주세요.';
    }
    if (status === 429) {
      return 'Gemini 무료 할당량을 초과했습니다. 잠시 후 다시 시도해 주세요.';
    }
    if (status >= 500) {
      return 'Gemini 서버가 일시적으로 불안정합니다. 잠시 후 다시 시도해 주세요.';
    }
    return 'Gemini API 오류가 발생했습니다 (코드 ' + status + ').';
  }

  async function callGeminiFlash(promptText, apiKey) {
    var endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey);
    var res;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: {
            temperature: 0.65
          }
        })
      });
    } catch (_) {
      throw new Error('네트워크 연결을 확인해 주세요. Gemini 서버에 접속하지 못했습니다.');
    }

    var data = await res.json().catch(function () { return null; });
    if (!res.ok) {
      var apiMsg = data && data.error && data.error.message;
      throw new Error(geminiErrorMessage(res.status, apiMsg));
    }

    var candidates = data && data.candidates;
    var parts = candidates && candidates[0] && candidates[0].content && candidates[0].content.parts;
    if (!Array.isArray(parts) || parts.length === 0) {
      throw new Error('AI 응답이 비어 있습니다. 입력 내용을 조금 바꿔 다시 시도해 주세요.');
    }
    return stripCodeFence(parts.map(function (p) { return p.text || ''; }).join(''));
  }

  // ==================== Event Bindings ====================
  function bindEvents() {
    // Step 1 Search
    el.btnSearch.addEventListener('click', searchKeywords);
    el.seedInput.addEventListener('keydown', function (e) {
      if (e.isComposing) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        searchKeywords();
      }
    });

    el.btnSample.addEventListener('click', applySampleKeywords);

    el.btnToggleWorkerConfig.addEventListener('click', function () {
      el.workerConfigBox.classList.toggle('hidden');
    });

    el.btnSaveWorkerEndpoint.addEventListener('click', function () {
      var val = el.workerEndpointInput.value.trim();
      if (!val) return;
      state.workerEndpoint = val;
      safeStorageSet(STORAGE_KEYS.workerEndpoint, val);
      showToast('API 프록시 주소가 적용되었습니다.');
    });

    el.btnResetWorkerEndpoint.addEventListener('click', function () {
      state.workerEndpoint = DEFAULT_WORKER_ENDPOINT;
      el.workerEndpointInput.value = DEFAULT_WORKER_ENDPOINT;
      safeStorageRemove(STORAGE_KEYS.workerEndpoint);
      showToast('기본 프록시 주소로 복원되었습니다.');
    });

    // Blacklist debounced input + localStorage
    var blacklistTimer = null;
    el.blacklistInput.addEventListener('input', function (e) {
      var val = e.target.value;
      clearTimeout(blacklistTimer);
      blacklistTimer = setTimeout(function () {
        state.blacklistRaw = val;
        safeStorageSet(STORAGE_KEYS.blacklist, val);
        renderKeywordTable();
      }, 250);
    });

    el.btnClearBlacklist.addEventListener('click', function () {
      el.blacklistInput.value = '';
      state.blacklistRaw = '';
      safeStorageRemove(STORAGE_KEYS.blacklist);
      renderKeywordTable();
    });

    // Quick filter chips
    el.filterChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.filterMode = chip.getAttribute('data-filter') || 'all';
        el.filterChips.forEach(function (c) {
          var active = c === chip;
          c.className = active
            ? 'kw-filter-chip px-3 py-1.5 rounded-lg text-xs bg-[#2563EB] border border-[#2563EB] text-white transition-colors cursor-pointer'
            : 'kw-filter-chip px-3 py-1.5 rounded-lg text-xs bg-[#F8FAFC] border border-[#CBD5E1] text-[#191F28] hover:border-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer';
        });
        renderKeywordTable();
      });
    });

    // Pick keyword row -> jump to Step 2
    el.keywordTableBody.addEventListener('click', function (e) {
      var warnBadge = e.target.closest('.kw-badge-warn');
      if (warnBadge) {
        var warnTip = warnBadge.getAttribute('data-warn-tip');
        if (warnTip) showToast(warnTip);
        return;
      }

      var btn = e.target.closest('.btn-pick-keyword');
      if (!btn) return;
      var kw = btn.getAttribute('data-keyword') || '';
      var hasIntent = btn.getAttribute('data-action-intent') === '1';
      var hasSiteRisk = btn.getAttribute('data-site-risk') === '1';
      var isMobileFocused = btn.getAttribute('data-mobile-focused') === '1';

      state.selectedBaseKeyword = kw;
      state.selectedSiteOccupancyRisk = hasSiteRisk;
      state.selectedMobileFocused = isMobileFocused;
      state.activeBypassSuffix = '';

      setWorkMode('create');
      el.targetKeywordInput.value = kw;
      syncBypassPanelUI();
      if (hasIntent) {
        setArticleType('action', true);
      } else {
        el.autoIntentNotice.classList.add('hidden');
      }
      refreshOpenPromptPreview();

      el.step2Section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(function () {
        el.experienceMemoInput.focus();
      }, 450);
      showToast('"' + kw + '" 키워드가 2단계에 입력되었습니다.');
    });

    el.keywordTableBody.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var warnBadge = e.target.closest('.kw-badge-warn');
      if (!warnBadge) return;
      e.preventDefault();
      var warnTip = warnBadge.getAttribute('data-warn-tip');
      if (warnTip) showToast(warnTip);
    });

    // Bypass keyword modifier chips (toggle append / revert)
    if (el.bypassChips) {
      el.bypassChips.forEach(function (chip) {
        chip.addEventListener('click', function () {
          var suffix = chip.getAttribute('data-bypass-suffix') || '';
          if (!suffix) return;
          var base = state.selectedBaseKeyword || el.targetKeywordInput.value.trim();
          if (!base) return;

          if (state.activeBypassSuffix === suffix) {
            state.activeBypassSuffix = '';
            el.targetKeywordInput.value = base;
          } else {
            state.activeBypassSuffix = suffix;
            el.targetKeywordInput.value = base + ' ' + suffix;
          }
          syncBypassPanelUI();
          refreshOpenPromptPreview();
        });
      });
    }

    // Sync intent metadata if target keyword is manually edited
    el.targetKeywordInput.addEventListener('input', function () {
      var typed = el.targetKeywordInput.value.trim();
      state.activeBypassSuffix = '';
      state.selectedBaseKeyword = typed;

      var matched = null;
      for (var i = 0; i < state.rawKeywords.length; i += 1) {
        if (state.rawKeywords[i].relKeyword === typed) {
          matched = state.rawKeywords[i];
          break;
        }
      }

      if (matched) {
        var intent = Engine.analyzeKeywordIntent(matched);
        state.selectedSiteOccupancyRisk = intent.isSiteOccupancyRisk;
        state.selectedMobileFocused = intent.isMobileFocused;
      } else {
        var typedIntent = Engine.analyzeKeywordIntent({ relKeyword: typed });
        state.selectedSiteOccupancyRisk = typedIntent.isSiteOccupancyRisk;
        state.selectedMobileFocused = false;
      }
      syncBypassPanelUI();
      refreshOpenPromptPreview();
    });

    if (el.coreFactsInput) {
      el.coreFactsInput.addEventListener('input', refreshOpenPromptPreview);
    }

    // Step 2 Work Mode
    el.workModeTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        setWorkMode(tab.getAttribute('data-mode'));
      });
    });

    // Draft char counter
    el.draftTextarea.addEventListener('input', function () {
      var m = Engine.countContentMetric(el.draftTextarea.value, 'naver');
      el.draftLengthBadge.textContent = m.formatted;
      hideStep2Warning();
    });

    // Article type
    el.articleTypeChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        setArticleType(chip.getAttribute('data-type'), false);
      });
    });

    // Platform toggle
    el.platformChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        setPlatform(chip.getAttribute('data-platform'), false);
      });
    });

    // Length presets & manual input
    el.lengthPresetsContainer.addEventListener('click', function (e) {
      var btn = e.target.closest('.length-preset-chip');
      if (!btn) return;
      var len = Engine.clampTargetLength(btn.getAttribute('data-length'), state.platform);
      state.targetLength = len;
      el.targetLengthInput.value = String(len);
      renderLengthPresets();
      updateOutputCounter();
    });

    el.targetLengthInput.addEventListener('change', function () {
      state.targetLength = Engine.clampTargetLength(el.targetLengthInput.value, state.platform);
      el.targetLengthInput.value = String(state.targetLength);
      renderLengthPresets();
      updateOutputCounter();
    });

    // Reference date drawer
    el.btnToggleDateSettings.addEventListener('click', function () {
      var isHidden = el.dateSettingsDrawer.classList.toggle('hidden');
      el.btnToggleDateSettings.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
    });

    el.refYearInput.addEventListener('change', function () {
      var y = Number(el.refYearInput.value);
      state.refYear = Number.isFinite(y) ? Math.min(2035, Math.max(2020, Math.round(y))) : now.getFullYear();
      updateRefDateUI();
    });

    el.refMonthSelect.addEventListener('change', function () {
      var m = Number(el.refMonthSelect.value);
      state.refMonth = Number.isFinite(m) ? Math.min(12, Math.max(1, Math.round(m))) : (now.getMonth() + 1);
      updateRefDateUI();
    });

    el.btnResetRefDate.addEventListener('click', function () {
      var today = new Date();
      state.refYear = today.getFullYear();
      state.refMonth = today.getMonth() + 1;
      updateRefDateUI();
    });

    // Step 3 API Key Drawer
    el.btnToggleApiKeyBox.addEventListener('click', function () {
      el.apiKeyDrawer.classList.toggle('hidden');
    });

    el.btnToggleKeyVisibility.addEventListener('click', function () {
      var isPwd = el.geminiKeyInput.type === 'password';
      el.geminiKeyInput.type = isPwd ? 'text' : 'password';
      el.btnToggleKeyVisibility.textContent = isPwd ? '숨김' : '보기';
    });

    el.btnSaveGeminiKey.addEventListener('click', function () {
      var key = el.geminiKeyInput.value.trim();
      if (!key) {
        showToast('저장할 Gemini API 키를 입력해 주세요.', true);
        return;
      }
      state.geminiKey = key;
      safeStorageSet(STORAGE_KEYS.geminiKey, key);
      updateApiKeyUI();
      el.apiKeyDrawer.classList.add('hidden');
      showToast('Gemini API 키가 현재 브라우저에만 안전하게 저장되었습니다.');
    });

    el.btnRemoveGeminiKey.addEventListener('click', function () {
      state.geminiKey = '';
      el.geminiKeyInput.value = '';
      safeStorageRemove(STORAGE_KEYS.geminiKey);
      updateApiKeyUI();
      showToast('저장된 Gemini API 키를 삭제했습니다.');
    });

    // Free Prompt Copy Mode
    el.btnCopyPrompt.addEventListener('click', async function () {
      var params = collectArticleParams();
      if (!validateArticleInput(params)) return;
      var prompt = Prompts.buildArticlePrompt(params);
      el.promptPreviewText.textContent = prompt;
      var copied = await copyClipboard(prompt);
      if (copied) {
        showToast('실행 프롬프트가 클립보드에 복사되었습니다! AI 채팅창에 붙여넣으세요.');
      } else {
        el.promptPreviewDetails.open = true;
        showToast('미리보기 영역에서 프롬프트를 직접 복사해 주세요.', true);
      }
    });

    el.btnCopyPromptAgain.addEventListener('click', async function () {
      var text = el.promptPreviewText.textContent || '';
      if (!text.trim()) return;
      await copyClipboard(text);
      showToast('프롬프트가 다시 복사되었습니다.');
    });

    // BYOK AI Generation
    el.btnGenerateAi.addEventListener('click', async function () {
      if (state.isGenerating) return;
      var params = collectArticleParams();
      if (!validateArticleInput(params)) return;

      var apiKey = state.geminiKey.trim() || el.geminiKeyInput.value.trim();
      if (!apiKey) {
        el.apiKeyDrawer.classList.remove('hidden');
        el.geminiKeyInput.focus();
        showToast('AI 바로 생성을 사용하려면 Gemini API 키를 먼저 입력·저장해 주세요.', true);
        return;
      }

      var prompt = Prompts.buildArticlePrompt(params);
      el.promptPreviewText.textContent = prompt;

      state.isGenerating = true;
      el.btnGenerateAi.disabled = true;
      el.btnGenerateAiText.textContent = 'AI 원고 생성 중...';

      try {
        var generated = await callGeminiFlash(prompt, apiKey);
        el.resultOutput.value = generated;
        updateOutputCounter();
        showToast('원고 생성이 완료되었습니다!');
      } catch (err) {
        showToast('생성 실패: ' + (err && err.message ? err.message : 'API 호출 오류'), true);
      } finally {
        state.isGenerating = false;
        el.btnGenerateAi.disabled = false;
        el.btnGenerateAiText.textContent = '⚡ AI로 바로 원고 생성';
      }
    });

    // Result Live Counter & Export
    el.resultOutput.addEventListener('input', updateOutputCounter);

    el.btnCopyResult.addEventListener('click', async function () {
      var text = el.resultOutput.value.trim();
      if (!text) {
        showToast('복사할 원고 내용이 비어 있습니다.', true);
        return;
      }
      await copyClipboard(text);
      showToast('원고 전체가 복사되었습니다.');
    });

    el.btnDownloadTxt.addEventListener('click', function () {
      var text = el.resultOutput.value.trim();
      if (!text) {
        showToast('저장할 원고 내용이 비어 있습니다.', true);
        return;
      }
      var kw = (el.targetKeywordInput.value || el.rewriteKeywordInput.value || 'toollab_article')
        .trim()
        .replace(/[\\/:*?"<>|\s]+/g, '_')
        .slice(0, 40);
      var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      var blobUrl = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = blobUrl;
      a.download = kw + '_' + state.platform + '.txt';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(blobUrl); }, 1000);
      showToast('.txt 파일로 다운로드되었습니다.');
    });

    // OSMU Conversion (Threads + Instagram)
    el.btnConvertOsmu.addEventListener('click', async function () {
      var source = el.resultOutput.value.trim() || (state.workMode === 'rewrite' ? el.draftTextarea.value.trim() : '');
      if (!source) {
        showToast('변환할 본문 원고를 먼저 생성하거나 입력해 주세요.', true);
        el.resultOutput.focus();
        return;
      }

      var osmuPrompt = Prompts.buildOsmuPrompt({
        sourceText: source,
        targetKeyword: el.targetKeywordInput.value.trim() || el.rewriteKeywordInput.value.trim(),
        platform: state.platform
      });

      el.osmuSection.classList.remove('hidden');
      el.osmuPromptPreview.textContent = osmuPrompt;

      var apiKey = state.geminiKey.trim() || el.geminiKeyInput.value.trim();
      if (!apiKey) {
        await copyClipboard(osmuPrompt);
        el.osmuStatusText.textContent = '무료 모드: 쓰레드·인스타 3줄 요약 변환 프롬프트가 클립보드에 복사되었습니다.';
        showToast('쓰레드·인스타 변환 프롬프트가 복사되었습니다!');
        el.osmuSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }

      if (state.isGenerating) return;
      state.isGenerating = true;
      el.btnConvertOsmu.disabled = true;
      el.osmuStatusText.textContent = 'Gemini AI로 쓰레드·인스타그램 요약문을 생성 중입니다...';

      try {
        var osmuText = await callGeminiFlash(osmuPrompt, apiKey);
        el.osmuOutput.value = osmuText;
        updateOsmuCounter();
        el.osmuStatusText.textContent = '쓰레드(350자 이내) & 인스타그램(500자 이내·해시태그 10개) 변환 완료';
        showToast('쓰레드·인스타 요약 변환이 완료되었습니다!');
      } catch (err) {
        await copyClipboard(osmuPrompt);
        el.osmuStatusText.textContent = 'AI 호출 오류로 변환 프롬프트를 클립보드에 대신 복사했습니다: ' + (err && err.message ? err.message : '');
        showToast('API 오류로 변환 프롬프트를 복사했습니다.', true);
      } finally {
        state.isGenerating = false;
        el.btnConvertOsmu.disabled = false;
        el.osmuSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });

    el.osmuOutput.addEventListener('input', updateOsmuCounter);

    el.btnCopyOsmuPrompt.addEventListener('click', async function () {
      var text = el.osmuPromptPreview.textContent || '';
      if (!text.trim()) return;
      await copyClipboard(text);
      showToast('OSMU 변환 프롬프트가 복사되었습니다.');
    });

    el.btnCopyOsmuResult.addEventListener('click', async function () {
      var text = el.osmuOutput.value.trim();
      if (!text) {
        showToast('복사할 요약 결과가 없습니다.', true);
        return;
      }
      await copyClipboard(text);
      showToast('쓰레드·인스타 요약 결과가 복사되었습니다.');
    });
  }

  // ==================== Init ====================
  function init() {
    state.blacklistRaw = safeStorageGet(STORAGE_KEYS.blacklist);
    el.blacklistInput.value = state.blacklistRaw;

    var savedEndpoint = safeStorageGet(STORAGE_KEYS.workerEndpoint);
    state.workerEndpoint = savedEndpoint || DEFAULT_WORKER_ENDPOINT;
    el.workerEndpointInput.value = state.workerEndpoint;

    state.geminiKey = safeStorageGet(STORAGE_KEYS.geminiKey);
    updateApiKeyUI();

    setWorkMode('create');
    setArticleType('guide', false);
    setPlatform('naver', false);
    updateRefDateUI();
    updateOutputCounter();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
