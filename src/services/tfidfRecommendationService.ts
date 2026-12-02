// TODO: Replace simplified ingredient matching
// with TF-IDF + Cosine Similarity backend.

import type { Recipe, RecipeMatchResult, SortOption } from '../types';
import recipesData from '../data/recipes.json';
import { normalizeIngredient } from './ingredientAliases';

/**
 * TF-IDF + Cosine Similarity Recommendation Engine
 * 
 * Modul ini memodelkan korpus bahan resep masakan sebagai dokumen teks:
 * 1. Term Frequency (TF): Frekuensi kemunculan bahan dalam satu resep.
 * 2. Inverse Document Frequency (IDF): Bobot kelangkaan bahan di seluruh koleksi resep.
 * 3. Cosine Similarity: Mengukur sudut kosinus antara vektor bahan pengguna dan vektor setiap resep.
 */
export class TfidfRecommendationService {
  private recipes: Recipe[] = recipesData as Recipe[];
  private vocabulary: string[] = [];
  private idfWeights: Map<string, number> = new Map();
  private recipeVectors: Map<number, number[]> = new Map();

  constructor() {
    this.buildCorpusIndex();
  }

  /**
   * Membangun indeks vocabulary, IDF, dan pra-kalkulasi vektor TF-IDF resep
   */
  private buildCorpusIndex() {
    const vocabSet = new Set<string>();
    const docCount = this.recipes.length;
    const docFrequency: Map<string, number> = new Map();

    // 1. Ekstraksi vocabulary dan frekuensi dokumen (DF)
    this.recipes.forEach((recipe) => {
      const uniqueRecipeTerms = new Set(
        recipe.ingredients.map(normalizeIngredient).filter(Boolean)
      );

      uniqueRecipeTerms.forEach((term) => {
        vocabSet.add(term);
        docFrequency.set(term, (docFrequency.get(term) || 0) + 1);
      });
    });

    this.vocabulary = Array.from(vocabSet);

    // 2. Hitung bobot IDF dengan smoothing: log((N + 1) / (df + 1)) + 1
    this.vocabulary.forEach((term) => {
      const df = docFrequency.get(term) || 0;
      const idf = Math.log((docCount + 1) / (df + 1)) + 1;
      this.idfWeights.set(term, idf);
    });

    // 3. Bangun vektor TF-IDF untuk setiap resep
    this.recipes.forEach((recipe) => {
      const vector = this.computeTfidfVector(recipe.ingredients);
      this.recipeVectors.set(recipe.id, vector);
    });
  }

  /**
   * Menghitung vektor TF-IDF untuk daftar bahan tertentu
   */
  private computeTfidfVector(ingredients: string[]): number[] {
    const normTerms = ingredients.map(normalizeIngredient).filter(Boolean);
    const termCount = normTerms.length || 1;

    // Hitung frekuensi lokal
    const localTf: Map<string, number> = new Map();
    normTerms.forEach((term) => {
      localTf.set(term, (localTf.get(term) || 0) + 1);
    });

    // Buat vektor berdimensi vocabulary
    return this.vocabulary.map((vocabTerm) => {
      const tf = (localTf.get(vocabTerm) || 0) / termCount;
      const idf = this.idfWeights.get(vocabTerm) || 1;
      return tf * idf;
    });
  }

  /**
   * Menghitung Cosine Similarity antara dua vektor
   */
  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Merekomendasikan resep menggunakan skor Cosine Similarity
   */
  public recommend(
    userIngredients: string[],
    options: { category?: string; sortBy?: SortOption } = {}
  ): RecipeMatchResult[] {
    if (!userIngredients || userIngredients.length === 0) return [];

    const normUserIngs = userIngredients.map(normalizeIngredient).filter(Boolean);
    const userVector = this.computeTfidfVector(normUserIngs);

    const results: RecipeMatchResult[] = this.recipes.map((recipe) => {
      const recipeVector = this.recipeVectors.get(recipe.id) || [];
      const similarity = this.cosineSimilarity(userVector, recipeVector);

      const available: string[] = [];
      const missing: string[] = [];

      recipe.ingredients.forEach((ing) => {
        const norm = normalizeIngredient(ing);
        if (normUserIngs.some((u) => u === norm || norm.includes(u) || u.includes(norm))) {
          available.push(ing);
        } else {
          missing.push(ing);
        }
      });

      // Konversi nilai Cosine Similarity (0-1) menjadi persentase skor (0-100%)
      const matchScore = Math.round(similarity * 100);

      return {
        recipe,
        matchScore,
        availableIngredients: available,
        missingIngredients: missing,
        totalRequired: recipe.ingredients.length,
        matchedCount: available.length
      };
    });

    // Filter kategori
    let filtered = results;
    if (options.category && options.category !== 'Semua') {
      filtered = filtered.filter(
        (r) => r.recipe.category.toLowerCase() === options.category!.toLowerCase()
      );
    }

    // Sorting
    filtered.sort((a, b) => b.matchScore - a.matchScore);
    return filtered;
  }
}

export const tfidfRecommendationService = new TfidfRecommendationService();
