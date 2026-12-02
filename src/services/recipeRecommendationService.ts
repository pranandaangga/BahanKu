import type { Recipe, RecipeMatchResult, SortOption } from '../types';
import recipesData from '../data/recipes.json';
import { normalizeIngredient } from './ingredientAliases';
import { getBackendApiUrl } from './ingredientRecognitionService';

// Daftar bumbu/bahan dasar dapur yang umumnya selalu ada di rumah
const PANTRY_STAPLES = new Set(['garam', 'minyak', 'air', 'merica', 'salt', 'water', 'cooking oil', 'black pepper']);

const FALLBACK_RECIPE_IMAGE =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80';

interface BackendRecommendItem {
  id: number;
  name: string;
  source_url: string;
  source_site: string;
  course?: string | null;
  cuisine?: string | null;
  rating?: number | null;
  rating_count?: number | null;
  time_minutes?: number | null;
  image_url?: string | null;
  matched_yolo_classes?: string[];
  matched_ingredients: string[];
  missing_ingredients: string[];
  all_ingredients: string[];
  matched_count: number;
  total_required: number;
  match_score: number;
}

function mapBackendItemToMatchResult(item: BackendRecommendItem): RecipeMatchResult {
  const categoryLabel =
    item.course?.split(',')[0]?.trim() ||
    item.cuisine?.split(',')[0]?.trim() ||
    'Recipe';

  const recipe: Recipe = {
    id: item.id,
    title: item.name,
    category: categoryLabel,
    image: item.image_url || FALLBACK_RECIPE_IMAGE,
    timeMinutes: item.time_minutes ?? null,
    ingredients: item.all_ingredients || [],
    source: item.source_site,
    sourceUrl: item.source_url,
    sourceSite: item.source_site,
    course: item.course ?? null,
    cuisine: item.cuisine ?? null,
    rating: item.rating ?? null,
    ratingCount: item.rating_count ?? null,
    matchedYoloClasses: item.matched_yolo_classes || [],
  };

  return {
    recipe,
    matchScore: Math.round(item.match_score ?? 0),
    availableIngredients: item.matched_ingredients || [],
    missingIngredients: item.missing_ingredients || [],
    totalRequired: item.total_required ?? (item.all_ingredients?.length || 0),
    matchedCount: item.matched_count ?? (item.matched_ingredients?.length || 0),
  };
}

export async function fetchBackendRecommendations(
  ingredients: string[],
  mode: 'match' | 'tfidf' = 'match',
  limit = 48
): Promise<RecipeMatchResult[]> {
  const apiUrl = getBackendApiUrl();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(`${apiUrl}/api/recommend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ingredients, mode, limit }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    const items: BackendRecommendItem[] = Array.isArray(data?.results) ? data.results : [];
    return items.map(mapBackendItemToMatchResult);
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchBrowseRecipes(
  limit = 48,
  query?: string
): Promise<{ results: RecipeMatchResult[]; total: number }> {
  const apiUrl = getBackendApiUrl();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const params = new URLSearchParams({ limit: String(limit) });
    if (query?.trim()) {
      params.set('q', query.trim());
    }
    const response = await fetch(`${apiUrl}/api/recipes?${params.toString()}`, {
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    const items: BackendRecommendItem[] = Array.isArray(data?.results) ? data.results : [];
    return {
      results: items.map(mapBackendItemToMatchResult),
      total: typeof data?.total === 'number' ? data.total : items.length,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Memeriksa apakah suatu bahan resep cocok dengan salah satu bahan yang dimiliki user
 */
function isIngredientMatched(recipeIng: string, userIngredients: string[]): boolean {
  const normRecipe = normalizeIngredient(recipeIng);
  return userIngredients.some((userIng) => {
    const normUser = normalizeIngredient(userIng);
    return (
      normRecipe === normUser ||
      normRecipe.includes(normUser) ||
      normUser.includes(normRecipe)
    );
  });
}

export interface RecommendationOptions {
  category?: string;
  sortBy?: SortOption;
  minScore?: number;
}

/**
 * Service Rekomendasi Resep Berbasis Skor Kecocokan Bahan (Offline Fallback)
 */
export class RecipeRecommendationService {
  private recipes: Recipe[] = recipesData as Recipe[];

  public getRecommendations(
    userIngredients: string[],
    options: RecommendationOptions = {}
  ): RecipeMatchResult[] {
    const { category = 'Semua', sortBy = 'match', minScore = 20 } = options;

    if (!userIngredients || userIngredients.length === 0) {
      return [];
    }

    const normalizedUserIngs = userIngredients.map(normalizeIngredient).filter(Boolean);

    const scoredResults: RecipeMatchResult[] = this.recipes.map((recipe) => {
      const available: string[] = [];
      const missing: string[] = [];

      recipe.ingredients.forEach((ing) => {
        if (isIngredientMatched(ing, normalizedUserIngs)) {
          available.push(ing);
        } else {
          missing.push(ing);
        }
      });

      const matchedCount = available.length;
      const totalRequired = recipe.ingredients.length;

      const coreIngredients = recipe.ingredients.filter((ing) => !PANTRY_STAPLES.has(ing));
      const matchedCore = available.filter((ing) => !PANTRY_STAPLES.has(ing)).length;

      const hasMainStarIngredient = normalizedUserIngs.some(
        (u) =>
          recipe.category.toLowerCase().includes(u) ||
          recipe.title.toLowerCase().includes(u)
      );

      let calculatedScore = 0;
      if (coreIngredients.length > 0) {
        const coreRatio = matchedCore / coreIngredients.length;

        if (coreRatio >= 0.8) {
          calculatedScore = 90 + Math.round(coreRatio * 7);
        } else if (coreRatio >= 0.6) {
          calculatedScore = 80 + Math.round((coreRatio - 0.6) * 45);
        } else if (coreRatio >= 0.4) {
          calculatedScore = 65 + Math.round((coreRatio - 0.4) * 65);
        } else {
          calculatedScore = Math.round(coreRatio * 130);
        }

        if (hasMainStarIngredient) {
          calculatedScore += 4;
        }
      } else {
        calculatedScore = Math.round((matchedCount / totalRequired) * 100);
      }

      if (missing.length > 0 && calculatedScore > 95) {
        calculatedScore = 95;
      }
      const finalScore = Math.min(100, Math.max(0, calculatedScore));

      return {
        recipe,
        matchScore: finalScore,
        availableIngredients: available,
        missingIngredients: missing,
        totalRequired,
        matchedCount,
      };
    });

    let filtered = scoredResults;
    if (category && category !== 'Semua') {
      filtered = filtered.filter((item) => item.recipe.category.toLowerCase() === category.toLowerCase());
    }

    filtered = filtered.filter((item) => item.matchScore >= minScore || item.matchedCount > 0);

    filtered.sort((a, b) => {
      if (sortBy === 'completeness') {
        if (a.missingIngredients.length !== b.missingIngredients.length) {
          return a.missingIngredients.length - b.missingIngredients.length;
        }
        return b.matchScore - a.matchScore;
      }
      if (sortBy === 'fastest') {
        const ta = a.recipe.timeMinutes ?? 999;
        const tb = b.recipe.timeMinutes ?? 999;
        if (ta !== tb) return ta - tb;
        return b.matchScore - a.matchScore;
      }
      if (b.matchScore !== a.matchScore) {
        return b.matchScore - a.matchScore;
      }
      return a.missingIngredients.length - b.missingIngredients.length;
    });

    return filtered;
  }

  public getAllCategories(): string[] {
    const categories = new Set<string>();
    this.recipes.forEach((r) => categories.add(r.category));
    return ['Semua', ...Array.from(categories)];
  }

  public getRecipeById(id: number): Recipe | undefined {
    return this.recipes.find((r) => r.id === id);
  }
}

export const recipeRecommendationService = new RecipeRecommendationService();
