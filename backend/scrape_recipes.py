"""
Public Recipe Scraper & Normalizer -> SQLite3 (backend/recipes.db)

Crawls public recipe sitemaps from reliable websites that publish schema.org/Recipe
JSON-LD metadata, cleans/normalizes ingredients against backend/models/bahanku01.pt classes,
filters to recipes matching >= 2 model classes, and stores essential fields
including original source URL, preview image, course, cuisine, and rating.

Usage:
    python backend/scrape_recipes.py --target 800 --min-matches 2
    python backend/scrape_recipes.py --reindex
"""

from __future__ import annotations

import argparse
import asyncio
import html
import json
import os
import re
import sqlite3
import sys
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

import httpx

# Ensure sibling import works whether invoked from project root or backend/
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ingredient_normalizer import (
    YOLO_CLASSES,
    clean_ingredients_list,
    extract_matched_yolo_classes,
)

USER_AGENT = "BahanKuRecipeIndexer/2.0 (Educational Recipe Recommender)"
HEADERS = {
    "User-Agent": USER_AGENT,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}

# Public English-language Indonesian & Southeast Asian recipe sites exposing schema.org/Recipe JSON-LD
SEA_SITE_SITEMAPS: Dict[str, str] = {
    "dailycookingquest.com": "https://www.dailycookingquest.com/sitemap.xml",
    "whattocooktoday.com": "https://whattocooktoday.com/sitemap_index.xml",
    "rasamalaysia.com": "https://rasamalaysia.com/sitemap_index.xml",
    "hot-thai-kitchen.com": "https://hot-thai-kitchen.com/sitemap_index.xml",
    "hungryhuy.com": "https://www.hungryhuy.com/sitemap_index.xml",
    "vickypham.com": "https://vickypham.com/sitemap_index.xml",
}

GLOBAL_SITE_SITEMAPS: Dict[str, str] = {
    "recipetineats.com": "https://www.recipetineats.com/sitemap_index.xml",
    "budgetbytes.com": "https://www.budgetbytes.com/sitemap_index.xml",
    "bbcgoodfood.com": "https://www.bbcgoodfood.com/sitemap.xml",
    "thewoksoflife.com": "https://thewoksoflife.com/sitemap_index.xml",
    "rainbowplantlife.com": "https://rainbowplantlife.com/sitemap_index.xml",
}

SITE_CUISINE_FALLBACKS: Dict[str, str] = {
    "hot-thai-kitchen.com": "Thai",
    "hungryhuy.com": "Vietnamese",
}

# Keywords used to prioritize URLs likely containing bahanku01.pt ingredients & Indonesian/SEA dishes
PRIORITY_URL_KEYWORDS = (
    "tempeh",
    "tofu",
    "green-bean",
    "long-bean",
    "string-bean",
    "yardlong",
    "chicken",
    "beef",
    "pork",
    "shrimp",
    "fish",
    "mushroom",
    "eggplant",
    "spinach",
    "broccoli",
    "carrot",
    "cabbage",
    "shallot",
    "chili",
    "chilli",
    "tomato",
    "potato",
    "sweet-potato",
    "garlic",
    "egg",
    "ginger",
    "sambal",
    "rendang",
    "soto",
    "nasi",
    "gado",
    "mie",
    "laksa",
    "satay",
    "curry",
)

LD_JSON_RE = re.compile(
    r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
    re.IGNORECASE | re.DOTALL,
)
OG_IMAGE_RE = re.compile(
    r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']',
    re.IGNORECASE,
)
CANONICAL_RE = re.compile(
    r'<link[^>]+rel=["\']canonical["\'][^>]+href=["\']([^"\']+)["\']',
    re.IGNORECASE,
)
LOC_RE = re.compile(r"<loc>\s*(https?://[^<\s]+)\s*</loc>", re.IGNORECASE)
ISO_DURATION_RE = re.compile(
    r"^P(?:(?P<days>\d+)D)?(?:T(?:(?P<hours>\d+)H)?(?:(?P<minutes>\d+)M)?(?:(?P<seconds>\d+)S)?)?$",
    re.IGNORECASE,
)


def parse_iso_duration_minutes(raw: Any) -> Optional[int]:
    if not raw or not isinstance(raw, str):
        return None
    m = ISO_DURATION_RE.match(raw.strip())
    if not m:
        return None
    days = int(m.group("days") or 0)
    hours = int(m.group("hours") or 0)
    minutes = int(m.group("minutes") or 0)
    seconds = int(m.group("seconds") or 0)
    total = days * 1440 + hours * 60 + minutes + (1 if seconds >= 30 else 0)
    return total if 0 < total <= 1440 else None


def normalize_text_field(value: Any) -> Optional[str]:
    """Normalize schema.org string or list field (e.g. recipeCategory, recipeCuisine)."""
    if value is None:
        return None
    parts: List[str] = []
    if isinstance(value, str):
        parts = [p.strip() for p in value.split(",") if p.strip()]
    elif isinstance(value, list):
        for item in value:
            if isinstance(item, str):
                parts.extend(p.strip() for p in item.split(",") if p.strip())
    cleaned: List[str] = []
    seen = set()
    for p in parts:
        p_clean = html.unescape(p).strip()
        if not p_clean or p_clean.lower() in {"nan", "none", "null", "n/a"}:
            continue
        key = p_clean.lower()
        if key not in seen:
            seen.add(key)
            cleaned.append(p_clean)
    return ", ".join(cleaned[:3]) if cleaned else None


def extract_image_url(image_field: Any, page_html: str) -> Optional[str]:
    """Extract a clean https preview image URL from JSON-LD image or og:image."""
    candidates: List[str] = []
    if isinstance(image_field, str):
        candidates.append(image_field)
    elif isinstance(image_field, dict):
        if isinstance(image_field.get("url"), str):
            candidates.append(image_field["url"])
    elif isinstance(image_field, list):
        for item in image_field:
            if isinstance(item, str):
                candidates.append(item)
            elif isinstance(item, dict) and isinstance(item.get("url"), str):
                candidates.append(item["url"])

    for c in candidates:
        c = c.strip()
        if c.startswith("http://") or c.startswith("https://"):
            return c

    og_match = OG_IMAGE_RE.search(page_html)
    if og_match:
        url = html.unescape(og_match.group(1)).strip()
        if url.startswith("http://") or url.startswith("https://"):
            return url
    return None


def find_recipe_json_ld(page_html: str) -> Optional[Dict[str, Any]]:
    """Locate the first schema.org Recipe object in page JSON-LD blocks."""
    for block in LD_JSON_RE.findall(page_html):
        block = block.strip()
        if not block:
            continue
        try:
            data = json.loads(block)
        except json.JSONDecodeError:
            continue

        queue: List[Any] = [data]
        while queue:
            node = queue.pop(0)
            if isinstance(node, list):
                queue.extend(node)
            elif isinstance(node, dict):
                node_type = node.get("@type")
                is_recipe = False
                if isinstance(node_type, str) and node_type.lower() == "recipe":
                    is_recipe = True
                elif isinstance(node_type, list) and any(
                    isinstance(t, str) and t.lower() == "recipe" for t in node_type
                ):
                    is_recipe = True
                if is_recipe and node.get("name") and node.get("recipeIngredient"):
                    return node
                if "@graph" in node and isinstance(node["@graph"], list):
                    queue.extend(node["@graph"])
    return None


def parse_recipe_page(
    url: str, page_html: str, source_site: str, min_matches: int
) -> Optional[Dict[str, Any]]:
    """Parse and filter a single recipe HTML page against best.pt classes."""
    ld = find_recipe_json_ld(page_html)
    if not ld:
        return None

    name_raw = ld.get("name")
    if not isinstance(name_raw, str) or not name_raw.strip():
        return None
    recipe_name = html.unescape(name_raw).strip()

    raw_ings = ld.get("recipeIngredient")
    if not isinstance(raw_ings, list) or len(raw_ings) < 2:
        return None

    ingredients_clean = clean_ingredients_list(
        [str(x) for x in raw_ings if isinstance(x, str)]
    )
    if len(ingredients_clean) < 2:
        return None

    matched_classes = extract_matched_yolo_classes(ingredients_clean)
    if len(matched_classes) < min_matches:
        return None

    # Canonical source URL
    source_url = url
    if isinstance(ld.get("url"), str) and ld["url"].startswith("http"):
        source_url = ld["url"].strip()
    else:
        can_match = CANONICAL_RE.search(page_html)
        if can_match and can_match.group(1).startswith("http"):
            source_url = can_match.group(1).strip()

    course = normalize_text_field(ld.get("recipeCategory"))
    cuisine = normalize_text_field(ld.get("recipeCuisine")) or SITE_CUISINE_FALLBACKS.get(source_site)

    # Rating
    rating: Optional[float] = None
    rating_count: Optional[int] = None
    agg = ld.get("aggregateRating")
    if isinstance(agg, dict):
        try:
            rv = float(agg.get("ratingValue"))
            if 0 < rv <= 5.0:
                rating = round(rv, 2)
        except (TypeError, ValueError):
            pass
        for cnt_key in ("ratingCount", "reviewCount"):
            if agg.get(cnt_key) is not None:
                try:
                    rc = int(float(agg[cnt_key]))
                    if rc > 0:
                        rating_count = rc
                        break
                except (TypeError, ValueError):
                    pass

    # Time
    total_time = parse_iso_duration_minutes(ld.get("totalTime"))
    if total_time is None:
        prep = parse_iso_duration_minutes(ld.get("prepTime")) or 0
        cook = parse_iso_duration_minutes(ld.get("cookTime")) or 0
        if prep + cook > 0:
            total_time = prep + cook

    image_url = extract_image_url(ld.get("image"), page_html)

    return {
        "recipe_name": recipe_name,
        "source_url": source_url,
        "source_site": source_site,
        "course": course,
        "cuisine": cuisine,
        "rating": rating,
        "rating_count": rating_count,
        "total_time_minutes": total_time,
        "image_url": image_url,
        "ingredients_clean": ingredients_clean,
        "matched_classes": matched_classes,
    }


def _url_priority_score(url: str) -> Tuple[int, str]:
    """Prioritize URLs whose slug hits underrepresented or target YOLO classes."""
    low = url.lower()
    # Highest boost for tempeh / long beans so all 10 YOLO classes are well covered
    if "tempeh" in low:
        return (0, url)
    if any(k in low for k in ("long-bean", "yardlong", "green-bean", "string-bean")):
        return (1, url)
    if "tofu" in low or "shallot" in low:
        return (2, url)
    if any(k in low for k in PRIORITY_URL_KEYWORDS):
        return (3, url)
    return (4, url)


def _is_likely_recipe_url(site: str, url: str) -> bool:
    low = url.lower()
    if low.endswith((".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf", ".xml")):
        return False
    skip_segments = (
        "/category/",
        "/categories/",
        "/ingredients/",
        "/tag/",
        "/author/",
        "/page/",
        "/about",
        "/contact",
        "/privacy",
        "/terms",
        "/shop",
        "/cookbook",
        "/video",
        "/roundup",
        "/collection",
        "-collection",
        "/blog/",
    )
    if any(seg in low for seg in skip_segments):
        # Note: vickypham.com puts all recipe posts under /blog/<slug>/
        if site == "vickypham.com" and "/blog/" in low and not low.endswith("/blog/"):
            return True
        return False
    if site == "bbcgoodfood.com" and "/recipes/" not in low:
        return False
    if site == "dailycookingquest.com" and low.rstrip("/") in {
        "https://dailycookingquest.com",
        "https://www.dailycookingquest.com",
        "https://dailycookingquest.com/recipes.html",
        "https://www.dailycookingquest.com/recipes.html",
    }:
        return False
    return True


async def collect_candidate_urls(
    client: httpx.AsyncClient, per_site_cap: int, site_sitemaps: Dict[str, str]
) -> List[Tuple[str, str]]:
    """Fetch sitemaps from all configured sites and return prioritized (site, url) pairs."""
    candidates_by_site: Dict[str, List[str]] = {}

    for site, index_url in site_sitemaps.items():
        try:
            r = await client.get(index_url, timeout=15)
            if r.status_code != 200:
                print(f"[WARN] Sitemap failed ({r.status_code}): {index_url}", flush=True)
                continue

            xml_text = r.text
            site_urls: List[str] = []

            if "<sitemapindex" in xml_text.lower():
                sub_sitemaps = LOC_RE.findall(xml_text)
                if site == "bbcgoodfood.com":
                    sub_sitemaps = [s for s in sub_sitemaps if s.endswith("-recipe.xml")][:8]
                else:
                    sub_sitemaps = [
                        s for s in sub_sitemaps if "post-sitemap" in s or "recipe-sitemap" in s
                    ]

                for sm_url in sub_sitemaps:
                    try:
                        sm_resp = await client.get(sm_url, timeout=15)
                        if sm_resp.status_code != 200:
                            continue
                        urls = [
                            u for u in LOC_RE.findall(sm_resp.text)
                            if _is_likely_recipe_url(site, u)
                        ]
                        site_urls.extend(urls)
                    except Exception as e:
                        print(f"[WARN] Failed sub-sitemap {sm_url}: {e}", flush=True)
            else:
                # Single-file sitemap (e.g. dailycookingquest.com/sitemap.xml)
                site_urls = [
                    u for u in LOC_RE.findall(xml_text)
                    if _is_likely_recipe_url(site, u)
                ]

            unique_urls = list(dict.fromkeys(site_urls))
            unique_urls.sort(key=_url_priority_score)
            candidates_by_site[site] = unique_urls[:per_site_cap]
            print(
                f"[SITEMAP] {site}: collected {len(unique_urls)} URLs -> queued {len(candidates_by_site[site])}",
                flush=True,
            )
        except Exception as e:
            print(f"[WARN] Error reading sitemap for {site}: {e}", flush=True)

    # Interleave across sites so we get balanced diversity even before hitting target
    interleaved: List[Tuple[str, str]] = []
    max_len = max((len(v) for v in candidates_by_site.values()), default=0)
    sites = list(candidates_by_site.keys())
    for i in range(max_len):
        for s in sites:
            lst = candidates_by_site[s]
            if i < len(lst):
                interleaved.append((s, lst[i]))
    return interleaved


async def scrape_recipes(
    target_count: int, min_matches: int, concurrency: int, per_site_cap: int, preset: str = "sea"
) -> List[Dict[str, Any]]:
    site_sitemaps = SEA_SITE_SITEMAPS if preset == "sea" else GLOBAL_SITE_SITEMAPS
    limits = httpx.Limits(max_connections=concurrency + 4, max_keepalive_connections=concurrency)
    async with httpx.AsyncClient(
        headers=HEADERS, follow_redirects=True, limits=limits, timeout=15
    ) as client:
        queue = await collect_candidate_urls(client, per_site_cap=per_site_cap, site_sitemaps=site_sitemaps)
        if not queue:
            raise RuntimeError("No candidate recipe URLs discovered from sitemaps.")

        print(f"[SCRAPE] Total queued candidate URLs: {len(queue)} (target={target_count}, min_matches={min_matches})", flush=True)

        results: List[Dict[str, Any]] = []
        seen_urls = set()
        seen_names = set()
        sem = asyncio.Semaphore(concurrency)
        stop_event = asyncio.Event()
        lock = asyncio.Lock()
        fetched_count = 0

        async def worker(site: str, url: str) -> None:
            nonlocal fetched_count
            if stop_event.is_set():
                return
            async with sem:
                if stop_event.is_set():
                    return
                try:
                    resp = await client.get(url, timeout=8)
                    fetched_count += 1
                    if resp.status_code != 200:
                        return
                    parsed = parse_recipe_page(url, resp.text, site, min_matches=min_matches)
                    if not parsed:
                        return
                    async with lock:
                        if stop_event.is_set():
                            return
                        src_key = parsed["source_url"].rstrip("/").lower()
                        name_key = parsed["recipe_name"].lower()
                        if src_key in seen_urls or name_key in seen_names:
                            return
                        seen_urls.add(src_key)
                        seen_names.add(name_key)
                        results.append(parsed)
                        if len(results) % 50 == 0 or len(results) == target_count:
                            print(
                                f"[PROGRESS] Stored {len(results)}/{target_count} matching recipes (fetched {fetched_count})",
                                flush=True,
                            )
                        if len(results) >= target_count:
                            stop_event.set()
                except Exception:
                    return

        # Process in batches so we stop cleanly once target_count is reached
        batch_size = max(concurrency * 4, 40)
        for start in range(0, len(queue), batch_size):
            if stop_event.is_set():
                break
            batch = queue[start : start + batch_size]
            await asyncio.gather(*(worker(s, u) for s, u in batch))

        return results


def save_to_sqlite(recipes: List[Dict[str, Any]], db_path: str) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(db_path)), exist_ok=True)
    tmp_path = db_path + ".tmp"
    if os.path.exists(tmp_path):
        os.remove(tmp_path)

    conn = sqlite3.connect(tmp_path)
    cur = conn.cursor()
    cur.execute("PRAGMA foreign_keys = ON;")

    cur.execute(
        """
        CREATE TABLE recipes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipe_name TEXT NOT NULL,
            source_url TEXT NOT NULL UNIQUE,
            source_site TEXT NOT NULL,
            course TEXT,
            cuisine TEXT,
            rating REAL,
            rating_count INTEGER,
            total_time_minutes INTEGER,
            image_url TEXT,
            ingredients_clean TEXT NOT NULL,
            matched_classes TEXT NOT NULL,
            ingredient_count INTEGER NOT NULL,
            scraped_at TEXT NOT NULL
        )
        """
    )

    cur.execute(
        """
        CREATE TABLE recipe_ingredients (
            recipe_id INTEGER NOT NULL,
            ingredient TEXT NOT NULL,
            is_yolo_class INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (recipe_id, ingredient),
            FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
        )
        """
    )

    cur.execute("CREATE INDEX idx_recipes_name ON recipes(recipe_name)")
    cur.execute("CREATE INDEX idx_recipes_course ON recipes(course)")
    cur.execute("CREATE INDEX idx_recipes_cuisine ON recipes(cuisine)")
    cur.execute("CREATE INDEX idx_recipes_rating ON recipes(rating DESC)")
    cur.execute("CREATE INDEX idx_recipes_site ON recipes(source_site)")
    cur.execute("CREATE INDEX idx_ri_ingredient ON recipe_ingredients(ingredient)")

    now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
    yolo_set = set(YOLO_CLASSES)

    for rec in recipes:
        cur.execute(
            """
            INSERT INTO recipes (
                recipe_name, source_url, source_site, course, cuisine,
                rating, rating_count, total_time_minutes, image_url,
                ingredients_clean, matched_classes, ingredient_count, scraped_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                rec["recipe_name"],
                rec["source_url"],
                rec["source_site"],
                rec["course"],
                rec["cuisine"],
                rec["rating"],
                rec["rating_count"],
                rec["total_time_minutes"],
                rec["image_url"],
                json.dumps(rec["ingredients_clean"], ensure_ascii=False),
                json.dumps(rec["matched_classes"], ensure_ascii=False),
                len(rec["ingredients_clean"]),
                now_iso,
            ),
        )
        recipe_id = cur.lastrowid
        cur.executemany(
            "INSERT OR IGNORE INTO recipe_ingredients (recipe_id, ingredient, is_yolo_class) VALUES (?, ?, ?)",
            [
                (recipe_id, ing, 1 if ing in yolo_set else 0)
                for ing in rec["ingredients_clean"]
            ],
        )

    conn.commit()
    conn.close()

    # Atomically replace existing DB; if Windows file-lock prevents os.replace,
    # fall back to SQLite's online backup API into db_path.
    try:
        os.replace(tmp_path, db_path)
    except PermissionError:
        src = sqlite3.connect(tmp_path)
        dst = sqlite3.connect(db_path, timeout=15)
        try:
            src.backup(dst)
        finally:
            dst.close()
            src.close()
        try:
            os.remove(tmp_path)
        except OSError:
            pass


def print_summary(db_path: str) -> None:
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    total = cur.execute("SELECT COUNT(*) FROM recipes").fetchone()[0]
    with_rating = cur.execute("SELECT COUNT(*) FROM recipes WHERE rating IS NOT NULL").fetchone()[0]
    with_course = cur.execute("SELECT COUNT(*) FROM recipes WHERE course IS NOT NULL").fetchone()[0]
    with_cuisine = cur.execute("SELECT COUNT(*) FROM recipes WHERE cuisine IS NOT NULL").fetchone()[0]
    with_img = cur.execute("SELECT COUNT(*) FROM recipes WHERE image_url IS NOT NULL").fetchone()[0]
    by_site = cur.execute(
        "SELECT source_site, COUNT(*) FROM recipes GROUP BY source_site ORDER BY COUNT(*) DESC"
    ).fetchall()
    class_counts = cur.execute(
        """
        SELECT ingredient, COUNT(*)
        FROM recipe_ingredients
        WHERE is_yolo_class = 1
        GROUP BY ingredient
        ORDER BY COUNT(*) DESC
        """
    ).fetchall()
    conn.close()

    print("\n=== DATABASE SUMMARY ===")
    print(f"DB Path      : {db_path}")
    print(f"Total Recipes: {total}")
    print(f"With Course  : {with_course} ({with_course * 100 // max(total, 1)}%)")
    print(f"With Cuisine : {with_cuisine} ({with_cuisine * 100 // max(total, 1)}%)")
    print(f"With Rating  : {with_rating} ({with_rating * 100 // max(total, 1)}%)")
    print(f"With Image   : {with_img} ({with_img * 100 // max(total, 1)}%)")
    print("By Site      :", dict(by_site))
    print("YOLO Classes :", dict(class_counts))


def reindex_existing_db(db_path: str) -> None:
    """Re-normalize existing recipes in SQLite against current bahanku01.pt YOLO_CLASSES."""
    if not os.path.exists(db_path):
        raise FileNotFoundError(f"Database not found: {db_path}")

    conn = sqlite3.connect(db_path)
    rows = conn.execute(
        """
        SELECT
            recipe_name, source_url, source_site, course, cuisine,
            rating, rating_count, total_time_minutes, image_url,
            ingredients_clean
        FROM recipes
        ORDER BY id
        """
    ).fetchall()
    conn.close()

    reindexed: List[Dict[str, Any]] = []
    for row in rows:
        (
            recipe_name,
            source_url,
            source_site,
            course,
            cuisine,
            rating,
            rating_count,
            total_time,
            image_url,
            ings_json,
        ) = row
        try:
            raw_ings = json.loads(ings_json) if ings_json else []
        except Exception:
            raw_ings = [x.strip() for x in (ings_json or "").split(",") if x.strip()]

        updated_ings = clean_ingredients_list([str(x) for x in raw_ings])
        if not updated_ings:
            continue
        matched_classes = extract_matched_yolo_classes(updated_ings)
        reindexed.append(
            {
                "recipe_name": recipe_name,
                "source_url": source_url,
                "source_site": source_site,
                "course": course,
                "cuisine": cuisine,
                "rating": rating,
                "rating_count": rating_count,
                "total_time_minutes": total_time,
                "image_url": image_url,
                "ingredients_clean": updated_ings,
                "matched_classes": matched_classes,
            }
        )

    save_to_sqlite(reindexed, db_path)
    print(f"[REINDEX] Re-indexed {len(reindexed)} recipes against {len(YOLO_CLASSES)} classes.")


def main() -> None:
    default_db = os.path.join(os.path.dirname(os.path.abspath(__file__)), "recipes.db")
    parser = argparse.ArgumentParser(description="Scrape public recipes into SQLite3.")
    parser.add_argument("--output", default=default_db, help="Output SQLite DB path")
    parser.add_argument("--preset", choices=("sea", "global"), default="sea", help="Recipe source preset")
    parser.add_argument("--target", type=int, default=600, help="Target number of recipes to store")
    parser.add_argument("--min-matches", type=int, default=2, help="Min bahanku01.pt classes per recipe")
    parser.add_argument("--concurrency", type=int, default=16, help="Concurrent HTTP requests")
    parser.add_argument("--per-site-cap", type=int, default=400, help="Max candidate URLs queued per site")
    parser.add_argument(
        "--reindex",
        action="store_true",
        help="Re-normalize existing recipes in --output against current bahanku01.pt classes without scraping",
    )
    args = parser.parse_args()

    if args.reindex:
        reindex_existing_db(args.output)
        print_summary(args.output)
        return

    t0 = time.time()
    recipes = asyncio.run(
        scrape_recipes(
            target_count=args.target,
            min_matches=args.min_matches,
            concurrency=args.concurrency,
            per_site_cap=args.per_site_cap,
            preset=args.preset,
        )
    )
    if not recipes:
        raise RuntimeError("No matching recipes were scraped.")

    save_to_sqlite(recipes, args.output)
    print(f"\n[DONE] Saved {len(recipes)} recipes in {time.time() - t0:.1f}s")
    print_summary(args.output)


if __name__ == "__main__":
    main()
