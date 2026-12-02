import React, { useEffect, useState } from 'react';
import { Search, Bot, UtensilsCrossed } from 'lucide-react';

interface LoadingStateProps {
  mode: 'detection' | 'recommendation';
}

export const LoadingState: React.FC<LoadingStateProps> = ({ mode }) => {
  const [stage, setStage] = useState<number>(0);

  useEffect(() => {
    if (mode === 'detection') {
      const timer = setTimeout(() => {
        setStage(1);
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [mode]);

  return (
    <div className="max-w-md mx-auto my-20 p-8 bg-white rounded-3xl border border-stone-200 shadow-sm text-center">
      {/* Icon with pulsing animation */}
      <div className="relative w-20 h-20 mx-auto mb-6 flex items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-orange-100 animate-ping opacity-30" />
        <div className="relative w-16 h-16 rounded-2xl bg-orange-600 text-white flex items-center justify-center shadow-md">
          {mode === 'detection' ? (
            stage === 0 ? (
              <Search className="w-8 h-8 animate-pulse" />
            ) : (
              <Bot className="w-8 h-8 animate-bounce" />
            )
          ) : (
            <UtensilsCrossed className="w-8 h-8 animate-spin" />
          )}
        </div>
      </div>

      {/* Loading Messages */}
      {mode === 'detection' ? (
        <div>
          <h3 className="text-xl font-bold text-stone-900 mb-2">
            {stage === 0 ? '🔍 Menganalisis bahan...' : '🤖 AI sedang mengenali bahan makanan...'}
          </h3>
          <p className="text-xs sm:text-sm text-stone-500 max-w-xs mx-auto">
            {stage === 0
              ? 'Memindai kontur dan warna objek dalam gambar...'
              : 'Mengidentifikasi jenis bahan dan menghitung skor keyakinan...'}
          </p>
        </div>
      ) : (
        <div>
          <h3 className="text-xl font-bold text-stone-900 mb-2">
            🍳 Mencari resep yang cocok...
          </h3>
          <p className="text-xs sm:text-sm text-stone-500 max-w-xs mx-auto">
            Mencocokkan bahan yang kamu miliki dengan database resep masakan Nusantara...
          </p>
        </div>
      )}

      {/* Progress Dots */}
      <div className="flex justify-center gap-1.5 mt-6">
        <div className="w-2 h-2 rounded-full bg-orange-600 animate-pulse" />
        <div className="w-2 h-2 rounded-full bg-orange-400 animate-pulse delay-100" />
        <div className="w-2 h-2 rounded-full bg-orange-300 animate-pulse delay-200" />
      </div>
    </div>
  );
};
