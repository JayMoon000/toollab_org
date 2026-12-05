// ko/blog/blog.js — Vanilla JS: hero carousel, category filter (bar + sidebar sync), reading progress, TOC scroll-spy
(function () {
  'use strict';
  var ready = function (fn) {
    if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn);
  };

  ready(function () {
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* 1. 읽기 진행률 바 */
    var bar = document.getElementById('reading-progress');
    if (bar) {
      var ticking = false;
      var update = function () {
        var h = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.width = (h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0) + '%';
        ticking = false;
      };
      window.addEventListener('scroll', function () {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
      }, { passive: true });
    }

    /* 2. 히어로 캐러셀 — 슬라이드는 index.html의 [data-hero-slide]로 정의 (featured.json → scripts/build_blog.py) */
    var carousel = document.querySelector('[data-hero-carousel]');
    if (carousel) {
      var track = carousel.querySelector('.hero-track');
      var slides = carousel.querySelectorAll('[data-hero-slide]');
      var dots = carousel.querySelectorAll('.hero-dot');
      var total = slides.length, cur = 0, timer = null, INTERVAL = 6000;

      var go = function (i) {
        cur = (i + total) % total;
        track.style.transform = 'translateX(' + (-100 * cur) + '%)';
        slides.forEach(function (s, k) {
          s.setAttribute('aria-hidden', k === cur ? 'false' : 'true');
          var links = s.querySelectorAll('a');
          for (var j = 0; j < links.length; j++) links[j].tabIndex = k === cur ? 0 : -1;
        });
        dots.forEach(function (d, k) { d.setAttribute('aria-current', k === cur ? 'true' : 'false'); });
      };
      var stop = function () { if (timer) { clearInterval(timer); timer = null; } };
      var play = function () {
        stop();
        if (total > 1 && !reduceMotion) timer = setInterval(function () { go(cur + 1); }, INTERVAL);
      };

      if (total <= 1) {
        carousel.querySelectorAll('.hero-btn, .hero-dots').forEach(function (el) { el.hidden = true; });
      }
      var prev = carousel.querySelector('.hero-prev'), next = carousel.querySelector('.hero-next');
      if (prev) prev.addEventListener('click', function () { go(cur - 1); play(); });
      if (next) next.addEventListener('click', function () { go(cur + 1); play(); });
      dots.forEach(function (d, k) { d.addEventListener('click', function () { go(k); play(); }); });

      carousel.addEventListener('mouseenter', stop);
      carousel.addEventListener('mouseleave', play);
      carousel.addEventListener('focusin', stop);
      carousel.addEventListener('focusout', play);
      document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else play(); });
      carousel.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { go(cur - 1); play(); }
        else if (e.key === 'ArrowRight') { go(cur + 1); play(); }
      });

      // 모바일 스와이프 (Pointer Events: 터치/마우스 공용, 세로 스크롤은 유지)
      var viewport = carousel.querySelector('.hero-viewport');
      var sx = 0, sy = 0, dx = 0, dragging = false, moved = false;
      viewport.addEventListener('pointerdown', function (e) {
        sx = e.clientX; sy = e.clientY; dx = 0; dragging = true; moved = false; stop();
      });
      viewport.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        dx = e.clientX - sx;
        var dy = e.clientY - sy;
        if (!moved && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { dragging = false; return; }
        if (Math.abs(dx) > 8) moved = true;
      });
      var end = function () {
        if (dragging && Math.abs(dx) > 48) go(cur + (dx < 0 ? 1 : -1));
        dragging = false;
        play();
      };
      viewport.addEventListener('pointerup', end);
      viewport.addEventListener('pointercancel', end);
      viewport.addEventListener('click', function (e) {
        if (moved && Math.abs(dx) > 8) { e.preventDefault(); e.stopPropagation(); }
        moved = false;
      }, true);

      go(0); play();
    }

    /* 3. 카테고리 필터 (상단 탭 + 사이드바 메뉴 동기화) */
    var btns = document.querySelectorAll('.filter-btn, .side-cat-btn');
    var items = document.querySelectorAll('.post-list .post-item, .post-grid .post-card');
    if (btns.length && items.length) {
      var count = document.querySelector('.result-count');
      var apply = function (target) {
        var shown = 0;
        btns.forEach(function (b) {
          var on = b.dataset.track === target;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        items.forEach(function (item) {
          var ok = target === 'all' || item.dataset.track === target;
          item.hidden = !ok;
          if (ok) shown++;
        });
        if (count) count.textContent = shown + '편의 글';
      };
      btns.forEach(function (b) {
        b.addEventListener('click', function () {
          apply(b.dataset.track);
          if (history.replaceState) history.replaceState(null, '', b.dataset.track === 'all' ? location.pathname : '#' + b.dataset.track);
        });
      });
      var h = location.hash.replace('#', '');
      if (h === 'dev' || h === 'finance') apply(h);
    }

    /* 4. 아티클 TOC 스크롤 연동 (PC 사이드바) */
    var tocLinks = document.querySelectorAll('.toc-aside .toc-list a');
    if (tocLinks.length && 'IntersectionObserver' in window) {
      var map = {};
      var heads = [];
      tocLinks.forEach(function (a) {
        var id = decodeURIComponent((a.getAttribute('href') || '').slice(1));
        var el = document.getElementById(id);
        if (el) { map[id] = a; heads.push(el); }
      });
      var setActive = function (id) {
        tocLinks.forEach(function (a) { a.classList.remove('is-active'); });
        if (map[id]) map[id].classList.add('is-active');
      };
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target.id); });
      }, { rootMargin: '-90px 0px -65% 0px', threshold: 0 });
      heads.forEach(function (el) { io.observe(el); });
      if (heads.length) setActive(heads[0].id);
    }

    // 모바일 TOC: 항목 선택 시 닫기
    document.querySelectorAll('.toc-mobile a').forEach(function (a) {
      a.addEventListener('click', function () {
        var d = a.closest('details'); if (d) d.removeAttribute('open');
      });
    });
  });
})();
