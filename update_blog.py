# D:\Gemini_Files\ToolLab.org\update_blog.py
import os
import re
from pathlib import Path
from bs4 import BeautifulSoup

BASE_DIR = Path(r"D:\Gemini_Files\ToolLab.org")
POSTS_DIR = BASE_DIR / "ko" / "blog" / "posts"
INDEX_PATH = BASE_DIR / "ko" / "blog" / "index.html"
SITEMAP_PATH = BASE_DIR / "sitemap.xml"
SITE_URL = "https://toollab.org"


def parse_post(html_path: Path) -> dict:
    soup = BeautifulSoup(html_path.read_text(encoding="utf-8"), "html.parser")
    slug = html_path.stem

    h1 = soup.find("h1")
    title = h1.get_text(strip=True) if h1 else slug

    meta_desc = soup.find("meta", attrs={"name": "description"})
    desc = meta_desc["content"].strip() if meta_desc and meta_desc.get("content") else ""

    time_tag = soup.find("time")
    date_str = (
        time_tag["datetime"].strip()
        if time_tag and time_tag.get("datetime")
        else (time_tag.get_text(strip=True) if time_tag else "2026-12-01")
    )

    pill = soup.find(class_="track-pill")
    track_label = pill.get_text(strip=True) if pill else "1인 개발 생존 노트"
    track_classes = pill.get("class", []) if pill else []
    track_type = "finance" if "track-finance" in track_classes else "dev"

    return {
        "slug": slug,
        "url": f"/ko/blog/{slug}",
        "title": title,
        "desc": desc,
        "date": date_str,
        "track_type": track_type,
        "track_class": f"track-{track_type}",
        "track_label": track_label,
    }


def update_index_html(posts: list[dict]) -> None:
    if not INDEX_PATH.exists():
        print(f"[건너뜀] {INDEX_PATH} 파일을 찾을 수 없습니다.")
        return

    raw_html = INDEX_PATH.read_text(encoding="utf-8")
    soup = BeautifulSoup(raw_html, "html.parser")

    # 기존 /ko/blog/<slug> 링크를 포함한 첫 번째 카드 요소를 템플릿으로 추출
    sample_link = soup.find("a", href=re.compile(r"^/ko/blog/[a-z0-9-]+$"))
    if not sample_link:
        print("[오류] index.html에서 기존 포스팅 카드 구조를 찾지 못했습니다.")
        return

    card_template = sample_link
    while card_template.parent and card_template.parent.name not in ("main", "section", "div", "ul", "body"):
        card_template = card_template.parent
    # 링크 자체가 카드(<a class="post-card">)인 경우와 래퍼(<article class="post-card">)인 경우 모두 처리
    if sample_link.name == "a" and sample_link.find(["h2", "h3", "h4"]):
        card_template = sample_link
    elif sample_link.parent and sample_link.parent.find(["h2", "h3", "h4"]):
        card_template = sample_link.parent

    container = card_template.parent
    template_str = str(card_template)

    # 컨테이너 내 기존 포스트 카드 제거
    for existing in list(container.find_all(recursive=False)):
        if existing.find("a", href=re.compile(r"^/ko/blog/[a-z0-9-]+$")) or (
            existing.name == "a" and re.match(r"^/ko/blog/[a-z0-9-]+$", existing.get("href", ""))
        ):
            existing.decompose()

    # 최신순으로 카드 재생성 및 삽입
    for post in posts:
        card_soup = BeautifulSoup(template_str, "html.parser")
        root = card_soup.find()

        if root.has_attr("data-track"):
            root["data-track"] = post["track_type"]
        if root.has_attr("data-category"):
            root["data-category"] = post["track_type"]

        for a in card_soup.find_all("a", href=re.compile(r"^/ko/blog/")):
            a["href"] = post["url"]
        if root.name == "a":
            root["href"] = post["url"]

        pill = card_soup.find(class_="track-pill")
        if pill:
            pill["class"] = ["track-pill", post["track_class"]]
            pill.string = post["track_label"]

        t_tag = card_soup.find("time")
        if t_tag:
            if t_tag.has_attr("datetime"):
                t_tag["datetime"] = post["date"]
            t_tag.string = post["date"]

        heading = card_soup.find(["h2", "h3", "h4"])
        if heading:
            heading.string = post["title"]

        p_tag = card_soup.find("p")
        if p_tag:
            p_tag.string = post["desc"]

        container.append(root)

    # 카테고리 필터 버튼 숫자 갱신 (있는 경우)
    total_cnt = len(posts)
    fin_cnt = sum(1 for p in posts if p["track_type"] == "finance")
    dev_cnt = sum(1 for p in posts if p["track_type"] == "dev")

    for btn in soup.find_all(["button", "a"]):
        txt = btn.get_text(strip=True)
        if re.match(r"^전체(\s*보기)?\s*\(\d+\)$", txt):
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