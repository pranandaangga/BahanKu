import React, { useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { HowItWorks } from './components/HowItWorks';
import { CameraUpload } from './components/CameraUpload';
import { DetectedIngredients } from './components/DetectedIngredients';
import { ManualInput } from './components/ManualInput';
import { RecipeList } from './components/RecipeList';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import { LoadingState } from './components/LoadingState';
import { ErrorState } from './components/ErrorState';

import type { AppView, DetectedIngredient, RecipeMatchResult, DemoScenario } from './types';
import { ingredientRecognitionService } from './services/ingredientRecognitionService';
import {
  fetchBackendRecommendations,
  fetchBrowseRecipes,
} from './services/recipeRecommendationService';

export const App: React.FC = () => {
  // Navigation View State
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingMode, setLoadingMode] = useState<'detection' | 'recommendation'>('detection');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Data State
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [detectedIngredients, setDetectedIngredients] = useState<DetectedIngredient[]>([]);
  const [detectedModelName, setDetectedModelName] = useState<string>('bahanku01.pt');
  const [confirmedIngredients, setConfirmedIngredients] = useState<string[]>([]);
  const [recommendationResults, setRecommendationResults] = useState<RecipeMatchResult[]>([]);
  const [selectedRecipeDetail, setSelectedRecipeDetail] = useState<RecipeMatchResult | null>(null);

  // Recommendation Engine Toggle: Standard Match vs TF-IDF Cosine Sim
  const [useTfidf, setUseTfidf] = useState<boolean>(false);

  // 1. Mulai dari Kamera / Upload
  const handleStartCamera = () => {
    setErrorMessage(null);
    setCurrentView('camera_upload');
  };

  // 2. Mulai dari Input Manual
  const handleStartManual = () => {
    setErrorMessage(null);
    setCurrentView('manual_input');
  };

  // 3. Eksekusi Deteksi Gambar via Computer Vision (YOLOv8 best.pt)
  const handleProcessImage = async (data: {
    imageFile?: File;
    imageDataUrl?: string;
    scenarioId?: string;
  }) => {
    setIsLoading(true);
    setLoadingMode('detection');
    setErrorMessage(null);
    setPreviewImage(data.imageDataUrl || null);

    try {
      const results = await ingredientRecognitionService.recognizeIngredients({
        imageFile: data.imageFile,
        imageDataUrl: data.imageDataUrl,
        scenarioId: data.scenarioId
      });

      if (!results || !results.ingredients || results.ingredients.length === 0) {
        throw new Error('Tidak ada bahan makanan yang terdeteksi dalam foto.');
      }

      setDetectedIngredients(results.ingredients);
      if (results.modelName) {
        setDetectedModelName(results.modelName);
      }
      // Tampilkan visualisasi bounding box dari YOLOv8 jika tersedia
      if (results.annotatedImage) {
        setPreviewImage(results.annotatedImage);
      }
      setIsLoading(false);
      setCurrentView('camera_upload'); // Tetap di flow upload, lalu render konfirmasi
    } catch (err: unknown) {
      console.error('Detection error:', err);
      setIsLoading(false);
      setErrorMessage(
        err instanceof Error ? err.message : 'Maaf, bahan belum dapat dikenali.'
      );
    }
  };

  // 4. Pilih Skenario Demo Instan dari Beranda
  const handleSelectScenario = (scenario: DemoScenario) => {
    setPreviewImage(scenario.image);
    handleProcessImage({
      imageDataUrl: scenario.image,
      scenarioId: scenario.id
    });
  };

  // Helper: query backend SQLite DB directly (no silent stale JSON replacement)
  const fetchRecommendations = async (
    ingredients: string[],
    tfidfMode: boolean
  ): Promise<RecipeMatchResult[]> => {
    const mode = tfidfMode ? 'tfidf' : 'match';
    return await fetchBackendRecommendations(ingredients, mode, 48);
  };

  // Browse all synced recipes from SQLite DB
  const handleBrowseRecipes = async () => {
    setIsLoading(true);
    setLoadingMode('recommendation');
    setErrorMessage(null);
    setConfirmedIngredients([]);
    try {
      const data = await fetchBrowseRecipes(48);
      setRecommendationResults(data.results);
      setIsLoading(false);
      setCurrentView('results');
    } catch (err: unknown) {
      console.error('Browse DB error:', err);
      setIsLoading(false);
      setErrorMessage(
        err instanceof Error
          ? `Gagal memuat resep dari database SQLite: ${err.message}`
          : 'Gagal terhubung ke backend database resep.'
      );
    }
  };

  // 5. Konfirmasi Bahan dan Jalankan Recommendation Engine
  const handleConfirmIngredients = async (ingredientsList?: string[]) => {
    const rawList = ingredientsList || detectedIngredients.map((d) => d.name);
    const cleaned = rawList.map((i) => i.trim().toLowerCase()).filter(Boolean);

    if (cleaned.length === 0) {
      alert('Pilih minimal satu bahan makanan.');
      return;
    }

    setConfirmedIngredients(cleaned);
    setIsLoading(true);
    setLoadingMode('recommendation');
    setErrorMessage(null);

    try {
      const results = await fetchRecommendations(cleaned, useTfidf);
      setRecommendationResults(results);
      setIsLoading(false);
      setCurrentView('results');
    } catch (err: unknown) {
      console.error('Recommendation API error:', err);
      setIsLoading(false);
      setErrorMessage(
        err instanceof Error
          ? `Gagal memuat rekomendasi dari SQLite backend: ${err.message}`
          : 'Gagal terhubung ke backend API rekomendasi resep.'
      );
    }
  };

  // 6. Jalankan Rekomendasi langsung dari Input Manual
  const handleManualSearch = (ingredients: string[]) => {
    handleConfirmIngredients(ingredients);
  };

  // 7. Reset / Mulai Baru
  const handleReset = () => {
    setCurrentView('home');
    setIsLoading(false);
    setErrorMessage(null);
    setPreviewImage(null);
    setDetectedIngredients([]);
    setConfirmedIngredients([]);
    setRecommendationResults([]);
    setSelectedRecipeDetail(null);
  };

  // Breadcrumb name helper
  const getStepName = () => {
    if (isLoading) return 'Memproses AI...';
    if (currentView === 'camera_upload') {
      return detectedIngredients.length > 0 ? 'Konfirmasi Bahan' : 'Upload / Kamera';
    }
    if (currentView === 'manual_input') return 'Input Manual';
    if (currentView === 'results') return 'Hasil Rekomendasi';
    return undefined;
  };

  return (
    <div className="min-h-screen flex flex-col bg-warm-50 text-stone-900">
      {/* Navigation Header */}
      <Navbar
        onReset={handleReset}
        useTfidf={useTfidf}
        onToggleTfidf={async () => {
          const next = !useTfidf;
          setUseTfidf(next);
          // Jika sedang di layar hasil, refresh rekomendasi dengan algoritma baru
          if (currentView === 'results' && confirmedIngredients.length > 0) {
            try {
              const updated = await fetchRecommendations(confirmedIngredients, next);
              setRecommendationResults(updated);
            } catch (err: unknown) {
              setErrorMessage(
                err instanceof Error
                  ? `Gagal memperbarui rekomendasi: ${err.message}`
                  : 'Gagal memperbarui rekomendasi.'
              );
            }
          }
        }}
        currentStepName={getStepName()}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {/* Loading State Overlay / Screen */}
        {isLoading && <LoadingState mode={loadingMode} />}

        {/* Error State */}
        {!isLoading && errorMessage && (
          <ErrorState
            message={errorMessage}
            onRetry={() => {
              setErrorMessage(null);
              setCurrentView('camera_upload');
            }}
            onManual={() => {
              setErrorMessage(null);
              setCurrentView('manual_input');
            }}
          />
        )}

        {/* View: Home */}
        {!isLoading && !errorMessage && currentView === 'home' && (
          <>
            <HeroSection
              onStartCamera={handleStartCamera}
              onStartManual={handleStartManual}
              onBrowseRecipes={handleBrowseRecipes}
              onSelectScenario={handleSelectScenario}
            />
            <HowItWorks />
          </>
        )}

        {/* View: Camera / Upload OR Detected Ingredients Confirmation */}
        {!isLoading && !errorMessage && currentView === 'camera_upload' && (
          <>
            {detectedIngredients.length > 0 ? (
              <DetectedIngredients
                ingredients={detectedIngredients}
                previewImage={previewImage}
                modelName={detectedModelName}
                onUpdateIngredients={(updated) => setDetectedIngredients(updated)}
                onConfirm={() => handleConfirmIngredients()}
                onRetake={() => {
                  setDetectedIngredients([]);
                  setPreviewImage(null);
                }}
              />
            ) : (
              <CameraUpload
                onProcessImage={handleProcessImage}
                onBack={() => setCurrentView('home')}
                onManualSwitch={() => setCurrentView('manual_input')}
              />
            )}
          </>
        )}

        {/* View: Manual Input */}
        {!isLoading && !errorMessage && currentView === 'manual_input' && (
          <ManualInput
            onSearchRecipes={handleManualSearch}
            onBack={() => setCurrentView('home')}
            onCameraSwitch={() => setCurrentView('camera_upload')}
          />
        )}

        {/* View: Recipe Recommendation Results */}
        {!isLoading && !errorMessage && currentView === 'results' && (
          <RecipeList
            results={recommendationResults}
            userIngredients={confirmedIngredients}
            onSelectRecipe={(match) => setSelectedRecipeDetail(match)}
            onModifyIngredients={() => {
              // Jika sebelumnya berasal dari deteksi, kembali ke konfirmasi; jika manual kembali ke input manual
              if (detectedIngredients.length > 0) {
                setCurrentView('camera_upload');
              } else {
                setCurrentView('manual_input');
              }
            }}
            onBackToHome={handleReset}
            useTfidf={useTfidf}
          />
        )}
      </main>

      {/* Recipe Detail Modal */}
      {selectedRecipeDetail && (
        <RecipeDetailModal
          matchResult={selectedRecipeDetail}
          onClose={() => setSelectedRecipeDetail(null)}
        />
      )}

      {/* Footer */}
      <footer className="bg-white border-t border-stone-200 py-6 mt-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between text-xs text-stone-500 gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-stone-800">Bahanku</span>
            <span>(MASAKAPA) : Prototype Sistem Rekomendasi Resep Berbasis AI</span>
          </div>
          <div className="text-stone-400">
            Foto bahanmu. Temukan masakanmu.
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
