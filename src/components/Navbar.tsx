import React from 'react';
import { ChefHat, RefreshCw, Layers } from 'lucide-react';

interface NavbarProps {
  onReset: () => void;
  useTfidf: boolean;
  onToggleTfidf: () => void;
  currentStepName?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  onReset,
  useTfidf,
  onToggleTfidf,
  currentStepName
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-stone-200 shadow-sm transition-all">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        {/* Brand Logo & Name */}
        <button
          onClick={onReset}
          className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-lg p-1 transition"
          aria-label="Kembali ke Beranda Bahanku"
        >
          <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center shadow-sm">
            <ChefHat className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-lg text-stone-900 tracking-tight">Bahanku</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-orange-800">
                MASAKAPA
              </span>
            </div>
            <p className="text-xs text-stone-500 hidden sm:block">
              Rekomendasi Resep Berbasis Citra Bahan
            </p>
          </div>
        </button>

        {/* Right side controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Current Step Breadcrumb if not home */}
          {currentStepName && (
            <span className="hidden md:inline-flex items-center text-xs font-medium text-stone-600 bg-stone-100 px-2.5 py-1 rounded-md border border-stone-200">
              {currentStepName}
            </span>
          )}

          {/* TF-IDF Engine Mode Switcher */}
          <button
            onClick={onToggleTfidf}
            title="Ganti Algoritma Rekomendasi"
            className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border transition min-h-[38px] ${
              useTfidf
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
            aria-label="Alihkan algoritma rekomendasi"
          >
            <Layers className="w-3.5 h-3.5 text-orange-600" />
            <span className="hidden sm:inline">Engine:</span>
            <span className="font-semibold">{useTfidf ? 'TF-IDF + Cosine' : 'Ingredient Match'}</span>
          </button>

          {/* Reset Button */}
          <button
            onClick={onReset}
            className="flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 px-3 py-1.5 rounded-lg transition min-h-[38px]"
            title="Mulai Ulang Alur"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Mulai Baru</span>
          </button>
        </div>
      </div>
    </header>
  );
};
