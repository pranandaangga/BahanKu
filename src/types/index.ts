export interface DetectedIngredient {
  id: string;
  name: string;
  confidence: number; // 0 to 1, e.g. 0.96
  isManual?: boolean;
  originalName?: string;
  bbox?: number[];
}

export interface RecognitionResult {
  ingredients: DetectedIngredient[];
  annotatedImage?: string;
  isRealAi?: boolean;
  modelName?: string;
}

export interface Recipe {
  id: number;
  title: string;
  category: string;
  image: string;
  timeMinutes?: number | null;
  difficulty?: 'Mudah' | 'Sedang' | 'Sulit';
  servings?: number;
  description?: string;
  ingredients: string[]; // Cleaned canonical ingredient keywords
  ingredientDetails?: string[];
  steps?: string[];
  source?: string;
  sourceUrl?: string;
  sourceSite?: string;
  course?: string | null;
  cuisine?: string | null;
  rating?: number | null;
  ratingCount?: number | null;
  matchedYoloClasses?: string[];
}

export interface RecipeMatchResult {
  recipe: Recipe;
  matchScore: number; // 0 to 100 percentage
  availableIngredients: string[];
  missingIngredients: string[];
  totalRequired: number;
  matchedCount: number;
}

export interface DemoScenario {
  id: string;
  label: string;
  title: string;
  image: string;
  tags: string[];
  ingredients: Array<{ name: string; confidence: number }>;
}

export type AppView = 'home' | 'camera_upload' | 'manual_input' | 'results';

export type SortOption = 'match' | 'completeness' | 'rating' | 'fastest';
