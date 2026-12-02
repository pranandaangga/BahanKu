import React from 'react';
import { Camera, Edit3, Sparkles, Database } from 'lucide-react';
import { DEMO_SCENARIOS } from '../data/sampleDetections';
import type { DemoScenario } from '../types';

interface HeroSectionProps {
  onStartCamera: () => void;
  onStartManual: () => void;
  onBrowseRecipes: () => void;
  onSelectScenario: (scenario: DemoScenario) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onStartCamera,
  onStartManual,
  onBrowseRecipes,
  onSelectScenario,
}) => {
  return (
    <section className="relative overflow-hidden pt-8 pb-12 sm:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center">
        {/* Tagline Pill */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-100/80 border border-orange-200 text-orange-800 text-xs font-semibold mb-6">
          <Sparkles className="w-3.5 h-3.5 text-orange-600" />
          <span>Foto bahanmu. Temukan masakanmu.</span>
        </div>

        {/* Main Headline */}
        <h1 className="text-3xl sm:text-5xl font-extrabold text-stone-900 tracking-tight max-w-3xl mx-auto leading-tight sm:leading-tight mb-4">
          Masak apa dengan bahan yang kamu punya?
        </h1>

        {/* Subheadline */}
        <p className="text-base sm:text-lg text-stone-600 max-w-2xl mx-auto mb-8 leading-relaxed">
          Foto bahan makananmu, biarkan AI mengenalinya, lalu temukan resep lezat masakan Indonesia yang bisa kamu masak sekarang juga.
        </p>

        {/* Main Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-4 mb-10 max-w-2xl mx-auto">
          <button
            onClick={onStartCamera}
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 active:bg-orange-800 text-white font-semibold text-base shadow-md hover:shadow-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-orange-500 min-h-[48px]"
          >
            <Camera className="w-5 h-5" />
            <span>Foto Bahan</span>
          </button>

          <button
            onClick={onStartManual}
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-white hover:bg-stone-50 active:bg-stone-100 text-stone-800 font-semibold text-base border border-stone-300 shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-stone-400 min-h-[48px]"
          >
            <Edit3 className="w-5 h-5 text-stone-600" />
            <span>Masukkan Manual</span>
          </button>

          <button
            onClick={onBrowseRecipes}
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 active:bg-stone-950 text-white font-semibold text-base shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-stone-700 min-h-[48px]"
          >
            <Database className="w-5 h-5 text-orange-400" />
            <span>Jelajahi Resep DB</span>
          </button>
        </div>

        {/* Quick Demo Scenarios Bar */}
        <div className="bg-white rounded-2xl p-5 border border-stone-200 shadow-sm text-left max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Coba Cepat Skenario Demo Siap Uji
            </span>
            <span className="text-xs text-orange-700 font-medium">
              1-Klik Simulasi Deteksi AI
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {DEMO_SCENARIOS.slice(0, 3).map((scenario) => (
              <button
                key={scenario.id}
                onClick={() => onSelectScenario(scenario)}
                className="group flex items-start gap-3 p-3 rounded-xl border border-stone-200 hover:border-orange-300 hover:bg-orange-50/40 text-left transition"
              >
                <img
                  src={scenario.image}
                  alt={scenario.title}
                  className="w-14 h-14 rounded-lg object-cover flex-shrink-0 group-hover:scale-105 transition"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-orange-700 mb-0.5">
                    {scenario.label}
                  </div>
                  <div className="text-sm font-semibold text-stone-900 truncate">
                    {scenario.title}
                  </div>
                  <div className="text-xs text-stone-500 truncate mt-0.5">
                    {scenario.tags.join(', ')}
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="mt-3 pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between text-xs text-stone-500 gap-2">
            <span>Skenario demo selaras dengan 74 kelas model bahanku01.pt dan database SQLite3.</span>
            <span className="text-stone-400">Atau gunakan foto dari kamera dan perangkatmu.</span>
          </div>
        </div>
      </div>
    </section>
  );
};
