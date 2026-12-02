"""
Launcher Mandiri Masaku AI
Bisa dijalankan langsung dengan: python run.py
"""
import os
import sys
import webbrowser

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
os.chdir(CURRENT_DIR)

print("=" * 60)
print("       MASAKU AI - SISTEM REKOMENDASI RESEP")
print("    YOLOv8 Ingredient Detection + TF-IDF Cosine")
print("=" * 60)

# Buka browser
try:
    webbrowser.open("http://localhost:8000")
except Exception:
    pass

# Jalankan server
server_script = os.path.join(CURRENT_DIR, "backend", "server.py")
os.system(f'"{sys.executable}" "{server_script}"')
