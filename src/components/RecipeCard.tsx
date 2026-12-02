import React, { useState } from 'react';
import { Clock, Star, Check, AlertTriangle, ChevronRight, ExternalLink, Globe } from 'lucide-react';
import type { RecipeMatchResult } from '../types';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80';

interface RecipeCardProps {
  matchResult: RecipeMatchResult;
  rankIndex: number;
  onSelect: () => void;
}

export const RecipeCard: React.FC<RecipeCardProps> = ({
  matchResult,
  rankIndex,
  onSelect,
}) => {
  const { recipe, matchScore, availableIngredients, missingIngredients, matchedCount, totalRequired } = matchResult;
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const imgSrc =
    failedImageUrl === recipe.image
      ? FALLBACK_IMAGE
      : recipe.image || FALLBACK_IMAGE;

  const medals = ['🥇', '🥈', '🥉'];
  const medal = rankIndex < 3 ? medals[rankIndex] : null;
  const courseLabel = recipe.course?.split(',')[0]?.trim() || recipe.category;
  const cuisineLabel = recipe.cuisine?.split(',')[0]?.trim();

  return (
    <div className="bg-white rounded-2xl border border-stone-200 shadow-sm hover:shadow-md hover:border-orange-200 transition-all flex flex-col overflow-hidden group">
      {/* Recipe Photo & Overlay Badges */}
      <div
        onClick={onSelect}
        className="relative h-48 sm:h-52 w-full overflow-hidden bg-stone-100 cursor-pointer"
      >
        <img
          src={imgSrc}
          alt={recipe.title}
          referrerPolicy="no-referrer"
          onError={() => {
            if (recipe.image && failedImageUrl !== recipe.image) {
              setFailedImageUrl(recipe.image);
            }
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        {/* Top left badge: Rank + Course + Cuisine */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap max-w-[70%]">
          {medal && (
            <span className="bg-white/90 backdrop-blur-sm text-base px-2.5 py-0.5 rounded-full shadow-sm">
              {medal}
            </span>
          )}
          {courseLabel && (
            <span className="bg-stone-900/80 backdrop-blur-sm text-white text-xs font-semibold px-2.5 py-1 rounded-full truncate">
              {courseLabel}
            </span>
          )}
          {cuisineLabel && (
            <span className="bg-orange-600/90 backdrop-blur-sm text-white text-xs font-semibold px-2.5 py-1 rounded-full truncate">
              {cuisineLabel}
            </span>
          )}
        </div>

        {/* Top right badge: Match Score */}
        <div className="absolute top-3 right-3">
          <div
            className={`px-3 py-1 rounded-full text-xs font-bold shadow-md backdrop-blur-sm border ${
              matchScore >= 80
                ? 'bg-emerald-500/90 text-white border-emerald-400'
                : matchScore >= 60
                ? 'bg-amber-500/90 text-white border-amber-400'
                : 'bg-stone-800/80 text-white border-stone-600'
            }`}
          >
            {matchScore}% Cocok
          </div>
        </div>

        {/* Bottom meta stats banner */}
        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[11px] font-medium text-white bg-black/65 backdrop-blur-sm px-3 py-1 rounded-lg gap-2">
          <span className="flex items-center gap-1 truncate">
            {recipe.rating != null ? (
              <>
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span>{recipe.rating.toFixed(1)}</span>
                {recipe.ratingCount ? <span className="text-stone-300">({recipe.ratingCount})</span> : null}
              </>
            ) : (
              <>
                <Globe className="w-3.5 h-3.5 text-orange-300" />
                <span className="truncate">{recipe.sourceSite || recipe.source || 'Web Recipe'}</span>
              </>
            )}
          </span>
          {recipe.timeMinutes != null && (
            <span className="flex items-center gap-1 flex-shrink-0">
              <Clock className="w-3.5 h-3.5 text-orange-400" />
              {recipe.timeMinutes} Menit
            </span>
          )}
        </div>
      </div>

      {/* Content Area */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Recipe Title + Source Site Link */}
          <h3
            onClick={onSelect}
            className="text-lg font-bold text-stone-900 mb-0.5 group-hover:text-orange-600 transition line-clamp-2 cursor-pointer"
          >
            {recipe.title}
          </h3>
          {recipe.sourceUrl ? (
            <a
              href={recipe.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-orange-700 hover:text-orange-800 hover:underline mb-2 inline-flex items-center gap-1 max-w-full truncate"
            >
              <Globe className="w-3 h-3 flex-shrink-0" />
              <span className="truncate">{recipe.sourceSite || recipe.sourceUrl}</span>
              <ExternalLink className="w-2.5 h-2.5 flex-shrink-0" />
            </a>
          ) : recipe.sourceSite ? (
            <p className="text-[11px] text-stone-500 mb-2 flex items-center gap-1">
              <Globe className="w-3 h-3" />
              <span>{recipe.sourceSite}</span>
            </p>
          ) : null}

          {/* Ingredient Match Summary */}
          <div className="flex items-center justify-between text-xs font-medium text-stone-500 mb-3 pb-2 border-b border-stone-100">
            <span>Kecocokan bahan</span>
            <span className="font-semibold text-stone-800">
              {matchedCount} dari {totalRequired} bahan
            </span>
          </div>

          {/* Available Ingredients List */}
          {availableIngredients.length > 0 && (
            <div className="mb-2.5">
              <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block mb-1">
                ✓ Bahan yang Kamu Punya:
              </span>
              <div className="flex flex-wrap gap-1">
                {availableIngredients.map((ing) => (
                  <span
                    key={ing}
                    className="inline-flex items-center gap-1 text-xs bg-emerald-50 text-emerald-900 border border-emerald-200 px-2 py-0.5 rounded-md font-medium capitalize"
                  >
                    <Check className="w-3 h-3 text-emerald-700 stroke-[3]" />
                    {ing.replace(/_/g, ' ')}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Missing Ingredients List */}
          {missingIngredients.length > 0 && (
            <div className="mb-4">
              <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block mb-1">
                ⚠️ Bahan Tambahan ({missingIngredients.length}):
              </span>
              <div className="flex flex-wrap gap-1">
                {missingIngredients.slice(0, 6).map((ing) => (
                  <span
                    key={ing}
                    className="inline-flex items-center gap-1 text-xs bg-amber-50 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-md font-medium capitalize"
                  >
                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                    {ing.replace(/_/g, ' ')}
                  </span>
                ))}
                {missingIngredients.length > 6 && (
                  <span className="text-[11px] text-stone-500 px-1.5 py-0.5">
                    +{missingIngredients.length - 6} lainnya
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 mt-2">
          <button
            type="button"
            onClick={onSelect}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 bg-orange-50 hover:bg-orange-600 active:bg-orange-700 text-orange-700 hover:text-white font-bold text-xs sm:text-sm rounded-xl border border-orange-200 hover:border-transparent transition-all min-h-[40px]"
          >
            <span>Lihat Detail</span>
            <ChevronRight className="w-4 h-4" />
          </button>

          {recipe.sourceUrl && (
            <a
              href={recipe.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={`Buka resep asli di ${recipe.sourceSite || 'web'}`}
              className="inline-flex items-center justify-center gap-1 py-2.5 px-3 bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs sm:text-sm rounded-xl transition min-h-[40px]"
            >
              <span>Resep Asli</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
