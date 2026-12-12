// ko/blog/blog.js — Vanilla JS: category filter + 5-item pagination (Master CI), reading progress & TOC scroll-spy
(function () {
  'use strict';

  var PAGE_SIZE = 5;

  var ready = function (fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  };

  ready(function () {
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* 1. 블로그 메인: 카테고리 필터 + 화살표 페이지네이션 (페이지당 5개) */
    var listEl = document.querySelector('[data-blog-list]');
    if (listEl) {
      var tabs = Array.prototype.slice.call(document.querySelectorAll('.cat-tab[data-track]'));
      var cards = Array.prototype.slice.call(listEl.querySelectorAll('.post-card-minimal[data-track]'));
      var statusEl = document.querySelector('[data-result-count]');
      var paginationEl = document.querySelector('[data-pagination]');
      var prevBtn = paginationEl ? paginationEl.querySelector('[data-page-prev]') : null;
      var nextBtn = paginationEl ? paginationEl.querySelector('[data-page-next]') : null;
      var numbersEl = paginationEl ? paginationEl.querySelector('[data-page-numbers]') : null;
      var barWrap = document.querySelector('[data-category-bar]');

      var activeTrack = 'all';
      var currentPage = 1;

      var getFilteredCards = function (track) {
        if (track === 'all') return cards;
        return cards.filter(function (card) {
          return card.dataset.track === track;
        });
      };

      var scrollToListTop = function () {
        if (!barWrap) return;
        var rect = barWrap.getBoundingClientRect();
        if (rect.top < 0) {
          var targetY = window.scrollY + rect.top - 8;
          window.scrollTo({
            top: Math.max(0, targetY),
            behavior: reduceMotion ? 'auto' : 'smooth'
          });
        }
      };

      var renderPagination = function (totalPages) {
        if (!paginationEl) return;
        paginationEl.dataset.activeTrack = activeTrack;

        if (totalPages <= 1) {
          paginationEl.hidden = true;
          return;
        }
        paginationEl.hidden = false;

        if (prevBtn) {
          prevBtn.disabled = currentPage <= 1;
        }
        if (nextBtn) {
          nextBtn.disabled = currentPage >= totalPages;
        }

        if (numbersEl) {
          numbersEl.innerHTML = '';
          for (var p = 1; p <= totalPages; p++) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'page-num' + (p === currentPage ? ' active' : '');
            btn.dataset.page = String(p);
            btn.textContent = String(p);
            if (p === currentPage) {
              btn.setAttribute('aria-current', 'page');
            }
            btn.setAttribute('aria-label', p + '페이지');
            numbersEl.appendChild(btn);
          }
        }
      };

      var render = function (shouldScroll) {
        var matched = getFilteredCards(activeTrack);
        var total = matched.length;
        var totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

        if (currentPage > totalPages) currentPage = totalPages;
        if (currentPage < 1) currentPage = 1;

        var start = (currentPage - 1) * PAGE_SIZE;
        var end = start + PAGE_SIZE;

        // 모든 카드 숨김 처리 후 현재 페이지 슬라이스만 노출
        cards.forEach(function (card) {
          card.hidden = true;
        });
        for (var i = start; i < Math.min(end, total); i++) {
          matched[i].hidden = false;
        }

        // 카테고리 탭 활성 상태 동기화
        tabs.forEach(function (tab) {
          var isActive = tab.dataset.track === activeTrack;
          tab.classList.toggle('active', isActive);
          tab.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });

        // 상태 카운터 갱신
        if (statusEl) {
          statusEl.textContent = '총 ' + total + '편 · ' + currentPage + ' / ' + totalPages;
        }

        renderPagination(totalPages);

        if (shouldScroll) {
          scrollToListTop();
        }
      };

      tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
          var nextTrack = tab.dataset.track || 'all';
          if (nextTrack === activeTrack && currentPage === 1) return;
          activeTrack = nextTrack;
          currentPage = 1; // 카테고리 필터 전환 시 1페이지로 자동 초기화
          if (history.replaceState) {
            var nextUrl = activeTrack === 'all' ? location.pathname : location.pathname + '#' + activeTrack;
            history.replaceState(null, '', nextUrl);
          }
          render(true);
        });
      });

      if (prevBtn) {
        prevBtn.addEventListener('click', function () {
          if (currentPage > 1) {
            currentPage -= 1;
            render(true);
          }
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          var totalPages = Math.max(1, Math.ceil(getFilteredCards(activeTrack).length / PAGE_SIZE));
          if (currentPage < totalPages) {
            currentPage += 1;
            render(true);
          }
        });
      }

      if (numbersEl) {
        numbersEl.addEventListener('click', function (e) {
          var btn = e.target.closest('.page-num[data-page]');
          if (!btn) return;
          var targetPage = parseInt(btn.dataset.page, 10);
          if (!isNaN(targetPage) && targetPage !== currentPage) {
            currentPage = targetPage;
            render(true);
          }
        });
      }

      // 초기 URL 해시(#dev, #finance) 반영
      var initialHash = location.hash.replace('#', '');
      if (initialHash === 'dev' || initialHash === 'finance') {
        activeTrack = initialHash;
      }

      render(false);
    }

    /* 2. 아티클 읽기 진행률 바 (개별 글 페이지용) */
    var bar = document.getElementById('reading-progress');
    if (bar) {
      var ticking = false;
      var update = function () {
        var h = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.width = (h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0) + '%';
        ticking = false;
      };
      window.addEventListener('scroll', function () {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      }, { passive: true });
    }

    /* 3. 아티클 TOC 스크롤 연동 (개별 글 페이지용) */
    var tocLinks = document.querySelectorAll('.toc-aside .toc-list a');
    if (tocLinks.length && 'IntersectionObserver' in window) {
      var map = {};
      var heads = [];
      tocLinks.forEach(function (a) {
        var id = decodeURIComponent((a.getAttribute('href') || '').slice(1));
        var el = document.getElementById(id);
        if (el) {
          map[id] = a;
          heads.push(el);
        }
      });
      var setActive = function (id) {
        tocLinks.forEach(function (a) { a.classList.remove('is-active'); });
        if (map[id]) map[id].classList.add('is-active');
      };
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) setActive(en.target.id);
        });
      }, { rootMargin: '-90px 0px -65% 0px', threshold: 0 });
      heads.forEach(function (el) { io.observe(el); });
      if (heads.length) setActive(heads[0].id);
    }

    document.querySelectorAll('.toc-mobile a').forEach(function (a) {
      a.addEventListener('click', function () {
        var d = a.closest('details');
        if (d) d.removeAttribute('open');
      });
    });
  });
})();
