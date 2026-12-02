import React from 'react';
import { AlertOctagon, Camera, Edit3 } from 'lucide-react';

interface ErrorStateProps {
  onRetry: () => void;
  onManual: () => void;
  message?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  onRetry,
  onManual,
  message = 'Maaf, bahan belum dapat dikenali.',
}) => {
  return (
    <div className="max-w-md mx-auto my-16 p-8 bg-white rounded-3xl border border-stone-200 shadow-sm text-center">
      <div className="w-16 h-16 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
        <AlertOctagon className="w-8 h-8" />
      </div>

      <h3 className="text-xl font-bold text-stone-900 mb-2">
        {message}
      </h3>
      <p className="text-xs sm:text-sm text-stone-500 mb-6 leading-relaxed">
        Gambar mungkin buram, kurang pencahayaan, atau tidak mengandung bahan masakan yang dapat dikenali. Silakan coba kembali atau ketik bahan secara manual.
      </p>

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={onRetry}
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs sm:text-sm rounded-xl transition shadow-sm"
        >
          <Camera className="w-4 h-4" />
          <span>Coba Foto Lagi</span>
        </button>

        <button
          onClick={onManual}
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold text-xs sm:text-sm rounded-xl transition"
        >
          <Edit3 className="w-4 h-4 text-stone-600" />
          <span>Masukkan Manual</span>
        </button>
      </div>
    </div>
  );
};
