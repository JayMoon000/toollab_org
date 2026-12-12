// File: js/related-tools.js
// Action: ToolLab 검증된 툴 완전 무작위(Random) 추천 렌더링

(function () {
  const ALL_TOOLS = [
    {
      id: "loan-compound-calc",
      name: "Loan & Compound Engine",
      category: "Finance",
      tagColor: "text-blue-400",
      desc: "Simulate amortization schedules and compound interest growth.",
      url: "/ko/tools/loan-compound-calc.html"
    },
    {
      id: "percentage-calc",
      name: "Percentage & Margin",
      category: "Finance",
      tagColor: "text-blue-400",
      desc: "Calculate proportion, percentage changes, and retail profit margins.",
      url: "/ko/tools/percentage-calc.html"
    },
    {
      id: "word-counter",
      name: "Word & Character Counter",
      category: "Productivity",
      tagColor: "text-emerald-400",
      desc: "Real-time word, character, byte count and reading duration.",
      url: "/ko/tools/word-counter.html"
    },
    {
      id: "unit-converter",
      name: "Universal Unit Converter",
      category: "Utility",
      tagColor: "text-amber-400",
      desc: "Length, mass, area, temperature, and volume conversions.",
      url: "/ko/tools/unit-converter.html"
    },
    {
      id: "dday-calculator",
      name: "D-Day & Working Days",
      category: "Productivity",
      tagColor: "text-emerald-400",
      desc: "Countdowns and business working day schedules without weekends.",
      url: "/ko/tools/dday-calculator.html"
    },
    {
      id: "qr-generator",
      name: "Vector QR Code Generator",
      category: "Utility",
      tagColor: "text-amber-400",
      desc: "Generate clean QR codes for links, Wi-Fi, and text.",
      url: "/ko/tools/qr-generator.html"
    },
    {
      id: "json-formatter",
      name: "JSON Formatter & Validator",
      category: "Developer",
      tagColor: "text-indigo-400",
      desc: "Beautify, inspect, and validate JSON payloads with syntax highlighting.",
      url: "/ko/tools/json-formatter.html"
    },
    {
      id: "text-formatter",
      name: "Text Formatter & Slugifier",
      category: "Developer",
      tagColor: "text-indigo-400",
      desc: "Case conversions, line sorting, and clean URL slug generation.",
      url: "/ko/tools/text-formatter.html"
    },
    {
      id: "image-compressor",
      name: "Image Compressor & WebP",
      category: "Media",
      tagColor: "text-purple-400",
      desc: "Compress JPG, PNG, and WebP images locally via HTML5 Canvas.",
      url: "/ko/tools/image-compressor.html"
    }
  ];

  // 현재 실행 중인 페이지 파일명 추출
  const currentPath = window.location.pathname;
  const currentFile = currentPath.split("/").pop().replace(".html", "");

  // 1. 현재 툴을 제외한 후보군 도출
  let candidates = ALL_TOOLS.filter(t => t.id !== currentFile);

  // 2. Fisher-Yates 셔플 알고리즘으로 무작위 섞기
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  // 3. 무작위로 섞인 목록에서 앞 3개 선택
  const selectedTools = candidates.slice(0, 3);

  // 4. HTML 렌더링
  const container = document.createElement("section");
  container.className = "tl-related-section";
  container.innerHTML = `
    <div class="tl-related-head">
      <h2 class="tl-related-title">
        <span class="tl-related-dot" aria-hidden="true"></span>
        <span>함께 쓰면 유용한 추천 도구</span>
      </h2>
      <a href="/ko" class="tl-related-all">전체 도구 보기 →</a>
    </div>
    <div class="tl-related-grid">
      ${selectedTools.map(t => `
        <a href="${t.url}" class="tl-related-card">
          <div class="tl-related-card-top">
            <span class="tl-related-tag">${t.category}</span>
            <span class="tl-related-arrow" aria-hidden="true">→</span>
          </div>
          <div class="tl-related-name">${t.name}</div>
          <p class="tl-related-desc">${t.desc}</p>
        </a>
      `).join("")}
    </div>
  `;

  // footer 바로 앞에 삽입
  const footer = document.querySelector("footer");
  if (footer && footer.parentNode) {
    footer.parentNode.insertBefore(container, footer);
  } else {
    document.body.appendChild(container);
  }
})();