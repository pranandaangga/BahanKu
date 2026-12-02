import type { DetectedIngredient, RecognitionResult } from '../types';
import { DEMO_SCENARIOS } from '../data/sampleDetections';
import { normalizeIngredient } from './ingredientAliases';

export interface IngredientRecognitionInput {
  imageFile?: File | Blob;
  imageDataUrl?: string;
  scenarioId?: string;
}

export interface IngredientRecognitionService {
  recognizeIngredients(input: IngredientRecognitionInput): Promise<RecognitionResult>;
}

/**
 * Mendapatkan URL API backend secara dinamis.
 * Jika web dibuka dari HP lewat IP LAN (contoh: 192.168.1.x:5173),
 * maka request API otomatis diarahkan ke IP LAN tersebut pada port 8000.
 */
export const getBackendApiUrl = (): string => {
  if (typeof window !== 'undefined') {
    const { protocol, hostname, port, origin } = window.location;
    // Vite dev server runs on 5173 while FastAPI runs on 8000
    if (port === '5173') {
      return `${protocol}//${hostname}:8000`;
    }
    if (origin && origin.startsWith('http')) {
      return origin;
    }
  }
  return 'http://localhost:8000';
};

/**
 * Real YOLOv8 Computer Vision Service
 * Terhubung langsung ke backend server Python (server.py) yang memuat model best.pt.
 * Jika backend tidak aktif atau pengguna memilih skenario preset demo,
 * sistem akan menggunakan fallback offline secara anggun (graceful fallback).
 */
class YoloIngredientRecognitionService implements IngredientRecognitionService {
  async recognizeIngredients(input: IngredientRecognitionInput): Promise<RecognitionResult> {
    // 1. Jika skenario demo preset dipilih secara spesifik
    if (input.scenarioId) {
      const scenario = DEMO_SCENARIOS.find((s) => s.id === input.scenarioId);
      if (scenario) {
        const ingredients = scenario.ingredients.map((item, index) => ({
          id: `det-${Date.now()}-${index}`,
          name: normalizeIngredient(item.name),
          confidence: item.confidence,
          isManual: false,
        }));
        return {
          ingredients,
          annotatedImage: scenario.image,
          isRealAi: false,
        };
      }
    }

    // 2. Hubungkan ke Backend Real YOLOv8 API
    const apiUrl = getBackendApiUrl();

    try {
      let imageBase64 = input.imageDataUrl;

      // Jika input berupa file Blob/File tapi belum ada dataUrl, ubah ke dataUrl
      if (!imageBase64 && input.imageFile) {
        imageBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = (err) => reject(err);
          reader.readAsDataURL(input.imageFile as Blob);
        });
      }

      if (!imageBase64) {
        throw new Error('Tidak ada data gambar yang valid untuk diproses.');
      }

      console.log(`[Masaku CV] Mengirim gambar ke backend YOLOv8 di: ${apiUrl}/api/detect`);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 detik timeout

      const response = await fetch(`${apiUrl}/api/detect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          image_base64: imageBase64,
          conf: 0.25, // Ambang batas keyakinan deteksi 25%
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Server backend merespons dengan status ${response.status}: ${errText}`);
      }

      const data = await response.json();
      console.log('[Masaku CV] Hasil deteksi backend YOLO:', data);

      if (data.unique_ingredients && Array.isArray(data.unique_ingredients)) {
        const ingredients: DetectedIngredient[] = data.unique_ingredients.map(
          (item: { id: string; name: string; confidence: number; original_name?: string }) => ({
            id: item.id || `det-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
            name: normalizeIngredient(item.name),
            confidence: item.confidence || 0.85,
            isManual: false,
            originalName: item.original_name,
          })
        );

        return {
          ingredients,
          annotatedImage: data.annotated_image || imageBase64,
          isRealAi: true,
          modelName: data.model_name || 'bahanku01.pt',
        };
      }
    } catch (apiError: unknown) {
      console.warn(
        '[Masaku CV] Backend YOLOv8 tidak dapat dihubungi atau error. Menggunakan fallback lokal.',
        apiError
      );

      // Fallback: Jika backend server belum dinyalakan, gunakan simulasi realistis
      // agar presentasi/demo tetap dapat berjalan lancar tanpa crash total.
      await new Promise((resolve) => setTimeout(resolve, 800));
      const randomScenario = DEMO_SCENARIOS[Math.floor(Math.random() * DEMO_SCENARIOS.length)];
      const fallbackIngredients = randomScenario.ingredients.map((item, index) => ({
        id: `fallback-${Date.now()}-${index}`,
        name: normalizeIngredient(item.name),
        confidence: item.confidence,
        isManual: false,
      }));

      return {
        ingredients: fallbackIngredients,
        annotatedImage: input.imageDataUrl || randomScenario.image,
        isRealAi: false,
      };
    }

    throw new Error('Tidak ada bahan makanan yang berhasil dideteksi.');
  }
}

export const ingredientRecognitionService = new YoloIngredientRecognitionService();
