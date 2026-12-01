# D:\Gemini_Files\ToolLab.org\update_blog.py
import html
import re
from pathlib import Path
from bs4 import BeautifulSoup, NavigableString

BASE_DIR = Path(r"D:\Gemini_Files\ToolLab.org")
POSTS_DIR = BASE_DIR / "ko" / "blog" / "posts"
INDEX_PATH = BASE_DIR / "ko" / "blog" / "index.html"
SITEMAP_PATH = BASE_DIR / "sitemap.xml"
SITE_URL = "https://toollab.org"


def _clean_text(text: str) -> str:
    return " ".join(text.split()).strip()


def _resolve_tool_label(soup: BeautifulSoup, track_type: str) -> str:
    cta = soup.find("a", class_="tool-cta-btn")
    href = (cta.get("href") or "").strip() if cta else ""
    if href.startswith("/calc-toolkit"):
        return "금융계산기 · ETF"
    if href.startswith("/etf"):
        return "ETF"
    if href.startswith("/market"):
        return "오일장 지도"
    if href.startswith("/arcade"):
        return "아케이드"
    if href.startswith("/ko"):
        return "ToolLab"
    return "ETF" if track_type == "finance" else "ToolLab"


def parse_post(html_path: Path) -> dict:
    soup = BeautifulSoup(html_path.read_text(encoding="utf-8"), "html.parser")
    slug = html_path.stem

    # 1. <head> 내 <meta name="description">만 정확히 추출
    head = soup.find("head") or soup
    meta_desc = head.find("meta", attrs={"name": "description"})
    desc = _clean_text(meta_desc["content"]) if meta_desc and meta_desc.get("content") else ""

    # 2. 연동 툴 라벨 추출 (본문 CTA 링크 기준)
    # 목차(.toc-box / .toc-list) 등 본문 내비게이션 요소는 메타데이터 파싱에서 완전히 제외
    for toc_el in soup.select(".toc-box, .toc-list"):
        toc_el.decompose()

    # 3. 아티클 헤더 영역을 우선 스코프로 하여 <h1>, <time>, .track-pill만 정확히 추출
    header_scope = soup.find("header", class_="article-header") or soup

    h1 = header_scope.find("h1") or soup.find("h1")
    title = _clean_text(h1.get_text(" ", strip=True)) if h1 else slug

    time_tag = header_scope.find("time") or soup.find("time")
    if time_tag and time_tag.get("datetime"):
        date_str = _clean_text(time_tag["datetime"])
    elif time_tag:
        date_str = _clean_text(time_tag.get_text(" ", strip=True))
    else:
        date_str = "2026-12-01"

    pill = header_scope.find(class_="track-pill") or soup.find(class_="track-pill")
    track_label = _clean_text(pill.get_text(" ", strip=True)) if pill else "1인 개발 생존 노트"
    track_classes = pill.get("class", []) if pill else []
    track_type = "finance" if "track-finance" in track_classes else "dev"

    tool_label = _resolve_tool_label(soup, track_type)

    return {
        "slug": slug,
        "url": f"/ko/blog/{slug}",
        "title": title,
        "desc": desc,
        "date": date_str,
        "track_type": track_type,
        "track_class": f"track-{track_type}",
        "track_label": track_label,
        "tool_label": tool_label,
    }


def render_post_card(post: dict) -> str:
    track_type = html.escape(post["track_type"], quote=True)
    track_class = html.escape(post["track_class"], quote=True)
    track_label = html.escape(post["track_label"])
    date_str = html.escape(post["date"])
    url = html.escape(post["url"], quote=True)
    title = html.escape(post["title"])
    desc = html.escape(post["desc"])
    tool_label = html.escape(post["tool_label"])

    return (
        f'<article class="post-card" data-track="{track_type}">\n'
        f"<div>\n"
        f'<div class="post-meta-top">\n'
        f'<span class="track-pill {track_class}">{track_label}</span>\n'
        f'<span class="post-date">{date_str}</span>\n'
        f"</div>\n"
        f'<h2><a href="{url}">{title}</a></h2>\n'
        f"<p>{desc}</p>\n"
        f"</div>\n"
        f'<div class="post-card-footer">\n'
        f'<span class="tool-tag">연동: {tool_label}</span>\n'
        f'<a href="{url}">글 읽기 →</a>\n'
        f"</div>\n"
        f"</article>"
    )


def update_index_html(posts: list[dict]) -> None:
    if not INDEX_PATH.exists():
        print(f"[건너뜀] {INDEX_PATH} 파일을 찾을 수 없습니다.")
        return

    raw_html = INDEX_PATH.read_text(encoding="utf-8")
    soup = BeautifulSoup(raw_html, "html.parser")

    post_grid = soup.find("section", class_="post-grid")
    if not post_grid:
        print('[오류] index.html에서 <section class="post-grid"> 컨테이너를 찾지 못했습니다.')
        return

    # 카드 컨테이너 내부를 완전히 비운 뒤 전체 카드를 처음부터 깔끔하게 렌더링
    post_grid.clear()
    post_grid.append(NavigableString("\n"))

    for post in posts:
        card_fragment = BeautifulSoup(render_post_card(post), "html.parser")
        card_el = card_fragment.find("article", class_="post-card")
        post_grid.append(card_el)
        post_grid.append(NavigableString("\n"))

    # 카테고리 필터 버튼 숫자 갱신
    total_cnt = len(posts)
    fin_cnt = sum(1 for p in posts if p["track_type"] == "finance")
    dev_cnt = sum(1 for p in posts if p["track_type"] == "dev")

    for btn in soup.find_all(["button", "a"]):
        txt = _clean_text(btn.get_text(" ", strip=True))
        if btn.get("data-track") == "all" and re.search(r"\(\d+\)", txt):
            btn.string = re.sub(r"\(\d+\)", f"({total_cnt})", txt)
        elif re.match(r"^전체(\s*(글|보기))?\s*\(\d+\)$", txt):
            btn.string = re.sub(r"\(\d+\)", f"({total_cnt})", txt)
        elif re.match(r"^금융·경제 원리\s*\(\d+\)$", txt):
            btn.string = f"금융·경제 원리 ({fin_cnt})"
        elif re.match(r"^1인 개발 생존 노트\s*\(\d+\)$", txt):
            btn.string = f"1인 개발 생존 노트 ({dev_cnt})"

    INDEX_PATH.write_text(str(soup), encoding="utf-8")
    print(f"[완료] index.html 업데이트 완료 (총 {total_cnt}편: 금융 {fin_cnt}편 / 개발 {dev_cnt}편)")


def update_sitemap_xml(posts: list[dict]) -> None:
    if not SITEMAP_PATH.exists():
        print(f"[건너뜀] {SITEMAP_PATH} 파일을 찾을 수 없습니다.")
        return

    xml_text = SITEMAP_PATH.read_text(encoding="utf-8")
    latest_date = posts[0]["date"] if posts else "2026-12-01"

    # 기존 개별 블로그 포스트 <url> 블록 제거
    xml_text = re.sub(
        r"\s*<url>\s*<loc>https://toollab\.org/ko/blog/[a-z0-9-]+</loc>.*?</url>",
        "",
        xml_text,
        flags=re.DOTALL,
    )

    # /ko/blog 허브 페이지 lastmod 최신화
    xml_text = re.sub(
        r"(<loc>https://toollab\.org/ko/blog</loc>\s*<lastmod>)[^<]+(</lastmod>)",
        rf"\g<1>{latest_date}\g<2>",
        xml_text,
    )

    blog_entries = "\n".join(
        f"""  <url>
    <loc>{SITE_URL}/ko/blog/{p['slug']}</loc>
    <lastmod>{p['date']}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>"""
        for p in posts
    )

    xml_text = xml_text.replace("</urlset>", f"{blog_entries}\n</urlset>")
    SITEMAP_PATH.write_text(xml_text, encoding="utf-8")
    print(f"[완료] sitemap.xml 업데이트 완료 ({len(posts)}개 포스트 URL 동기화)")


def main() -> None:
    html_files = sorted(POSTS_DIR.glob("*.html"))
    posts = [parse_post(f) for f in html_files]
    # 발행일 내림차순, 같은 날짜는 슬러그 오름차순 정렬
    posts.sort(key=lambda x: x["slug"])
    posts.sort(key=lambda x: x["date"], reverse=True)

    update_index_html(posts)
    update_sitemap_xml(posts)


if __name__ == "__main__":
    main()
