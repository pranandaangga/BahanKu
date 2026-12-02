import React, { useEffect, useState } from 'react';
import {
  X,
  Clock,
  Star,
  Check,
  AlertTriangle,
  Globe,
  BookOpen,
  CheckSquare,
  Square,
  ChefHat,
  ExternalLink,
  Utensils,
} from 'lucide-react';
import type { RecipeMatchResult } from '../types';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80';

interface RecipeDetailModalProps {
  matchResult: RecipeMatchResult;
  onClose: () => void;
}

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
  matchResult,
  onClose,
}) => {
  const { recipe, matchScore, availableIngredients, missingIngredients, matchedCount, totalRequired } = matchResult;
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const imgSrc =
    failedImageUrl === recipe.image
      ? FALLBACK_IMAGE
      : recipe.image || FALLBACK_IMAGE;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const toggleStep = (stepIdx: number) => {
    if (completedSteps.includes(stepIdx)) {
      setCompletedSteps(completedSteps.filter((s) => s !== stepIdx));
    } else {
      setCompletedSteps([...completedSteps, stepIdx]);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-modal-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-stone-200 my-auto flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header Image */}
        <div className="relative h-64 sm:h-72 w-full flex-shrink-0 bg-stone-900">
          <img
            src={imgSrc}
            alt={recipe.title}
            referrerPolicy="no-referrer"
            onError={() => {
              if (recipe.image && failedImageUrl !== recipe.image) {
                setFailedImageUrl(recipe.image);
              }
            }}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-black/50 hover:bg-black/80 text-white transition focus:outline-none focus:ring-2 focus:ring-white"
            aria-label="Tutup detail resep"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-4 right-4 text-white">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              {(recipe.course || recipe.category) && (
                <span className="px-2.5 py-0.5 rounded-full bg-orange-600 text-white text-xs font-bold">
                  {recipe.course || recipe.category}
                </span>
              )}
              {recipe.cuisine && (
                <span className="px-2.5 py-0.5 rounded-full bg-stone-800/90 text-white text-xs font-semibold">
                  {recipe.cuisine}
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-bold">
                {matchScore}% Cocok
              </span>
              <span className="text-xs text-stone-200">
                {matchedCount} dari {totalRequired} bahan tersedia
              </span>
            </div>
            <h2 id="recipe-modal-title" className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {recipe.title}
            </h2>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-3 p-3.5 bg-stone-50 rounded-2xl border border-stone-200 text-center">
            <div className="flex flex-col items-center">
              <Star className="w-4 h-4 text-amber-500 fill-amber-500 mb-1" />
              <span className="text-[11px] text-stone-500 font-medium">Rating</span>
              <span className="text-xs sm:text-sm font-bold text-stone-900">
                {recipe.rating != null
                  ? `${recipe.rating.toFixed(1)} / 5${recipe.ratingCount ? ` (${recipe.ratingCount})` : ''}`
                  : '—'}
              </span>
            </div>
            <div className="flex flex-col items-center border-x border-stone-200">
              <Utensils className="w-4 h-4 text-orange-600 mb-1" />
              <span className="text-[11px] text-stone-500 font-medium">Cuisine</span>
              <span className="text-xs sm:text-sm font-bold text-stone-900 truncate max-w-full px-1">
                {recipe.cuisine || 'General'}
              </span>
            </div>
            <div className="flex flex-col items-center">
              <Clock className="w-4 h-4 text-stone-600 mb-1" />
              <span className="text-[11px] text-stone-500 font-medium">Waktu</span>
              <span className="text-xs sm:text-sm font-bold text-stone-900">
                {recipe.timeMinutes != null ? `${recipe.timeMinutes} Menit` : 'Lihat Situs'}
              </span>
            </div>
          </div>

          {/* Original Source Link Banner */}
          {recipe.sourceUrl && (
            <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Globe className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-orange-950 uppercase tracking-wider">
                    Sumber Resep Publik ({recipe.sourceSite || 'Web'})
                  </p>
                  <p className="text-xs text-orange-900/80 break-all line-clamp-1">
                    {recipe.sourceUrl}
                  </p>
                </div>
              </div>
              <a
                href={recipe.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-sm transition flex-shrink-0"
              >
                <span>Buka Resep Asli</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}

          {/* Matched bahanku01.pt classes */}
          {recipe.matchedYoloClasses && recipe.matchedYoloClasses.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="font-bold text-stone-600">Kelas AI (bahanku01.pt) yang cocok:</span>
              {recipe.matchedYoloClasses.map((cls) => (
                <span
                  key={cls}
                  className="px-2.5 py-0.5 rounded-full bg-stone-100 border border-stone-300 text-stone-800 font-semibold capitalize"
                >
                  {cls.replace(/_/g, ' ')}
                </span>
              ))}
            </div>
          )}

          {/* Available vs Missing Ingredients */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
              <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider block mb-2">
                ✓ Bahan yang Kamu Punya ({availableIngredients.length}):
              </span>
              {availableIngredients.length === 0 ? (
                <p className="text-xs text-stone-500 italic">Belum ada bahan yang cocok.</p>
              ) : (
                <ul className="space-y-1.5 text-xs font-medium text-emerald-950">
                  {availableIngredients.map((ing) => (
                    <li key={ing} className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3] flex-shrink-0" />
                      <span className="capitalize">{ing.replace(/_/g, ' ')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
              <span className="text-xs font-bold text-amber-900 uppercase tracking-wider block mb-2">
                ⚠️ Bahan Tambahan ({missingIngredients.length}):
              </span>
              {missingIngredients.length === 0 ? (
                <p className="text-xs text-emerald-700 font-semibold">
                  Semua bahan lengkap! Siap langsung dimasak.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs font-medium text-amber-950">
                  {missingIngredients.map((ing) => (
                    <li key={ing} className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                      <span className="capitalize">{ing.replace(/_/g, ' ')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Optional Offline Ingredient Details & Steps */}
          {recipe.ingredientDetails && recipe.ingredientDetails.length > 0 && (
            <div>
              <h4 className="text-sm font-bold text-stone-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-orange-600" />
                <span>Daftar Takaran Bahan</span>
              </h4>
              <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200">
                <ul className="space-y-2 text-xs sm:text-sm text-stone-800">
                  {recipe.ingredientDetails.map((detail, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-500 mt-2 flex-shrink-0" />
                      <span>{detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {recipe.steps && recipe.steps.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-stone-900 uppercase tracking-wider flex items-center gap-2">
                  <ChefHat className="w-4 h-4 text-orange-600" />
                  <span>Cara Memasak ({recipe.steps.length} Langkah)</span>
                </h4>
                <span className="text-xs text-stone-500">
                  {completedSteps.length} dari {recipe.steps.length} selesai
                </span>
              </div>

              <div className="space-y-3">
                {recipe.steps.map((step, idx) => {
                  const isCompleted = completedSteps.includes(idx);
                  return (
                    <div
                      key={idx}
                      onClick={() => toggleStep(idx)}
                      className={`flex items-start gap-3 p-3.5 rounded-2xl border transition cursor-pointer ${
                        isCompleted
                          ? 'bg-emerald-50/50 border-emerald-200 text-stone-500 line-through'
                          : 'bg-white border-stone-200 hover:border-orange-300'
                      }`}
                    >
                      <button
                        type="button"
                        className="mt-0.5 text-stone-400 hover:text-emerald-600 transition flex-shrink-0"
                        aria-label={`Tandai langkah ${idx + 1}`}
                      >
                        {isCompleted ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                      <div className="text-xs sm:text-sm leading-relaxed">
                        <strong className="text-stone-900 mr-1 not-italic">{idx + 1}.</strong>
                        {step}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-stone-50 border-t border-stone-200 flex justify-end gap-3 flex-shrink-0">
          {recipe.sourceUrl && (
            <a
              href={recipe.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs sm:text-sm rounded-xl transition shadow-sm"
            >
              <span>Kunjungi Situs Resep</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm rounded-xl transition shadow-sm"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
