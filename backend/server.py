"""
MASAKU DEMO - Backend API Server
YOLOv8 Real Ingredient Detection & SQLite3 Recipe Recommendation
"""

import os
import io
import re
import json
import math
import time
import base64
import socket
import sqlite3
import subprocess
from collections import Counter
from typing import Any, Dict, List, Optional
from PIL import Image

from fastapi import FastAPI, File, UploadFile, Form, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from starlette.staticfiles import StaticFiles
from pydantic import BaseModel
from ultralytics import YOLO

from ingredient_normalizer import (
    CLASS_TRANSLATIONS,
    YOLO_CLASSES,
    normalize_user_ingredient,
)

# Inisialisasi FastAPI
app = FastAPI(
    title="Masaku AI Engine",
    description="Backend API untuk Deteksi Bahan Makanan YOLOv8 dan Rekomendasi Resep SQLite3",
    version="2.0.0",
)

# Aktifkan CORS agar frontend (React / HP / Localhost / IP lokal / Cloudflare Tunnel) dapat mengakses API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Direktori aset backend & frontend
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(BASE_DIR)
DIST_DIR = os.path.join(PROJECT_DIR, "dist")
MODELS_DIR = os.path.join(BASE_DIR, "models")
MODEL_PATH = os.environ.get("BAHANKU_MODEL_PATH", os.path.join(MODELS_DIR, "bahanku01.pt"))
MODEL_NAME = os.path.basename(MODEL_PATH)
DB_PATH = os.path.join(BASE_DIR, "recipes.db")
CLOUDFLARED_BIN = os.path.join(BASE_DIR, "cloudflared.exe")

PANTRY_STAPLES = {
    "salt",
    "black pepper",
    "white pepper",
    "cooking oil",
    "olive oil",
    "water",
    "sugar",
}

# Muat model YOLO
print(f"[INFO] Memuat model YOLO dari: {MODEL_PATH}")
if os.path.exists(MODEL_PATH):
    model = YOLO(MODEL_PATH)
    model_class_names = set(model.names.values()) if isinstance(model.names, dict) else set()
    print(f"[INFO] Model berhasil dimuat! Total kelas: {len(model.names)}")
    if model_class_names != set(YOLO_CLASSES):
        missing = set(YOLO_CLASSES) - model_class_names
        extra = model_class_names - set(YOLO_CLASSES)
        print(f"[WARNING] Ketidaksesuaian kelas model vs YOLO_CLASSES (missing={missing}, extra={extra})")
else:
    print(f"[WARNING] File model tidak ditemukan di {MODEL_PATH}.")
    model = None


# In-memory cache for SQLite recipes + TF-IDF index (auto-reloads when recipes.db mtime changes)
_corpus_cache: Dict[str, Any] = {
    "mtime": None,
    "recipes": [],
    "idf": {},
    "vectors": [],
    "norms": [],
    "courses": [],
    "cuisines": [],
}


def _load_recipe_corpus() -> Dict[str, Any]:
    if not os.path.exists(DB_PATH):
        raise HTTPException(status_code=500, detail="Database resep tidak ditemukan.")

    mtime = os.path.getmtime(DB_PATH)
    if _corpus_cache["mtime"] == mtime and _corpus_cache["recipes"]:
        return _corpus_cache

    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT
            id, recipe_name, source_url, source_site,
            course, cuisine, rating, rating_count,
            total_time_minutes, image_url,
            ingredients_clean, matched_classes
        FROM recipes
        """
    )
    rows = cursor.fetchall()
    conn.close()

    recipes: List[Dict[str, Any]] = []
    doc_freq: Counter = Counter()
    course_set = set()
    cuisine_set = set()

    for r in rows:
        (
            rid,
            name,
            source_url,
            source_site,
            course,
            cuisine,
            rating,
            rating_count,
            time_min,
            image_url,
            ings_json,
            matched_json,
        ) = r
        try:
            ings = json.loads(ings_json) if ings_json else []
        except Exception:
            ings = [x.strip() for x in (ings_json or "").split(",") if x.strip()]
        try:
            matched_classes = json.loads(matched_json) if matched_json else []
        except Exception:
            matched_classes = []

        if not ings:
            continue

        if course:
            for part in course.split(","):
                p = part.strip()
                if p:
                    course_set.add(p)
        if cuisine:
            for part in cuisine.split(","):
                p = part.strip()
                if p:
                    cuisine_set.add(p)

        for term in set(ings):
            doc_freq[term] += 1

        recipes.append(
            {
                "id": rid,
                "name": name,
                "source_url": source_url,
                "source_site": source_site,
                "course": course,
                "cuisine": cuisine,
                "rating": rating,
                "rating_count": rating_count,
                "time_minutes": time_min,
                "image_url": image_url,
                "ingredients": ings,
                "ingredient_set": set(ings),
                "matched_yolo_classes": matched_classes,
            }
        )

    doc_count = len(recipes)
    idf: Dict[str, float] = {
        term: math.log((doc_count + 1) / (df + 1)) + 1.0
        for term, df in doc_freq.items()
    }

    vectors: List[Dict[str, float]] = []
    norms: List[float] = []
    for rec in recipes:
        ings = rec["ingredients"]
        tf_counts = Counter(ings)
        n_ings = max(len(ings), 1)
        vec = {
            term: (cnt / n_ings) * idf.get(term, 1.0)
            for term, cnt in tf_counts.items()
        }
        norm = math.sqrt(sum(v * v for v in vec.values()))
        vectors.append(vec)
        norms.append(norm)

    _corpus_cache.update(
        {
            "mtime": mtime,
            "recipes": recipes,
            "idf": idf,
            "vectors": vectors,
            "norms": norms,
            "courses": sorted(course_set),
            "cuisines": sorted(cuisine_set),
        }
    )
    return _corpus_cache


def get_local_ip() -> str:
    """Mendapatkan alamat IP lokal komputer ini di jaringan Wi-Fi/LAN."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


@app.get("/api/health")
def health_check():
    db_available = os.path.exists(DB_PATH)
    recipe_count = 0
    if db_available:
        try:
            conn = sqlite3.connect(DB_PATH)
            recipe_count = conn.execute("SELECT COUNT(*) FROM recipes").fetchone()[0]
            conn.close()
        except Exception:
            recipe_count = 0

    return {
        "status": "ok",
        "model_loaded": model is not None,
        "model_name": MODEL_NAME,
        "class_count": len(model.names) if model else len(YOLO_CLASSES),
        "classes": model.names if model else {},
        "yolo_classes": list(YOLO_CLASSES),
        "class_translations": CLASS_TRANSLATIONS,
        "db_available": db_available,
        "recipe_count": recipe_count,
        "local_ip": get_local_ip(),
    }


@app.get("/api/recipes/meta")
def recipes_meta():
    corpus = _load_recipe_corpus()
    return {
        "total_recipes": len(corpus["recipes"]),
        "courses": corpus["courses"],
        "cuisines": corpus["cuisines"],
        "model_name": MODEL_NAME,
        "yolo_classes": list(YOLO_CLASSES),
        "class_translations": CLASS_TRANSLATIONS,
    }


@app.get("/api/recipes")
def list_recipes(
    q: Optional[str] = None,
    course: Optional[str] = None,
    cuisine: Optional[str] = None,
    yolo_class: Optional[str] = None,
    limit: int = 36,
    offset: int = 0,
):
    """Browse cleaned recipes directly from SQLite recipes.db."""
    corpus = _load_recipe_corpus()
    items = corpus["recipes"]

    q_low = q.strip().lower() if q else None
    course_low = course.strip().lower() if course else None
    cuisine_low = cuisine.strip().lower() if cuisine else None
    yolo_low = normalize_user_ingredient(yolo_class) if yolo_class else None

    filtered = []
    for rec in items:
        if q_low:
            hay = f"{rec['name']} {' '.join(rec['ingredients'])} {rec['course'] or ''} {rec['cuisine'] or ''}".lower()
            if q_low not in hay:
                continue
        if course_low and course_low != "all":
            if course_low not in (rec["course"] or "").lower():
                continue
        if cuisine_low and cuisine_low != "all":
            if cuisine_low not in (rec["cuisine"] or "").lower():
                continue
        if yolo_low:
            if yolo_low not in rec["matched_yolo_classes"]:
                continue
        filtered.append(rec)

    filtered.sort(key=lambda r: (r["rating"] or 0.0, r["rating_count"] or 0), reverse=True)
    safe_limit = max(1, min(limit, 100))
    safe_offset = max(0, offset)
    page = filtered[safe_offset : safe_offset + safe_limit]

    results = [
        {
            "id": rec["id"],
            "name": rec["name"],
            "source_url": rec["source_url"],
            "source_site": rec["source_site"],
            "course": rec["course"],
            "cuisine": rec["cuisine"],
            "rating": rec["rating"],
            "rating_count": rec["rating_count"],
            "time_minutes": rec["time_minutes"],
            "image_url": rec["image_url"],
            "matched_yolo_classes": rec["matched_yolo_classes"],
            "matched_ingredients": rec["matched_yolo_classes"],
            "missing_ingredients": [
                ing for ing in rec["ingredients"] if ing not in rec["matched_yolo_classes"]
            ],
            "all_ingredients": rec["ingredients"],
            "matched_count": len(rec["matched_yolo_classes"]),
            "total_required": len(rec["ingredients"]),
            "match_score": 100,
        }
        for rec in page
    ]

    return {
        "results": results,
        "total": len(filtered),
        "limit": safe_limit,
        "offset": safe_offset,
    }


class DetectJsonRequest(BaseModel):
    image_base64: str
    conf: Optional[float] = 0.25


@app.post("/api/detect")
async def detect_ingredients(
    request: Request,
    file: Optional[UploadFile] = File(None),
    image_base64: Optional[str] = Form(None),
    conf: Optional[float] = Form(0.25),
):
    """
    Mendeteksi bahan makanan dari gambar yang diupload atau dari base64 string (kamera HP/web).
    Bisa menerima JSON payload atau multipart/form-data.
    """
    if model is None:
        raise HTTPException(status_code=500, detail="Model YOLO belum dimuat di server.")

    image = None
    confidence_thresh = conf if conf is not None else 0.25

    content_type = request.headers.get("content-type", "")
    if "application/json" in content_type:
        try:
            body = await request.json()
            raw_b64 = body.get("image_base64") or body.get("image") or ""
            if body.get("conf") is not None:
                confidence_thresh = float(body.get("conf"))
            if "," in raw_b64:
                raw_b64 = raw_b64.split(",", 1)[1]
            image_bytes = base64.b64decode(raw_b64)
            image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid JSON image payload: {str(e)}")
    else:
        try:
            if file is not None:
                contents = await file.read()
                image = Image.open(io.BytesIO(contents)).convert("RGB")
            elif image_base64:
                raw_b64 = image_base64
                if "," in raw_b64:
                    raw_b64 = raw_b64.split(",", 1)[1]
                image_bytes = base64.b64decode(raw_b64)
                image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Gagal membaca berkas gambar: {str(e)}")

    if image is None:
        raise HTTPException(status_code=400, detail="Tidak ada data gambar yang diterima.")

    results = model.predict(image, conf=confidence_thresh, verbose=False)
    r = results[0]

    detections = []
    class_max_conf: Dict[str, tuple[float, str]] = {}

    for i, box in enumerate(r.boxes):
        cls_id = int(box.cls[0].item())
        conf_score = float(box.conf[0].item())
        raw_name = model.names.get(cls_id, f"item_{cls_id}")
        indonesian_name = CLASS_TRANSLATIONS.get(raw_name, raw_name)

        xyxy = box.xyxy[0].tolist()

        detections.append(
            {
                "id": f"det-{i + 1}",
                "name": indonesian_name,
                "original_name": raw_name,
                "confidence": round(conf_score, 3),
                "bbox": [round(c, 1) for c in xyxy],
            }
        )

        if indonesian_name not in class_max_conf or conf_score > class_max_conf[indonesian_name][0]:
            class_max_conf[indonesian_name] = (conf_score, raw_name)

    unique_ingredients = [
        {
            "id": f"ing-{idx}",
            "name": name,
            "original_name": orig,
            "confidence": round(max_conf, 3),
            "isManual": False,
        }
        for idx, (name, (max_conf, orig)) in enumerate(class_max_conf.items())
    ]

    # Buat visualisasi gambar ber-bounding box
    annotated_img_bgr = r.plot()
    annotated_img_rgb = annotated_img_bgr[..., ::-1]
    pil_annotated = Image.fromarray(annotated_img_rgb)

    buffered = io.BytesIO()
    pil_annotated.save(buffered, format="JPEG", quality=85)
    annotated_base64 = "data:image/jpeg;base64," + base64.b64encode(buffered.getvalue()).decode("utf-8")

    return {
        "success": True,
        "model_name": MODEL_NAME,
        "total_detected": len(detections),
        "unique_ingredients": unique_ingredients,
        "detections": detections,
        "annotated_image": annotated_base64,
    }


class RecommendPayload(BaseModel):
    ingredients: List[str]
    mode: Optional[str] = "match"  # "match" | "tfidf"
    course: Optional[str] = None
    cuisine: Optional[str] = None
    limit: Optional[int] = 30


_NON_EQUIVALENT_COMPOUNDS = {
    "butter": {"peanut butter", "almond butter", "buttermilk"},
    "milk": {"coconut milk", "almond milk", "oat milk", "soy milk", "buttermilk"},
}


def _ingredient_matches(recipe_ing: str, user_term: str) -> bool:
    if recipe_ing == user_term:
        return True
    blocked = _NON_EQUIVALENT_COMPOUNDS.get(user_term)
    if blocked and recipe_ing in blocked:
        return False
    u_tokens = set(re.split(r"[\s_]+", user_term)) - {""}
    r_tokens = set(re.split(r"[\s_]+", recipe_ing)) - {""}
    if not u_tokens or not r_tokens:
        return False
    return u_tokens <= r_tokens


def _score_ingredient_match(
    recipe_ings: List[str], available: List[str], missing: List[str], recipe_name: str, user_terms: List[str]
) -> int:
    core_ings = [ing for ing in recipe_ings if ing not in PANTRY_STAPLES]
    matched_core = [ing for ing in available if ing not in PANTRY_STAPLES]

    if core_ings:
        core_ratio = len(matched_core) / len(core_ings)
        if core_ratio >= 0.8:
            score = 90 + round(core_ratio * 7)
        elif core_ratio >= 0.6:
            score = 80 + round((core_ratio - 0.6) * 45)
        elif core_ratio >= 0.4:
            score = 65 + round((core_ratio - 0.4) * 65)
        else:
            score = round(core_ratio * 130)

        name_low = recipe_name.lower()
        if any(re.search(rf"\b{re.escape(u.replace('_', ' '))}\b", name_low) for u in user_terms):
            score += 4
    else:
        score = round((len(available) / max(len(recipe_ings), 1)) * 100)

    if missing and score > 95:
        score = 95
    return min(100, max(0, int(score)))


@app.post("/api/recommend")
def recommend_recipes(payload: RecommendPayload):
    """
    Rekomendasi resep masakan dari SQLite recipes.db berdasarkan daftar bahan masakan.
    Mendukung mode 'match' (Ingredient Match Score) dan 'tfidf' (TF-IDF + Cosine Similarity).
    """
    corpus = _load_recipe_corpus()

    user_terms: List[str] = []
    seen_terms = set()
    for raw in payload.ingredients:
        norm = normalize_user_ingredient(raw)
        if norm and norm not in seen_terms:
            seen_terms.add(norm)
            user_terms.append(norm)

    if not user_terms:
        return {"results": [], "normalized_ingredients": [], "total_matched": 0}

    use_tfidf = (payload.mode or "match").lower() == "tfidf"
    course_filter = payload.course.strip().lower() if payload.course else None
    cuisine_filter = payload.cuisine.strip().lower() if payload.cuisine else None

    # Precompute user TF-IDF vector if needed
    user_vec: Dict[str, float] = {}
    user_norm = 0.0
    if use_tfidf:
        idf = corpus["idf"]
        n_u = len(user_terms)
        for t in user_terms:
            user_vec[t] = (1.0 / n_u) * idf.get(t, 1.0)
        user_norm = math.sqrt(sum(v * v for v in user_vec.values()))

    scored: List[Dict[str, Any]] = []
    recipes = corpus["recipes"]
    vectors = corpus["vectors"]
    norms = corpus["norms"]

    for idx, rec in enumerate(recipes):
        if course_filter and course_filter != "all":
            c_val = (rec["course"] or "").lower()
            if course_filter not in c_val:
                continue
        if cuisine_filter and cuisine_filter != "all":
            cu_val = (rec["cuisine"] or "").lower()
            if cuisine_filter not in cu_val:
                continue

        recipe_ings = rec["ingredients"]
        available: List[str] = []
        missing: List[str] = []

        for ing in recipe_ings:
            if ing in seen_terms or any(_ingredient_matches(ing, u) for u in user_terms):
                available.append(ing)
            else:
                missing.append(ing)

        if not available:
            continue

        if use_tfidf:
            r_vec = vectors[idx]
            r_norm = norms[idx]
            if user_norm == 0 or r_norm == 0:
                cos_sim = 0.0
            else:
                dot = sum(w * r_vec.get(t, 0.0) for t, w in user_vec.items())
                cos_sim = dot / (user_norm * r_norm)
            match_score = min(100, max(1, round(cos_sim * 100)))
        else:
            match_score = _score_ingredient_match(
                recipe_ings, available, missing, rec["name"], user_terms
            )

        scored.append(
            {
                "id": rec["id"],
                "name": rec["name"],
                "source_url": rec["source_url"],
                "source_site": rec["source_site"],
                "course": rec["course"],
                "cuisine": rec["cuisine"],
                "rating": rec["rating"],
                "rating_count": rec["rating_count"],
                "time_minutes": rec["time_minutes"],
                "image_url": rec["image_url"],
                "matched_yolo_classes": rec["matched_yolo_classes"],
                "matched_ingredients": available,
                "missing_ingredients": missing,
                "all_ingredients": recipe_ings,
                "matched_count": len(available),
                "total_required": len(recipe_ings),
                "match_score": match_score,
            }
        )

    scored.sort(
        key=lambda x: (
            x["match_score"],
            x["matched_count"],
            x["rating"] or 0.0,
            -len(x["missing_ingredients"]),
        ),
        reverse=True,
    )

    limit = max(1, min(payload.limit or 30, 100))
    return {
        "results": scored[:limit],
        "normalized_ingredients": user_terms,
        "total_matched": len(scored),
        "mode": "tfidf" if use_tfidf else "match",
    }


# Pasang frontend SPA (dist) agar server melayani web app langsung
if os.path.exists(DIST_DIR):
    print(f"[INFO] Frontend dist ditemukan di: {DIST_DIR}. Melayani web app dari root (/).")
    app.mount("/", StaticFiles(directory=DIST_DIR, html=True), name="static")


def start_cloudflared_tunnel():
    """Menjalankan Cloudflare Tunnel gratis untuk akses HP tanpa terhalang firewall Windows."""
    if not os.path.exists(CLOUDFLARED_BIN):
        return None, None
    try:
        cmd = [CLOUDFLARED_BIN, "tunnel", "--url", "http://127.0.0.1:8000"]
        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
        )
        tunnel_url = None
        start = time.time()
        while time.time() - start < 15:
            line = proc.stderr.readline()
            if "trycloudflare.com" in line:
                match = re.search(r"https://[a-zA-Z0-9\-]+\.trycloudflare\.com", line)
                if match:
                    tunnel_url = match.group(0)
                    break
        return proc, tunnel_url
    except Exception as e:
        print(f"[WARNING] Gagal membuat Cloudflare Tunnel: {e}")
        return None, None


def free_port(port: int = 8000):
    """Memastikan port 8000 tidak terkunci oleh proses lama sebelum uvicorn dijalankan."""
    if os.name == "nt":
        try:
            output = subprocess.check_output(f"netstat -ano | findstr :{port}", shell=True).decode()
            current_pid = os.getpid()
            for line in output.strip().splitlines():
                if "LISTENING" in line:
                    parts = line.strip().split()
                    pid = int(parts[-1])
                    if pid != current_pid and pid != 0:
                        print(f"[INFO] Membersihkan proses lama (PID: {pid}) di port {port}...")
                        subprocess.run(f"taskkill /f /pid {pid}", shell=True, capture_output=True)
                        time.sleep(1)
        except Exception:
            pass


if __name__ == "__main__":
    import uvicorn

    local_ip = get_local_ip()

    # Bersihkan port 8000 jika ada proses lama yang masih menyangkut
    free_port(8000)

    # Jalankan Cloudflare Tunnel di thread terpisah untuk akses online instan HP
    tunnel_proc, tunnel_url = start_cloudflared_tunnel()

    print("\n" + "=" * 70)
    print("🚀 MASAKU AI SERVER BERHASIL DIJALANKAN!")
    print("=" * 70)
    print("👉 Akses di Komputer / Laptop  : http://localhost:8000")
    if tunnel_url:
        print(f"👉 Akses di HP (Semua Jaringan): {tunnel_url}")
        print("   (Gunakan link HTTPS di atas untuk membuka web di HP secara langsung)")
    print(f"👉 Akses di HP (Wi-Fi Lokal)   : http://{local_ip}:8000")
    print("=" * 70 + "\n")

    try:
        uvicorn.run(app, host="0.0.0.0", port=8000)
    finally:
        if tunnel_proc:
            tunnel_proc.terminate()
