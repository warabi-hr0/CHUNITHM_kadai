import json
import re
import time
from pathlib import Path
from urllib.parse import quote, urljoin

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent
SONGS_JSON = ROOT / "songs.json"
THUMB_DIR = ROOT / "sambnail"

WIKI_BASE = "https://wikiwiki.jp/chunithmwiki/"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (thumbnail downloader for personal rhythm-game task list)"
}

def find_jacket_url(page_html, page_url):
    soup = BeautifulSoup(page_html, "html.parser")

    # wikiwikiではジャケット画像が本文先頭付近に出ることが多い。
    # alt/title/src によく出る除外ワードを避けながら、最初の有力画像を拾う。
    candidates = []
    for img in soup.find_all("img"):
        src = img.get("src") or img.get("data-src") or ""
        alt = img.get("alt") or ""
        title = img.get("title") or ""

        text = " ".join([src, alt, title])
        if not src:
            continue

        if any(skip in text for skip in ["Header", "VERSEHeader", "Menu", "logo", "favicon"]):
            continue

        if "cdn.wikiwiki.jp" in src or "/::ref/" in src or "%3A%3Aref" in src:
            candidates.append(urljoin(page_url, src))

    if not candidates:
        # 画像リンクが a タグとして出る場合の保険
        for a in soup.find_all("a"):
            href = a.get("href") or ""
            label = a.get_text(" ", strip=True)
            if "Image:" in label and not any(skip in label for skip in ["Header", "VERSEHeader"]):
                candidates.append(urljoin(page_url, href))

    if not candidates:
        return None

    return candidates[0]

def normalize_image_url(url):
    # wikiwikiの画像は .webp 付きURLになっていることが多い。
    # そのまま使うのが最も安定。
    return url

def download_image(song):
    page_title = song.get("wikiPageTitle") or song["scoreTitle"]
    page_url = WIKI_BASE + quote(page_title, safe="")
    out_path = THUMB_DIR / f"{song['id']}.webp"

    print(f"取得中: {song['scoreTitle']} -> {page_url}")

    response = requests.get(page_url, headers=HEADERS, timeout=20)
    response.raise_for_status()

    image_url = find_jacket_url(response.text, page_url)
    if not image_url:
        print(f"  × ジャケット画像を見つけられませんでした: {song['scoreTitle']}")
        return False

    image_url = normalize_image_url(image_url)
    image_response = requests.get(image_url, headers=HEADERS, timeout=20)
    image_response.raise_for_status()

    content_type = image_response.headers.get("content-type", "")
    if not content_type.startswith("image/"):
        print(f"  × 画像ではないレスポンスでした: {content_type}")
        return False

    out_path.write_bytes(image_response.content)
    print(f"  ○ 保存完了: {out_path.relative_to(ROOT)}")
    return True

def main():
    THUMB_DIR.mkdir(exist_ok=True)

    data = json.loads(SONGS_JSON.read_text(encoding="utf-8"))

    ok = 0
    ng = 0

    for song in data["songs"]:
        try:
            if download_image(song):
                ok += 1
            else:
                ng += 1
        except Exception as error:
            ng += 1
            print(f"  × エラー: {song['scoreTitle']} / {error}")

        time.sleep(0.5)

    SONGS_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

    print()
    print(f"完了: 成功 {ok}件 / 失敗 {ng}件")
    print("失敗した曲がある場合は、songs.json の wikiPageTitle を実際のWikiページ名に直して再実行してください。")

if __name__ == "__main__":
    main()
