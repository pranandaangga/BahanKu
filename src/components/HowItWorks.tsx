import React from 'react';
import { Camera, Bot, UtensilsCrossed } from 'lucide-react';

export const HowItWorks: React.FC = () => {
  const steps = [
    {
      number: '1',
      icon: Camera,
      title: 'Foto Bahan',
      desc: 'Ambil gambar bahan masakan yang ada di kulkas atau mejamu via kamera atau upload foto.'
    },
    {
      number: '2',
      icon: Bot,
      title: 'AI Mengenali Bahan',
      desc: 'Sistem Computer Vision mendeteksi bahan dengan confidence score. Kamu bebas mengoreksi hasil deteksi.'
    },
    {
      number: '3',
      icon: UtensilsCrossed,
      title: 'Temukan Resep',
      desc: 'Dapatkan rekomendasi masakan paling cocok, lengkap dengan bahan yang tersedia, bahan yang kurang, dan langkah masak.'
    }
  ];

  return (
    <section className="py-12 bg-stone-100/60 border-y border-stone-200">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          <h2 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
            Cara Kerja Sistem
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Tiga langkah ringkas dari bahan makanan mentah hingga masakan siap saji
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="relative bg-white rounded-2xl p-6 border border-stone-200 shadow-sm flex flex-col items-start"
              >
                <div className="flex items-center justify-between w-full mb-4">
                  <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center font-bold">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-2xl font-black text-stone-300">
                    0{step.number}
                  </span>
                </div>
                <h3 className="text-base font-bold text-stone-900 mb-2">
                  {step.title}
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
