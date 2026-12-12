/**
 * Related Tools & Common Footer Injector
 * - 현재 도구 중복 노출 차단 (확장자 유무 완벽 대응)
 * - 피셔-예이츠 셔플 기반 동적 3개 추천
 */
(function () {
  const tools = [
    { slug: 'savings', path: '/calc-toolkit/savings.html', name: '예·적금 계산기', desc: '이자소득세 15.4%·비과세 만기 수령액 비교', icon: '₩' },
    { slug: 'real-estate', path: '/calc-toolkit/real-estate.html', name: '부동산 중개보수', desc: '2026 공인중개사법 매매·임대차 상한 복비', icon: '🏢' },
    { slug: 'salary', path: '/calc-toolkit/salary.html', name: '연봉 실수령액', desc: '4대보험 최신 요율·근로소득 간이세액 공제', icon: '💰' },
    { slug: 'severance', path: '/calc-toolkit/severance.html', name: '퇴직금 계산기', desc: '근속연수공제·환산급여 개정세법 세후 수령액', icon: '💼' },
    { slug: 'hourly', path: '/calc-toolkit/hourly.html', name: '시급·주휴수당', desc: '2026년 최저시급 10,030원·주휴시간 자동 산출', icon: '⏱️' },
    { slug: 'unit-converter', path: '/ko/tools/unit-converter.html', name: '스마트 단위 변환기', desc: '아파트 전용 84㎡ 평수 환산·글로벌 도량형', icon: '📐' }
  ];

  // 1. 현재 URL 경로에서 slug 추출
  const currentPath = window.location.pathname.toLowerCase();
  const rawFile = currentPath.split('/').pop() || 'index.html';
  const currentSlug = rawFile.replace(/\.html$/, '');

  // 2. 현재 도구 제외 (slug 기준)
  const candidateTools = tools.filter(tool => tool.slug !== currentSlug);

  // 3. 피셔-예이츠 셔플
  for (let i = candidateTools.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidateTools[i], candidateTools[j]] = [candidateTools[j], candidateTools[i]];
  }
  const selectedTools = candidateTools.slice(0, 3);

  const container = document.getElementById('related-tools-container');
  if (!container) return;

  const html = `
    <section class="tl-related-section">
      <div class="tl-related-head">
        <h3 class="tl-related-title">
          <span class="tl-related-dot" aria-hidden="true"></span>
          <span>함께 많이 활용하는 계산 도구</span>
        </h3>
        <a href="/calc-toolkit" class="tl-related-all">금융계산기 허브 →</a>
      </div>
      <div class="tl-related-grid">
        ${selectedTools.map(item => `
          <a href="${item.path}" class="tl-related-card">
            <div class="tl-related-card-top">
              <span class="tl-related-tag">${item.icon}</span>
              <span class="tl-related-arrow" aria-hidden="true">→</span>
            </div>
            <div class="tl-related-name">${item.name}</div>
            <p class="tl-related-desc">${item.desc}</p>
          </a>
        `).join('')}
      </div>
    </section>

    <footer class="site-footer" role="contentinfo">
      <div class="footer-inner">
        <p class="footer-notice">© ToolLab · 별도의 회원가입이나 서버 데이터 저장 없이 브라우저에서 바로 이용할 수 있습니다.</p>
      </div>
    </footer>
  `;

  container.innerHTML = html;
})();