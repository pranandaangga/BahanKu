import React, { useState, useMemo } from 'react';
import { ArrowLeft, ChefHat, Info } from 'lucide-react';
import type { RecipeMatchResult, SortOption } from '../types';
import { RecipeCard } from './RecipeCard';

interface RecipeListProps {
  results: RecipeMatchResult[];
  userIngredients: string[];
  onSelectRecipe: (recipe: RecipeMatchResult) => void;
  onModifyIngredients: () => void;
  onBackToHome: () => void;
  useTfidf: boolean;
}

export const RecipeList: React.FC<RecipeListProps> = ({
  results,
  userIngredients,
  onSelectRecipe,
  onModifyIngredients,
  onBackToHome,
  useTfidf,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [sortBy, setSortBy] = useState<SortOption>('match');

  // Dynamic course/category pills derived from results
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    results.forEach((item) => {
      const raw = item.recipe.course || item.recipe.category;
      if (!raw) return;
      raw.split(',').forEach((part) => {
        const clean = part.trim();
        if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
      });
    });
    const top = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([name]) => name);
    return ['Semua', ...top];
  }, [results]);

  // Filter dan Sort
  const filteredResults = useMemo(() => {
    let list = [...results];

    if (selectedCategory !== 'Semua') {
      const target = selectedCategory.toLowerCase();
      list = list.filter((item) => {
        const c = (item.recipe.course || item.recipe.category || '').toLowerCase();
        return c.includes(target);
      });
    }

    list.sort((a, b) => {
      if (sortBy === 'completeness') {
        if (a.missingIngredients.length !== b.missingIngredients.length) {
          return a.missingIngredients.length - b.missingIngredients.length;
        }
        return b.matchScore - a.matchScore;
      }
      if (sortBy === 'rating') {
        const ra = a.recipe.rating ?? 0;
        const rb = b.recipe.rating ?? 0;
        if (rb !== ra) return rb - ra;
        return b.matchScore - a.matchScore;
      }
      if (sortBy === 'fastest') {
        const ta = a.recipe.timeMinutes ?? 9999;
        const tb = b.recipe.timeMinutes ?? 9999;
        if (ta !== tb) return ta - tb;
        return b.matchScore - a.matchScore;
      }
      if (b.matchScore !== a.matchScore) {
        return b.matchScore - a.matchScore;
      }
      return a.missingIngredients.length - b.missingIngredients.length;
    });

    return list;
  }, [results, selectedCategory, sortBy]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Top action navigation */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
        <button
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 hover:text-stone-900 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Beranda</span>
        </button>

        {/* Active user ingredients pills */}
        <div className="flex items-center gap-2 flex-wrap text-xs">
          {userIngredients.length > 0 ? (
            <>
              <span className="text-stone-500 font-medium">Bahan kamu ({userIngredients.length}):</span>
              <div className="flex flex-wrap gap-1.5">
                {userIngredients.slice(0, 5).map((ing) => (
                  <span
                    key={ing}
                    className="bg-orange-100 text-orange-900 font-semibold px-2.5 py-0.5 rounded-full border border-orange-200 capitalize"
                  >
                    {ing}
                  </span>
                ))}
                {userIngredients.length > 5 && (
                  <span className="text-stone-500 font-semibold py-0.5">
                    +{userIngredients.length - 5} lainnya
                  </span>
                )}
              </div>
              <button
                onClick={onModifyIngredients}
                className="text-orange-700 font-bold hover:underline ml-1"
              >
                Ubah Bahan
              </button>
            </>
          ) : (
            <>
              <span className="bg-stone-100 text-stone-700 font-semibold px-2.5 py-1 rounded-full border border-stone-200">
                Database SQLite3 (recipes.db)
              </span>
              <button
                onClick={onModifyIngredients}
                className="text-orange-700 font-bold hover:underline ml-1"
              >
                Filter dengan Bahan
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-stone-100">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">🍳</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
              {userIngredients.length > 0 ? 'Rekomendasi Untukmu' : 'Koleksi Resep Database'}
            </h2>
          </div>
          <p className="text-sm text-stone-600">
            {userIngredients.length > 0 ? (
              <>Ditemukan <strong>{filteredResults.length} resep</strong> yang cocok dengan bahan masakan yang kamu miliki.</>
            ) : (
              <>Menampilkan <strong>{filteredResults.length} resep</strong> tersinkronisasi dari SQLite database beserta link situs aslinya.</>
            )}
          </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-medium border border-stone-200">
              <Info className="w-3.5 h-3.5 text-stone-500" />
              <span>
                Model: <strong>{useTfidf ? 'TF-IDF + Cosine Sim' : 'Ingredient Match Score'}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Filter Categories Bar */}
        <div className="pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Course / Kategori:
            </span>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-stone-500 font-medium hidden sm:inline">Urutkan:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-stone-50 border border-stone-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-stone-800 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
              >
                <option value="match">Paling Cocok (Skor Tertinggi)</option>
                <option value="completeness">Bahan Paling Lengkap</option>
                <option value="rating">Rating Tertinggi</option>
                <option value="fastest">Waktu Tercepat</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                    isSelected
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recipe Cards Grid */}
      {filteredResults.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-stone-200 shadow-sm max-w-lg mx-auto">
          <ChefHat className="w-12 h-12 text-stone-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-stone-900 mb-1">
            Tidak ada resep yang cocok untuk kategori "{selectedCategory}"
          </h3>
          <p className="text-xs sm:text-sm text-stone-500 mb-6">
            Coba pilih kategori "Semua" atau tambahkan beberapa bahan lain ke dalam inventarismu.
          </p>
          <button
            onClick={() => setSelectedCategory('Semua')}
            className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs rounded-xl transition"
          >
            Tampilkan Semua Kategori
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredResults.map((match, index) => (
            <RecipeCard
              key={match.recipe.id}
              matchResult={match}
              rankIndex={index}
              onSelect={() => onSelectRecipe(match)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
